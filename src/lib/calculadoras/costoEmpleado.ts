/**
 * 6 · Costo real de un empleado (Tuerca), por mes.
 * Salario + auxilio de transporte (hasta 2 SMLMV) + prima + cesantías + intereses + vacaciones
 * + aportes del empleador (salud, pensión, ARL, caja, ICBF, SENA). La exoneración (ET art. 114-1)
 * quita salud, ICBF y SENA para salarios de menos de 10 SMLMV: «verifícalo con tu contador».
 */
import { ErrorCalculo, exigirNumero, pct, pesos, req, type Parametros } from "./comun";
import type { ClaseRiesgo } from "./independiente";

export const CLAVES_COSTO_EMPLEADO = [
  "smlmv",
  "auxilio_transporte",
  "tope_auxilio_transporte_smlmv",
  "prima_dias_anio",
  "cesantias_dias_anio",
  "intereses_cesantias_pct",
  "vacaciones_dias_habiles",
  "salud_empleador_pct",
  "pension_empleador_pct",
  "caja_compensacion_pct",
  "icbf_pct",
  "sena_pct",
  "exoneracion_tope_smlmv",
  "arl_clase_1_pct",
  "arl_clase_2_pct",
  "arl_clase_3_pct",
  "arl_clase_4_pct",
  "arl_clase_5_pct",
] as const;

export interface EntradaCostoEmpleado {
  salario: number;
  arlClase: ClaseRiesgo;
  /** El negocio marca que tiene la exoneración del ET art. 114-1 */
  exonerado: boolean;
}

export interface LineaCosto {
  clave: string;
  nombre: string;
  valor: number;
  grupo: "pago" | "prestaciones" | "aportes";
}

export interface ResultadoCostoEmpleado {
  lineas: LineaCosto[];
  total: number;
  /** Cuánto más que el salario cuesta (en %) */
  sobreSalarioPct: number;
  auxilio: number;
  /** La exoneración aplica de verdad (salario por debajo del tope) */
  exoneracionAplica: boolean;
  bajoMinimo: boolean;
}

export function calcularCostoEmpleado(e: EntradaCostoEmpleado, P: Parametros): ResultadoCostoEmpleado {
  exigirNumero(e.salario, "el salario", { minExclusivo: true });
  if (![1, 2, 3, 4, 5].includes(e.arlClase)) throw new ErrorCalculo("Elige la clase de riesgo de la ARL.");
  const smlmv = req(P, "smlmv");
  const s = e.salario;
  const auxilio = s <= req(P, "tope_auxilio_transporte_smlmv") * smlmv ? req(P, "auxilio_transporte") : 0;
  const basePrestaciones = s + auxilio; // el auxilio cuenta para prima y cesantías, no para vacaciones ni aportes
  const cesantias = (basePrestaciones * req(P, "cesantias_dias_anio")) / 360;
  const exoneracionAplica = e.exonerado && s < req(P, "exoneracion_tope_smlmv") * smlmv;
  const lineas: LineaCosto[] = [
    { clave: "salario", nombre: "Salario", valor: pesos(s), grupo: "pago" },
    { clave: "auxilio", nombre: "Auxilio de transporte", valor: pesos(auxilio), grupo: "pago" },
    { clave: "prima", nombre: "Prima de servicios", valor: pesos((basePrestaciones * req(P, "prima_dias_anio")) / 360), grupo: "prestaciones" },
    { clave: "cesantias", nombre: "Cesantías", valor: pesos(cesantias), grupo: "prestaciones" },
    { clave: "intereses", nombre: "Intereses de cesantías", valor: pesos(cesantias * pct(req(P, "intereses_cesantias_pct"))), grupo: "prestaciones" },
    { clave: "vacaciones", nombre: "Vacaciones", valor: pesos((s * req(P, "vacaciones_dias_habiles")) / 360), grupo: "prestaciones" },
    { clave: "salud", nombre: "Salud", valor: exoneracionAplica ? 0 : pesos(s * pct(req(P, "salud_empleador_pct"))), grupo: "aportes" },
    { clave: "pension", nombre: "Pensión", valor: pesos(s * pct(req(P, "pension_empleador_pct"))), grupo: "aportes" },
    { clave: "arl", nombre: `ARL (riesgo ${["I", "II", "III", "IV", "V"][e.arlClase - 1]})`, valor: pesos(s * pct(req(P, `arl_clase_${e.arlClase}_pct`))), grupo: "aportes" },
    { clave: "caja", nombre: "Caja de compensación", valor: pesos(s * pct(req(P, "caja_compensacion_pct"))), grupo: "aportes" },
    { clave: "icbf", nombre: "ICBF", valor: exoneracionAplica ? 0 : pesos(s * pct(req(P, "icbf_pct"))), grupo: "aportes" },
    { clave: "sena", nombre: "SENA", valor: exoneracionAplica ? 0 : pesos(s * pct(req(P, "sena_pct"))), grupo: "aportes" },
  ];
  const total = lineas.reduce((t, l) => t + l.valor, 0);
  return { lineas, total, sobreSalarioPct: ((total - s) / s) * 100, auxilio: pesos(auxilio), exoneracionAplica, bajoMinimo: s < smlmv };
}
