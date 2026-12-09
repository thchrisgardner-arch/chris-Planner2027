/**
 * «Mi rutina»: la rutina que la persona arma a mano (por ejemplo, la que ya tiene en su gimnasio), aparte
 * de la recomendada. Se guarda en el dispositivo y, cuando está activa, reemplaza a la recomendada en
 * Entrenamiento (con el mismo formato DiaRutina, así la semana, los pesos y los rangos siguen igual).
 * Lógica pura + almacén local; sin React.
 */
import { crearAlmacen } from "@/lib/almacenLocal";
import { GRUPO_DE, type DiaRutina, type Ejercicio, type Grupo } from "./entrenamiento";

export interface DiaPropio {
  /** Nombre del día («Pierna», «Push»…); vacío = descanso si no tiene ejercicios */
  titulo: string;
  ejercicios: Ejercicio[];
}

export interface DatosMiRutina {
  version: 1;
  /** true = Entrenamiento muestra «Mi rutina»; false = la recomendada */
  activa: boolean;
  /** Lunes (0) a domingo (6); null = todavía no la ha armado */
  dias: DiaPropio[] | null;
  /** Músculo de los ejercicios escritos a mano (los del catálogo ya lo traen) */
  musculos: Record<string, Grupo>;
}

const vacio = (): DatosMiRutina => ({ version: 1, activa: false, dias: null, musculos: {} });

const GRUPOS_VALIDOS: Grupo[] = ["pecho", "espalda", "hombro", "brazos", "pierna", "core"];

function limpiarEjercicio(e: unknown): Ejercicio | null {
  if (!e || typeof e !== "object") return null;
  const x = e as Record<string, unknown>;
  const nombre = typeof x.nombre === "string" ? x.nombre.trim() : "";
  if (!nombre) return null;
  const series = Number(x.series);
  return { nombre, series: Number.isFinite(series) && series > 0 ? Math.min(20, Math.round(series)) : 3, reps: typeof x.reps === "string" && x.reps.trim() ? x.reps.trim() : "10" };
}

export function migrarMiRutina(c: Record<string, unknown>): DatosMiRutina {
  const base = vacio();
  let dias: DiaPropio[] | null = null;
  if (Array.isArray(c.dias)) {
    dias = Array.from({ length: 7 }, (_, i) => {
      const d = (c.dias as unknown[])[i] as Record<string, unknown> | undefined;
      return {
        titulo: typeof d?.titulo === "string" ? d.titulo : "",
        ejercicios: Array.isArray(d?.ejercicios) ? (d.ejercicios as unknown[]).map(limpiarEjercicio).filter((e): e is Ejercicio => !!e) : [],
      };
    });
  }
  const musculos: Record<string, Grupo> = {};
  if (c.musculos && typeof c.musculos === "object")
    for (const [k, v] of Object.entries(c.musculos as Record<string, unknown>)) if (GRUPOS_VALIDOS.includes(v as Grupo)) musculos[k] = v as Grupo;
  return { ...base, activa: c.activa === true && !!dias, dias, musculos };
}

export const almacenMiRutina = crearAlmacen<DatosMiRutina>("lifeos:mi-rutina", vacio, migrarMiRutina);

/** Músculo de un ejercicio: el del catálogo o el que eligió la persona al escribirlo */
export const grupoDe = (nombre: string, datos: DatosMiRutina = almacenMiRutina.leer()): Grupo | undefined => GRUPO_DE[nombre] ?? datos.musculos[nombre];

/** Copia la rutina recomendada como punto de partida */
export const copiarRecomendada = (semana: DiaRutina[]): DiaPropio[] =>
  Array.from({ length: 7 }, (_, i) => {
    const d = semana.find((x) => x.dia === i);
    return d && d.entrena ? { titulo: d.titulo, ejercicios: d.ejercicios.map((e) => ({ ...e })) } : { titulo: "", ejercicios: [] };
  });

export const rutinaVacia = (): DiaPropio[] => Array.from({ length: 7 }, () => ({ titulo: "", ejercicios: [] }));

