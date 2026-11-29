/**
 * Panel de negocio (D3): ventas de hoy y de la semana con su comparación, y la actividad reciente
 * (ventas, abonos, pagos, links, gastos y cierres de caja). Montos en centavos COP.
 */
import { addDays } from "@/utils/dates";
import { fechaBogota, MEDIOS_VENTA, resumenVentas, textoDiferencia } from "./ventas";
import type { DatosNegocio, Venta } from "./tipos";

export interface Comparacion {
  actual: number;
  anterior: number;
  /** Variación en % frente al período anterior; null si antes no hubo ventas */
  variacionPct: number | null;
}

function comparar(actual: number, anterior: number): Comparacion {
  return { actual, anterior, variacionPct: anterior > 0 ? ((actual - anterior) / anterior) * 100 : null };
}

const totalEntre = (ventas: Venta[], desde: string, hasta: string) =>
  resumenVentas(ventas.filter((v) => {
    const d = fechaBogota(v.vendida_en);
    return d >= desde && d <= hasta;
  })).total;

/** Hoy frente al mismo día de la semana pasada */
export function ventasHoy(ventas: Venta[], hoy: string): Comparacion {
  const semanaPasada = addDays(hoy, -7);
  return comparar(totalEntre(ventas, hoy, hoy), totalEntre(ventas, semanaPasada, semanaPasada));
}

/** Últimos 7 días (con hoy) frente a los 7 anteriores */
export function ventasSemana(ventas: Venta[], hoy: string): Comparacion {
  return comparar(totalEntre(ventas, addDays(hoy, -6), hoy), totalEntre(ventas, addDays(hoy, -13), addDays(hoy, -7)));
}

/** «+12 % vs. la semana pasada», «−5 % vs. el jueves pasado», o nada si no hay con qué comparar */
export function textoVariacion(c: Comparacion, contra: string): string | null {
  if (c.variacionPct === null) return null;
  const v = Math.round(c.variacionPct);
  if (v === 0) return `Igual que ${contra}`;
  return `${v > 0 ? "+" : "−"}${Math.abs(v)} % vs. ${contra}`;
}

/* ───────── Actividad reciente ───────── */

export type TipoActividad = "venta" | "abono" | "pago" | "link" | "gasto" | "cierre";

export interface Actividad {
  id: string;
  fecha: string;
  tipo: TipoActividad;
  texto: string;
  /** Con signo (ingresos +, gastos −); null cuando no es plata (un cierre de caja) */
  monto: number | null;
  moneda: string;
}

export function actividadReciente(d: Pick<DatosNegocio, "cartera" | "finanzas" | "fiado" | "ventas" | "cobrar">, max = 8): Actividad[] {
  const items: Actividad[] = [];
  const clientes = new Map((d.cartera?.clientes ?? []).map((c) => [c.id, c.nombre]));
  const cajas = new Map((d.ventas?.cajas ?? []).map((c) => [c.id, c.nombre]));

  for (const v of d.ventas?.ventas ?? []) {
    if (v.anulada_en) continue;
    items.push({ id: `v-${v.id}`, fecha: v.vendida_en, tipo: "venta", texto: `Venta ${MEDIOS_VENTA.find((m) => m.id === v.medio_pago)?.frase ?? ""} · ${cajas.get(v.caja_id) ?? "Caja"}`.replace("  ", " "), monto: v.monto, moneda: "COP" });
  }
  const fiados = new Map((d.fiado?.fiados ?? []).map((f) => [f.id, f]));
  for (const a of d.fiado?.abonos ?? []) {
    if (a.anulado_en) continue;
    const f = fiados.get(a.fiado_id);
    items.push({ id: `a-${a.id}`, fecha: a.created_at, tipo: "abono", texto: `Abono de ${clientes.get(f?.cliente_id ?? "") ?? "un cliente"} al fiado`, monto: a.monto, moneda: "COP" });
  }
  const cobros = new Map((d.cartera?.cobros ?? []).map((k) => [k.id, k]));
  for (const p of d.cartera?.pagos ?? []) {
    const k = cobros.get(p.cobro_id);
    items.push({ id: `p-${p.id}`, fecha: p.created_at, tipo: "pago", texto: `Pago de ${clientes.get(k?.cliente_id ?? "") ?? "un cliente"} · ${k?.concepto ?? "cobro"}`, monto: p.monto, moneda: p.moneda });
  }
  for (const l of d.cobrar?.links ?? []) {
    if (l.estado !== "pagado" || !l.pagado_en) continue;
    items.push({ id: `l-${l.id}`, fecha: l.pagado_en, tipo: "link", texto: `Te pagaron el link · ${l.concepto}`, monto: l.monto, moneda: "COP" });
  }
  // Solo gastos sueltos (los fijos son plantillas de la caja, no algo que «pasó»)
  for (const m of d.finanzas?.movimientos ?? []) {
    if (m.tipo !== "gasto" || m.es_fijo) continue;
    items.push({ id: `g-${m.id}`, fecha: m.created_at, tipo: "gasto", texto: `Gasto · ${m.descripcion?.trim() || m.categoria}`, monto: -m.monto, moneda: m.moneda });
  }
  for (const t of d.ventas?.turnos ?? []) {
    if (!t.cerrado_en) continue;
    items.push({ id: `t-${t.id}`, fecha: t.cerrado_en, tipo: "cierre", texto: `Cierre de ${cajas.get(t.caja_id) ?? "caja"} · ${textoDiferencia(t.diferencia).texto}`, monto: null, moneda: "COP" });
  }
  return items.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, max);
}
