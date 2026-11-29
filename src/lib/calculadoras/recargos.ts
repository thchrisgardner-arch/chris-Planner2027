/**
 * 7 · Domingos, festivos, nocturnos y horas extra (Tic).
 * Valor de la hora = salario ÷ horas al mes de la jornada vigente (42 h → 210 h desde el 15/07/2026).
 * Dentro de la jornada solo se suma el RECARGO (la hora ya está en el salario); las horas extra se pagan
 * completas con su recargo. El recargo dominical cambia por etapas (Ley 2466 de 2025): se toma el vigente
 * en la fecha del trabajo.
 */
import { ErrorCalculo, exigirNumero, pct, pesos, req, type Parametros } from "./comun";

export const CLAVES_RECARGOS = [
  "smlmv",
  "horas_mes_divisor",
  "recargo_nocturno_pct",
  "extra_diurna_pct",
  "extra_nocturna_pct",
  "recargo_dominical_pct",
  "inicio_jornada_nocturna",
  "fin_jornada_nocturna",
] as const;

export type TipoHora =
  | "nocturna"
  | "dominical"
  | "dominical_nocturna"
  | "extra_diurna"
  | "extra_nocturna"
  | "extra_dominical_diurna"
  | "extra_dominical_nocturna";

export const TIPOS_HORA: { id: TipoHora; nombre: string; dentroJornada: boolean }[] = [
  { id: "dominical", nombre: "Domingo o festivo, de día (dentro de la jornada)", dentroJornada: true },
  { id: "dominical_nocturna", nombre: "Domingo o festivo, de noche (dentro de la jornada)", dentroJornada: true },
  { id: "nocturna", nombre: "De noche, entre semana (dentro de la jornada)", dentroJornada: true },
  { id: "extra_diurna", nombre: "Hora extra de día", dentroJornada: false },
  { id: "extra_nocturna", nombre: "Hora extra de noche", dentroJornada: false },
  { id: "extra_dominical_diurna", nombre: "Hora extra en domingo o festivo, de día", dentroJornada: false },
  { id: "extra_dominical_nocturna", nombre: "Hora extra en domingo o festivo, de noche", dentroJornada: false },
];

/** Cuántas veces el valor de la hora se paga ADEMÁS del salario, por tipo de hora */
export function factorHora(tipo: TipoHora, P: Parametros): number {
  const noct = pct(req(P, "recargo_nocturno_pct"));
  const dom = pct(req(P, "recargo_dominical_pct"));
  const exD = pct(req(P, "extra_diurna_pct"));
  const exN = pct(req(P, "extra_nocturna_pct"));
  switch (tipo) {
    case "nocturna":
      return noct;
    case "dominical":
      return dom;
    case "dominical_nocturna":
      return dom + noct;
    case "extra_diurna":
      return 1 + exD;
    case "extra_nocturna":
      return 1 + exN;
    case "extra_dominical_diurna":
      return 1 + dom + exD;
    case "extra_dominical_nocturna":
      return 1 + dom + exN;
  }
}

export interface LineaRecargo {
  tipo: TipoHora;
  personas: number;
  dias: number;
  horasPorDia: number;
}

export interface ResultadoRecargos {
  valorHora: number;
  lineas: (LineaRecargo & { factor: number; horas: number; valor: number })[];
  total: number;
}

export function calcularRecargos(salario: number, lineas: LineaRecargo[], P: Parametros): ResultadoRecargos {
  exigirNumero(salario, "el salario", { minExclusivo: true });
  if (!lineas.length) throw new ErrorCalculo("Agrega al menos un turno.");
  const valorHora = salario / req(P, "horas_mes_divisor");
  const detalle = lineas.map((l) => {
    exigirNumero(l.personas, "las personas", { min: 1 });
    exigirNumero(l.dias, "los días", { min: 1 });
    exigirNumero(l.horasPorDia, "las horas por día", { minExclusivo: true });
    if (l.horasPorDia > 24) throw new ErrorCalculo("Un día tiene máximo 24 horas.");
    const factor = factorHora(l.tipo, P);
    const horas = l.personas * l.dias * l.horasPorDia;
    return { ...l, factor, horas, valor: pesos(horas * valorHora * factor) };
  });
  return { valorHora: pesos(valorHora), lineas: detalle, total: detalle.reduce((t, l) => t + l.valor, 0) };
}
