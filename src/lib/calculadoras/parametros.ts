/**
 * Arma el objeto `P` de una calculadora a partir de la lista de parámetros legales, con el valor
 * vigente EN LA FECHA del cálculo. Si falta alguno, lo dice (y el cálculo no sigue).
 * Independiente del espacio Negocio: la web lo usa igual, con la lista que lea de referencia.parametros_legales.
 */
import type { Parametros } from "./comun";

export interface FilaParametro {
  clave: string;
  vigente_desde: string;
  vigente_hasta: string | null;
  valor: number;
}

export function parametrosEnFecha(lista: readonly FilaParametro[], claves: readonly string[], fecha: string): { P: Parametros; faltan: string[] } {
  const P: Record<string, number> = {};
  const faltan: string[] = [];
  for (const clave of claves) {
    const fila = lista
      .filter((p) => p.clave === clave && p.vigente_desde <= fecha && (!p.vigente_hasta || p.vigente_hasta >= fecha))
      .sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0];
    if (fila) P[clave] = Number(fila.valor);
    else faltan.push(clave);
  }
  return { P, faltan };
}
