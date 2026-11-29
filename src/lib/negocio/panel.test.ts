import { describe, expect, it } from "vitest";
import { actividadReciente, textoVariacion, ventasHoy, ventasSemana } from "./panel";
import type { DatosNegocio, Venta } from "./tipos";

const HOY = "2026-11-29";
const venta = (id: string, fecha: string, monto: number, p: Partial<Venta> = {}): Venta => ({
  id,
  negocio_id: "n",
  caja_id: "c1",
  turno_id: "t",
  vendida_en: `${fecha}T15:00:00Z`,
  monto,
  medio_pago: "efectivo",
  tarifa_clave: null,
  plazo_acreditacion: "inmediato",
  comision: 0,
  neto: monto,
  cliente_id: null,
  nota: null,
  anulada_en: null,
  motivo_anulacion: null,
  creado_por: "u",
  created_at: `${fecha}T15:00:00Z`,
  ...p,
});

describe("ventas de hoy y de la semana", () => {
  const ventas = [
    venta("a", HOY, 300_000),
    venta("b", "2026-11-27", 200_000),
    venta("c", "2026-11-22", 250_000), // mismo día de la semana pasada
    venta("d", "2026-11-20", 150_000),
    venta("e", HOY, 999_999, { anulada_en: "2026-11-29T16:00:00Z" }),
  ];
  it("hoy frente al mismo día de la semana pasada (sin anuladas)", () => {
    expect(ventasHoy(ventas, HOY)).toEqual({ actual: 300_000, anterior: 250_000, variacionPct: 20 });
  });
  it("últimos 7 días frente a los 7 anteriores", () => {
    const s = ventasSemana(ventas, HOY);
    expect(s.actual).toBe(500_000);
    expect(s.anterior).toBe(400_000);
    expect(s.variacionPct).toBe(25);
  });
  it("sin ventas antes, no hay comparación", () => {
    expect(ventasSemana([venta("a", HOY, 100)], HOY).variacionPct).toBeNull();
  });
  it("texto de la variación", () => {
    expect(textoVariacion({ actual: 0, anterior: 0, variacionPct: 25 }, "la semana pasada")).toBe("+25 % vs. la semana pasada");
    expect(textoVariacion({ actual: 0, anterior: 0, variacionPct: -4.6 }, "el domingo pasado")).toBe("−5 % vs. el domingo pasado");
    expect(textoVariacion({ actual: 0, anterior: 0, variacionPct: 0.2 }, "ayer")).toBe("Igual que ayer");
    expect(textoVariacion({ actual: 0, anterior: 0, variacionPct: null }, "ayer")).toBeNull();
  });
});

describe("actividad reciente", () => {
  const d = {
    cartera: {
      clientes: [{ id: "cl", nombre: "Don Carlos" }],
      cobros: [{ id: "k", cliente_id: "cl", concepto: "el logo" }],
      pagos: [{ id: "p", cobro_id: "k", monto: 50_000_000, moneda: "COP", fecha: HOY, created_at: "2026-11-29T14:00:00Z" }],
      recordatorios: [],
      qrUrl: null,
    },
    finanzas: {
      movimientos: [
        { id: "g", tipo: "gasto", categoria: "Mercancía", descripcion: "Pedido de arroz", moneda: "COP", monto: 8_000_000, es_fijo: false, created_at: "2026-11-29T13:00:00Z" },
        { id: "f", tipo: "gasto", categoria: "Arriendo", descripcion: "Arriendo", moneda: "COP", monto: 90_000_000, es_fijo: true, created_at: "2026-11-29T18:00:00Z" },
      ],
    },
    fiado: { fiados: [{ id: "fi", cliente_id: "cl" }], abonos: [{ id: "ab", fiado_id: "fi", monto: 4_500_000, anulado_en: null, created_at: "2026-11-29T16:00:00Z" }] },
    ventas: {
      cajas: [{ id: "c1", nombre: "Caja 1" }],
      turnos: [{ id: "t", caja_id: "c1", cerrado_en: "2026-11-29T22:00:00Z", diferencia: -200_000 }],
      ventas: [venta("v", HOY, 1_000_000, { vendida_en: "2026-11-29T15:00:00Z" }), venta("x", HOY, 5, { anulada_en: "2026-11-29T15:30:00Z", vendida_en: "2026-11-29T15:20:00Z" })],
      locales: [],
    },
    cobrar: { medios: [], links: [{ id: "l", concepto: "las anchetas", monto: 24_000_000, estado: "pagado", pagado_en: "2026-11-29T17:00:00Z" }] },
  } as unknown as Pick<DatosNegocio, "cartera" | "finanzas" | "fiado" | "ventas" | "cobrar">;

  it("junta todo, de lo más reciente a lo más viejo, sin anuladas ni gastos fijos", () => {
    const a = actividadReciente(d);
    expect(a.map((x) => x.tipo)).toEqual(["cierre", "link", "abono", "venta", "pago", "gasto"]);
    expect(a[0].texto).toBe("Cierre de Caja 1 · Faltan $2.000");
    expect(a[2]).toMatchObject({ texto: "Abono de Don Carlos al fiado", monto: 4_500_000 });
    expect(a[3].texto).toBe("Venta en efectivo · Caja 1");
    expect(a[5]).toMatchObject({ texto: "Gasto · Pedido de arroz", monto: -8_000_000 });
  });
  it("respeta el máximo", () => {
    expect(actividadReciente(d, 2)).toHaveLength(2);
  });
});
