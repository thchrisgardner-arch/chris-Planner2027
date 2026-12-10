/**
 * «Mi libro»: el libro que se está leyendo (título, autor y páginas), las páginas tachadas una por una
 * o de un tirón («Leí hasta la página…»), el ritmo y la fecha estimada para terminarlo, y los libros
 * ya leídos. Lógica pura + almacén local; sin React.
 */
import type { Habit } from "@/types/db";
import { crearAlmacen } from "@/lib/almacenLocal";
import { addDays, parseISO } from "@/utils/dates";

export interface Libro {
  id: string;
  titulo: string;
  autor: string;
  paginas: number;
  /** Páginas tachadas (1 … paginas), ordenadas */
  leidas: number[];
  /** Páginas tachadas por día (fecha → cuántas), para el ritmo */
  porDia: Record<string, number>;
  inicio: string;
  fin: string | null;
  /** Portada del catálogo (Open Library), solo https */
  portada: string | null;
  /** Página donde empieza cada capítulo (la primera siempre es 1). Vacío: libro sin capítulos */
  capitulos: number[];
  /** Reseña de cada capítulo (número de capítulo → estrellas y nota) */
  resenasCap: Record<string, Resena>;
  /** Reseña del libro al terminarlo */
  resena: Resena | null;
}

export interface Resena {
  /** 1 a 5 */
  estrellas: number;
  nota: string;
}

export interface DatosLectura {
  version: 2;
  /** Libros que se están leyendo (varios a la vez), el más reciente primero */
  leyendo: Libro[];
  leidos: Libro[];
  /** Copia del primero de «leyendo» para las versiones viejas de la app (solo conocían un libro) */
  actual: Libro | null;
}

export const MAX_PAGINAS = 3000;
export const MAX_CAPITULOS = 300;
const vacio = (): DatosLectura => ({ version: 2, leyendo: [], leidos: [], actual: null });
const MAX_LEYENDO = 50;

/** Arma los datos y deja «actual» al día (compatibilidad) */
const datos = (leyendo: Libro[], leidos: Libro[]): DatosLectura => {
  const ids = new Set(leidos.map((l) => l.id));
  const vivos = leyendo.filter((l, i, a) => !ids.has(l.id) && a.findIndex((x) => x.id === l.id) === i).slice(0, MAX_LEYENDO);
  return { version: 2, leyendo: vivos, leidos, actual: vivos[0] ?? null };
};

function limpiarResena(x: unknown): Resena | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const estrellas = Math.round(Number(r.estrellas));
  if (!Number.isFinite(estrellas) || estrellas < 1 || estrellas > 5) return null;
  return { estrellas, nota: typeof r.nota === "string" ? r.nota.trim().slice(0, 2000) : "" };
}

/** Comienzos de capítulo válidos: enteros únicos dentro del libro, ordenados y empezando en 1 */
function limpiarCapitulos(x: unknown, paginas: number): number[] {
  if (!Array.isArray(x) || !x.length) return [];
  const set = new Set((x as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= paginas));
  set.add(1);
  return [...set].sort((a, b) => a - b).slice(0, MAX_CAPITULOS);
}

