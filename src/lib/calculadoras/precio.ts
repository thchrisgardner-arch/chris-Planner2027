/** 1 · Precio de venta (Centavo). precio_sin_iva = costo / (1 − margen − comisión); con IVA × (1 + iva). */
import { ErrorCalculo, exigirNumero, pct, pesos } from "./comun";

export interface EntradaPrecio {
  /** Costo total de una unidad (compra + empaque + transporte…), en pesos */
  costo: number;
  /** Margen que quieres ganar sobre el precio (%) */
  margenPct: number;
  /** Comisión del medio de pago (%) */
  comisionPct: number;
  /** IVA que cobras (%). 0 si no eres responsable de IVA o el producto está excluido */
  ivaPct: number;
}

export interface ResultadoPrecio {
  precioSinIva: number;
  iva: number;
  precioConIva: number;
  /** Lo que te queda de ganancia por unidad */
  ganancia: number;
  comision: number;
  /** Precio con IVA redondeado hacia arriba a $100 (para la vitrina) */
  precioSugerido: number;
}

export function calcularPrecio(e: EntradaPrecio): ResultadoPrecio {
  exigirNumero(e.costo, "el costo", { min: 0, minExclusivo: true });
  exigirNumero(e.margenPct, "el margen");
  exigirNumero(e.comisionPct, "la comisión");
  exigirNumero(e.ivaPct, "el IVA");
  const m = pct(e.margenPct);
  const c = pct(e.comisionPct);
  if (m + c >= 1) throw new ErrorCalculo("El margen más la comisión debe ser menor que 100 %.");
  const sinIva = e.costo / (1 - m - c);
  const iva = sinIva * pct(e.ivaPct);
  const conIva = sinIva + iva;
  return {
    precioSinIva: pesos(sinIva),
    iva: pesos(iva),
    precioConIva: pesos(conIva),
    ganancia: pesos(sinIva * m),
    comision: pesos(sinIva * c),
    precioSugerido: Math.ceil(pesos(conIva) / 100) * 100,
  };
}
