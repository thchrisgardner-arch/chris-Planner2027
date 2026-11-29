import { describe, expect, it } from "vitest";
import { cajaPermitida, fechaBogota, filtrarVentas, fraseResumen, limitesRango, localesConCajas, porDia, resumenVentas, textoAsignaciones, textoDiferencia, turnoAbierto, ventasPorVendedor } from "./ventas";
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

describe("D5 · colaboradores por local", () => {
  const locales = [
    { id: "l1", negocio_id: "n", nombre: "Local principal", direccion: null, horario: null, activo: true, orden: 0 },
    { id: "l2", negocio_id: "n", nombre: "Puesto", direccion: null, horario: null, activo: true, orden: 1 },
  ];
  const cajasD5 = [
    { id: "c1", negocio_id: "n", local_id: "l1", nombre: "Caja 1", activa: true, orden: 0 },
    { id: "c2", negocio_id: "n", local_id: "l1", nombre: "Caja 2", activa: true, orden: 1 },
    { id: "c3", negocio_id: "n", local_id: "l2", nombre: "Caja del puesto", activa: true, orden: 0 },
  ];
  const asig = (miembro_id: string, local_id: string, caja_id: string | null) => ({ id: `${miembro_id}${local_id}${caja_id}`, negocio_id: "n", miembro_id, local_id, caja_id });

  it("sin asignaciones vende en todas; con asignaciones, solo en las suyas", () => {
    expect(cajasD5.every((c) => cajaPermitida([], "m1", c))).toBe(true);
    const a = [asig("m1", "l1", null), asig("m2", "l2", "c3")];
    expect(cajasD5.filter((c) => cajaPermitida(a, "m1", c)).map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(cajasD5.filter((c) => cajaPermitida(a, "m2", c)).map((c) => c.id)).toEqual(["c3"]);
    expect(cajasD5.every((c) => cajaPermitida(a, "m3", c))).toBe(true);
  });

  it("dice en palabras dónde vende cada quien", () => {
    expect(textoAsignaciones([], "m1", locales, cajasD5)).toBe("Todas las cajas");
    expect(textoAsignaciones([asig("m1", "l1", null)], "m1", locales, cajasD5)).toBe("Local principal");
    expect(textoAsignaciones([asig("m1", "l2", "c3"), asig("m1", "l1", "c2"), asig("m1", "l1", "c1")], "m1", locales, cajasD5)).toBe("Local principal: Caja 1 y Caja 2 · Puesto: Caja del puesto");
  });

  it("agrupa las ventas por vendedor, sin las anuladas, de mayor a menor", () => {
    const base = { negocio_id: "n", caja_id: "c1", turno_id: null, vendida_en: "2026-11-29T15:00:00Z", medio_pago: "efectivo" as const, tarifa_clave: null, plazo_acreditacion: "inmediato" as const, comision: 0, cliente_id: null, nota: null, motivo_anulacion: null, created_at: "2026-11-29T15:00:00Z" };
    const vs = [
      { ...base, id: "1", monto: 100, neto: 100, anulada_en: null, creado_por: "u1" },
      { ...base, id: "2", monto: 500, neto: 500, anulada_en: null, creado_por: "u2" },
      { ...base, id: "3", monto: 900, neto: 900, anulada_en: "2026-11-29T16:00:00Z", creado_por: "u1" },
      { ...base, id: "4", monto: 50, neto: 50, anulada_en: null, creado_por: "u1" },
    ];
    expect(ventasPorVendedor(vs).map((g) => [g.creado_por, g.resumen.total, g.resumen.cantidad])).toEqual([
      ["u2", 500, 1],
      ["u1", 150, 2],
    ]);
  });
});
