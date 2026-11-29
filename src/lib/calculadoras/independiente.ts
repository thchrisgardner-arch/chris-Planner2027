/**
 * 5 · Seguridad social del independiente (Tic).
 * IBC = max(40 % × (ingresos − costos), 1 SMLMV), con tope de 25 SMLMV (Ley 2277 de 2022, art. 89).
 * Salud 12,5 %, pensión 16 %, ARL opcional por clase de riesgo y Fondo de Solidaridad desde 4 SMLMV.
 * Los aportes se redondean al múltiplo de $100 superior, como en la planilla PILA.
 */
import { arribaA, exigirNumero, pct, req, type Parametros } from "./comun";

export const CLAVES_INDEPENDIENTE = [
  "smlmv",
  "ibc_independiente_pct",
  "ibc_minimo_smlmv",
  "ibc_maximo_smlmv",
  "salud_independiente_pct",
  "pension_independiente_pct",
  "fsp_desde_smlmv",
  "fsp_4_16_pct",
  "fsp_16_17_pct",
  "fsp_17_18_pct",
  "fsp_18_19_pct",
  "fsp_19_20_pct",
  "fsp_mas_20_pct",
  "arl_clase_1_pct",
  "arl_clase_2_pct",
  "arl_clase_3_pct",
  "arl_clase_4_pct",
  "arl_clase_5_pct",
] as const;

export type ClaseRiesgo = 1 | 2 | 3 | 4 | 5;

export interface EntradaIndependiente {
  /** Ingresos del mes (sin IVA), en pesos */
  ingresos: number;
  /** Costos del mes que puedes restar (opcional) */
  costos: number;
  /** null: sin ARL */
  arlClase: ClaseRiesgo | null;
}

export interface ResultadoIndependiente {
  ibc: number;
  salud: number;
  pension: number;
  fsp: number;
  arl: number;
  total: number;
  /** Ingresos netos por debajo de 1 SMLMV: no estarías obligado a cotizar como independiente */
  noObligado: boolean;
  /** La base quedó en el mínimo o en el tope */
  enMinimo: boolean;
  enTope: boolean;
}

/** % del Fondo de Solidaridad Pensional según la base, en SMLMV */
export function porcentajeFsp(ibcEnSmlmv: number, P: Parametros): number {
  if (ibcEnSmlmv < req(P, "fsp_desde_smlmv")) return 0;
  if (ibcEnSmlmv < 16) return req(P, "fsp_4_16_pct");
  if (ibcEnSmlmv < 17) return req(P, "fsp_16_17_pct");
  if (ibcEnSmlmv < 18) return req(P, "fsp_17_18_pct");
  if (ibcEnSmlmv < 19) return req(P, "fsp_18_19_pct");
  if (ibcEnSmlmv <= 20) return req(P, "fsp_19_20_pct");
  return req(P, "fsp_mas_20_pct");
}

export function calcularIndependiente(e: EntradaIndependiente, P: Parametros): ResultadoIndependiente {
  exigirNumero(e.ingresos, "los ingresos");
  exigirNumero(e.costos, "los costos");
  const smlmv = req(P, "smlmv");
  const neto = Math.max(0, e.ingresos - e.costos);
  const minimo = req(P, "ibc_minimo_smlmv") * smlmv;
  const tope = req(P, "ibc_maximo_smlmv") * smlmv;
  const base = neto * pct(req(P, "ibc_independiente_pct"));
  const ibc = Math.ceil(Math.min(Math.max(base, minimo), tope));
  const salud = arribaA(ibc * pct(req(P, "salud_independiente_pct")), 100);
  const pension = arribaA(ibc * pct(req(P, "pension_independiente_pct")), 100);
  const fsp = arribaA(ibc * pct(porcentajeFsp(ibc / smlmv, P)), 100);
  const arl = e.arlClase ? arribaA(ibc * pct(req(P, `arl_clase_${e.arlClase}_pct`)), 100) : 0;
  return {
    ibc,
    salud,
    pension,
    fsp,
    arl,
    total: salud + pension + fsp + arl,
    noObligado: neto < smlmv,
    enMinimo: base <= minimo,
    enTope: base >= tope,
  };
}
