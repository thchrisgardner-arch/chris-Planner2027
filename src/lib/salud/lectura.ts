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
}

export interface DatosLectura {
  version: 1;
  actual: Libro | null;
  leidos: Libro[];
}

export const MAX_PAGINAS = 3000;
const vacio = (): DatosLectura => ({ version: 1, actual: null, leidos: [] });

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
  };
}

export function migrarLectura(c: Record<string, unknown>): DatosLectura {
  return {
    version: 1,
    actual: limpiarLibro(c.actual),
    leidos: Array.isArray(c.leidos) ? (c.leidos as unknown[]).map(limpiarLibro).filter((l): l is Libro => !!l) : [],
  };
}

export const almacenLectura = crearAlmacen<DatosLectura>("lifeos:lectura", vacio, migrarLectura);

/** Hábito que cuenta como «leer» */
const PALABRAS = /\bleer|lectura|libro|leyendo/i;
export const habitoDeLectura = (habits: Habit[]) => habits.find((h) => PALABRAS.test(h.name)) ?? null;

export function nuevoLibro(titulo: string, autor: string, paginas: number, hoy: string, id = `libro-${Date.now().toString(36)}`): Libro | null {
  return limpiarLibro({ id, titulo, autor, paginas, leidas: [], porDia: {}, inicio: hoy, fin: null });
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

export const empezarLibro = (l: Libro) => almacenLectura.cambiar((d) => ({ ...d, actual: l }));
export const guardarLibro = (l: Libro) => almacenLectura.cambiar((d) => ({ ...d, actual: l }));
export const editarLibro = (cambios: { titulo?: string; autor?: string; paginas?: number }) =>
  almacenLectura.cambiar((d) => (d.actual ? { ...d, actual: limpiarLibro({ ...d.actual, ...cambios }) ?? d.actual } : d));
/** Pasa el libro actual a «Libros leídos» */
export const terminarLibro = (hoy: string) =>
  almacenLectura.cambiar((d) => (d.actual ? { ...d, actual: null, leidos: [{ ...d.actual, fin: hoy }, ...d.leidos] } : d));
/** Deja el libro sin terminar (no pasa a leídos) */
export const dejarLibro = () => almacenLectura.cambiar((d) => ({ ...d, actual: null }));

/* ── Sincronización entre dispositivos ── */

/** Junta dos versiones: el mismo libro suma las páginas tachadas en ambos; los leídos se unen por id */
export function fusionarLectura(local: DatosLectura, remoto: DatosLectura): DatosLectura {
  const a = migrarLectura(local as unknown as Record<string, unknown>);
  const b = migrarLectura(remoto as unknown as Record<string, unknown>);
  const leidos = new Map<string, Libro>();
  for (const l of [...b.leidos, ...a.leidos]) leidos.set(l.id, l);
  let actual = a.actual;
  if (a.actual && b.actual && a.actual.id === b.actual.id) {
    const leidas = [...new Set([...a.actual.leidas, ...b.actual.leidas])].sort((x, y) => x - y);
    const porDia: Record<string, number> = { ...b.actual.porDia };
    for (const [f, n] of Object.entries(a.actual.porDia)) porDia[f] = Math.max(porDia[f] ?? 0, n);
    actual = { ...a.actual, leidas, porDia };
  } else if (!a.actual && b.actual && !leidos.has(b.actual.id)) {
    actual = b.actual;
  }
  // Si en un dispositivo ya se terminó, no vuelve a aparecer como actual
  if (actual && leidos.has(actual.id)) actual = null;
  return { version: 1, actual, leidos: [...leidos.values()].sort((x, y) => (y.fin ?? "").localeCompare(x.fin ?? "")) };
}
