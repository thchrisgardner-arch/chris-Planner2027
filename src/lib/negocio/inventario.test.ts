import { describe, expect, it } from "vitest";
import { alertaCentavo, estadoDeuda, estadoExistencias, fechaSalidaDeuda, formatoCantidad, leerCantidad, margenProducto, productosPorAcabarse, resumenDeudas, totalItems, valorInventario } from "./inventario";
import type { DeudaProveedor } from "./tipos";

const HOY = "2026-11-29";
const p = (nombre: string, existencias: number, minimo: number | null, activo = true) => ({ nombre, existencias, minimo, activo, unidad: "libra" as const });

describe("existencias", () => {
  it("cantidades en palabras", () => {
    expect(formatoCantidad(1, "libra")).toBe("1 libra");
    expect(formatoCantidad(3, "libra")).toBe("3 libras");
    expect(formatoCantidad(1.5, "kg")).toBe("1,5 kg");
    expect(formatoCantidad(0, "unidad")).toBe("0 unidades");
  });
  it("lee cantidades con coma o punto", () => {
    expect(leerCantidad("1,5")).toBe(1.5);
    expect(leerCantidad("2")).toBe(2);
    expect(leerCantidad("-3")).toBe(-3);
    expect(leerCantidad("1,555")).toBeNull();
    expect(leerCantidad("dos")).toBeNull();
  });
  it("agotado, bajo o bien", () => {
    expect(estadoExistencias(p("a", 0, 5))).toBe("agotado");
    expect(estadoExistencias(p("a", 5, 5))).toBe("bajo");
    expect(estadoExistencias(p("a", 6, 5))).toBe("ok");
    expect(estadoExistencias(p("a", 2, null))).toBe("ok");
  });
  it("los que se acaban, primero los más urgentes y sin los inactivos", () => {
    const lista = [p("Arroz", 4, 10), p("Panela", 0, 5), p("Aceite", 14, 5), p("Viejo", 0, 5, false)];
    expect(productosPorAcabarse(lista).map((x) => x.nombre)).toEqual(["Panela", "Arroz"]);
  });
});

describe("alerta de Centavo", () => {
  it("habla de un producto o de varios", () => {
    expect(alertaCentavo([])).toBeNull();
    expect(alertaCentavo([p("Arroz", 4, 10)])).toBe("Arroz se está acabando: quedan 4 libras.");
    expect(alertaCentavo([p("Panela", 0, 5)])).toBe("Se acabó: Panela. Pídele más a tu proveedor.");
    expect(alertaCentavo([p("Panela", 0, 5), p("Arroz", 4, 10)])).toBe("2 productos por pedir, 1 ya se acabó.");
    expect(alertaCentavo([p("A", 1, 5), p("B", 2, 5)])).toBe("2 productos se están acabando.");
  });
});

describe("plata del inventario", () => {
  it("margen sobre el precio", () => {
    expect(margenProducto(280_000, 210_000)).toEqual({ ganancia: 70_000, pct: 25 });
    expect(margenProducto(280_000, null)).toBeNull();
    expect(margenProducto(0, 100)).toBeNull();
  });
  it("total de una venta con productos y valor a costo", () => {
    const productos = [{ id: "a", precio: 280_000 }, { id: "b", precio: 60_000 }];
    expect(totalItems([{ producto_id: "a", cantidad: 1.5 }, { producto_id: "b", cantidad: 12 }], productos)).toBe(1_140_000);
    expect(valorInventario([{ existencias: 4, costo: 210_000, activo: true }, { existencias: 0, costo: 100, activo: true }, { existencias: 3, costo: null, activo: true }])).toBe(840_000);
  });
});

describe("deudas con proveedores", () => {
  const deuda = (monto: number, vence_en: string | null, pagado_en: string | null = null): DeudaProveedor => ({ id: String(monto), negocio_id: "n", proveedor_id: "p", concepto: "x", monto, vence_en, pagado_en, movimiento_id: null, created_at: "" });
  it("estado según la fecha", () => {
    expect(estadoDeuda(deuda(1, "2026-11-20"), HOY)).toBe("vencida");
    expect(estadoDeuda(deuda(1, "2026-12-04"), HOY)).toBe("pronto");
    expect(estadoDeuda(deuda(1, "2026-12-20"), HOY)).toBe("al_dia");
    expect(estadoDeuda(deuda(1, "2026-11-20", "2026-11-21"), HOY)).toBe("pagada");
  });
  it("resumen y fecha en la caja proyectada", () => {
    const r = resumenDeudas([deuda(100, "2026-11-20"), deuda(50, "2026-12-20"), deuda(70, null, "2026-11-01")], HOY);
    expect(r).toEqual({ pendiente: 150, vencido: 100, cantidad: 2 });
    expect(fechaSalidaDeuda(deuda(1, "2026-11-20"), HOY)).toBe("2026-11-30");
    expect(fechaSalidaDeuda(deuda(1, null), HOY)).toBe("2026-12-29");
    expect(fechaSalidaDeuda(deuda(1, "2026-12-10"), HOY)).toBe("2026-12-10");
  });
});
