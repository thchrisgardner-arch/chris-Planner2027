/**
 * «Tu año, poku a poku»: el resumen del año con los datos reales de la persona (nada inventado).
 * Funciones puras: reciben la base de datos, el progreso de gamificación y los entrenos, y devuelven
 * solo lo que se puede contar. Si un dato no existe (p. ej. no hay movimientos), su campo queda en null
 * y la pantalla lo omite o lo explica.
 */
import type { Database } from "@/types/db";
import type { Progreso } from "@/lib/asistentes/progreso";
import { ASISTENTE_IDS, type AsistenteId } from "@/lib/asistentes/tipos";
import { puntajeGeneral, puntajes, rangoDe, type Cargas } from "@/lib/salud/fuerza";
import { variation } from "@/utils/money";

/** Temporada del resumen: todo diciembre y hasta el 15 de enero (el de enero muestra el año anterior) */
export function temporadaResumen(hoy: string): number | null {
  const [a, m, d] = hoy.split("-").map(Number);
  if (m === 12) return a;
  if (m === 1 && d <= 15) return a - 1;
  return null;
}

export interface ResumenAnio {
  anio: number;
  /** Meses del año con alguna actividad registrada */
  meses: number;
  finanzas: {
    ingresos: number;
    gastos: number;
    /** ingresos − gastos (puede ser negativo) */
    ahorro: number;
    /** % frente al año anterior (null si el año anterior no tiene con qué comparar) */
    variacion: number | null;
    mejorMes: { mes: number; ahorro: number } | null;
    categoria: { nombre: string; pct: number } | null;
    hormiga: { nombre: string; veces: number; total: number } | null;
  } | null;
  habitos: {
    registros: number;
    semanasCumplidas: number;
    semanas: number;
    top: { nombre: string; veces: number }[];
    gym: number;
  };
  racha: number;
  rangoGym: string | null;
  equipo: { tareas: number; proyectos: number; eventos: number; objetivos: number; deseos: number };
  personaje: { id: AsistenteId; xp: number } | null;
  logros: string[];
}

const enAnio = (fecha: string | null | undefined, anio: number) => !!fecha && fecha.startsWith(`${anio}-`);
const GYM = /gym|gimnasio|entren|pesas|crossfit/i;
const TOPE_HORMIGA = 25_000;

