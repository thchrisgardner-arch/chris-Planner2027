/**
 * Fondo de emergencia y ahorro automático (`lifeos:plan-ahorro`, versión 1). Fase 2 de docs/finanzas/plan-herramientas.md.
 *  - La meta sale del promedio de gastos esenciales de los últimos meses completos × 3, 4 o 6 meses.
 *  - El avance es el de una meta de ahorro enlazada (la que la persona elige o crea como «Fondo de emergencia»).
 *  - Tres ritmos (5, 10 y 20 % del ingreso) con el que alcanza según lo que sobra al mes.
 *  - El orden para ahorrar: 1 mes de colchón → deudas caras → fondo completo → otras metas.
 *  - El día de sueldo (ingreso fijo «Salario») avisa para apartar el ahorro.
 * Todo se calcula en el dispositivo. Solo local + respaldo (no sincroniza).
 */
import type { Debt, SavingsGoal, Transaction } from "../../types/db";
import { addMonths, daysInMonth, monthKey } from "../../utils/dates";
import { crearAlmacen } from "../almacenLocal";
import { tasaMensual, tipoTasaSugerido } from "./planDeudas";
import type { PagoFijo } from "./pagosFijos";

/** Gastos que no se pueden dejar de pagar si se va el ingreso */
export const CATEGORIAS_ESENCIALES = ["Vivienda", "Servicios", "Alimentación", "Transporte", "Salud", "Deudas", "Familia"];

export type MesesFondo = 3 | 4 | 6;
export const OPCIONES_MESES: MesesFondo[] = [3, 4, 6];
export type Ritmo = "suave" | "medio" | "fuerte";

/* ───────── Almacén ───────── */

export interface DatosPlanAhorro {
  version: 1;
  /** Meta de ahorro que hace de fondo de emergencia */
  metaId: string | null;
  meses: MesesFondo;
  ritmo: Ritmo | null;
  /** Mes (AAAA-MM) en que ya se respondió el aviso del día de sueldo */
  avisoVisto: string | null;
}

export const almacenPlanAhorro = crearAlmacen<DatosPlanAhorro>(
  "lifeos:plan-ahorro",
  () => ({ version: 1, metaId: null, meses: 3, ritmo: null, avisoVisto: null }),
  (c) => ({
    version: 1,
    metaId: typeof c.metaId === "string" ? c.metaId : null,
    meses: c.meses === 4 || c.meses === 6 ? c.meses : 3,
    ritmo: c.ritmo === "suave" || c.ritmo === "medio" || c.ritmo === "fuerte" ? c.ritmo : null,
    avisoVisto: typeof c.avisoVisto === "string" ? c.avisoVisto : null,
  }),
);

/* ───────── Promedios ───────── */

export interface Promedios {
  ingresos: number;
  gastos: number;
  esenciales: number;
  /** Meses completos con movimientos que se usaron (0: se usa lo que va de este mes) */
  mesesConDatos: number;
}

/** Promedio al mes de los últimos `meses` meses completos (sin contar este) que tienen movimientos */
export function promediosMensuales(txs: Transaction[], hoy: string, meses = 3): Promedios {
  const actual = monthKey(hoy);
  const claves = Array.from({ length: meses }, (_, i) => addMonths(actual, -(i + 1)));
  const porMes = new Map<string, { ingresos: number; gastos: number; esenciales: number }>();
  for (const k of [...claves, actual]) porMes.set(k, { ingresos: 0, gastos: 0, esenciales: 0 });
  for (const t of txs) {
    if (t.status === "pendiente") continue;
    const m = porMes.get(monthKey(t.date));
    if (!m) continue;
    if (t.type === "ingreso") m.ingresos += t.amount;
    else if (t.type === "gasto") {
      m.gastos += t.amount;
      if (t.category && CATEGORIAS_ESENCIALES.includes(t.category)) m.esenciales += t.amount;
    }
  }
  const conDatos = claves.map((k) => porMes.get(k)!).filter((m) => m.ingresos > 0 || m.gastos > 0);
  const base = conDatos.length ? conDatos : [porMes.get(actual)!];
  const prom = (f: (m: { ingresos: number; gastos: number; esenciales: number }) => number) => Math.round(base.reduce((s, m) => s + f(m), 0) / base.length);
  return { ingresos: prom((m) => m.ingresos), gastos: prom((m) => m.gastos), esenciales: prom((m) => m.esenciales), mesesConDatos: conDatos.length };
}

