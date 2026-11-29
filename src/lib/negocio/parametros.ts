/**
 * Parámetros legales (esquema referencia): valor vigente por fecha, formato es-CO y avisos de lo
 * que está por vencer. Las calculadoras (C2) piden el valor vigente en la fecha del cálculo y
 * NUNCA siguen con un valor inventado si falta.
 */
import { addDays } from "@/utils/dates";
import type { ParametroLegal } from "./tipos";

export type EstadoVigencia = "vigente" | "proxima" | "vencida";

export function estadoVigencia(p: Pick<ParametroLegal, "vigente_desde" | "vigente_hasta">, hoy: string): EstadoVigencia {
  if (p.vigente_desde > hoy) return "proxima";
  if (p.vigente_hasta && p.vigente_hasta < hoy) return "vencida";
  return "vigente";
}

/** Valor vigente de una clave en una fecha (espejo de referencia.parametro) */
export function valorVigente(lista: ParametroLegal[], clave: string, fecha: string): ParametroLegal | null {
  return (
    lista
      .filter((p) => p.clave === clave && p.vigente_desde <= fecha && (!p.vigente_hasta || p.vigente_hasta >= fecha))
      .sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0] ?? null
  );
}

export class FaltaParametro extends Error {
  constructor(public clave: string, public fecha: string) {
    super(`Falta el valor vigente de «${clave}» para esta fecha. Avísale al equipo de Poku Poku.`);
  }
}

/** Como valorVigente, pero si falta lanza error: un cálculo no sigue sin el valor legal */
export function exigirParametro(lista: ParametroLegal[], clave: string, fecha: string): number {
  const p = valorVigente(lista, clave, fecha);
  if (!p) throw new FaltaParametro(clave, fecha);
  return p.valor;
}

const nf = (max = 3) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: max });

/** «$1.750.905», «8,5 %», «3.500 UVT», «2 SMLMV», «42 h», «15 días», «7:00 p. m.» */
export function formatoParametro(p: Pick<ParametroLegal, "valor" | "unidad">): string {
  const v = p.valor;
  switch (p.unidad) {
    case "cop":
      return `$${nf(0).format(v)}`;
    case "pct":
      return `${nf().format(v)} %`;
    case "uvt":
      return `${nf().format(v)} UVT`;
    case "smlmv":
      return `${nf().format(v)} SMLMV`;
    case "horas":
      return `${nf().format(v)} h`;
    case "dias":
      return `${nf().format(v)} días`;
    case "hora": {
      const h = Math.floor(v);
      const m = Math.round((v - h) * 60);
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
    }
    default:
      return nf().format(v);
  }
}

export interface GrupoParametro {
  clave: string;
  descripcion: string;
  vigente: ParametroLegal | null;
  vigencias: ParametroLegal[];
}

/** Agrupa por clave, con la vigencia de hoy y todas sus vigencias (la más nueva primero) */
export function agruparParametros(lista: ParametroLegal[], hoy: string): GrupoParametro[] {
  const claves = [...new Set(lista.map((p) => p.clave))].sort();
  return claves.map((clave) => {
    const vigencias = lista.filter((p) => p.clave === clave).sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde));
    const vigente = valorVigente(lista, clave, hoy);
    return { clave, descripcion: (vigente ?? vigencias[0]).descripcion, vigente, vigencias };
  });
}

export interface AvisoParametro {
  clave: string;
  texto: string;
  tipo: "falta" | "por_vencer";
}

/**
 * Lo que el admin debe cargar: claves sin valor vigente hoy, y claves cuya vigencia termina en los
 * próximos `dias` sin una vigencia siguiente (ej. la tasa de usura de cada mes).
 */
export function avisosParametros(lista: ParametroLegal[], hoy: string, dias = 15): AvisoParametro[] {
  const avisos: AvisoParametro[] = [];
  for (const g of agruparParametros(lista, hoy)) {
    if (!g.vigente) {
      avisos.push({ clave: g.clave, tipo: "falta", texto: `«${g.clave}» no tiene valor vigente hoy.` });
      continue;
    }
    const hasta = g.vigente.vigente_hasta;
    if (hasta && hasta <= addDays(hoy, dias)) {
      const siguiente = valorVigente(lista, g.clave, addDays(hasta, 1));
      if (!siguiente) avisos.push({ clave: g.clave, tipo: "por_vencer", texto: `«${g.clave}» vence el ${hasta.split("-").reverse().join("/")} y no tiene el valor siguiente.` });
    }
  }
  return avisos;
}
