/**
 * Ventas, locales y cajas (D1): resumen del día, filtros, cuadre de caja y textos.
 * Montos en centavos COP. La comisión, el neto y el esperado del cierre los pone el servidor (1008).
 */
import { addDays } from "@/utils/dates";
import { formatoMonto } from "./cartera";
import type { Asignacion, CajaVenta, Local, MedioPago, TurnoCaja, Venta } from "./tipos";

export const MEDIOS_VENTA: { id: MedioPago; nombre: string; frase: string }[] = [
  { id: "efectivo", nombre: "Efectivo", frase: "en efectivo" },
  { id: "nequi", nombre: "Nequi", frase: "por Nequi" },
  { id: "breb", nombre: "Bre-B", frase: "por Bre-B" },
  { id: "tarjeta", nombre: "Tarjeta", frase: "con tarjeta" },
  { id: "qr", nombre: "QR", frase: "por QR" },
  { id: "link_pago", nombre: "Link de pago", frase: "por link de pago" },
  { id: "otro", nombre: "Otro", frase: "por otro medio" },
];

export const nombreMedio = (m: MedioPago) => MEDIOS_VENTA.find((x) => x.id === m)?.nombre ?? m;

/** Fecha de Colombia (AAAA-MM-DD) de un instante */
export function fechaBogota(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso));
}

/** Hora de Colombia: «3:45 p. m.» */
export function horaBogota(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(new Date(iso)).replace(/\s/g, " ");
}

export type Rango = "hoy" | "ayer" | "7_dias" | "30_dias";

export const RANGOS: { id: Rango; nombre: string }[] = [
  { id: "hoy", nombre: "Hoy" },
  { id: "ayer", nombre: "Ayer" },
  { id: "7_dias", nombre: "7 días" },
  { id: "30_dias", nombre: "30 días" },
];

export function limitesRango(r: Rango, hoy: string): { desde: string; hasta: string } {
  if (r === "hoy") return { desde: hoy, hasta: hoy };
  if (r === "ayer") return { desde: addDays(hoy, -1), hasta: addDays(hoy, -1) };
  return { desde: addDays(hoy, r === "7_dias" ? -6 : -29), hasta: hoy };
}

export interface FiltroVentas {
  rango: Rango;
  medio: MedioPago | "todos";
  localId: string | "todos";
  cajaId: string | "todas";
  vendedor: string | "todos";
  /** Incluir las anuladas en la lista (nunca cuentan en el resumen) */
  anuladas: boolean;
}

export function filtrarVentas(ventas: Venta[], cajas: CajaVenta[], f: FiltroVentas, hoy: string): Venta[] {
  const { desde, hasta } = limitesRango(f.rango, hoy);
  const localDe = new Map(cajas.map((c) => [c.id, c.local_id]));
  return ventas
    .filter((v) => {
      const d = fechaBogota(v.vendida_en);
      if (d < desde || d > hasta) return false;
      if (f.medio !== "todos" && v.medio_pago !== f.medio) return false;
      if (f.cajaId !== "todas" && v.caja_id !== f.cajaId) return false;
      if (f.localId !== "todos" && localDe.get(v.caja_id) !== f.localId) return false;
      if (f.vendedor !== "todos" && v.creado_por !== f.vendedor) return false;
      if (!f.anuladas && v.anulada_en) return false;
      return true;
    })
    .sort((a, b) => b.vendida_en.localeCompare(a.vendida_en));
}

export interface ResumenVentas {
  total: number;
  neto: number;
  comision: number;
  cantidad: number;
  porMedio: { medio: MedioPago; total: number; cantidad: number }[];
}

/** Totales sin las anuladas */
export function resumenVentas(ventas: Venta[]): ResumenVentas {
  const vigentes = ventas.filter((v) => !v.anulada_en);
  const porMedio = new Map<MedioPago, { total: number; cantidad: number }>();
  for (const v of vigentes) {
    const m = porMedio.get(v.medio_pago) ?? { total: 0, cantidad: 0 };
    porMedio.set(v.medio_pago, { total: m.total + v.monto, cantidad: m.cantidad + 1 });
  }
  return {
    total: vigentes.reduce((s, v) => s + v.monto, 0),
    neto: vigentes.reduce((s, v) => s + v.neto, 0),
    comision: vigentes.reduce((s, v) => s + v.comision, 0),
    cantidad: vigentes.length,
    porMedio: [...porMedio].map(([medio, x]) => ({ medio, ...x })).sort((a, b) => b.total - a.total),
  };
}