const NOMBRE_GRUPO: Record<Grupo, string> = { pecho: "Pecho", espalda: "Espalda", hombro: "Hombro", brazos: "Brazos", pierna: "Pierna", core: "Core" };

/** Convierte «Mi rutina» al formato de la recomendada para pintarla igual */
export function aDiasRutina(dias: DiaPropio[], musculos: Record<string, Grupo> = {}): DiaRutina[] {
  return dias.map((d, i) => {
    const entrena = d.ejercicios.length > 0;
    const grupos = [...new Set(d.ejercicios.map((e) => GRUPO_DE[e.nombre] ?? musculos[e.nombre]).filter((g): g is Grupo => !!g))];
    const series = d.ejercicios.reduce((s, e) => s + e.series, 0);
    return {
      dia: i,
      entrena,
      titulo: d.titulo.trim() || (entrena ? "Entrenamiento" : "Descanso"),
      enfoque: entrena ? (grupos.length ? grupos.map((g) => NOMBRE_GRUPO[g]).join(" · ") : `${d.ejercicios.length} ejercicios`) : "Día libre",
      ejercicios: d.ejercicios,
      extra: null,
      // ~2,5 min por serie (con descanso) + 10 de calentamiento
      minutos: entrena ? Math.round((series * 2.5 + 10) / 5) * 5 : 0,
    };
  });
}

/* ── Ediciones (puras: devuelven una copia) ── */

const copia = (dias: DiaPropio[]) => dias.map((d) => ({ ...d, ejercicios: [...d.ejercicios] }));

/** Mueve un ejercicio dentro del mismo día (de la posición `de` a la posición `a`) */
export function mover(dias: DiaPropio[], dia: number, de: number, a: number): DiaPropio[] {
  const r = copia(dias);
  const lista = r[dia].ejercicios;
  if (de < 0 || de >= lista.length || a < 0 || a >= lista.length || de === a) return dias;
  const [e] = lista.splice(de, 1);
  lista.splice(a, 0, e);
  return r;
}

/** Pasa un ejercicio a otro día (queda al final) */
export function pasarADia(dias: DiaPropio[], dia: number, idx: number, destino: number): DiaPropio[] {
  if (dia === destino || !dias[dia]?.ejercicios[idx] || !dias[destino]) return dias;
  const r = copia(dias);
  const [e] = r[dia].ejercicios.splice(idx, 1);
  r[destino].ejercicios.push(e);
  return r;
}

export function agregar(dias: DiaPropio[], dia: number, e: Ejercicio): DiaPropio[] {
  const limpio = limpiarEjercicio(e);
  if (!limpio || !dias[dia]) return dias;
  const r = copia(dias);
  r[dia].ejercicios.push(limpio);
  return r;
}

export function quitar(dias: DiaPropio[], dia: number, idx: number): DiaPropio[] {
  if (!dias[dia]?.ejercicios[idx]) return dias;
  const r = copia(dias);
  r[dia].ejercicios.splice(idx, 1);
  return r;
}

export function editar(dias: DiaPropio[], dia: number, idx: number, cambios: Partial<Ejercicio>): DiaPropio[] {
  const actual = dias[dia]?.ejercicios[idx];
  if (!actual) return dias;
  const limpio = limpiarEjercicio({ ...actual, ...cambios });
  if (!limpio) return dias;
  const r = copia(dias);
  r[dia].ejercicios[idx] = limpio;
  return r;
}

export function renombrarDia(dias: DiaPropio[], dia: number, titulo: string): DiaPropio[] {
  if (!dias[dia]) return dias;
  const r = copia(dias);
  r[dia] = { ...r[dia], titulo: titulo.slice(0, 40) };
  return r;
}

/* ── Acciones sobre el almacén ── */

export const guardarDias = (dias: DiaPropio[]) => almacenMiRutina.cambiar((d) => ({ ...d, dias }));
export const activar = (activa: boolean) => almacenMiRutina.cambiar((d) => ({ ...d, activa: activa && !!d.dias }));
export const recordarMusculo = (nombre: string, grupo: Grupo) =>
  GRUPO_DE[nombre] ? undefined : almacenMiRutina.cambiar((d) => ({ ...d, musculos: { ...d.musculos, [nombre]: grupo } }));
