# App Retequeños: ofertas del día y notificación diaria

Todo corre en planes gratis: Cloudflare Pages (la web/app, permite uso comercial), Supabase (ofertas, pedidos, suscriptores y el envío automático).

## Qué hace
- **Oferta de hoy** arriba de la app, con el calendario de la semana. Los productos en oferta muestran el precio rebajado y el anterior tachado, y el carrito suma el ahorro.
- **Calendario semanal** que se repite solo (Martes de Retequeños 10 % en toda la carta, Lunes de pizza, Jueves de combos, etc.).
- **Ofertas del día puntuales**: desde el panel (`/#admin`) el local elige fecha, %, título, mensaje y a qué aplica (toda la carta, una categoría o productos sueltos). Ganan sobre la semanal ese día.
- **Notificación diaria** a las 4:30 p. m. hora de Tacna con la oferta del día, a todos los que tocaron 🔔 Avisos. También hay botón "Enviar la de hoy ahora".
- **Cuentas de clientes** (👤): registro con correo y contraseña, datos guardados que se llenan solos en el pedido, historial de pedidos y botón Repetir.
- Pedido por WhatsApp (912 266 950) con el detalle y el descuento ya calculado, y se guarda en la tabla `pedidos`.

## Archivos
| Archivo | Para qué |
|---|---|
| `index.html` | App del cliente + panel del local |
| `menu.js` | Carta (49 productos, precios del repo RETEQUE-OS) |
| `ofertas.js` | Calendario semanal base y cálculo de descuentos |
| `logo.jpg`, `logo-sm.jpg` | Logo de Retequeños |
| `_headers`, `_redirects` | Configuración de Cloudflare Pages |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | App instalable y recepción de notificaciones |
| `config.example.js` | Copiar como `config.js` con tus claves |
| `supabase/schema.sql` | Tablas, permisos, ofertas iniciales y el horario diario |
| `supabase/functions/enviar-oferta-diaria/index.ts` | Envía la notificación |

Sin `config.js` la app abre en **modo demo** (clave del panel: 1488).

## Puesta en marcha (unos 30 minutos, una sola vez)
1. **Supabase** (supabase.com, plan Free): crea un proyecto en la región São Paulo.
   - Database → Extensions: activa `pg_cron` y `pg_net`.
   - Authentication → Sign In / Providers → Email: deja **Email** activado y **apaga "Confirm email"** (así los clientes se registran al toque y no chocamos con el límite de correos del plan gratis).
   - Regístrate tú en la app con el correo del local y luego corre en SQL Editor la línea `update perfiles set es_admin = true ...` que está en el schema. Con eso tu cuenta entra al panel.
2. **Claves de notificación**: en una compu con Node, `npx web-push generate-vapid-keys`. Te da una pública y una privada.
3. **Función de envío**: con la CLI de Supabase,
   ```
   supabase functions deploy enviar-oferta-diaria
   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... CRON_SECRET=una-clave-larga-inventada
   ```
4. **SQL**: en `supabase/schema.sql` cambia TU-PROYECTO, TU_ANON_KEY y TU_CLAVE_CRON, pégalo en SQL Editor y dale Run.
5. **config.js**: copia `config.example.js` a `config.js` con la URL, la anon key y la clave VAPID pública.
6. **Cloudflare Pages** (gratis, permite uso comercial): Workers & Pages → Create → Pages → Connect to Git → `retequenosapp`. Framework preset: *None*, Build command: vacío, Build output directory: `/`. Cada push a `main` se publica solo. Queda en algo como `retequenosapp.pages.dev`. Pon esa dirección en la función (`setVapidDetails`).
   - `_headers` evita que el celular guarde versiones viejas de la app y del service worker. `_redirects` no deja abrir `supabase/` ni este archivo desde la web.

## Cómo le llega al cliente
- **Android (Chrome)**: abre el link, toca 🔔 Avisos y acepta. Le llega aunque no tenga la app abierta.
- **iPhone (iOS 16.4 o más)**: primero Compartir → *Agregar a inicio*, abre la app desde el ícono y ahí toca 🔔. Apple no deja avisos desde Safari sin instalar.
- Cambiar la hora: edita `'30 21 * * *'` en el SQL (está en UTC; Tacna es UTC−5, o sea 21:30 UTC = 4:30 p. m.).

## Límites del plan gratis
- Supabase Free pausa el proyecto si pasa 7 días sin uso; con pedidos y el envío diario no debería pasar, pero si pasa se reactiva con un clic.
- Las notificaciones web no tienen costo ni límite práctico para este volumen.
