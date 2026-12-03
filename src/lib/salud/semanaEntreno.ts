/**
 * Semana de entrenamiento: estado de cada día (fui, no fui, pausa, sin marcar o descanso), el resumen
 * («4 de 6 · 67 %»), la racha de semanas completas y el balance de las últimas semanas.
 * Funciones puras sobre el hábito «Entrenar» (habit_logs = «Fui») y sus marcas (`lib/salud/entrenos`).
 *
 * Reglas:
 *  - Meta de la semana = días de rutina − días en pausa (en «X veces por semana»: X − pausas).
 *  - Los días extra (entrenar un día de descanso) suman al numerador; el % no pasa de 100.
 *  - «No fui» cuenta como día perdido. «Pausa» no cuenta ni a favor ni en contra y no rompe la racha;
 *    una semana toda en pausa tampoco la rompe.
 *  - Solo da XP lo que se marca sobre los últimos 7 días (ver `daXp`).
 */
import type { Habit, HabitLog } from "../../types/db";
import { addDays, parseISO, startOfWeek } from "../../utils/dates";
import { esFlexible } from "../../modules/habits/selectors";
import type { EstadoEntreno, MarcasHabito, MotivoEntreno } from "./entrenos";

const NOMBRES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const PLURALES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"];
export const DIAS_LARGOS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const SIN_MARCAS: MarcasHabito = {};

export interface DiaSemana {
  fecha: string;
  /** 0 = lunes … 6 = domingo */
  dia: number;
  planeado: boolean;
  /** «Fui» (está en habit_logs) */
  hecho: boolean;
  /** null = sin marcar */
  estado: EstadoEntreno | null;
  motivo?: MotivoEntreno;
  futuro: boolean;
  hoy: boolean;
}

export function diasDeSemana(habit: Habit, logs: HabitLog[], lunes: string, hoy: string, marcas: MarcasHabito = SIN_MARCAS): DiaSemana[] {
  const hechos = new Set(logs.filter((l) => l.habit_id === habit.id).map((l) => l.date));
  // En «X veces por semana» no hay días planeados: los días sugeridos se muestran igual
  return Array.from({ length: 7 }, (_, dia) => {
    const fecha = addDays(lunes, dia);
    const hecho = hechos.has(fecha);
    const marca = hecho ? undefined : marcas[fecha];
    return {
      fecha,
      dia,
      planeado: habit.days.includes(dia),
      hecho,
      estado: hecho ? "fui" : (marca?.estado ?? null),
      ...(marca?.motivo ? { motivo: marca.motivo } : {}),
      futuro: fecha > hoy,
      hoy: fecha === hoy,
    };
  });
}

/* ═════ Cuentas de la semana ═════ */
export interface ConteoSemana {
  /** Días que fue (incluidos los extra) */
  hechos: number;
  /** Días de rutina − pausas */
  meta: number;
  /** Lo que se muestra antes de «de»: no pasa de la meta */
  mostrados: number;
  /** Lo que pasa de la meta */
  extra: number;
  /** 0–100; null si la semana quedó toda en pausa */
  pct: number | null;
  pausas: number;
}

export function conteoSemana(habit: Habit, dias: DiaSemana[]): ConteoSemana {
  const hechos = dias.filter((d) => d.hecho).length;
  const flexible = esFlexible(habit);
  // En días fijos solo restan las pausas de los días de rutina; en «X veces» cualquier pausa
  const pausas = dias.filter((d) => d.estado === "pausa" && (flexible || d.planeado)).length;
  const base = flexible ? habit.weekly_target! : dias.filter((d) => d.planeado).length;
  const meta = Math.max(0, base - pausas);
  return {
    hechos,
    meta,
    mostrados: Math.min(hechos, meta),
    extra: Math.max(0, hechos - meta),
    pct: meta > 0 ? Math.min(100, Math.round((hechos / meta) * 100)) : null,
    pausas,
  };
}

const listaY = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : (xs[0] ?? ""));

/**
 * «4 de 6 · 67 %» · «6 de 6 + 1 extra · 100 %» · «Semana en pausa». En la semana en curso dice
 * también lo que falta: «2 de 3 · 67 % · te falta el viernes».
 */
