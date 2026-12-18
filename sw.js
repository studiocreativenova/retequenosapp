// Service worker de Retequeños: deja la app instalable, funciona sin señal y recibe las notificaciones.
const CACHE = "retequenos-v4";
const ARCHIVOS = ["./", "index.html", "menu.js", "ofertas.js", "config.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "logo.jpg", "logo-sm.jpg", "pizza-cutout.webp"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));

// Red primero (para ver precios y ofertas al día); si no hay señal, lo guardado.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r }).catch(() => caches.match(e.request)));
});

// Llega la notificación diaria.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json() } catch { d = { titulo: "Retequeños", mensaje: e.data ? e.data.text() : "" } }
  e.waitUntil(self.registration.showNotification(d.titulo || "Retequeños", {
    body: d.mensaje || "Mira la oferta de hoy",
    icon: "icon-192.png", badge: "icon-192.png", tag: "oferta-del-dia", renotify: true,
    data: { url: d.url || "./?oferta=hoy" }
  }));
});

// Al tocarla, abre la app (o la trae al frente).
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => "focus" in x);
    return w ? w.focus() : clients.openWindow(e.notification.data.url);
  }));
});
