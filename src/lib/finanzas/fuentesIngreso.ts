/**
 * Fuentes de ingreso (fase 4 de docs/finanzas/plan-herramientas.md). Con los ingresos de los últimos 6 meses
 * completos: cuánto pesa cada categoría, qué tanto dependes de la principal, cómo va frente a los 6 meses
 * anteriores y cuántos meses aguantarías con tus ahorros si esa fuente se va. Funciones puras, sin almacén.
 */
import type { Transaction } from "../../types/db";
import { addMonths, endOfMonth, monthKey } from "../../utils/dates";

export type Dependencia = "alta" | "media" | "baja";

export interface Fuente {
  categoria: string;
  monto: number;
  /** 0 a 100 */
  pct: number;
  /** Lo que entró por esta fuente en los 6 meses anteriores */
  anterior: number;
  /** Cambio en % frente a los 6 meses anteriores (null si antes no había) */
  cambio: number | null;
}

export interface ResumenFuentes {
  total: number;
  /** Ingreso promedio al mes */
  promedioMes: number;
  fuentes: Fuente[];
  dependencia: Dependencia | null;
  /** Primer y último mes (AAAA-MM) del periodo */
  desde: string;
  hasta: string;
}

const SIN_CATEGORIA = "Otros ingresos";

function sumar(txs: Transaction[], desde: string, hasta: string) {
  const m = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "ingreso" || t.status === "pendiente" || t.date < desde || t.date > hasta) continue;
    const k = t.category || SIN_CATEGORIA;
    m.set(k, (m.get(k) ?? 0) + t.amount);
  }
  return m;
}

export function dependenciaDe(pct: number): Dependencia {
  return pct >= 80 ? "alta" : pct >= 60 ? "media" : "baja";
}

export function fuentesIngreso(txs: Transaction[], hoy: string, meses = 6): ResumenFuentes {
  const actual = monthKey(hoy);
  const hasta = addMonths(actual, -1);
  const desde = addMonths(actual, -meses);
  const antesHasta = addMonths(desde, -1);
  const antesDesde = addMonths(desde, -meses);
  const ahora = sumar(txs, `${desde}-01`, endOfMonth(hasta));
  const antes = sumar(txs, `${antesDesde}-01`, endOfMonth(antesHasta));
  const total = [...ahora.values()].reduce((s, v) => s + v, 0);
  const fuentes: Fuente[] = [...ahora.entries()]
    .map(([categoria, monto]) => {
      const anterior = antes.get(categoria) ?? 0;
      return { categoria, monto, pct: total ? (monto / total) * 100 : 0, anterior, cambio: anterior > 0 ? Math.round(((monto - anterior) / anterior) * 100) : null };
    })
    .sort((a, b) => b.monto - a.monto);
  return { total, promedioMes: Math.round(total / meses), fuentes, dependencia: fuentes.length ? dependenciaDe(fuentes[0].pct) : null, desde, hasta };
}

/** Meses que aguantas con tus ahorros si te quedas sin ingreso (con un decimal; null sin gastos esenciales) */
export function mesesDeAguante(ahorros: number, esencialesMes: number): number | null {
  if (esencialesMes <= 0) return null;
  return Math.floor((Math.max(0, ahorros) / esencialesMes) * 10) / 10;
}
