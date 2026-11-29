/** 2 · Margen vs. markup. margen = markup / (1 + markup); markup = margen / (1 − margen). */
import { ErrorCalculo, exigirNumero } from "./comun";

/** Markup (% sobre el costo) → margen (% sobre el precio) */
export function margenDesdeMarkup(markupPct: number): number {
  exigirNumero(markupPct, "el porcentaje sobre el costo");
  const k = markupPct / 100;
  return (k / (1 + k)) * 100;
}

/** Margen (% sobre el precio) → markup (% sobre el costo) */
export function markupDesdeMargen(margenPct: number): number {
  exigirNumero(margenPct, "el margen");
  if (margenPct >= 100) throw new ErrorCalculo("El margen debe ser menor que 100 %: nunca puedes ganar todo el precio.");
  const m = margenPct / 100;
  return (m / (1 - m)) * 100;
}

export interface ResultadoCompraVenta {
  ganancia: number;
  /** % sobre el costo */
  markupPct: number;
  /** % sobre el precio */
  margenPct: number;
}

/** «Compro a $1.000 y vendo a $1.500»: 50 % sobre el costo, pero 33 % de margen */
export function desdeCompraVenta(costo: number, precio: number): ResultadoCompraVenta {
  exigirNumero(costo, "el costo", { minExclusivo: true });
  exigirNumero(precio, "el precio", { minExclusivo: true });
  const ganancia = precio - costo;
  return { ganancia, markupPct: (ganancia / costo) * 100, margenPct: (ganancia / precio) * 100 };
}
