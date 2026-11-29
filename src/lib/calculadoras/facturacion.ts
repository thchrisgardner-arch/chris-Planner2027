/**
 * 9 · ¿Debo facturar electrónicamente? (Tic). Orientación, no concepto legal.
 * Base: ET arts. 437 (par. 3), 616-1 y 616-2; Resolución DIAN 000165 de 2023, arts. 7 y 8
 * (los no responsables de IVA del par. 3 del art. 437 no están obligados si cumplen TODOS los requisitos).
 */
import { exigirNumero, req, type Parametros } from "./comun";

export const CLAVES_FACTURACION = ["uvt", "tope_no_responsable_iva_uvt"] as const;

export type Respuesta = "si" | "no" | "no_se";

export interface EntradaFacturacion {
  /** ¿Es una empresa (sociedad, SAS…)? */
  esEmpresa: boolean;
  /** ¿Estás en el Régimen Simple? */
  regimenSimple: Respuesta;
  /** ¿Eres responsable de IVA (cobras IVA)? */
  responsableIva: Respuesta;
  /** Ingresos brutos del año pasado (o lo que llevas este año, el mayor), en pesos */
  ingresosAnio: number;
  /** Número de locales o establecimientos */
  establecimientos: number;
}

export type Veredicto = "si" | "no" | "contador";

export interface ResultadoFacturacion {
  veredicto: Veredicto;
  titulo: string;
  razones: string[];
  topePesos: number;
}

const fmt = (n: number) => `$${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(n)}`;

export function evaluarFacturacion(e: EntradaFacturacion, P: Parametros): ResultadoFacturacion {
  exigirNumero(e.ingresosAnio, "tus ingresos del año");
  exigirNumero(e.establecimientos, "el número de locales", { min: 1 });
  const topeUvt = req(P, "tope_no_responsable_iva_uvt");
  const topePesos = topeUvt * req(P, "uvt");
  const si = (razones: string[]): ResultadoFacturacion => ({ veredicto: "si", titulo: "Probablemente sí", razones, topePesos });

  if (e.esEmpresa) return si(["Las empresas (sociedades, SAS) están obligadas a facturar electrónicamente."]);
  if (e.regimenSimple === "si") return si(["Quienes están en el Régimen Simple deben facturar electrónicamente."]);
  if (e.responsableIva === "si") return si(["Si eres responsable de IVA, debes facturar electrónicamente."]);

  const razones: string[] = [];
  if (e.ingresosAnio >= topePesos) razones.push(`Tus ingresos (${fmt(e.ingresosAnio)}) llegan al tope de ${new Intl.NumberFormat("es-CO").format(topeUvt)} UVT (${fmt(topePesos)}): pasarías a ser responsable de IVA.`);
  if (e.establecimientos > 1) razones.push("Tienes más de un local: para no ser responsable de IVA solo puedes tener uno.");
  if (razones.length) return si(razones);

  const dudas: string[] = [];
  if (e.regimenSimple === "no_se" || e.responsableIva === "no_se") dudas.push("No tienes claro tu régimen o si eres responsable de IVA: revísalo en tu RUT.");
  if (e.ingresosAnio >= topePesos * 0.9) dudas.push(`Estás cerca del tope de ${fmt(topePesos)}: si lo pasas, cambia todo.`);
  if (dudas.length) return { veredicto: "contador", titulo: "Habla con tu contador", razones: dudas, topePesos };

  return {
    veredicto: "no",
    titulo: "Probablemente no",
    razones: [
      `Como persona natural no responsable de IVA (ingresos por debajo de ${fmt(topePesos)} y un solo local), no estarías obligado a facturar electrónicamente.`,
      "Ojo: también cuentan tus contratos y consignaciones del año, y no tener franquicias ni concesiones. Confírmalo en tu RUT.",
    ],
    topePesos,
  };
}
