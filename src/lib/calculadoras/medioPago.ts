/** 4 · ¿Cuánto me llega de verdad? Monto + medio de pago → comisión, IVA de la comisión, retenciones y neto. */
import { exigirNumero, pct, pesos } from "./comun";

/** Tarifa de un medio de pago (de referencia o corregida por el negocio). Cambian seguido: siempre con fecha. */
export interface TarifaMedioPago {
  medio: string;
  nombre: string;
  /** Comisión (%) */
  pct: number;
  /** Valor fijo por transacción, en pesos */
  fijo: number;
  iva_sobre_comision: boolean;
  /** Retenciones que te descuentan (retefuente, reteIVA, reteICA…), en % del monto. 0 si no aplican. */
  retencion_pct?: number;
  fecha_referencia: string;
  fuente: string;
}

export interface ResultadoMedioPago {
  comision: number;
  ivaComision: number;
  retenciones: number;
  descuentoTotal: number;
  neto: number;
  /** Lo que se va, en % de la venta */
  costoPct: number;
}

export function calcularMedioPago(monto: number, t: TarifaMedioPago, ivaPct: number): ResultadoMedioPago {
  exigirNumero(monto, "el valor de la venta", { minExclusivo: true });
  exigirNumero(t.pct, "la comisión");
  exigirNumero(t.fijo, "el valor fijo");
  const comision = monto * pct(t.pct) + t.fijo;
  const ivaComision = t.iva_sobre_comision ? comision * pct(ivaPct) : 0;
  const retenciones = monto * pct(t.retencion_pct ?? 0);
  const descuento = pesos(comision) + pesos(ivaComision) + pesos(retenciones);
  return {
    comision: pesos(comision),
    ivaComision: pesos(ivaComision),
    retenciones: pesos(retenciones),
    descuentoTotal: descuento,
    neto: monto - descuento,
    costoPct: (descuento / monto) * 100,
  };
}
