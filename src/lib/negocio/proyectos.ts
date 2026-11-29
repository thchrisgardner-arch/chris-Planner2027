/**
 * N4 · De la cotización al cobro: totales (espejo del servidor, 1014), estados, horas y rentabilidad.
 * Montos en centavos.
 */
import type { Cotizacion, EstadoCotizacion, EstadoProyecto, EstadoTarea, FinanzasProyecto, NuevoItemCotizacion, RegistroHoras } from "./tipos";

export const ESTADO_COTIZACION: Record<EstadoCotizacion, { nombre: string; estado: "ok" | "warn" | "late" | null }> = {
  borrador: { nombre: "Borrador", estado: null },
  enviada: { nombre: "Enviada", estado: "warn" },
  aprobada: { nombre: "Aprobada", estado: "ok" },
  rechazada: { nombre: "Rechazada", estado: "late" },
};

export const ESTADO_PROYECTO: Record<EstadoProyecto, string> = { activo: "Activo", pausado: "En pausa", terminado: "Terminado" };
export const ESTADO_TAREA: Record<EstadoTarea, string> = { pendiente: "Pendiente", en_curso: "En curso", hecha: "Hecha" };

/** «COT-0007» */
export function numeroCotizacion(n: number): string {
  return `COT-${String(n).padStart(4, "0")}`;
}

/** Espejo de negocio.totales_cotizacion (1014) */
export function totalesCotizacion(items: Pick<NuevoItemCotizacion, "cantidad" | "valor_unitario">[], incluyeIva: boolean, ivaPct: number): { subtotal: number; iva: number; total: number } {
  const subtotal = items.reduce((s, i) => s + Math.round(i.cantidad * i.valor_unitario), 0);
  const iva = incluyeIva ? Math.round((subtotal * ivaPct) / 100) : 0;
  return { subtotal, iva, total: subtotal + iva };
}

/** ¿Venció la validez de una cotización enviada? */
export function cotizacionVencida(c: Pick<Cotizacion, "estado" | "validez_hasta">, hoy: string): boolean {
  return c.estado === "enviada" && !!c.validez_hasta && c.validez_hasta < hoy;
}

/** Embudo: cuánto hay en borrador, enviado (por aprobar) y aprobado */
export function resumenCotizaciones(cotizaciones: Cotizacion[]): Record<EstadoCotizacion, { cantidad: number; total: number }> {
  const r = { borrador: { cantidad: 0, total: 0 }, enviada: { cantidad: 0, total: 0 }, aprobada: { cantidad: 0, total: 0 }, rechazada: { cantidad: 0, total: 0 } };
  for (const c of cotizaciones) {
    if (c.moneda !== "COP") continue;
    r[c.estado].cantidad++;
    r[c.estado].total += c.total;
  }
  return r;
}

/** De lo enviado y decidido, cuánto se aprobó (null si todavía no hay decisiones) */
export function tasaAprobacion(cotizaciones: Pick<Cotizacion, "estado">[]): number | null {
  const decididas = cotizaciones.filter((c) => c.estado === "aprobada" || c.estado === "rechazada");
  if (!decididas.length) return null;
  return Math.round((decididas.filter((c) => c.estado === "aprobada").length / decididas.length) * 100);
}

/* ───────── Horas ───────── */

/** «45 min», «2 h», «2 h 15 min» */
export function formatoHoras(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = Math.round(minutos % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** «01:05:09» para el cronómetro */
export function relojCronometro(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function minutosDe(horas: Pick<RegistroHoras, "minutos">[]): number {
  return horas.reduce((s, h) => s + h.minutos, 0);
}

/** Lee «1:30», «1,5», «90 min» o «2 h» → minutos (null si no se entiende o pasa de 24 h) */
export function leerDuracion(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, " ");
  let min: number | null = null;
  const hm = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  const horas = /^(\d+(?:[.,]\d+)?)\s*(h|hora|horas)?$/.exec(t);
  const minutos = /^(\d+)\s*(m|min|minutos)$/.exec(t);
  if (hm) min = Number(hm[1]) * 60 + Number(hm[2]);
  else if (minutos) min = Number(minutos[1]);
  else if (horas) min = Math.round(Number(horas[1].replace(",", ".")) * 60);
  return min && min > 0 && min <= 1440 ? min : null;
}

/* ───────── Rentabilidad (solo dueño y admin) ───────── */

export interface Rentabilidad {
  minutos: number;
  /** Lo que cuesta el tiempo del equipo (horas × costo por hora) */
  costo: number;
  /** Horas sin costo por hora definido (no entran al costo) */
  minutosSinCosto: number;
  ingreso: number | null;
  ganancia: number | null;
  margenPct: number | null;
  /** Cuánto del presupuesto se lleva el tiempo (para avisar si se pasa) */
  consumoPct: number | null;
}

export function rentabilidadProyecto(
  finanzas: Pick<FinanzasProyecto, "presupuesto" | "moneda"> | null | undefined,
  horas: Pick<RegistroHoras, "miembro_id" | "minutos">[],
  costos: { miembro_id: string; costo_hora: number }[],
): Rentabilidad {
  const costoDe = new Map(costos.map((c) => [c.miembro_id, c.costo_hora]));
  let costo = 0;
  let minutosSinCosto = 0;
  for (const h of horas) {
    const ch = costoDe.get(h.miembro_id);
    if (ch === undefined) minutosSinCosto += h.minutos;
    else costo += Math.round((h.minutos / 60) * ch);
  }
  const minutos = minutosDe(horas);
  const ingreso = finanzas?.presupuesto != null && finanzas.moneda === "COP" ? finanzas.presupuesto : null;
  const ganancia = ingreso !== null ? ingreso - costo : null;
  return {
    minutos,
    costo,
    minutosSinCosto,
    ingreso,
    ganancia,
    margenPct: ingreso ? Math.round(((ingreso - costo) / ingreso) * 1000) / 10 : null,
    consumoPct: ingreso ? Math.round((costo / ingreso) * 100) : null,
  };
}

/* ───────── Cronómetro (vive en este dispositivo hasta que se detiene) ───────── */

export interface CronometroActivo {
  negocioId: string;
  proyectoId: string | null;
  nota: string;
  /** ISO */
  inicio: string;
}

const CLAVE_CRONO = "poku:negocio-cronometro";

export function leerCronometro(negocioId: string): CronometroActivo | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(CLAVE_CRONO) ?? "null") as CronometroActivo | null;
    return c && c.negocioId === negocioId && !Number.isNaN(Date.parse(c.inicio)) ? c : null;
  } catch {
    return null;
  }
}

export function guardarCronometro(c: CronometroActivo | null) {
  try {
    if (c) window.localStorage.setItem(CLAVE_CRONO, JSON.stringify(c));
    else window.localStorage.removeItem(CLAVE_CRONO);
  } catch {
    /* sin almacenamiento: el cronómetro dura mientras la página esté abierta */
  }
}
