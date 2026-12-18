// Supabase Edge Function: manda la oferta del día a todos los celulares suscritos.
// La llama pg_cron cada día a las 4:30 p. m. (Tacna), o el local con "Enviar la de hoy ahora".
// Secretos necesarios (supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

function hoyLima() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Solo pg_cron (con la clave secreta) o la cuenta del local (es_admin) puede disparar el envío.
  const esCron = req.headers.get("x-cron-secret") === Deno.env.get("CRON_SECRET");
  if (!esCron) {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data } = await db.auth.getUser(token);
    if (!data?.user) return json({ error: "No autorizado" }, 401);
    const { data: p } = await db.from("perfiles").select("es_admin").eq("id", data.user.id).maybeSingle();
    if (!p?.es_admin) return json({ error: "Solo el local puede enviar" }, 403);
  }

  const { fecha, dia } = hoyLima();
  const { data: ofertas } = await db.from("ofertas").select("*").eq("activa", true).or(`fecha.eq.${fecha},and(fecha.is.null,dia.eq.${dia})`);
  // La oferta puntual de hoy va primero; si no hay, la semanal.
  const o = (ofertas || []).sort((a, b) => (a.fecha ? 0 : 1) - (b.fecha ? 0 : 1))[0];
  if (!o) return json({ enviadas: 0, motivo: "Hoy no hay oferta activa" });

  webpush.setVapidDetails("https://retequenosapp.pages.dev", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
  const payload = JSON.stringify({ titulo: o.titulo, mensaje: o.mensaje, url: "./?oferta=hoy" });

  const { data: subs } = await db.from("suscripciones").select("*");
  let enviadas = 0;
  const vencidas: string[] = [];
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 6 });
      enviadas++;
    } catch (e) {
      // 404/410: el cliente desinstaló la app o quitó el permiso. Se borra.
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) vencidas.push(s.endpoint);
    }
  }));
  if (vencidas.length) await db.from("suscripciones").delete().in("endpoint", vencidas);

  return json({ enviadas, borradas: vencidas.length, oferta: o.titulo });
});
