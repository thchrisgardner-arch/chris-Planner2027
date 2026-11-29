import { describe, expect, it } from "vitest";
import { fechaBogota, filtrarVentas, fraseResumen, limitesRango, localesConCajas, porDia, resumenVentas, textoDiferencia, turnoAbierto } from "./ventas";
import type { CajaVenta, Local, TurnoCaja, Venta } from "./tipos";

const HOY = "2026-11-29";
const venta = (id: string, p: Partial<Venta>): Venta => ({
  id,
  negocio_id: "n",
  caja_id: "c1",
  turno_id: "t1",
  vendida_en: "2026-11-29T15:00:00Z",
  monto: 0,
  medio_pago: "efectivo",
  tarifa_clave: null,
  plazo_acreditacion: "inmediato",
  comision: 0,
  neto: 0,
  cliente_id: null,
  nota: null,
  anulada_en: null,
  motivo_anulacion: null,
  creado_por: "u1",
  created_at: "2026-11-29T15:00:00Z",
  ...p,
});
const cajas: CajaVenta[] = [
  { id: "c1", negocio_id: "n", local_id: "l1", nombre: "CajaVenta 1", activa: true, orden: 0 },
  { id: "c2", negocio_id: "n", local_id: "l2", nombre: "CajaVenta del puesto", activa: true, orden: 0 },
];
const ventas = [
  venta("v1", { monto: 32_000_000, neto: 32_000_000 }),
  venta("v2", { monto: 16_000_000, neto: 15_500_000, comision: 500_000, medio_pago: "nequi", caja_id: "c2", creado_por: "u2" }),
  venta("v3", { monto: 9_900_000, anulada_en: "2026-11-29T16:00:00Z" }),
  venta("v4", { monto: 5_000_000, vendida_en: "2026-11-28T20:00:00Z" }),
  // 11:30 p. m. del 28 en Colombia = 04:30 del 29 en UTC: es del 28
  venta("v5", { monto: 1_000_000, vendida_en: "2026-11-29T04:30:00Z" }),
];
const filtro = { rango: "hoy" as const, medio: "todos" as const, localId: "todos", cajaId: "todas", vendedor: "todos", anuladas: false };

describe("fechas de Colombia", () => {
  it("una venta de las 11:30 p. m. cuenta en su día, aunque en UTC ya sea el siguiente", () => {
    expect(fechaBogota("2026-11-29T04:30:00Z")).toBe("2026-11-28");
  });
  it("rangos", () => {
    expect(limitesRango("ayer", HOY)).toEqual({ desde: "2026-11-28", hasta: "2026-11-28" });
    expect(limitesRango("7_dias", HOY)).toEqual({ desde: "2026-11-23", hasta: HOY });
  });
});

describe("filtros", () => {
  it("hoy, sin anuladas", () => {
    expect(filtrarVentas(ventas, cajas, filtro, HOY).map((v) => v.id).sort()).toEqual(["v1", "v2"]);
  });
  it("ayer incluye la de las 11:30 p. m.", () => {
    expect(filtrarVentas(ventas, cajas, { ...filtro, rango: "ayer" }, HOY).map((v) => v.id).sort()).toEqual(["v4", "v5"]);
  });
  it("por medio, local, caja y vendedor", () => {
    expect(filtrarVentas(ventas, cajas, { ...filtro, medio: "nequi" }, HOY).map((v) => v.id)).toEqual(["v2"]);
    expect(filtrarVentas(ventas, cajas, { ...filtro, localId: "l2" }, HOY).map((v) => v.id)).toEqual(["v2"]);
    expect(filtrarVentas(ventas, cajas, { ...filtro, cajaId: "c1" }, HOY).map((v) => v.id)).toEqual(["v1"]);
    expect(filtrarVentas(ventas, cajas, { ...filtro, vendedor: "u2" }, HOY).map((v) => v.id)).toEqual(["v2"]);
  });
  it("las anuladas se pueden ver en la lista", () => {
    expect(filtrarVentas(ventas, cajas, { ...filtro, anuladas: true }, HOY)).toHaveLength(3);
  });
});

describe("resumen", () => {
  it("las anuladas no cuentan", () => {
    const r = resumenVentas(ventas.filter((v) => fechaBogota(v.vendida_en) === HOY));
    expect(r.total).toBe(48_000_000);
    expect(r.neto).toBe(47_500_000);
    expect(r.comision).toBe(500_000);
    expect(r.cantidad).toBe(2);
  });
  it("«Hoy vendiste $480.000: $320.000 en efectivo y $160.000 por Nequi»", () => {
    expect(fraseResumen(resumenVentas([ventas[0], ventas[1]]))).toBe("Hoy vendiste $480.000: $320.000 en efectivo y $160.000 por Nequi.");
  });
  it("con un solo medio y sin ventas", () => {
    expect(fraseResumen(resumenVentas([ventas[0]]))).toBe("Hoy vendiste $320.000: todo en efectivo.");
    expect(fraseResumen(resumenVentas([]))).toBe("Hoy todavía no hay ventas.");
  });
  it("por día, del más reciente", () => {
    expect(porDia(ventas.filter((v) => !v.anulada_en)).map((d) => [d.fecha, d.resumen.total])).toEqual([
      ["2026-11-29", 48_000_000],
      ["2026-11-28", 6_000_000],
    ]);
  });
});

describe("cajas y cuadre", () => {
  const turnos = [{ id: "t1", caja_id: "c1", cerrado_en: null }, { id: "t0", caja_id: "c2", cerrado_en: "2026-11-28T23:00:00Z" }] as TurnoCaja[];
  it("turno abierto de una caja", () => {
    expect(turnoAbierto(cajas[0], turnos)?.id).toBe("t1");
    expect(turnoAbierto(cajas[1], turnos)).toBeNull();
  });
  it("texto de la diferencia, con palabras", () => {
    expect(textoDiferencia(0)).toEqual({ texto: "Cuadró", estado: "ok" });
    expect(textoDiferencia(-5_000_000)).toEqual({ texto: "Faltan $50.000", estado: "late" });
    expect(textoDiferencia(200_000)).toEqual({ texto: "Sobran $2.000", estado: "warn" });
  });
  it("locales con sus cajas", () => {
    const locales = [
      { id: "l2", nombre: "Puesto del Carnaval", orden: 1 },
      { id: "l1", nombre: "Local principal", orden: 0 },
    ] as Local[];
    expect(localesConCajas(locales, cajas).map((x) => [x.local.nombre, x.cajas.map((c) => c.nombre)])).toEqual([
      ["Local principal", ["CajaVenta 1"]],
      ["Puesto del Carnaval", ["CajaVenta del puesto"]],
    ]);
  });
});
