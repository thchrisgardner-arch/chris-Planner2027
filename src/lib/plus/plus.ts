/**
 * Poku Poku Plus (prototipo). El pago es SIMULADO: no hay cobro, ni pasarela, ni datos de tarjeta. Activar Plus
 * solo cambia este estado en el dispositivo (en demo vive en memoria, como todo lo demás).
 *
 * Lo que Plus hace hoy en la App: reparar la racha gratis, sin gastar XP, hasta 2 veces por mes (aunque no
 * alcance el XP). Las demás ventajas se muestran como «Pronto».
 */
import { crearAlmacen } from "@/lib/almacenLocal";

export type PlanPlus = "mensual" | "anual";
export type ResultadoPago = "aprobado" | "rechazado";

export interface EstadoPlus {
  version: 1;
  activo: boolean;
  plan: PlanPlus | null;
  /** Día en que se activó (AAAA-MM-DD) */
  desde: string | null;
  /** Reparaciones gratis usadas por mes: { "2026-12": 1 } */
  reparaciones: Record<string, number>;
}

export const REPARACIONES_MES = 2;

export const BENEFICIOS_PLUS = [
  { id: "racha", titulo: "Racha a salvo", texto: "Repara tu racha gratis 2 veces al mes, sin gastar XP.", listo: true },
  { id: "centavo", titulo: "Centavo sin límite", texto: "Pregúntale, dicta gastos y detecta capítulos cuando quieras.", listo: false },
  { id: "dispositivos", titulo: "Celular y computador", texto: "Tus datos sincronizados y con respaldo.", listo: false },
  { id: "ropa", titulo: "Ropa exclusiva", texto: "Accesorios y colores solo para Plus.", listo: false },
  { id: "informes", titulo: "Informes y exportar", texto: "Tu año completo, en PDF o Excel.", listo: false },
] as const;

export const vacioPlus = (): EstadoPlus => ({ version: 1, activo: false, plan: null, desde: null, reparaciones: {} });

export function migrarPlus(crudo: Record<string, unknown>): EstadoPlus {
  const v = vacioPlus();
  const plan = crudo.plan === "mensual" || crudo.plan === "anual" ? crudo.plan : null;
  const reparaciones: Record<string, number> = {};
  if (crudo.reparaciones && typeof crudo.reparaciones === "object") {
    for (const [k, n] of Object.entries(crudo.reparaciones as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}$/.test(k) && typeof n === "number" && n >= 0) reparaciones[k] = Math.min(REPARACIONES_MES, Math.floor(n));
    }
  }
  const activo = crudo.activo === true && plan !== null;
  return { ...v, activo, plan: activo ? plan : null, desde: activo && typeof crudo.desde === "string" ? crudo.desde : null, reparaciones };
}

export const almacenPlus = crearAlmacen<EstadoPlus>("poku:plus", vacioPlus, migrarPlus);

const mesDe = (hoy: string) => hoy.slice(0, 7);

export function activarPlus(e: EstadoPlus, plan: PlanPlus, hoy: string): EstadoPlus {
  return { ...e, activo: true, plan, desde: hoy };
}

export function cancelarPlus(e: EstadoPlus): EstadoPlus {
  return { ...e, activo: false, plan: null, desde: null };
}

/** Reparaciones gratis que quedan este mes (0 si no tiene Plus) */
export function reparacionesLibres(e: EstadoPlus, hoy: string): number {
  if (!e.activo) return 0;
  return Math.max(0, REPARACIONES_MES - (e.reparaciones[mesDe(hoy)] ?? 0));
}

export function usarReparacion(e: EstadoPlus, hoy: string): EstadoPlus {
  const mes = mesDe(hoy);
  return { ...e, reparaciones: { ...e.reparaciones, [mes]: Math.min(REPARACIONES_MES, (e.reparaciones[mes] ?? 0) + 1) } };
}

/** Pago de mentira: espera un momento y devuelve el resultado que la persona eligió para la prueba */
export function simularPago(resultado: ResultadoPago, espera = 1200): Promise<ResultadoPago> {
  return new Promise((r) => setTimeout(() => r(resultado), espera));
}