export function resumenSemana(habit: Habit, dias: DiaSemana[], hoy: string): string {
  const c = conteoSemana(habit, dias);
  if (c.pct === null) return c.hechos ? `Semana en pausa · ${c.hechos} ${c.hechos === 1 ? "entreno extra" : "entrenos extra"}` : "Semana en pausa";
  const base = `${c.mostrados} de ${c.meta}${c.extra ? ` + ${c.extra} extra` : ""} · ${c.pct} %`;
  const actual = dias.some((d) => d.hoy) || dias[0].fecha === startOfWeek(hoy);
  if (!actual || c.hechos >= c.meta) return base;
  if (esFlexible(habit)) {
    const quedan = dias.filter((d) => d.futuro || (d.hoy && !d.hecho)).length;
    const faltan = c.meta - c.hechos;
    return quedan ? `${base} · ${faltan === 1 ? "te falta 1 más" : `te faltan ${faltan} más`}` : base;
  }
  const pendientes = dias.filter((d) => d.planeado && d.estado === null && (d.futuro || d.hoy)).map((d) => `el ${NOMBRES[d.dia]}`);
  return pendientes.length ? `${base} · ${pendientes.length === 1 ? "te falta" : "te faltan"} ${listaY(pendientes)}` : base;
}

/**
 * Semana cumplida: tantos entrenamientos como la meta (días de rutina − pausas; un día extra cuenta
 * igual). Da el bono de XP de la semana. Una semana toda en pausa no está cumplida (ni rota).
 */
export function semanaCompleta(habit: Habit, dias: DiaSemana[]): boolean {
  const c = conteoSemana(habit, dias);
  return c.meta > 0 && c.hechos >= c.meta;
}

/** Hitos de la racha de semanas completas (logros de Brote) */
export const HITOS_SEMANAS_GYM = [4, 8, 12] as const;

/**
 * Racha de semanas de entrenamiento completas seguidas.
 *  - actual: hasta la semana pasada (o incluida la actual si ya está completa). La semana en curso
 *    no rompe la racha mientras no termine; una semana toda en pausa tampoco (ni suma).
 *  - mejor: la racha más larga desde la primera semana con un registro.
 */
export function rachaSemanasEntreno(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS): { actual: number; mejor: number } {
  const propios = logs.filter((l) => l.habit_id === habit.id);
  if (!propios.length) return { actual: 0, mejor: 0 };
  const semana = (lunes: string) => conteoSemana(habit, diasDeSemana(habit, propios, lunes, hoy, marcas));
  const completa = (c: ConteoSemana) => c.meta > 0 && c.hechos >= c.meta;
  const esta = startOfWeek(hoy);
  const primera = startOfWeek(propios.reduce((m, l) => (l.date < m ? l.date : m), propios[0].date));
  // actual
  let actual = 0;
  let lunes = completa(semana(esta)) ? esta : addDays(esta, -7);
  while (lunes >= primera) {
    const c = semana(lunes);
    if (c.pct === null) {
      lunes = addDays(lunes, -7); // en pausa: se salta
      continue;
    }
    if (!completa(c)) break;
    actual++;
    lunes = addDays(lunes, -7);
  }
  // mejor
  let mejor = 0;
  let seguidas = 0;
  for (let l = primera; l <= esta; l = addDays(l, 7)) {
    const c = semana(l);
    if (c.pct === null) continue;
    if (completa(c)) mejor = Math.max(mejor, ++seguidas);
    else if (l !== esta) seguidas = 0; // la semana en curso sin completar no corta
  }
  return { actual, mejor: Math.max(mejor, actual) };
}

/**
 * Semanas de entrenamiento completas en total (acumuladas, no tienen que ser seguidas). La semana en
 * curso cuenta solo cuando ya está completa. Es lo que hace crecer al personaje de entrenamiento.
 */
export function semanasCompletasTotales(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS): number {
  const propios = logs.filter((l) => l.habit_id === habit.id);
  if (!propios.length) return 0;
  const esta = startOfWeek(hoy);
  const primera = startOfWeek(propios.reduce((m, l) => (l.date < m ? l.date : m), propios[0].date));
  let total = 0;
  for (let l = primera; l <= esta; l = addDays(l, 7)) {
    const c = conteoSemana(habit, diasDeSemana(habit, propios, l, hoy, marcas));
    if (c.meta > 0 && c.hechos >= c.meta) total++;
  }
  return total;
}

/* ═════ Estado de un día ═════ */
export type EstadoDia = "fui" | "no_fui" | "pausa" | "pendiente" | "sin_marcar" | "proximo" | "descanso";

/**
 *  - fui / no_fui / pausa: lo que se marcó;
 *  - pendiente: hoy toca y aún no se marca;
 *  - sin_marcar: un día de rutina que ya pasó sin registro (no es «No fui»: puede ser un olvido);
 *  - proximo: un día de rutina que todavía no llega;
 *  - descanso: no está en la rutina.
 */
export function estadoDia(d: DiaSemana): EstadoDia {
  if (d.estado) return d.estado;
  if (!d.planeado) return "descanso";
  if (d.futuro) return "proximo";
  return d.hoy ? "pendiente" : "sin_marcar";
}

