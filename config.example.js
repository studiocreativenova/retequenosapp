// Copia este archivo como config.js y llena tus datos de Supabase.
// Sin config.js la app funciona en "modo demo" (ofertas guardadas solo en ese celular, sin notificaciones reales).
window.RT_CONFIG = {
  supabaseUrl: "https://TU-PROYECTO.supabase.co",
  supabaseAnonKey: "TU_ANON_KEY",          // Supabase → Project Settings → API → anon public
  vapidPublicKey: "TU_VAPID_PUBLIC_KEY",   // sale de: npx web-push generate-vapid-keys
  whatsapp: "51912266950"
};
