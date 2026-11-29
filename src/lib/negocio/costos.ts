/**
 * Costos (D2): cuánto se fue en comisiones (a partir de las ventas) y el simulador que compara cuánto
 * te llega por cada medio de pago. Las ventas van en centavos; las tarifas en pesos (como en C2).
 */
import { calcularMedioPago } from "@/lib/calculadoras/medioPago";
import { MEDIOS_VENTA, fechaBogota } from "./ventas";
import type { MedioPago, TarifaNegocio, Venta } from "./tipos";

export interface FilaComision {
  clave: string;
  nombre: string;
  medio: MedioPago;
  cantidad: number;
  vendido: number;
  comision: number;
  /** Comisión en % de lo vendido */
  pct: number;
}

/** Comisiones de las ventas (sin anuladas) entre dos fechas de Colombia, por tarifa, de la más cara a la más barata */
export function comisionesPorTarifa(ventas: Venta[], tarifas: TarifaNegocio[], desde: string, hasta: string): { filas: FilaComision[]; vendido: number; comision: number } {
  const nombres = new Map(tarifas.map((t) => [t.clave, t.nombre]));
  const grupos = new Map<string, FilaComision>();
  for (const v of ventas) {
    if (v.anulada_en) continue;
    const d = fechaBogota(v.vendida_en);
    if (d < desde || d > hasta) continue;
    const clave = v.tarifa_clave ?? v.medio_pago;
    const g = grupos.get(clave) ?? {
      clave,
      nombre: v.tarifa_clave ? (nombres.get(v.tarifa_clave) ?? v.tarifa_clave) : (MEDIOS_VENTA.find((m) => m.id === v.medio_pago)?.nombre ?? v.medio_pago),
      medio: v.medio_pago,
      cantidad: 0,
      vendido: 0,
      comision: 0,
      pct: 0,
    };
    g.cantidad += 1;
    g.vendido += v.monto;
    g.comision += v.comision;
    grupos.set(clave, g);
  }
  const filas = [...grupos.values()].map((g) => ({ ...g, pct: g.vendido ? (g.comision / g.vendido) * 100 : 0 })).sort((a, b) => b.comision - a.comision || b.vendido - a.vendido);
  return { filas, vendido: filas.reduce((s, f) => s + f.vendido, 0), comision: filas.reduce((s, f) => s + f.comision, 0) };
}

export interface FilaSimulacion {
  tarifa: TarifaNegocio;
  neto: number;
  descuento: number;
  costoPct: number;
}

/** Para una venta de `monto` PESOS: cuánto te llega por cada tarifa, de lo que más te deja a lo que menos */
export function simularMedios(monto: number, tarifas: TarifaNegocio[], ivaPct: number): FilaSimulacion[] {
  if (!(monto > 0)) return [];
  return tarifas
    .map((tarifa) => {
      const r = calcularMedioPago(monto, tarifa, ivaPct);
      return { tarifa, neto: r.neto, descuento: r.descuentoTotal, costoPct: r.costoPct };
    })
    .sort((a, b) => b.neto - a.neto || a.tarifa.nombre.localeCompare(b.tarifa.nombre, "es"));
}
