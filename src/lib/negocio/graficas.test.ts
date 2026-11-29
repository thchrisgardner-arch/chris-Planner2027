import { describe, expect, it } from "vitest";
import { curvaEquilibrio } from "@/lib/calculadoras/equilibrio";
import { intensidadCelda, topeHorizontal } from "@/components/graficas";
import {
  calorFranjas,
  carrilesHoy,
  diasTira,
  estimadoImpuestos,
  fechaEje,
  fechaLarga,
  filasExistencias,
  horaDecimal,
  marcadoresCaja,
  mejorDia,
  pesos,
  porMedio,
  rangoPorDiaSemana,
  semanaVentas,
  ultimosDias,
} from "./graficas";
import type { Venta } from "./tipos";

// 2026-11-26 es jueves
const HOY = "2026-11-26";
const venta = (
  id: string,
  fecha: string,
  monto: number,
  p: Partial<Venta> = {},
  hora = "15:00",
): Venta => ({
  id,
  negocio_id: "n",
  caja_id: "c1",
  turno_id: "t",
  // Hora de Colombia (UTC−5)
  vendida_en: new Date(`${fecha}T${hora}:00-05:00`).toISOString(),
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

describe("formatos de fecha", () => {
  it("fecha larga y del eje en español", () => {
    expect(fechaLarga("2026-11-23")).toBe("lunes 23 de noviembre");
    expect(fechaEje("2026-12-01")).toBe("1 dic");
  });
  it("centavos a pesos", () => {
    expect(pesos(27_450_000)).toBe(274_500);
  });
});

describe("ventas para Inicio", () => {
  const ventas = [
    venta("a", HOY, 10_000_00),
    venta("b", "2026-11-24", 5_000_00),
    venta("x", "2026-11-24", 9_999_00, { anulada_en: "2026-11-24T20:00:00Z" }),
    // Viernes de semanas anteriores: el promedio del viernes que falta
    venta("c", "2026-11-20", 8_000_00),
    venta("d", "2026-11-13", 4_000_00),
  ];
  it("últimos 7 días en pesos, sin anuladas", () => {
    expect(ultimosDias(ventas, HOY, 7)).toEqual([
      8_000, 0, 0, 0, 5_000, 0, 10_000,
    ]);
  });
  it("la semana de lunes a domingo: lo que falta es el promedio de ese día", () => {
    const { dias, indiceHoy } = semanaVentas(ventas, HOY, 4);
    expect(indiceHoy).toBe(3);
    expect(dias.map((d) => d.etiqueta)).toEqual([
      "lun",
      "mar",
      "mié",
      "jue",
      "vie",
      "sáb",
      "dom",
    ]);
    expect(dias[1].valor).toBe(5_000);
    expect(dias[3]).toMatchObject({ valor: 10_000, proyectado: false });
    // Viernes: (8.000 + 4.000 + 0 + 0) / 4
    expect(dias[4]).toMatchObject({ valor: 3_000, proyectado: true });
    expect(dias[4].detalle).toContain("(promedio)");
  });
  it("el mejor día no cuenta lo proyectado", () => {
    const { dias } = semanaVentas(ventas, HOY, 4);
    expect(mejorDia(dias)).toBe("jueves 26 de noviembre");
    expect(mejorDia([])).toBeNull();
  });
});

describe("ventas para Vender", () => {
  const ventas = [
    venta("a", HOY, 100_00, { medio_pago: "nequi" }, "09:00"),
    venta("b", HOY, 300_00, {}, "13:00"),
    venta("c", "2026-11-19", 200_00, { medio_pago: "tarjeta" }, "20:30"),
    venta("d", "2026-11-12", 600_00, {}, "13:30"),
  ];
  it("por medio de pago, en el orden fijo de los medios", () => {
    expect(porMedio(ventas, HOY, HOY)).toEqual([
      { medio: "efectivo", etiqueta: "Efectivo", valor: 300 },
      { medio: "nequi", etiqueta: "Nequi", valor: 100 },
    ]);
  });
  it("rango por día de la semana (sin hoy)", () => {
    const r = rangoPorDiaSemana(ventas, HOY, 4);
    const jueves = r[3];
    // 19 nov: 200 · 12 nov: 600 · 5 nov: antes de la primera venta, no cuenta
    expect(jueves).toMatchObject({ min: 200, max: 600, medio: 400, dias: 2 });
    expect(r[0].dias).toBeGreaterThan(0);
  });
  it("mapa de calor por franja y día", () => {
    const m = calorFranjas(ventas, HOY, 28);
    expect(m[0][3]).toBe(100); // mañana del jueves
    expect(m[1][3]).toBe(300 + 600); // mediodía de los jueves
    expect(m[3][3]).toBe(200); // noche
  });
});

describe("caja, pagos e impuestos", () => {
  it("marca los gastos grandes de la caja, en orden", () => {
    const ev = (monto: number, texto: string) => ({
      fecha: "",
      monto,
      texto,
      tipo: "gasto" as const,
    });
    const puntos = [
      { eventos: [ev(-500, "Hoy no cuenta")] },
      { eventos: [ev(-100_000, "Nómina")] },
      { eventos: [ev(-1_000, "Café")] },
      { eventos: [ev(-50_000, "Proveedor"), ev(-20_000, "Arriendo")] },
      {
        eventos: [
          { fecha: "", monto: 90_000, texto: "Cobro", tipo: "cobro" as const },
        ],
      },
    ];
    expect(marcadoresCaja(puntos)).toEqual([
      { indice: 1, texto: "Nómina" },
      { indice: 3, texto: "Proveedor · Arriendo" },
    ]);
  });
  it("tira de 15 días desde hoy", () => {
    const d = diasTira(HOY, 15);
    expect(d).toHaveLength(15);
    expect(d[0]).toMatchObject({ fecha: HOY, dia: "jue", numero: "26" });
    expect(d[14].fecha).toBe("2026-12-10");
  });
  it("estimado de impuestos: el % de lo que entró este año", () => {
    const f = {
      config: { porcentaje_apartar: 10 } as never,
      movimientos: [
        {
          tipo: "ingreso",
          es_fijo: false,
          fecha: "2026-03-01",
          monto: 1_000_00,
          moneda: "COP",
          monto_cop: null,
        },
        {
          tipo: "ingreso",
          es_fijo: false,
          fecha: "2025-12-31",
          monto: 9_000_00,
          moneda: "COP",
          monto_cop: null,
        },
        {
          tipo: "gasto",
          es_fijo: false,
          fecha: "2026-03-01",
          monto: 5_000_00,
          moneda: "COP",
          monto_cop: null,
        },
      ] as never,
    };
    expect(estimadoImpuestos(f, [venta("a", HOY, 2_000_00)], HOY)).toBe(300_00);
    expect(
      estimadoImpuestos(
        { ...f, config: { porcentaje_apartar: 0 } as never },
        [],
        HOY,
      ),
    ).toBe(0);
  });
});

describe("inventario y equipo", () => {
  it("existencias contra el mínimo de cada producto, las más urgentes primero", () => {
    const p = (nombre: string, existencias: number, minimo: number | null) => ({
      nombre,
      existencias,
      minimo,
      unidad: "unidad" as const,
      activo: true,
    });
    const f = filasExistencias([
      p("Huevos", 90, 30),
      p("Panela", 0, 5),
      p("Sin mínimo", 1, null),
      p("Arroz", 4, 10),
    ]);
    expect(f.map((x) => x.etiqueta)).toEqual(["Panela", "Arroz", "Huevos"]);
    expect(f[0]).toMatchObject({ valor: 0, tono: "late", estado: "Agotado" });
    expect(f[1]).toMatchObject({
      valor: 0.4,
      tono: "warn",
      estado: "Por pedir",
    });
    // 3 veces el mínimo: tope
    expect(f[2]).toMatchObject({ valor: 3, tono: "acento", estado: undefined });
  });
  it("hora decimal de Colombia", () => {
    expect(
      horaDecimal(new Date("2026-11-26T09:30:00-05:00").toISOString()),
    ).toBe(9.5);
  });
  it("carriles de hoy: sin contador; el cronómetro abierto llega hasta ahora", () => {
    const miembros = [
      {
        id: "a",
        rol: "dueno",
        nombre_visible: "Ana",
        activo: true,
        cargo: "Directora",
      },
      {
        id: "c",
        rol: "contador",
        nombre_visible: "Camilo",
        activo: true,
        cargo: null,
      },
    ] as never;
    const iso = (h: string) => new Date(`${HOY}T${h}:00-05:00`).toISOString();
    const horas = [
      {
        miembro_id: "a",
        proyecto_id: "p",
        inicio: iso("08:00"),
        fin: iso("09:30"),
        nota: "Revisión",
      },
      {
        miembro_id: "a",
        proyecto_id: null,
        inicio: iso("20:00"),
        fin: null,
        nota: null,
      },
      {
        miembro_id: "a",
        proyecto_id: "p",
        inicio: null,
        fin: null,
        nota: "Manual",
      },
    ];
    const r = carrilesHoy(
      miembros,
      horas,
      [{ id: "p", nombre: "Web" }],
      HOY,
      21.5,
    );
    expect(r.carriles).toEqual([
      { id: "a", nombre: "Ana", detalle: "Directora" },
    ]);
    expect(r.bloques).toEqual([
      {
        carril: "a",
        inicio: 8,
        fin: 9.5,
        texto: "Web · Revisión",
        tono: "acento",
      },
      {
        carril: "a",
        inicio: 20,
        fin: 21.5,
        texto: "Sin proyecto",
        tono: "proyectado",
      },
    ]);
    expect(r.hasta).toBe(22);
  });
});

describe("piezas nuevas del sistema de gráficas", () => {
  it("intensidad del mapa de calor: nada es 0; lo poquito no parece nada", () => {
    expect(intensidadCelda(0, 100)).toBe(0);
    expect(intensidadCelda(1, 100)).toBeGreaterThanOrEqual(18);
    expect(intensidadCelda(100, 100)).toBe(100);
    expect(intensidadCelda(5, 0)).toBe(0);
  });
  it("tope de las barras horizontales con aire", () => {
    expect(topeHorizontal([{ valor: 2, referencia: 1 }])).toBeCloseTo(2.2);
    expect(topeHorizontal([])).toBe(1);
  });
  it("curva del punto de equilibrio: el medio es el equilibrio", () => {
    const c = curvaEquilibrio(3_550_000, 4_000, 888);
    expect(c).toHaveLength(21);
    expect(c[0]).toEqual({ unidades: 0, ganancia: -3_550_000 });
    expect(c[10].unidades).toBe(888);
    expect(Math.abs(c[10].ganancia)).toBeLessThan(4_000);
  });
});
