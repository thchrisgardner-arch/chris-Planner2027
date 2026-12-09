/**
 * Rangos por músculo (estilo videojuego): Hierro → Bronce → Plata → Oro → Platino → Diamante → Leyenda,
 * con divisiones III, II y I. Funciones puras sobre las cargas anotadas (`lifeos:entrenos` v3).
 *
 * El puntaje está pensado para que más adelante se pueda comparar con amigos sin injusticias: los kilos
 * de máquina no son iguales entre gimnasios, así que cuenta sobre todo el progreso propio.
 *  - Progreso: cuánto subió tu mejor marca en cada ejercicio frente a tus primeras 2 semanas (en %).
 *  - Constancia: semanas distintas en que entrenaste ese grupo.
 *  - Fuerza relativa (poco peso): mejor marca ÷ tu peso corporal, solo en ejercicios comparables
 *    (mancuernas, Smith y peso corporal), nunca en máquinas de placas.
 * Los tres solo crecen con el tiempo, así que el rango nunca baja (como el nivel).
 */
import type { Carga } from "./entrenos";
import { type Grupo } from "./entrenamiento";
import { grupoDe } from "./miRutina";
import { addDays, parseISO, startOfWeek } from "../../utils/dates";

export const GRUPOS: { id: Grupo; nombre: string }[] = [
  { id: "pecho", nombre: "Pecho" },
  { id: "espalda", nombre: "Espalda" },
  { id: "hombro", nombre: "Hombro" },
  { id: "brazos", nombre: "Brazos" },
  { id: "pierna", nombre: "Pierna" },
  { id: "core", nombre: "Abdomen" },
];

/* ═════ Marca de un ejercicio ═════ */

/** Ejercicios que se miden en segundos (no en repeticiones) */
const POR_TIEMPO = new Set(["Plancha"]);
/** Ejercicios con el propio cuerpo: fracción del peso corporal que se mueve (+ el peso extra que se agregue) */
const PESO_CORPORAL: Record<string, number> = {
  Flexiones: 0.64,
  "Flexiones con pausa": 0.64,
  "Flexiones inclinadas en silla": 0.45,
  "Flexiones pica (pike)": 0.5,
  Superman: 0.3,
  "Remo invertido bajo una mesa": 0.55,
  "Y-T-W en el piso": 0.15,
  "Fondos en silla": 0.55,
  Sentadilla: 0.7,
  Zancadas: 0.7,
  "Puente de glúteo": 0.5,
  "Sentadilla búlgara en silla": 0.75,
  "Elevación de talones": 1,
  "Peso muerto a una pierna": 0.4,
  "Crunch bicicleta": 0.3,
  "Dead bug": 0.25,
  "Hiperextensiones en banco romano": 0.5,
};
/** Comparables entre personas: peso libre, Smith y peso corporal (no las máquinas de placas) */
const COMPARABLES = new Set([
  "Press inclinado en máquina Smith",
  "Sentadilla en máquina Smith",
  "Elevaciones laterales con mancuernas",
  "Remo con mochila",
  "Curl con mochila",
  "Elevaciones laterales con botellas",
  ...Object.keys(PESO_CORPORAL),
]);
export const PESO_POR_DEFECTO = 70;

export const esPorTiempo = (ejercicio: string) => POR_TIEMPO.has(ejercicio);
export const esPesoCorporal = (ejercicio: string) => ejercicio in PESO_CORPORAL;

/**
 * Marca de una serie: 1RM estimado (fórmula de Epley, kg × (1 + reps/30)); con el propio cuerpo, la
 * fracción del peso corporal + el extra; en la plancha, los segundos.
 */
export function marca(ejercicio: string, c: Carga, pesoCorporal = PESO_POR_DEFECTO): number {
  if (POR_TIEMPO.has(ejercicio)) return c.reps;
  const carga = ejercicio in PESO_CORPORAL ? PESO_CORPORAL[ejercicio] * pesoCorporal + c.kg : c.kg;
  return carga * (1 + c.reps / 30);
}

/* ═════ Rangos ═════ */