/** «Hoy vendiste $480.000: $320.000 en efectivo y $160.000 por Nequi» */
export function fraseResumen(r: ResumenVentas, cuando = "Hoy"): string {
  if (!r.cantidad) return `${cuando} todavía no hay ventas.`;
  const partes = r.porMedio.map((m) => `${formatoMonto(m.total)} ${MEDIOS_VENTA.find((x) => x.id === m.medio)?.frase ?? ""}`.trim());
  const detalle = partes.length === 1 ? partes[0].replace(/^\$[\d.]+ /, "todo ") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
  return `${cuando} vendiste ${formatoMonto(r.total)}: ${detalle}.`;
}

/** Ventas agrupadas por día (de Colombia), del más reciente al más antiguo */
export function porDia(ventas: Venta[]): { fecha: string; ventas: Venta[]; resumen: ResumenVentas }[] {
  const grupos = new Map<string, Venta[]>();
  for (const v of ventas) {
    const d = fechaBogota(v.vendida_en);
    grupos.set(d, [...(grupos.get(d) ?? []), v]);
  }
  return [...grupos]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([fecha, vs]) => ({ fecha, ventas: vs, resumen: resumenVentas(vs) }));
}

/* ───────── Cajas y turnos ───────── */

export function turnoAbierto(caja: Pick<CajaVenta, "id">, turnos: TurnoCaja[]): TurnoCaja | null {
  return turnos.find((t) => t.caja_id === caja.id && !t.cerrado_en) ?? null;
}

/** «Cuadró», «Faltan $50.000», «Sobran $2.000» (el color nunca va solo) */
export function textoDiferencia(diferencia: number | null): { texto: string; estado: "ok" | "warn" | "late" } {
  if (diferencia === null) return { texto: "Sin cuadre", estado: "warn" };
  if (diferencia === 0) return { texto: "Cuadró", estado: "ok" };
  if (diferencia < 0) return { texto: `Faltan ${formatoMonto(-diferencia)}`, estado: "late" };
  return { texto: `Sobran ${formatoMonto(diferencia)}`, estado: "warn" };
}

/** Lo que lleva vendido un turno (vigente), para mostrar a dueño y admin mientras la caja está abierta */
export function vendidoEnTurno(turno: Pick<TurnoCaja, "id">, ventas: Venta[]): ResumenVentas {
  return resumenVentas(ventas.filter((v) => v.turno_id === turno.id));
}

/** Locales con sus cajas, en orden */
export function localesConCajas(locales: Local[], cajas: CajaVenta[]): { local: Local; cajas: CajaVenta[] }[] {
  return [...locales]
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"))
    .map((local) => ({ local, cajas: cajas.filter((c) => c.local_id === local.id).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es")) }));
}

/* ───────── D5 · Colaboradores por local ───────── */

/** Espejo de negocio.caja_permitida (1012): sin asignaciones, cualquier caja; con asignaciones, solo las suyas */
export function cajaPermitida(asignaciones: Asignacion[], miembroId: string, caja: Pick<CajaVenta, "id" | "local_id">): boolean {
  const suyas = asignaciones.filter((a) => a.miembro_id === miembroId);
  return !suyas.length || suyas.some((a) => a.local_id === caja.local_id && (a.caja_id === null || a.caja_id === caja.id));
}

/** «Todas las cajas» · «Local principal» · «Local principal: Caja 1 y Caja 2» */
export function textoAsignaciones(asignaciones: Asignacion[], miembroId: string, locales: Local[], cajas: CajaVenta[]): string {
  const suyas = asignaciones.filter((a) => a.miembro_id === miembroId);
  if (!suyas.length) return "Todas las cajas";
  const unir = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "");
  return locales
    .filter((l) => suyas.some((a) => a.local_id === l.id))
    .sort((a, b) => a.orden - b.orden)
    .map((l) => {
      const delLocal = suyas.filter((a) => a.local_id === l.id);
      if (delLocal.some((a) => a.caja_id === null)) return l.nombre;
      const nombres = cajas.filter((c) => delLocal.some((a) => a.caja_id === c.id)).sort((a, b) => a.orden - b.orden).map((c) => c.nombre);
      return `${l.nombre}: ${unir(nombres)}`;
    })
    .join(" · ");
}

/** Ventas (sin anuladas) agrupadas por quien vendió, de mayor a menor */
export function ventasPorVendedor(ventas: Venta[]): { creado_por: string; resumen: ResumenVentas }[] {
  const grupos = new Map<string, Venta[]>();
  for (const x of ventas) if (!x.anulada_en) grupos.set(x.creado_por, [...(grupos.get(x.creado_por) ?? []), x]);
  return [...grupos].map(([creado_por, vs]) => ({ creado_por, resumen: resumenVentas(vs) })).sort((a, b) => b.resumen.total - a.resumen.total);
}
