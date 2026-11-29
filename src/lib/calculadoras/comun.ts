/**
 * Base de las calculadoras de la Caja de herramientas (C2).
 * REGLAS: funciones puras, sin estado, sin leer la base de datos ni la hora del sistema.
 * Los valores legales llegan en `P` (ya resueltos para la fecha del cálculo, desde
 * referencia.parametros_legales). Si falta uno, el cálculo NO sigue: lanza ErrorCalculo.
 * Montos en PESOS (enteros), no en centavos. Este módulo no importa nada del espacio Negocio:
 * se puede llevar tal cual a la página web.
 */

export type Parametros = Readonly<Record<string, number>>;

/** Error con un mensaje listo para mostrar a la persona */
export class ErrorCalculo extends Error {}

/** Valor legal obligatorio */
export function req(P: Parametros, clave: string): number {
  const v = P[clave];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ErrorCalculo(`Falta el valor vigente de «${clave}». Avísale al equipo de Poku Poku.`);
  }
  return v;
}

export const pct = (v: number) => v / 100;

/** Redondea al peso */
export const pesos = (v: number) => Math.round(v);

/** Redondea hacia arriba al múltiplo (ej. 100: así se pagan los aportes en la planilla PILA) */
export const arribaA = (v: number, multiplo: number) => Math.ceil(v / multiplo) * multiplo;

export function exigirNumero(v: number, nombre: string, { min = 0, minExclusivo = false }: { min?: number; minExclusivo?: boolean } = {}) {
  if (!Number.isFinite(v)) throw new ErrorCalculo(`Escribe ${nombre}.`);
  if (minExclusivo ? v <= min : v < min) throw new ErrorCalculo(`${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} debe ser mayor${minExclusivo ? "" : " o igual"} a ${min}.`);
}

/** Días entre dos fechas con el calendario comercial de 360 días (meses de 30), incluyendo ambos extremos */
export function dias360(desde: string, hasta: string): number {
  const [a1, m1, d1] = desde.split("-").map(Number);
  const [a2, m2, d2] = hasta.split("-").map(Number);
  const dd1 = Math.min(d1, 30);
  // Fin de mes cuenta como día 30 (también febrero)
  const finMes2 = new Date(Date.UTC(a2, m2, 0)).getUTCDate() === d2;
  const dd2 = finMes2 ? 30 : Math.min(d2, 30);
  return (a2 - a1) * 360 + (m2 - m1) * 30 + (dd2 - dd1) + 1;
}
