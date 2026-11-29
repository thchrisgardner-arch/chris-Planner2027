import { describe, expect, it } from "vitest";
import {
  alertasCaja,
  copiarAnio,
  cuandoTexto,
  eventosFuturos,
  fijosMensuales,
  horizontes,
  ocurrencias,
  proyectar,
  recordatoriosTic,
  saldoBolsillo,
  saldoHoy,
  sueldoSugerido,
} from "./caja";
import type { Cobro, FechaTributaria, Finanzas, Movimiento } from "./tipos";

const HOY = "2026-11-28";
const M = 100; // un peso en unidades menores
const mov = (p: Partial<Movimiento>): Movimiento => ({
  id: Math.random().toString(36).slice(2),
  negocio_id: "n",
  tipo: "gasto",
  categoria: "Otros gastos",
  descripcion: null,
  moneda: "COP",
  monto: 0,
  monto_cop: null,
  fecha: HOY,
  cobro_id: null,
  es_fijo: false,
  recurrencia: null,
  created_at: "",
  ...p,
});
const fin = (p: Partial<Finanzas> = {}): Finanzas => ({
  movimientos: [],
  caja: { saldo_base: 5_000_000 * M, fecha_base: "2026-11-20", updated_at: "" },
  config: { porcentaje_apartar: 0, regimen: "simple" },
  bolsillo: [],
  fechas: [],
  ...p,
});
const cobro = (p: Partial<Cobro>): Cobro => ({ id: "k", negocio_id: "n", cliente_id: "c1", concepto: "x", moneda: "COP", monto: 0, vence_en: HOY, estado: "pendiente", created_at: "", ...p });
const clientes = [{ id: "c1", negocio_id: "n", nombre: "Cliente X", whatsapp: null, correo: null, tipo_documento: null, documento: null, notas: null, created_at: "" }];

describe("repeticiones de los fijos", () => {
  it("mensual respeta el día y los meses cortos", () => {
    expect(ocurrencias("2026-01-31", "mensual", "2026-01-30", "2026-04-30")).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });
  it("semanal, quincenal y anual", () => {
    expect(ocurrencias("2026-11-01", "semanal", "2026-11-01", "2026-11-22")).toEqual(["2026-11-08", "2026-11-15", "2026-11-22"]);
    expect(ocurrencias("2026-11-01", "quincenal", "2026-10-31", "2026-12-01")).toEqual(["2026-11-01", "2026-11-16", "2026-12-01"]);
    expect(ocurrencias("2026-03-15", "anual", "2026-12-31", "2028-12-31")).toEqual(["2027-03-15", "2028-03-15"]);
  });
});

describe("saldo de hoy y bolsillo", () => {
  it("parte del saldo registrado y suma lo que pasó después, con los fijos ya vencidos", () => {
    const f = fin({
      movimientos: [
        mov({ tipo: "ingreso", monto: 1_000_000 * M, fecha: "2026-11-25" }),
        mov({ tipo: "gasto", monto: 200_000 * M, fecha: "2026-11-20" }), // mismo día de la base: ya incluido
        mov({ tipo: "gasto", monto: 300_000 * M, fecha: "2026-11-26", es_fijo: true, recurrencia: "mensual" }),
        mov({ tipo: "gasto", monto: 999 * M, fecha: "2026-12-05" }), // futuro: no cuenta hoy
      ],
    });
    expect(saldoHoy(f, HOY)).toBe(5_700_000 * M);
  });
  it("el bolsillo suma lo apartado y resta lo ya pagado en impuestos", () => {
    const f = fin({
      bolsillo: [{ id: "b", movimiento_id: "m", porcentaje: 20, monto_apartado: 400_000 * M, fecha: "2026-11-25" }],
      movimientos: [mov({ categoria: "Impuestos", monto: 150_000 * M, fecha: "2026-11-27" })],
    });
    expect(saldoBolsillo(f, HOY)).toBe(250_000 * M);
  });
  it("gastos fijos de un mes", () => {
    const f = fin({ movimientos: [mov({ es_fijo: true, recurrencia: "mensual", monto: 1_000_000 * M }), mov({ es_fijo: true, recurrencia: "quincenal", monto: 100_000 * M })] });
    expect(fijosMensuales(f)).toBe(1_200_000 * M);
  });
});