/** Días de rutina que ya pasaron sin marcar (el aviso «¿Los completamos?») */
export const diasSinMarcar = (dias: DiaSemana[]) => dias.filter((d) => d.planeado && d.estado === null && !d.futuro && !d.hoy);

/**
 * Qué se puede elegir en un día: los futuros solo admiten «Pausa» (un viaje planeado). Un día de
 * descanso solo admite «Fui» (cuenta como extra): «No fui» y «Pausa» no aplican a lo que no tocaba.
 */
export function opcionesDia(d: DiaSemana): { fui: boolean; noFui: boolean; pausa: boolean; quitar: boolean } {
  return { fui: !d.futuro, noFui: !d.futuro && d.planeado, pausa: d.planeado, quitar: d.estado !== null };
}

/** Marcar días de hace más de 7 días corrige el historial, pero no da XP */
export const DIAS_CON_XP = 7;
export const daXp = (fecha: string, hoy: string) => fecha >= addDays(hoy, -DIAS_CON_XP);

/**
 * Cómo reacciona la mascota a la semana de entrenamiento (solo la semana actual):
 *  - semana cumplida → celebra;
 *  - días de rutina que ya pasaron sin ir (ni pausa) → preocupada (1) o triste (2 o más), y dice si
 *    aún alcanza a cumplir la semana con los días que quedan;
 *  - si no, nada (no molesta cuando vas al día).
 */
export type ReaccionEntreno = { clave: "gymSemana" | "gymFalta" | "gymFaltas"; expresion: "celebrando" | "preocupado" | "triste"; datos: Record<string, string | number> };
export function reaccionEntreno(habit: Habit, dias: DiaSemana[]): ReaccionEntreno | null {
  if (semanaCompleta(habit, dias)) return { clave: "gymSemana", expresion: "celebrando", datos: { xp: XP_SEMANA_ENTRENO } };
  const { hechos, meta } = conteoSemana(habit, dias);
  if (meta === 0) return null;
  // Días que aún se pueden entrenar esta semana (hoy sin marcar y los que vienen, salvo pausas)
  const quedan = dias.filter((d) => d.estado !== "pausa" && (d.futuro || (d.hoy && !d.hecho))).length;
  if (esFlexible(habit)) {
    // Sin días fijos solo se «falta» cuando ya no alcanzan los días que quedan
    const faltan = meta - hechos;
    if (faltan > quedan) return { clave: "gymFaltas", expresion: "triste", datos: { n: faltan - quedan, alcanza: "no" } };
    return null;
  }
  const perdidos = dias.filter((d) => d.planeado && !d.hecho && d.estado !== "pausa" && !d.futuro && !d.hoy);
  if (!perdidos.length) return null;
  const alcanza = hechos + quedan >= meta ? "si" : "no";
  if (perdidos.length === 1) return { clave: "gymFalta", expresion: "preocupado", datos: { dia: NOMBRES[perdidos[0].dia], n: 1, alcanza } };
  return { clave: "gymFaltas", expresion: "triste", datos: { n: perdidos.length, alcanza } };
}

/** XP del bono por completar la semana de entrenamiento (ver TABLA_XP «semana-entreno») */
export const XP_SEMANA_ENTRENO = 50;

const TEXTO_ESTADO: Record<EstadoDia, string> = {
  fui: "fui",
  no_fui: "no fui",
  pausa: "en pausa",
  pendiente: "sin marcar",
  sin_marcar: "sin marcar",
  proximo: "todavía no",
  descanso: "descanso",
};

/** "Martes 24, planeado, fui" */
export function etiquetaDia(d: DiaSemana): string {
  const partes = [`${DIAS_LARGOS[d.dia]} ${parseISO(d.fecha).getUTCDate()}`];
  if (d.hoy) partes.push("hoy");
  partes.push(d.planeado ? "planeado" : "no planeado");
  partes.push(TEXTO_ESTADO[estadoDia(d)]);
  return partes.join(", ");
}

/** «Semana del 23 al 29 de nov» · «Semana del 29 de dic al 4 de ene» */
export function tituloSemana(lunes: string): string {
  const a = parseISO(lunes);
  const b = parseISO(addDays(lunes, 6));
  const mesA = MESES[a.getUTCMonth()];
  const mesB = MESES[b.getUTCMonth()];
  return mesA === mesB ? `Semana del ${a.getUTCDate()} al ${b.getUTCDate()} de ${mesB}` : `Semana del ${a.getUTCDate()} de ${mesA} al ${b.getUTCDate()} de ${mesB}`;
}

/* ═════ Balance histórico ═════ */
export interface SemanaBalance {
  lunes: string;
  conteo: ConteoSemana;
  actual: boolean;
}

