import { describe, expect, it } from "vitest";
import { cotizacionVencida, formatoHoras, leerDuracion, numeroCotizacion, relojCronometro, rentabilidadProyecto, resumenCotizaciones, tasaAprobacion, totalesCotizacion } from "./proyectos";
import type { Cotizacion } from "./tipos";

describe("cotizaciones", () => {
  it("número y totales como el servidor", () => {
    expect(numeroCotizacion(7)).toBe("COT-0007");
    expect(totalesCotizacion([{ cantidad: 1, valor_unitario: 120_000_000 }, { cantidad: 2.5, valor_unitario: 8_000_000 }], true, 19)).toEqual({ subtotal: 140_000_000, iva: 26_600_000, total: 166_600_000 });
    expect(totalesCotizacion([{ cantidad: 3, valor_unitario: 1_000 }], false, 19)).toEqual({ subtotal: 3_000, iva: 0, total: 3_000 });
  });
  it("vencida solo si está enviada y pasó la fecha", () => {
    expect(cotizacionVencida({ estado: "enviada", validez_hasta: "2026-11-20" }, "2026-11-29")).toBe(true);
    expect(cotizacionVencida({ estado: "borrador", validez_hasta: "2026-11-20" }, "2026-11-29")).toBe(false);
    expect(cotizacionVencida({ estado: "enviada", validez_hasta: null }, "2026-11-29")).toBe(false);
  });
  it("embudo y tasa de aprobación", () => {
    const c = (estado: Cotizacion["estado"], total: number, moneda = "COP") => ({ estado, total, moneda }) as Cotizacion;
    const r = resumenCotizaciones([c("enviada", 100), c("enviada", 50), c("aprobada", 300), c("rechazada", 20), c("enviada", 999, "USD")]);
    expect(r.enviada).toEqual({ cantidad: 2, total: 150 });
    expect(r.aprobada.total).toBe(300);
    expect(tasaAprobacion([c("aprobada", 1), c("aprobada", 1), c("rechazada", 1), c("enviada", 1)])).toBe(67);
    expect(tasaAprobacion([c("enviada", 1)])).toBeNull();
  });
});

describe("horas", () => {
  it("en palabras y en reloj", () => {
    expect(formatoHoras(45)).toBe("45 min");
    expect(formatoHoras(120)).toBe("2 h");
    expect(formatoHoras(135)).toBe("2 h 15 min");
    expect(relojCronometro(3909)).toBe("01:05:09");
  });
  it("lee duraciones escritas de varias formas", () => {
    expect(leerDuracion("1:30")).toBe(90);
    expect(leerDuracion("1,5")).toBe(90);
    expect(leerDuracion("2 h")).toBe(120);
    expect(leerDuracion("45 min")).toBe(45);
    expect(leerDuracion("25")).toBeNull();
    expect(leerDuracion("hola")).toBeNull();
    expect(leerDuracion("0")).toBeNull();
  });
});

describe("rentabilidad del proyecto", () => {
  it("costo del tiempo, ganancia, margen y horas sin costo", () => {
    const r = rentabilidadProyecto(
      { presupuesto: 166_600_000, moneda: "COP" },
      [{ miembro_id: "sofi", minutos: 90 }, { miembro_id: "leo", minutos: 600 }, { miembro_id: "ana", minutos: 60 }],
      [{ miembro_id: "sofi", costo_hora: 3_000_000 }, { miembro_id: "leo", costo_hora: 5_000_000 }],
    );
    expect(r.minutos).toBe(750);
    expect(r.costo).toBe(4_500_000 + 50_000_000);
    expect(r.minutosSinCosto).toBe(60);
    expect(r.ganancia).toBe(166_600_000 - 54_500_000);
    expect(r.margenPct).toBe(67.3);
    expect(r.consumoPct).toBe(33);
  });
  it("sin presupuesto no inventa ganancia", () => {
    const r = rentabilidadProyecto(null, [{ miembro_id: "a", minutos: 60 }], [{ miembro_id: "a", costo_hora: 100 }]);
    expect(r.costo).toBe(100);
    expect(r.ganancia).toBeNull();
    expect(r.margenPct).toBeNull();
  });
});