export type Liga = "hierro" | "bronce" | "plata" | "oro" | "platino" | "diamante" | "leyenda";
/** Colores dentro de la paleta de Poku Poku: color (luz del trofeo) y sombra (lado oscuro / barras) */
export const LIGAS: { id: Liga; nombre: string; desde: number; color: string; sombra: string; tinta: string }[] = [
  { id: "hierro", nombre: "Hierro", desde: 0, color: "#8a8a8a", sombra: "#2a2a2a", tinta: "#0a0a0a" },
  { id: "bronce", nombre: "Bronce", desde: 400, color: "#ffbe3d", sombra: "#f0960f", tinta: "#0a0a0a" },
  { id: "plata", nombre: "Plata", desde: 900, color: "#e6e6e6", sombra: "#a8a8a8", tinta: "#0a0a0a" },
  { id: "oro", nombre: "Oro", desde: 1600, color: "#ffd84d", sombra: "#e8b820", tinta: "#0a0a0a" },
  { id: "platino", nombre: "Platino", desde: 2500, color: "#fbf8ec", sombra: "#cfc2a6", tinta: "#0a0a0a" },
  { id: "diamante", nombre: "Diamante", desde: 3600, color: "#cff5cf", sombra: "#5ce65c", tinta: "#0a0a0a" },
  { id: "leyenda", nombre: "Leyenda", desde: 5000, color: "#5ce65c", sombra: "#3fc43f", tinta: "#0a0a0a" },
];
const DIVISIONES = ["III", "II", "I"];

export interface Rango {
  liga: (typeof LIGAS)[number];
  /** 3 = III (entrada), 2 = II, 1 = I; Leyenda no tiene divisiones (0) */
  division: number;
  /** «Oro II» · «Leyenda» */
  nombre: string;
  /** Clave estable («oro-2») para recordar qué rango ya se celebró */
  clave: string;
  /** Orden total (para comparar si subió) */
  orden: number;
  /** Avance dentro del escalón actual (0–1) y lo que falta para el siguiente */
  avance: number;
  faltan: number | null;
}

export function rangoDe(puntaje: number): Rango {
  const p = Math.max(0, puntaje);
  let i = LIGAS.length - 1;
  while (i > 0 && p < LIGAS[i].desde) i--;
  const liga = LIGAS[i];
  if (liga.id === "leyenda") return { liga, division: 0, nombre: liga.nombre, clave: "leyenda", orden: i * 3, avance: 1, faltan: null };
  const ancho = (LIGAS[i + 1].desde - liga.desde) / 3;
  const paso = Math.min(2, Math.floor((p - liga.desde) / ancho));
  const division = 3 - paso;
  const inicio = liga.desde + paso * ancho;
  return {
    liga,
    division,
    nombre: `${liga.nombre} ${DIVISIONES[paso]}`,
    clave: `${liga.id}-${division}`,
    orden: i * 3 + paso,
    avance: (p - inicio) / ancho,
    faltan: Math.ceil(inicio + ancho - p),
  };
}

/* ═════ Puntaje ═════ */

export type Cargas = Record<string, Record<string, Carga>>;

export interface PuntajeGrupo {
  grupo: Grupo;
  puntaje: number;
  progreso: number;
  constancia: number;
  relativa: number;
  /** Semanas distintas con este grupo */
  semanas: number;
  /** Último día que se entrenó (null si nunca) */
  ultimo: string | null;
  /** Mejora media de las marcas frente al inicio (0,25 = +25 %) */
  mejora: number;
}

const PUNTOS_SEMANA = 60;
const PUNTOS_MEJORA = 1000; // +100 % = 1000
const PUNTOS_RELATIVA = 150; // 1 × tu peso corporal = 150
const TOPE_MEJORA = 2;
const TOPE_RELATIVA = 2;
const DIAS_BASE = 14;