describe("proyección y alertas", () => {
  const nomina = mov({ descripcion: "Nómina", monto: 3_000_000 * M, fecha: "2026-12-15", es_fijo: true, recurrencia: "mensual" });

  it("suma cobros en su fecha y descuenta el bolsillo de los ingresos futuros", () => {
    const f = fin({ config: { porcentaje_apartar: 20, regimen: null } });
    const ev = eventosFuturos(f, { cobros: [cobro({ monto: 1_000_000 * M, vence_en: "2026-12-10" })], pagos: [], clientes }, HOY, 30);
    expect(ev[0]).toMatchObject({ fecha: "2026-12-10", monto: 800_000 * M, tipo: "cobro" });
  });

  it("un cobro vencido se espera en 7 días y queda marcado con riesgo", () => {
    const ev = eventosFuturos(fin(), { cobros: [cobro({ monto: M, vence_en: "2026-11-01" })], pagos: [], clientes }, HOY, 30);
    expect(ev[0]).toMatchObject({ fecha: "2026-12-05", riesgo: true });
  });

  it("horizontes a 30, 60 y 90 días con el mínimo de cada tramo", () => {
    const ev = eventosFuturos(fin({ movimientos: [nomina] }), null, HOY, 90);
    const h = horizontes(proyectar(5_000_000 * M, ev, HOY, 90));
    expect(h.map((x) => x.dias)).toEqual([30, 60, 90]);
    expect(h[0].saldo).toBe(2_000_000 * M);
    expect(h[1].minimo).toBe(-1_000_000 * M);
  });

  it("«te faltan $X para la nómina si Cliente X no paga»", () => {
    const f = fin({ movimientos: [nomina] });
    const cartera = { cobros: [cobro({ monto: 2_000_000 * M, vence_en: "2026-12-02" })], pagos: [], clientes };
    const ev = eventosFuturos(f, cartera, HOY, 30);
    const a = alertasCaja(1_500_000 * M, ev, HOY, 30);
    expect(a[0]).toMatchObject({ nivel: "warn", fecha: "2026-12-15", falta: 1_500_000 * M, gasto: "Nómina", siNoPaga: "Cliente X" });
  });

  it("si falta aunque todos paguen, la alerta es roja y no depende de nadie", () => {
    const ev = eventosFuturos(fin({ movimientos: [nomina] }), null, HOY, 30);
    expect(alertasCaja(1_000_000 * M, ev, HOY, 30)[0]).toMatchObject({ nivel: "late", falta: 2_000_000 * M, siNoPaga: null });
  });

  it("sin huecos no hay alertas", () => {
    expect(alertasCaja(9_000_000 * M, eventosFuturos(fin({ movimientos: [nomina] }), null, HOY, 30), HOY, 30)).toEqual([]);
  });

  it("textos de tiempo cortos", () => {
    expect(cuandoTexto("2026-12-19", HOY)).toBe("En 3 semanas");
    expect(cuandoTexto("2026-12-03", HOY)).toBe("En 5 días");
    expect(cuandoTexto(HOY, HOY)).toBe("Hoy");
  });
});

describe("sueldo del dueño", () => {
  it("lo mínimo de los próximos 60 días menos el colchón, redondeado a $50.000", () => {
    const puntos = proyectar(10_000_000 * M, [{ fecha: "2026-12-15", monto: -3_000_000 * M, texto: "Nómina", tipo: "gasto" }], HOY, 90);
    expect(sueldoSugerido(puntos, 3_030_000 * M)).toBe(3_950_000 * M);
  });
  it("si la caja no da, sugiere cero (sin culpa)", () => {
    expect(sueldoSugerido(proyectar(1_000_000 * M, [], HOY, 90), 3_000_000 * M)).toBe(0);
  });
});

describe("fechas tributarias", () => {
  const fecha = (p: Partial<FechaTributaria>): FechaTributaria => ({ id: "f", anio: 2026, nombre: "Anticipo", fecha: "2026-12-03", descripcion: null, origen: "plantilla", recordar_dias_antes: 5, ...p });
  it("Tic recuerda solo lo que está dentro de su aviso y no ha pasado", () => {
    const r = recordatoriosTic([fecha({ id: "a" }), fecha({ id: "b", fecha: "2026-12-20" }), fecha({ id: "c", fecha: "2026-11-20" })], HOY);
    expect(r.map((x) => [x.fecha.id, x.dias])).toEqual([["a", 5]]);
  });
  it("copiar el año anterior corre las fechas un año", () => {
    expect(copiarAnio([fecha({ fecha: "2026-02-28" })], 2026)[0].fecha).toBe("2027-02-28");
  });
});

describe("C5 · deudas con proveedores en la caja proyectada", () => {
  it("cada deuda pendiente sale en su fecha; las pagadas no", () => {
    const d = (id: string, vence_en: string | null, pagado_en: string | null = null) => ({ id, negocio_id: "n", proveedor_id: "p1", concepto: "x", monto: 50_000, vence_en, pagado_en, movimiento_id: null, created_at: "" });
    const ev = eventosFuturos(fin(), null, HOY, 30, [], [d("a", "2026-12-05"), d("b", "2026-11-20"), d("c", "2026-12-01", "2026-11-27")], [{ id: "p1", nombre: "El Prado" }]);
    expect(ev.map((e) => [e.fecha, e.monto, e.texto])).toEqual([
      ["2026-11-29", -50_000, "Proveedor: El Prado"],
      ["2026-12-05", -50_000, "Proveedor: El Prado"],
    ]);
  });
});
