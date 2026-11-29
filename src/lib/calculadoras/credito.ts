/**
 * 10 · Crédito: gota a gota vs. formal (Cima). Monto, cuota y frecuencia → total pagado, costo en
 * pesos y tasa efectiva anual equivalente, comparada con la tasa de usura vigente. Sin juzgar.
 */
import { ErrorCalculo, exigirNumero, req, type Parametros } from "./comun";

export const CLAVES_CREDITO = ["tasa_usura_consumo_ea"] as const;

export type Frecuencia = "diaria" | "diaria_sin_domingo" | "semanal" | "quincenal" | "mensual";

export const FRECUENCIAS: { id: Frecuencia; nombre: string; porAnio: number }[] = [
  { id: "diaria", nombre: "Todos los días", porAnio: 365 },
  { id: "diaria_sin_domingo", nombre: "De lunes a sábado", porAnio: 313 },
  { id: "semanal", nombre: "Cada semana", porAnio: 52 },
  { id: "quincenal", nombre: "Cada quincena", porAnio: 24 },
  { id: "mensual", nombre: "Cada mes", porAnio: 12 },
];

export interface EntradaCredito {
  /** Lo que de verdad te entregaron, en pesos */
  monto: number;
  cuota: number;
  numeroCuotas: number;
  frecuencia: Frecuencia;
}

export interface ResultadoCredito {
  totalPagado: number;
  costo: number;
  /** Tasa por período (%) */
  tasaPeriodo: number;
  /** Tasa efectiva anual equivalente (%) */
  tasaEA: number;
  tasaUsura: number;
  /** Cuántas veces la tasa de usura */
  vecesUsura: number;
  superaUsura: boolean;
}

/** Tasa por período de una anualidad: monto = cuota × (1 − (1+i)^−n) / i (bisección, robusta) */
export function tasaPorPeriodo(monto: number, cuota: number, n: number): number {
  if (cuota * n <= monto) return 0;
  const vp = (i: number) => (cuota * (1 - Math.pow(1 + i, -n))) / i;
  let bajo = 1e-9;
  let alto = 1;
  while (vp(alto) > monto && alto < 1e6) alto *= 2;
  for (let k = 0; k < 200; k++) {
    const medio = (bajo + alto) / 2;
    if (vp(medio) > monto) bajo = medio;
    else alto = medio;
  }
  return (bajo + alto) / 2;
}

export function calcularCredito(e: EntradaCredito, P: Parametros): ResultadoCredito {
  exigirNumero(e.monto, "lo que te prestaron", { minExclusivo: true });
  exigirNumero(e.cuota, "la cuota", { minExclusivo: true });
  exigirNumero(e.numeroCuotas, "el número de cuotas", { min: 1 });
  if (!Number.isInteger(e.numeroCuotas)) throw new ErrorCalculo("El número de cuotas va sin decimales.");
  const f = FRECUENCIAS.find((x) => x.id === e.frecuencia);
  if (!f) throw new ErrorCalculo("Elige cada cuánto pagas.");
  const totalPagado = e.cuota * e.numeroCuotas;
  const i = tasaPorPeriodo(e.monto, e.cuota, e.numeroCuotas);
  const tasaEA = (Math.pow(1 + i, f.porAnio) - 1) * 100;
  const tasaUsura = req(P, "tasa_usura_consumo_ea");
  return {
    totalPagado,
    costo: totalPagado - e.monto,
    tasaPeriodo: i * 100,
    tasaEA,
    tasaUsura,
    vecesUsura: tasaUsura > 0 ? tasaEA / tasaUsura : 0,
    superaUsura: tasaEA > tasaUsura,
  };
}