/** Puntaje de cada grupo con las cargas hasta `hasta` (incluida) */
export function puntajes(cargas: Cargas, pesoCorporal: number | null, hasta: string): Record<Grupo, PuntajeGrupo> {
  const pc = pesoCorporal && pesoCorporal > 20 ? pesoCorporal : PESO_POR_DEFECTO;
  const fechas = Object.keys(cargas)
    .filter((f) => f <= hasta)
    .sort();
  // Por ejercicio: fechas y marcas
  const porEjercicio = new Map<string, { fecha: string; m: number }[]>();
  for (const f of fechas)
    for (const [ej, c] of Object.entries(cargas[f])) {
      if (!grupoDe(ej)) continue;
      const lista = porEjercicio.get(ej) ?? [];
      lista.push({ fecha: f, m: marca(ej, c, pc) });
      porEjercicio.set(ej, lista);
    }
  const res = {} as Record<Grupo, PuntajeGrupo>;
  for (const { id } of GRUPOS) {
    const ejercicios = [...porEjercicio.entries()].filter(([ej]) => grupoDe(ej) === id);
    const semanas = new Set(ejercicios.flatMap(([, l]) => l.map((x) => startOfWeek(x.fecha))));
    const ultimo = ejercicios.flatMap(([, l]) => l.map((x) => x.fecha)).sort().pop() ?? null;
    // Progreso: mejor marca frente a la mejor de las 2 primeras semanas del ejercicio
    const mejoras: number[] = [];
    let relativa = 0;
    for (const [ej, l] of ejercicios) {
      const limite = addDays(l[0].fecha, DIAS_BASE - 1);
      const base = Math.max(...l.filter((x) => x.fecha <= limite).map((x) => x.m));
      const mejor = Math.max(...l.map((x) => x.m));
      if (l.some((x) => x.fecha > limite) && base > 0) mejoras.push(Math.min(TOPE_MEJORA, Math.max(0, mejor / base - 1)));
      if (COMPARABLES.has(ej) && !POR_TIEMPO.has(ej)) relativa = Math.max(relativa, Math.min(TOPE_RELATIVA, mejor / pc));
    }
    const mejora = mejoras.length ? mejoras.reduce((s, x) => s + x, 0) / mejoras.length : 0;
    const progreso = Math.round(mejora * PUNTOS_MEJORA);
    const constancia = semanas.size * PUNTOS_SEMANA;
    const rel = Math.round(relativa * PUNTOS_RELATIVA);
    res[id] = { grupo: id, puntaje: progreso + constancia + rel, progreso, constancia, relativa: rel, semanas: semanas.size, ultimo, mejora };
  }
  return res;
}

/** Puntaje general: el promedio de los 6 grupos (premia entrenar todo el cuerpo) */
export const puntajeGeneral = (p: Record<Grupo, PuntajeGrupo>) => Math.round(GRUPOS.reduce((s, g) => s + p[g.id].puntaje, 0) / GRUPOS.length);

/** Cuánto subió cada grupo (y el general) desde el final de la semana pasada */
export function subidaSemana(cargas: Cargas, pesoCorporal: number | null, hoy: string) {
  const antes = puntajes(cargas, pesoCorporal, addDays(startOfWeek(hoy), -1));
  const ahora = puntajes(cargas, pesoCorporal, hoy);
  const porGrupo = Object.fromEntries(GRUPOS.map((g) => [g.id, ahora[g.id].puntaje - antes[g.id].puntaje])) as Record<Grupo, number>;
  return { porGrupo, general: puntajeGeneral(ahora) - puntajeGeneral(antes) };
}

/** Grupos que llevan 3 semanas o más sin entrenarse (habiéndose entrenado antes) */
export function gruposOlvidados(p: Record<Grupo, PuntajeGrupo>, hoy: string): Grupo[] {
  return GRUPOS.filter((g) => {
    const u = p[g.id].ultimo;
    return u !== null && (parseISO(hoy).getTime() - parseISO(u).getTime()) / 864e5 >= 21;
  }).map((g) => g.id);
}

/** Rangos que subieron desde la última vez que se celebraron */
export function subidasNuevas(p: Record<Grupo, PuntajeGrupo>, vistos: Record<string, string>): { id: Grupo | "general"; nombre: string; rango: Rango }[] {
  const orden = (clave?: string) => {
    if (!clave) return -1;
    const [liga, div] = clave.split("-");
    const i = LIGAS.findIndex((l) => l.id === liga);
    return liga === "leyenda" ? i * 3 : i * 3 + (3 - Number(div));
  };
  const lista: { id: Grupo | "general"; nombre: string; rango: Rango }[] = [];
  for (const g of GRUPOS) {
    const r = rangoDe(p[g.id].puntaje);
    if (r.orden > orden(vistos[g.id])) lista.push({ id: g.id, nombre: g.nombre, rango: r });
  }
  const general = rangoDe(puntajeGeneral(p));
  if (general.orden > orden(vistos.general)) lista.push({ id: "general", nombre: "General", rango: general });
  return lista;
}

/**
 * Lo ÚNICO que se compartirá con amigos (fase 2): rango, puntaje y apodo. Nunca kilos, peso corporal
 * ni ningún otro dato. La prueba de este archivo vigila que no se cuele nada más.
 */
export interface ResumenCompartible {
  apodo: string;
  puntaje: number;
  rango: string;
  rangos: Record<Grupo, string>;
}
export function resumenCompartible(p: Record<Grupo, PuntajeGrupo>, apodo: string): ResumenCompartible {
  return {
    apodo: apodo.trim().slice(0, 30),
    puntaje: puntajeGeneral(p),
    rango: rangoDe(puntajeGeneral(p)).nombre,
    rangos: Object.fromEntries(GRUPOS.map((g) => [g.id, rangoDe(p[g.id].puntaje).nombre])) as Record<Grupo, string>,
  };
}