/** Meta del fondo, redondeada hacia arriba a $10.000 */
export function metaFondo(esenciales: number, meses: number): number {
  return Math.ceil((esenciales * meses) / 10_000) * 10_000;
}

/* ───────── Ritmos ───────── */

export const RITMOS: { id: Ritmo; nombre: string; pct: number }[] = [
  { id: "suave", nombre: "Suave", pct: 5 },
  { id: "medio", nombre: "Medio", pct: 10 },
  { id: "fuerte", nombre: "Fuerte", pct: 20 },
];

export interface OpcionRitmo {
  id: Ritmo;
  nombre: string;
  pct: number;
  /** Al mes, redondeado a $1.000 */
  monto: number;
  /** Meses para completar lo que falta (null si el monto es 0) */
  meses: number | null;
}

export function ritmos(ingreso: number, falta: number): OpcionRitmo[] {
  return RITMOS.map((r) => {
    const monto = Math.round((ingreso * r.pct) / 100 / 1000) * 1000;
    return { ...r, monto, meses: monto > 0 ? Math.max(1, Math.ceil(Math.max(0, falta) / monto)) : null };
  });
}

/** El ritmo más fuerte que cabe en lo que sobra al mes (dejando un 20 % de margen); si no sobra, el suave */
export function ritmoSugerido(opciones: OpcionRitmo[], ingresos: number, gastos: number): Ritmo {
  const libre = (ingresos - gastos) * 0.8;
  const cabe = [...opciones].reverse().find((o) => o.monto > 0 && o.monto <= libre);
  return cabe?.id ?? "suave";
}

/* ───────── Orden para ahorrar ───────── */

/** Tasa mensual desde la que una deuda se considera cara (1,5 % ≈ 19,6 % E.A.) */
const TASA_CARA = 0.015;

export function deudasCaras(debts: Debt[]): Debt[] {
  return debts.filter((d) => d.status !== "pagada" && d.pending_amount > 0 && tasaMensual(d.interest_rate, tipoTasaSugerido(d.interest_rate)) >= TASA_CARA);
}

export const PASOS = [
  { n: 1, titulo: "Un mes de colchón", texto: "Junta un mes de tus gastos esenciales." },
  { n: 2, titulo: "Paga las deudas caras", texto: "Las de más de 1,5 % mensual cuestan más de lo que rinde ahorrar." },
  { n: 3, titulo: "Completa el fondo", texto: "Llega a los meses que elegiste." },
  { n: 4, titulo: "Tus otras metas", texto: "Viajes, compras, proyectos." },
] as const;

export function pasoActual(ahorrado: number, esenciales: number, meta: number, hayDeudasCaras: boolean): 1 | 2 | 3 | 4 {
  if (esenciales > 0 && ahorrado < esenciales) return 1;
  if (hayDeudasCaras) return 2;
  if (ahorrado < meta) return 3;
  return 4;
}

/* ───────── Meta enlazada y día de sueldo ───────── */

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** La meta elegida; si no hay, una que se llame «emergencia» */
export function metaDelFondo(goals: SavingsGoal[], metaId: string | null): SavingsGoal | null {
  return goals.find((g) => g.id === metaId) ?? goals.find((g) => normal(g.name).includes("emergencia")) ?? null;
}

/** Día del mes en que llega el sueldo (ingreso fijo activo de tipo salario o categoría Salario) */
export function diaDeSueldo(pagos: PagoFijo[]): number | null {
  const s = pagos.find((p) => p.mov === "ingreso" && p.activo && (p.tipo === "salario" || p.categoria === "Salario"));
  return s ? s.dia : null;
}

/** El aviso sale desde el día de sueldo y los 3 días siguientes, una vez por mes */
export function avisoSueldo(hoy: string, dia: number | null, visto: string | null): boolean {
  if (dia == null) return false;
  const mes = monthKey(hoy);
  if (visto === mes) return false;
  const pago = Math.min(dia, daysInMonth(mes));
  const d = Number(hoy.slice(8, 10));
  return d >= pago && d <= pago + 3;
}