/** Las últimas `n` semanas (la actual al final) */
export function semanasRecientes(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS, n = 8): SemanaBalance[] {
  const esta = startOfWeek(hoy);
  return Array.from({ length: n }, (_, k) => {
    const lunes = addDays(esta, -7 * (n - 1 - k));
    return { lunes, conteo: conteoSemana(habit, diasDeSemana(habit, logs, lunes, hoy, marcas)), actual: lunes === esta };
  });
}

/**
 * Cumplimiento del mes de `hoy`: días que fue ÷ días de rutina que ya pasaron (sin pausas), hasta 100 %.
 * Hoy cuenta solo si ya fue. null si en el mes no había días de rutina todavía.
 */
export function cumplimientoMes(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS): number | null {
  const mes = hoy.slice(0, 7);
  const hechos = new Set(logs.filter((l) => l.habit_id === habit.id && l.date.startsWith(mes) && l.date <= hoy).map((l) => l.date));
  let meta = 0;
  for (let d = `${mes}-01`; d <= hoy; d = addDays(d, 1)) {
    if (marcas[d]?.estado === "pausa") continue;
    const planeado = esFlexible(habit) ? false : habit.days.includes((parseISO(d).getUTCDay() + 6) % 7);
    if (planeado && (d < hoy || hechos.has(d))) meta++;
  }
  if (esFlexible(habit)) {
    // «X veces por semana»: la meta del mes es proporcional a los días que van
    const diasMes = Number(hoy.slice(8, 10));
    meta = Math.round((habit.weekly_target! * diasMes) / 7);
  }
  if (meta === 0) return null;
  return Math.min(100, Math.round((hechos.size / meta) * 100));
}

/**
 * El día de la semana en que más se falta (días de rutina que pasaron sin ir ni pausa), si hay al
 * menos 4 semanas de datos y un día claramente por encima (2 o más fallas, sin empate).
 */
export function diaQueMasFallas(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS): number | null {
  if (esFlexible(habit)) return null;
  const propios = logs.filter((l) => l.habit_id === habit.id);
  const fechas = [...propios.map((l) => l.date), ...Object.keys(marcas)];
  if (!fechas.length) return null;
  const primera = startOfWeek(fechas.reduce((m, f) => (f < m ? f : m)));
  const esta = startOfWeek(hoy);
  const semanas = Math.round((parseISO(esta).getTime() - parseISO(primera).getTime()) / (7 * 864e5)) + 1;
  if (semanas < 4) return null;
  const fallas = [0, 0, 0, 0, 0, 0, 0];
  for (let lunes = primera; lunes <= esta; lunes = addDays(lunes, 7)) {
    for (const d of diasDeSemana(habit, propios, lunes, hoy, marcas)) {
      if (d.planeado && !d.futuro && !d.hoy && !d.hecho && d.estado !== "pausa") fallas[d.dia]++;
    }
  }
  const max = Math.max(...fallas);
  if (max < 2 || fallas.filter((f) => f === max).length > 1) return null;
  return fallas.indexOf(max);
}

/** «Los domingos te cuestan más» */
export const textoDiaQueMasFallas = (dia: number) => `Los ${PLURALES[dia]} te cuestan más`;

/**
 * Lo que dice Brote en el balance: sin culpa, nunca un regaño.
 *  - semana cumplida → lo celebra;
 *  - semana en pausa → primero tú;
 *  - un día de rutina que no se pudo en los últimos 7 días → «El domingo no se pudo. Esta semana vamos por 6.»;
 *  - si no → ánimo con lo que lleva.
 */
export function mensajeBalance(habit: Habit, logs: HabitLog[], hoy: string, marcas: MarcasHabito = SIN_MARCAS): string {
  const esta = startOfWeek(hoy);
  const dias = diasDeSemana(habit, logs, esta, hoy, marcas);
  const c = conteoSemana(habit, dias);
  if (c.pct === null) return "Semana en pausa: primero tú. Retomamos cuando puedas.";
  if (c.hechos >= c.meta) return `¡Semana cumplida! ${c.hechos} de ${c.meta}${c.extra ? `, y ${c.extra} extra` : ""}.`;
  // Solo habla de los días marcados «No fui» (un día sin marcar puede ser un olvido: de eso se
  // encarga el aviso «¿Los completamos?»)
  const noFue = [...diasDeSemana(habit, logs, addDays(esta, -7), hoy, marcas), ...dias]
    .filter((d) => d.fecha >= addDays(hoy, -7) && d.estado === "no_fui")
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (noFue.length) return `El ${NOMBRES[noFue[0].dia]} no se pudo. Esta semana vamos por ${c.meta}.`;
  return c.hechos ? `Vas ${c.hechos} de ${c.meta}. A tu ritmo, que vas bien.` : `Esta semana vamos por ${c.meta}. El primero es el que más cuesta.`;
}
