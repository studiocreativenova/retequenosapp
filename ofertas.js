// Calendario de ofertas de Retequeños.
// Cada oferta "semanal" se repite el día indicado (0 = domingo ... 6 = sábado).
// Una oferta con "fecha" (AAAA-MM-DD) es una oferta del día puntual y gana sobre la semanal.
// alcance: "toda" | "cat:<Categoría>" | "ids:<id1>,<id2>"
const OFERTAS_BASE = [
  { id: "lun", dia: 1, titulo: "Lunes de pizza", mensaje: "Hoy todas las pizzas familiares con 10 % de descuento pidiendo por la app.", pct: 10, alcance: "cat:Pizzas", activa: true },
  { id: "mar", dia: 2, titulo: "Martes de Retequeños", mensaje: "¡Toda la carta con 10 % de descuento pidiendo por la web o la app!", pct: 10, alcance: "toda", activa: true },
  { id: "mie", dia: 3, titulo: "Miércoles de especiales", mensaje: "Ají de gallina, cheddar, chocolate y más: tequeños especiales con 15 % menos.", pct: 15, alcance: "cat:Especiales", activa: true },
  { id: "jue", dia: 4, titulo: "Jueves de combos", mensaje: "Todos los combos y promos con 10 % de descuento solo en la app.", pct: 10, alcance: "cat:Combos", activa: true },
  { id: "vie", dia: 5, titulo: "Viernes de amigos", mensaje: "Promo Familiar (40 tequeños + gaseosa 2 L) con 15 % menos. ¡Arma la junta!", pct: 15, alcance: "ids:promo-familiar", activa: true },
  { id: "sab", dia: 6, titulo: "Sábado Tequepizza", mensaje: "Pizza + tequeños: Tequepizza, Mundo de Sabores y Doble Tentación con 12 % menos.", pct: 12, alcance: "ids:promo-tequepizza,promo-mundo,promo-tentacion", activa: true },
  { id: "dom", dia: 0, titulo: "Domingo familiar", mensaje: "Doble Placer (2 pizzas + Pepsi 1 L) con 10 % menos para cerrar la semana.", pct: 10, alcance: "ids:promo-placer", activa: true }
];

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

// Fecha y día de hoy en Tacna (America/Lima), sin depender de la zona del celular.
function hoyLima(base) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
    .formatToParts(base || new Date()).reduce((a, x) => (a[x.type] = x.value, a), {});
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { fecha: `${p.year}-${p.month}-${p.day}`, dia };
}

// Ofertas vigentes para una fecha/día: primero las puntuales de esa fecha, luego la semanal.
function ofertasDe(lista, fecha, dia) {
  const act = lista.filter(o => o.activa !== false);
  const puntuales = act.filter(o => o.fecha === fecha);
  const semanal = act.filter(o => !o.fecha && o.dia === dia);
  return [...puntuales, ...semanal];
}

function aplica(oferta, prod) {
  const a = oferta.alcance || "toda";
  if (a === "toda") return true;
  if (a.startsWith("cat:")) return prod.cat === a.slice(4);
  if (a.startsWith("ids:")) return a.slice(4).split(",").map(s => s.trim()).includes(prod.id);
  return false;
}

// Mejor descuento del día para un producto (no se acumulan).
function descuentoDe(ofertas, prod) {
  return ofertas.filter(o => aplica(o, prod)).reduce((m, o) => Math.max(m, Number(o.pct) || 0), 0);
}

function precioFinal(precio, pct) {
  // Redondeado a 10 céntimos, como se cobra en caja.
  return Math.round(precio * (100 - pct) / 10) / 10;
}

if (typeof module !== "undefined") module.exports = { OFERTAS_BASE, DIAS, hoyLima, ofertasDe, aplica, descuentoDe, precioFinal };