const portadaValida = (x: unknown) => (typeof x === "string" && /^https:\/\/[^\s"'<>]+$/.test(x) ? x : null);

function limpiarLibro(x: unknown): Libro | null {
  if (!x || typeof x !== "object") return null;
  const l = x as Record<string, unknown>;
  const titulo = typeof l.titulo === "string" ? l.titulo.trim() : "";
  const paginas = Math.round(Number(l.paginas));
  if (!titulo || !Number.isFinite(paginas) || paginas < 1) return null;
  const tope = Math.min(paginas, MAX_PAGINAS);
  const leidas = Array.isArray(l.leidas) ? [...new Set((l.leidas as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= tope))].sort((a, b) => a - b) : [];
  const porDia: Record<string, number> = {};
  if (l.porDia && typeof l.porDia === "object")
    for (const [f, n] of Object.entries(l.porDia as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(f) && Number(n) > 0) porDia[f] = Math.round(Number(n));
  return {
    id: typeof l.id === "string" && l.id ? l.id : `libro-${titulo}`,
    titulo,
    autor: typeof l.autor === "string" ? l.autor.trim() : "",
    paginas: tope,
    leidas,
    porDia,
    inicio: typeof l.inicio === "string" ? l.inicio : "",
    fin: typeof l.fin === "string" ? l.fin : null,
    portada: portadaValida(l.portada),
    capitulos: limpiarCapitulos(l.capitulos, tope),
    resenasCap: limpiarResenasCap(l.resenasCap),
    resena: limpiarResena(l.resena),
  };
}

function limpiarResenasCap(x: unknown): Record<string, Resena> {
  const out: Record<string, Resena> = {};
  if (x && typeof x === "object")
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      const r = limpiarResena(v);
      if (r && /^\d+$/.test(k)) out[k] = r;
    }
  return out;
}

const lista = (x: unknown) => (Array.isArray(x) ? (x as unknown[]).map(limpiarLibro).filter((l): l is Libro => !!l) : []);

/** Versión 1 (un solo libro en «actual») → versión 2 (varios en «leyendo») */
export function migrarLectura(c: Record<string, unknown>): DatosLectura {
  const leyendo = lista(c.leyendo);
  const viejo = limpiarLibro(c.actual);
  // Una app vieja pudo cambiar «actual»: si no está en la lista, se suma; si está, se juntan
  if (viejo) {
    const i = leyendo.findIndex((l) => l.id === viejo.id);
    if (i < 0) leyendo.unshift(viejo);
    else leyendo[i] = juntarLibro(leyendo[i], viejo);
  }
  return datos(leyendo, lista(c.leidos));
}

export const almacenLectura = crearAlmacen<DatosLectura>("lifeos:lectura", vacio, migrarLectura);

/** Hábito que cuenta como «leer» */
const PALABRAS = /\bleer|lectura|libro|leyendo/i;
export const habitoDeLectura = (habits: Habit[]) => habits.find((h) => PALABRAS.test(h.name)) ?? null;

export function nuevoLibro(
  titulo: string,
  autor: string,
  paginas: number,
  hoy: string,
  id = `libro-${Date.now().toString(36)}`,
  extra: { portada?: string | null; capitulos?: number; inicios?: number[] | null } = {},
): Libro | null {
  const n = Math.round(Number(paginas));
  return limpiarLibro({
    id,
    titulo,
    autor,
    paginas,
    leidas: [],
    porDia: {},
    inicio: hoy,
    fin: null,
    portada: extra.portada ?? null,
    capitulos: extra.inicios && extra.inicios.length === extra.capitulos ? extra.inicios : extra.capitulos ? repartirCapitulos(n, extra.capitulos) : [],
  });
}

/* ── Capítulos ── */

/** Reparte las páginas por igual: dónde empieza cada uno de los n capítulos */
export function repartirCapitulos(paginas: number, n: number): number[] {
  const cuantos = Math.min(Math.max(0, Math.round(n)), MAX_CAPITULOS, Math.max(0, paginas));
  if (cuantos < 2) return cuantos === 1 ? [1] : [];
  return Array.from({ length: cuantos }, (_, i) => Math.floor((i * paginas) / cuantos) + 1);
}

export interface Capitulo {
  /** 1, 2, 3… */
  numero: number;
  desde: number;
  hasta: number;
  paginas: number;
  leidas: number;
  completo: boolean;
}

export function capitulosDe(l: Libro): Capitulo[] {
  const set = new Set(l.leidas);
  return l.capitulos.map((desde, i) => {
    const hasta = (l.capitulos[i + 1] ?? l.paginas + 1) - 1;
    let leidas = 0;
    for (let p = desde; p <= hasta; p++) if (set.has(p)) leidas++;
    const paginas = hasta - desde + 1;
    return { numero: i + 1, desde, hasta, paginas, leidas, completo: leidas === paginas };
  });
}

/** Capítulos que quedaron completos con este cambio (para preguntar qué le parecieron) */
export function capitulosRecienCompletos(antes: Libro, despues: Libro): number[] {
  const a = capitulosDe(antes);
  return capitulosDe(despues)
    .filter((c, i) => c.completo && !a[i]?.completo)
    .map((c) => c.numero);
}

/** Cambia la página donde empieza un capítulo (el 1 siempre empieza en la página 1) */
export function moverCapitulo(l: Libro, numero: number, desde: number): Libro {
  if (numero < 2 || numero > l.capitulos.length) return l;
  const anterior = l.capitulos[numero - 2];
  const siguiente = l.capitulos[numero] ?? l.paginas + 1;
  const p = Math.round(desde);
  if (!(p > anterior && p < siguiente)) return l;
  const capitulos = [...l.capitulos];
  capitulos[numero - 1] = p;
  return { ...l, capitulos };
}

/** Pone otra cantidad de capítulos, repartidos por igual (las reseñas de capítulos que ya no existan se quitan) */
export function cambiarCapitulos(l: Libro, n: number): Libro {
  const capitulos = repartirCapitulos(l.paginas, n);
  const resenasCap = Object.fromEntries(Object.entries(l.resenasCap).filter(([k]) => Number(k) <= capitulos.length));
  return { ...l, capitulos, resenasCap };
}

export function resenarCapitulo(l: Libro, numero: number, r: Resena | null): Libro {
  const resenasCap = { ...l.resenasCap };
  const limpia = limpiarResena(r);
  if (limpia) resenasCap[String(numero)] = limpia;
  else delete resenasCap[String(numero)];
  return { ...l, resenasCap };
}

/* ── Lo más destacado al terminar ── */

const corto = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Racha más larga de días seguidos leyendo */
function mejorRacha(dias: string[]): number {
  let mejor = 0;
  let racha = 0;
  let previo: string | null = null;
  for (const d of [...dias].sort()) {
    racha = previo && addDays(previo, 1) === d ? racha + 1 : 1;
    mejor = Math.max(mejor, racha);
    previo = d;
  }
  return mejor;
}

/** Una tarjeta de «Lo más destacado» */
export interface Destacado {
  /** Para elegir ícono y color */
  tipo: "favorito" | "menos" | "promedio" | "acelero" | "freno" | "mejorDia" | "racha" | "duracion";
  /** Lo grande: «Cap. 8», «4,6», «669» */
  cifra: string;
  /** Qué es la cifra */
  titulo: string;
  /** Línea extra opcional (la nota que escribió, las estrellas…) */
  detalle?: string;
}

export interface Destacados {
  dias: number;
  tarjetas: Destacado[];
  /** Pocas reseñas de capítulos: el resumen se apoya en el ritmo */
  pocasResenas: boolean;
}

const coma = (n: number) => n.toFixed(1).replace(".", ",");

/**
 * Resumen corto de cómo fue la lectura, hecho con lo que la persona anotó (reseñas de capítulos y ritmo).
 * No inventa nada del contenido del libro.
 */
export function destacados(l: Libro, hoy: string): Destacados {
  const tarjetas: Destacado[] = [];
  const fin = l.fin ?? hoy;
  const dias = l.inicio ? Math.max(1, Math.round((parseISO(fin).getTime() - parseISO(l.inicio).getTime()) / 86400000) + 1) : Object.keys(l.porDia).length || 1;
  const resenas = Object.entries(l.resenasCap)
    .map(([k, r]) => ({ cap: Number(k), ...r }))
    .sort((a, b) => a.cap - b.cap);

  if (resenas.length) {
    const max = Math.max(...resenas.map((r) => r.estrellas));
    const fav = resenas.filter((r) => r.estrellas === max).sort((a, b) => b.nota.length - a.nota.length)[0];
    tarjetas.push({ tipo: "favorito", cifra: `Cap. ${fav.cap}`, titulo: "Tu capítulo favorito", detalle: fav.nota ? `«${corto(fav.nota, 60)}»` : `${fav.estrellas} de 5 estrellas` });
    if (resenas.length >= 2) {
      const prom = resenas.reduce((s, r) => s + r.estrellas, 0) / resenas.length;
      tarjetas.push({ tipo: "promedio", cifra: coma(prom), titulo: "Estrellas en promedio", detalle: `${resenas.length} capítulos calificados` });
    }
    const min = Math.min(...resenas.map((r) => r.estrellas));
    if (resenas.length >= 3 && max - min >= 2) {
      const peor = resenas.find((r) => r.estrellas === min)!;
      tarjetas.push({ tipo: "menos", cifra: `Cap. ${peor.cap}`, titulo: "El que menos te gustó", detalle: peor.nota ? `«${corto(peor.nota, 60)}»` : `${peor.estrellas} de 5 estrellas` });
    }
  }

  const fechas = Object.keys(l.porDia).sort();
  if (fechas.length) {
    const top = fechas.reduce((m, f) => (l.porDia[f] > l.porDia[m] ? f : m), fechas[0]);
    if (l.porDia[top] >= 10) tarjetas.push({ tipo: "mejorDia", cifra: l.porDia[top].toLocaleString("es-CO"), titulo: "Páginas en tu mejor día" });
    const racha = mejorRacha(fechas);
    if (racha >= 3) tarjetas.push({ tipo: "racha", cifra: String(racha), titulo: "Días seguidos leyendo" });
  }
  if (fechas.length >= 2) {
    const mitad = Math.ceil(fechas.length / 2);
    const suma = (fs: string[]) => fs.reduce((s, f) => s + l.porDia[f], 0) / fs.length;
    const a = suma(fechas.slice(0, mitad));
    const b = suma(fechas.slice(mitad));
    if (b > a * 1.25) tarjetas.push({ tipo: "acelero", cifra: `×${coma(b / a)}`, titulo: "Más rápido al final", detalle: "El libro te fue atrapando" });
    else if (a > b * 1.25) tarjetas.push({ tipo: "freno", cifra: `×${coma(a / b)}`, titulo: "Más rápido al inicio", detalle: "Arrancaste con todo" });
  }
  tarjetas.push({ tipo: "duracion", cifra: String(dias), titulo: dias === 1 ? "Día para terminarlo" : "Días para terminarlo" });
  return { dias, tarjetas: tarjetas.slice(0, 4), pocasResenas: resenas.length < 2 };
}

/** Ajusta lo leído hoy con la diferencia de páginas (nunca baja de 0) */
function conRegistro(l: Libro, leidas: number[], hoy: string): Libro {
  const dif = leidas.length - l.leidas.length;
  const porDia = { ...l.porDia };
  const n = (porDia[hoy] ?? 0) + dif;
  if (n > 0) porDia[hoy] = n;
  else delete porDia[hoy];
  return { ...l, leidas, porDia };
}

/** Desmarca un capítulo mal marcado: quita sus páginas y las de los capítulos siguientes (y sus reseñas) */
export function desmarcarDesde(l: Libro, numero: number, hoy: string): Libro {
  const inicio = l.capitulos[numero - 1];
  if (!inicio) return l;
  const resenasCap: Record<string, Resena> = {};
  for (const [k, v] of Object.entries(l.resenasCap)) if (Number(k) < numero) resenasCap[k] = v;
  return { ...conRegistro(l, l.leidas.filter((p) => p < inicio), hoy), resenasCap };
}

/** Tacha o destacha una página */
export function alternarPagina(l: Libro, pagina: number, hoy: string): Libro {
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > l.paginas) return l;
  const set = new Set(l.leidas);
  if (set.has(pagina)) set.delete(pagina);
  else set.add(pagina);
  return conRegistro(l, [...set].sort((a, b) => a - b), hoy);
}

/** «Leí hasta la página N»: tacha de la 1 a la N (las siguientes quedan como estaban) */
export function leerHasta(l: Libro, pagina: number, hoy: string): Libro {
  const n = Math.min(l.paginas, Math.max(0, Math.round(pagina)));
  if (!n) return l;
  const set = new Set(l.leidas);
  for (let i = 1; i <= n; i++) set.add(i);
  return conRegistro(l, [...set].sort((a, b) => a - b), hoy);
}

export interface Progreso {
  leidas: number;
  faltan: number;
  porcentaje: number;
  /** Primera página sin tachar (para seguir), null si ya terminó */
  siguiente: number | null;
  /** Páginas por día, contando desde el primer día que leyó hasta hoy */
  ritmo: number;
  /** Fecha estimada para terminar a ese ritmo (null sin ritmo o terminado) */
  terminaria: string | null;
  hoy: number;
}

export function progreso(l: Libro, hoy: string): Progreso {
  const leidas = l.leidas.length;
  const faltan = l.paginas - leidas;
  const set = new Set(l.leidas);
  let siguiente: number | null = null;
  for (let i = 1; i <= l.paginas; i++)
    if (!set.has(i)) {
      siguiente = i;
      break;
    }
  const dias = Object.keys(l.porDia).sort();
  let ritmo = 0;
  if (dias.length) {
    const desde = dias[0];
    const transcurridos = Math.max(1, Math.round((parseISO(hoy).getTime() - parseISO(desde).getTime()) / 86400000) + 1);
    const total = Object.values(l.porDia).reduce((s, n) => s + n, 0);
    ritmo = Math.max(0, total / transcurridos);
  }
  const terminaria = faltan > 0 && ritmo > 0 ? addDays(hoy, Math.ceil(faltan / ritmo)) : null;
  return { leidas, faltan, porcentaje: l.paginas ? Math.round((leidas / l.paginas) * 100) : 0, siguiente, ritmo, terminaria, hoy: l.porDia[hoy] ?? 0 };
}

/* ── Acciones sobre el almacén ── */

export const empezarLibro = (l: Libro) => almacenLectura.cambiar((d) => datos([l, ...d.leyendo], d.leidos));
/** Guarda los cambios de un libro que se está leyendo */
export const guardarLibro = (l: Libro) => almacenLectura.cambiar((d) => datos(d.leyendo.map((x) => (x.id === l.id ? l : x)), d.leidos));
export const editarLibro = (id: string, cambios: { titulo?: string; autor?: string; paginas?: number; portada?: string | null }) =>
  almacenLectura.cambiar((d) => datos(d.leyendo.map((x) => (x.id === id ? (limpiarLibro({ ...x, ...cambios }) ?? x) : x)), d.leidos));
/** Pasa el libro a «Libros leídos» (con su reseña, si la escribió) */
export const terminarLibro = (id: string, hoy: string, resena: Resena | null = null) =>
  almacenLectura.cambiar((d) => {
    const l = d.leyendo.find((x) => x.id === id);
    if (!l) return d;
    return datos(
      d.leyendo.filter((x) => x.id !== id),
      [{ ...l, fin: hoy, resena: limpiarResena(resena) ?? l.resena }, ...d.leidos],
    );
  });
/** Deja el libro sin terminar (no pasa a leídos) */
export const dejarLibro = (id: string) => almacenLectura.cambiar((d) => datos(d.leyendo.filter((x) => x.id !== id), d.leidos));
/** Cambia la reseña de un libro ya leído */
export const resenarLeido = (id: string, resena: Resena | null) =>
  almacenLectura.cambiar((d) => datos(d.leyendo, d.leidos.map((x) => (x.id === id ? { ...x, resena: limpiarResena(resena) } : x))));

/* ── Sincronización entre dispositivos ── */

/** Junta el mismo libro de dos dispositivos: suma las páginas tachadas y conserva lo anotado en ambos */
function juntarLibro(a: Libro, b: Libro): Libro {
  const leidas = [...new Set([...a.leidas, ...b.leidas])].sort((x, y) => x - y);
  const porDia: Record<string, number> = { ...b.porDia };
  for (const [f, n] of Object.entries(a.porDia)) porDia[f] = Math.max(porDia[f] ?? 0, n);
  return {
    ...a,
    leidas,
    porDia,
    portada: a.portada ?? b.portada,
    capitulos: a.capitulos.length ? a.capitulos : b.capitulos,
    resenasCap: { ...b.resenasCap, ...a.resenasCap },
    resena: a.resena ?? b.resena,
  };
}

/** Junta dos versiones: los libros que se leen se unen por id (el mismo libro suma páginas); los leídos también */
export function fusionarLectura(local: DatosLectura, remoto: DatosLectura): DatosLectura {
  const a = migrarLectura(local as unknown as Record<string, unknown>);
  const b = migrarLectura(remoto as unknown as Record<string, unknown>);
  const leidos = new Map<string, Libro>();
  for (const l of [...b.leidos, ...a.leidos]) leidos.set(l.id, l);
  const porId = new Map<string, Libro>();
  for (const l of b.leyendo) porId.set(l.id, l);
  const leyendo: Libro[] = [];
  for (const l of a.leyendo) {
    const otro = porId.get(l.id);
    leyendo.push(otro ? juntarLibro(l, otro) : l);
    porId.delete(l.id);
  }
  leyendo.push(...porId.values());
  // Si en un dispositivo ya se terminó, no vuelve a aparecer como «leyendo»
  return datos(leyendo, [...leidos.values()].sort((x, y) => (y.fin ?? "").localeCompare(x.fin ?? "")));
}