/** Lunes (YYYY-MM-DD) de la semana de una fecha */
function lunes(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00`);
  const dia = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dia);
  return d.toISOString().slice(0, 10);
}

function balance(db: Database, anio: number) {
  let ingresos = 0;
  let gastos = 0;
  const porMes = new Map<number, number>();
  for (const t of db.transactions) {
    if (!enAnio(t.date, anio) || t.status !== "completado") continue;
    const mes = Number(t.date.slice(5, 7));
    if (t.type === "ingreso") {
      ingresos += t.amount;
      porMes.set(mes, (porMes.get(mes) ?? 0) + t.amount);
    } else if (t.type === "gasto") {
      gastos += t.amount;
      porMes.set(mes, (porMes.get(mes) ?? 0) - t.amount);
    }
  }
  return { ingresos, gastos, porMes };
}

function finanzas(db: Database, anio: number): ResumenAnio["finanzas"] {
  const { ingresos, gastos, porMes } = balance(db, anio);
  if (!ingresos && !gastos) return null;
  const ahorro = ingresos - gastos;
  const previo = balance(db, anio - 1);
  const ahorroPrevio = previo.ingresos - previo.gastos;
  const variacion = previo.ingresos || previo.gastos ? variation(ahorro, ahorroPrevio) : null;

  let mejorMes: { mes: number; ahorro: number } | null = null;
  for (const [mes, v] of porMes) if (v > 0 && (!mejorMes || v > mejorMes.ahorro)) mejorMes = { mes, ahorro: v };

  const porCat = new Map<string, number>();
  const hormigas = new Map<string, { nombre: string; veces: number; total: number }>();
  for (const t of db.transactions) {
    if (!enAnio(t.date, anio) || t.status !== "completado" || t.type !== "gasto") continue;
    const cat = t.category?.trim() || "Sin categoría";
    porCat.set(cat, (porCat.get(cat) ?? 0) + t.amount);
    if (t.amount > 0 && t.amount <= TOPE_HORMIGA) {
      const clave = t.description.trim().toLowerCase();
      if (!clave) continue;
      const h = hormigas.get(clave) ?? { nombre: t.description.trim(), veces: 0, total: 0 };
      h.veces++;
      h.total += t.amount;
      hormigas.set(clave, h);
    }
  }
  let categoria: { nombre: string; pct: number } | null = null;
  for (const [nombre, v] of porCat) if (nombre !== "Sin categoría" && (!categoria || v > categoria.pct)) categoria = { nombre, pct: v };
  if (categoria) categoria = { nombre: categoria.nombre, pct: gastos ? Math.round((categoria.pct / gastos) * 100) : 0 };

  let hormiga: { nombre: string; veces: number; total: number } | null = null;
  for (const h of hormigas.values()) if (h.veces >= 10 && (!hormiga || h.veces > hormiga.veces)) hormiga = h;

  return { ingresos, gastos, ahorro, variacion, mejorMes, categoria, hormiga };
}

function habitos(db: Database, anio: number, hoy: string): ResumenAnio["habitos"] {
  const fin = hoy < `${anio}-12-31` ? hoy : `${anio}-12-31`;
  const logs = db.habit_logs.filter((l) => enAnio(l.date, anio) && l.date <= fin);
  const porHabito = new Map<string, number>();
  for (const l of logs) porHabito.set(l.habit_id, (porHabito.get(l.habit_id) ?? 0) + 1);
  const nombre = new Map(db.habits.map((h) => [h.id, h.name]));
  const top = [...porHabito.entries()]
    .filter(([id]) => nombre.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, veces]) => ({ nombre: nombre.get(id)!, veces }));
  const gymIds = new Set(db.habits.filter((h) => GYM.test(h.name)).map((h) => h.id));
  const gym = logs.filter((l) => gymIds.has(l.habit_id)).length;

  // Semanas cumplidas: hechas ≥ 80 % de las programadas (cada hábito cuenta hasta su meta semanal)
  const hechasSemana = new Map<string, Map<string, number>>();
  for (const l of logs) {
    const s = lunes(l.date);
    const m = hechasSemana.get(s) ?? new Map<string, number>();
    m.set(l.habit_id, (m.get(l.habit_id) ?? 0) + 1);
    hechasSemana.set(s, m);
  }
  let semanas = 0;
  let semanasCumplidas = 0;
  const primero = lunes(`${anio}-01-01`);
  for (let s = primero; s <= fin; ) {
    const finSemana = new Date(`${s}T12:00:00`);
    finSemana.setDate(finSemana.getDate() + 6);
    const finS = finSemana.toISOString().slice(0, 10);
    let meta = 0;
    let hechas = 0;
    for (const h of db.habits) {
      if (h.created_at.slice(0, 10) > finS) continue;
      const objetivo = h.weekly_target ?? h.days.length;
      if (!objetivo) continue;
      meta += objetivo;
      hechas += Math.min(objetivo, hechasSemana.get(s)?.get(h.id) ?? 0);
    }
    if (meta > 0) {
      semanas++;
      if (hechas >= meta * 0.8) semanasCumplidas++;
    }
    const sig = new Date(`${s}T12:00:00`);
    sig.setDate(sig.getDate() + 7);
    s = sig.toISOString().slice(0, 10);
  }
  return { registros: logs.length, semanasCumplidas, semanas, top, gym };
}

/** XP ganado en el año por cada personaje (solo positivo, como el vínculo) */
export function xpDelAnio(progreso: Progreso | null, anio: number): Record<AsistenteId, number> {
  const r = Object.fromEntries(ASISTENTE_IDS.map((id) => [id, 0])) as Record<AsistenteId, number>;
  if (!progreso) return r;
  for (const e of progreso.eventos) if (e.xp > 0 && enAnio(e.fecha, anio)) r[e.asistente] += e.xp;
  for (const [mes, m] of Object.entries(progreso.historico))
    if (mes.startsWith(`${anio}-`))
      for (const [k, v] of Object.entries(m)) {
        const a = k.split(":")[1] as AsistenteId;
        if (a in r && v > 0) r[a] += v;
      }
  return r;
}

export function resumenAnio({
  db,
  progreso,
  cargas,
  pesoKg,
  anio,
  hoy,
}: {
  db: Database;
  progreso: Progreso | null;
  cargas: Cargas;
  pesoKg: number | null;
  anio: number;
  hoy: string;
}): ResumenAnio {
  const fin = hoy < `${anio}-12-31` ? hoy : `${anio}-12-31`;

  const meses = new Set<string>();
  const marcar = (f: string | null | undefined) => {
    if (enAnio(f, anio)) meses.add(f!.slice(5, 7));
  };
  db.transactions.forEach((t) => marcar(t.date));
  db.habit_logs.forEach((l) => marcar(l.date));
  db.calendar_events.forEach((e) => marcar(e.date));
  db.tasks.forEach((t) => marcar(t.created_at));
  progreso?.racha.diasActivos.forEach(marcar);

  const cargasAnio: Cargas = Object.fromEntries(Object.entries(cargas).filter(([f]) => f <= fin));
  const conCargas = Object.keys(cargasAnio).length > 0;
  const rangoGym = conCargas ? rangoDe(puntajeGeneral(puntajes(cargasAnio, pesoKg, fin))).nombre : null;

  const equipo = {
    tareas: db.tasks.filter((t) => t.status === "completada" && enAnio(t.created_at, anio)).length,
    proyectos: db.projects.filter((p) => p.status === "completado" && (enAnio(p.due_date, anio) || enAnio(p.created_at, anio))).length,
    eventos: db.calendar_events.filter((e) => enAnio(e.date, anio) && e.date <= fin).length,
    objetivos: db.annual_goals.filter((g) => g.status === "logrado" && (enAnio(g.target_date, anio) || enAnio(g.created_at, anio))).length,
    deseos: db.wishlist_items.filter((w) => w.status === "comprado" && (enAnio(w.desired_date, anio) || enAnio(w.created_at, anio))).length,
  };

  const xp = xpDelAnio(progreso, anio);
  const mejor = ASISTENTE_IDS.reduce((a, b) => (xp[b] > xp[a] ? b : a), ASISTENTE_IDS[0]);
  const personaje = xp[mejor] > 0 ? { id: mejor, xp: xp[mejor] } : null;

  const racha = progreso?.racha.mejor ?? 0;
  const logros: string[] = [];
  for (const g of db.annual_goals) if (g.status === "logrado" && (enAnio(g.target_date, anio) || enAnio(g.created_at, anio))) logros.push(g.title);
  for (const p of db.projects) if (p.status === "completado" && (enAnio(p.due_date, anio) || enAnio(p.created_at, anio))) logros.push(p.name);
  if (racha >= 7) logros.push(`Racha de ${racha} días`);
  if (rangoGym) logros.push(`${rangoGym} en gym`);
  if (equipo.tareas > 0) logros.push(`${equipo.tareas} pendientes`);

  return {
    anio,
    meses: meses.size,
    finanzas: finanzas(db, anio),
    habitos: habitos(db, anio, hoy),
    racha,
    rangoGym,
    equipo,
    personaje,
    logros: logros.slice(0, 5),
  };
}

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NUMEROS = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
/** «Once meses» · «Un mes» */
export function mesesEnPalabras(n: number) {
  const t = NUMEROS[n] ?? String(n);
  const palabra = n === 1 ? "mes" : "meses";
  return `${t[0].toUpperCase()}${t.slice(1)} ${palabra}`;
}
