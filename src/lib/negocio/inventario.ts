/**
 * Inventario y proveedores (C5): existencias, alertas, márgenes y deudas, en palabras.
 * Montos en centavos COP; cantidades con hasta dos decimales (1,5 kg).
 */
import { addDays } from "@/utils/dates";
import type { DeudaProveedor, Producto, ProductoParaVender, UnidadProducto } from "./tipos";

export const UNIDADES: { id: UnidadProducto; nombre: string; plural: string; decimales: boolean }[] = [
  { id: "unidad", nombre: "unidad", plural: "unidades", decimales: false },
  { id: "kg", nombre: "kg", plural: "kg", decimales: true },
  { id: "libra", nombre: "libra", plural: "libras", decimales: true },
  { id: "litro", nombre: "litro", plural: "litros", decimales: true },
  { id: "metro", nombre: "metro", plural: "metros", decimales: true },
  { id: "paquete", nombre: "paquete", plural: "paquetes", decimales: false },
  { id: "caja", nombre: "caja", plural: "cajas", decimales: false },
];

const numero = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });

/** «1 libra», «3 libras», «1,5 kg», «0 unidades» */
export function formatoCantidad(cantidad: number, unidad: UnidadProducto): string {
  const u = UNIDADES.find((x) => x.id === unidad) ?? UNIDADES[0];
  return `${numero(cantidad)} ${Math.abs(cantidad) === 1 ? u.nombre : u.plural}`;
}

/** Lee «1,5» o «2» (coma o punto); null si no es un número válido */
export function leerCantidad(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

export type EstadoExistencias = "agotado" | "bajo" | "ok";

export function estadoExistencias(p: Pick<Producto, "existencias" | "minimo">): EstadoExistencias {
  if (p.existencias <= 0) return "agotado";
  if (p.minimo !== null && p.existencias <= p.minimo) return "bajo";
  return "ok";
}

/** Productos activos agotados o en el mínimo, los más urgentes primero */
export function productosPorAcabarse<T extends Pick<Producto, "nombre" | "existencias" | "minimo" | "activo">>(productos: T[]): T[] {
  return productos
    .filter((p) => p.activo && estadoExistencias(p) !== "ok")
    .sort((a, b) => a.existencias - b.existencias || a.nombre.localeCompare(b.nombre, "es"));
}

/** Lo que dice Centavo cuando algo se acaba (null si todo está bien) */
export function alertaCentavo(bajos: Pick<Producto, "nombre" | "existencias" | "unidad">[]): string | null {
  if (!bajos.length) return null;
  if (bajos.length === 1) {
    const p = bajos[0];
    return p.existencias <= 0 ? `Se acabó: ${p.nombre}. Pídele más a tu proveedor.` : `${p.nombre} se está acabando: quedan ${formatoCantidad(p.existencias, p.unidad)}.`;
  }
  const agotados = bajos.filter((p) => p.existencias <= 0).length;
  return agotados ? `${bajos.length} productos por pedir, ${agotados === 1 ? "1 ya se acabó" : `${agotados} ya se acabaron`}.` : `${bajos.length} productos se están acabando.`;
}

/** Ganancia por unidad y margen sobre el precio (null sin costo o con precio 0) */
export function margenProducto(precio: number, costo: number | null): { ganancia: number; pct: number } | null {
  if (costo === null || precio <= 0) return null;
  const ganancia = precio - costo;
  return { ganancia, pct: Math.round((ganancia / precio) * 1000) / 10 };
}

/** Total de una venta con productos (el servidor hace la misma cuenta con el precio guardado) */
export function totalItems(items: { producto_id: string; cantidad: number }[], productos: Pick<ProductoParaVender, "id" | "precio">[]): number {
  return items.reduce((s, it) => s + Math.round((productos.find((p) => p.id === it.producto_id)?.precio ?? 0) * it.cantidad), 0);
}

/** Lo que vale el inventario a costo (solo productos con costo) */
export function valorInventario(productos: Pick<Producto, "existencias" | "costo" | "activo">[]): number {
  return productos.reduce((s, p) => s + (p.activo && p.costo !== null && p.existencias > 0 ? Math.round(p.costo * p.existencias) : 0), 0);
}

/* ───────── Deudas con proveedores ───────── */

export type EstadoDeuda = "pagada" | "vencida" | "pronto" | "al_dia";

export function estadoDeuda(d: Pick<DeudaProveedor, "pagado_en" | "vence_en">, hoy: string): EstadoDeuda {
  if (d.pagado_en) return "pagada";
  if (d.vence_en && d.vence_en < hoy) return "vencida";
  if (d.vence_en && d.vence_en <= addDays(hoy, 7)) return "pronto";
  return "al_dia";
}

export function resumenDeudas(deudas: DeudaProveedor[], hoy: string): { pendiente: number; vencido: number; cantidad: number } {
  const pend = deudas.filter((d) => !d.pagado_en);
  return {
    pendiente: pend.reduce((s, d) => s + d.monto, 0),
    vencido: pend.filter((d) => estadoDeuda(d, hoy) === "vencida").reduce((s, d) => s + d.monto, 0),
    cantidad: pend.length,
  };
}

/** Para la caja proyectada: cada deuda pendiente sale en su fecha (las vencidas, mañana; sin fecha, en 30 días) */
export function fechaSalidaDeuda(d: Pick<DeudaProveedor, "vence_en">, hoy: string): string {
  if (!d.vence_en) return addDays(hoy, 30);
  return d.vence_en <= hoy ? addDays(hoy, 1) : d.vence_en;
}
