/**
 * 8 · Liquidación de un empleado (Tuerca). Cesantías, intereses, prima y vacaciones proporcionales
 * con el calendario comercial de 360 días. Supone que las cesantías de años anteriores ya se
 * consignaron al fondo. La indemnización (CST art. 64) es SOLO UN ESTIMADO.
 */
import { ErrorCalculo, dias360, exigirNumero, pct, pesos, req, type Parametros } from "./comun";

export const CLAVES_LIQUIDACION = [
  "smlmv",
  "auxilio_transporte",
  "tope_auxilio_transporte_smlmv",
  "prima_dias_anio",
  "cesantias_dias_anio",
  "intereses_cesantias_pct",
  "vacaciones_dias_habiles",
] as const;

export type MotivoSalida = "renuncia" | "despido_sin_justa_causa" | "despido_justa_causa" | "fin_contrato";
export type TipoContrato = "indefinido" | "fijo";

export const MOTIVOS: { id: MotivoSalida; nombre: string }[] = [
  { id: "renuncia", nombre: "Renuncia" },
  { id: "fin_contrato", nombre: "Se terminó el contrato" },
  { id: "despido_justa_causa", nombre: "Despido con justa causa" },
  { id: "despido_sin_justa_causa", nombre: "Despido sin justa causa" },
];

export interface EntradaLiquidacion {
  salario: number;
  fechaIngreso: string;
  fechaSalida: string;
  motivo: MotivoSalida;
  contrato: TipoContrato;
  /** Solo contrato fijo: fecha en que terminaba */
  fechaFinPactada?: string | null;
  /** Días de vacaciones que ya disfrutó (para descontar) */
  vacacionesTomadas: number;
}

export interface ResultadoLiquidacion {
  diasTrabajados: number;
  diasCesantias: number;
  diasPrima: number;
  cesantias: number;
  intereses: number;
  prima: number;
  diasVacaciones: number;
  vacaciones: number;
  /** Estimado (solo despido sin justa causa); 0 si no aplica */
  indemnizacion: number;
  total: number;
}

const max = (a: string, b: string) => (a > b ? a : b);

export function calcularLiquidacion(e: EntradaLiquidacion, P: Parametros): ResultadoLiquidacion {
  exigirNumero(e.salario, "el salario", { minExclusivo: true });
  exigirNumero(e.vacacionesTomadas, "los días de vacaciones tomados");
  if (!e.fechaIngreso || !e.fechaSalida) throw new ErrorCalculo("Escribe la fecha de ingreso y la de salida.");
  if (e.fechaSalida < e.fechaIngreso) throw new ErrorCalculo("La fecha de salida no puede ser antes del ingreso.");
  const smlmv = req(P, "smlmv");
  const auxilio = e.salario <= req(P, "tope_auxilio_transporte_smlmv") * smlmv ? req(P, "auxilio_transporte") : 0;
  const base = e.salario + auxilio;
  const anio = e.fechaSalida.slice(0, 4);
  const mesSalida = Number(e.fechaSalida.slice(5, 7));

  const diasTrabajados = dias360(e.fechaIngreso, e.fechaSalida);
  const diasCesantias = dias360(max(e.fechaIngreso, `${anio}-01-01`), e.fechaSalida);
  const inicioSemestre = mesSalida <= 6 ? `${anio}-01-01` : `${anio}-07-01`;
  const diasPrima = dias360(max(e.fechaIngreso, inicioSemestre), e.fechaSalida);

  const cesantias = (base * diasCesantias * (req(P, "cesantias_dias_anio") / 30)) / 360;
  const intereses = (cesantias * diasCesantias * pct(req(P, "intereses_cesantias_pct"))) / 360;
  const prima = (base * diasPrima * (req(P, "prima_dias_anio") / 30)) / 360;
  const diasVacaciones = Math.max(0, (diasTrabajados * req(P, "vacaciones_dias_habiles")) / 360 - e.vacacionesTomadas);
  const vacaciones = (e.salario / 30) * diasVacaciones;

  let indemnizacion = 0;
  if (e.motivo === "despido_sin_justa_causa") {
    const diario = e.salario / 30;
    if (e.contrato === "fijo") {
      if (!e.fechaFinPactada) throw new ErrorCalculo("Para un contrato fijo, escribe cuándo terminaba.");
      const faltan = e.fechaFinPactada > e.fechaSalida ? dias360(e.fechaSalida, e.fechaFinPactada) - 1 : 0;
      indemnizacion = diario * Math.max(15, faltan);
    } else {
      const anios = diasTrabajados / 360;
      const alto = e.salario >= 10 * smlmv;
      const primer = alto ? 20 : 30;
      const adicional = alto ? 15 : 20;
      indemnizacion = diario * (primer + Math.max(0, anios - 1) * adicional);
    }
  }

  const r = {
    cesantias: pesos(cesantias),
    intereses: pesos(intereses),
    prima: pesos(prima),
    vacaciones: pesos(vacaciones),
    indemnizacion: pesos(indemnizacion),
  };
  return {
    diasTrabajados,
    diasCesantias,
    diasPrima,
    diasVacaciones: Math.round(diasVacaciones * 100) / 100,
    ...r,
    total: r.cesantias + r.intereses + r.prima + r.vacaciones + r.indemnizacion,
  };
}
