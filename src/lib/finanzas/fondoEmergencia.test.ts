import { describe, expect, it } from "vitest";
import { avisoSueldo, deudasCaras, diaDeSueldo, metaDelFondo, metaFondo, pasoActual, promediosMensuales, ritmoSugerido, ritmos } from "./fondoEmergencia";
import type { Debt, SavingsGoal, Transaction } from "../../types/db";
import type { PagoFijo } from "./pagosFijos";

const tx = (date: string, type: "ingreso" | "gasto", amount: number, category: string | null = null, status: "completado" | "pendiente" = "completado") =>
  ({ id: date + amount, date, type, amount, category, status }) as unknown as Transaction;

describe("promedios", () => {
  it("usa los meses completos con datos y separa los esenciales", () => {
    const txs = [
      tx("2026-11-05", "ingreso", 4_000_000, "Salario"),
      tx("2026-11-10", "gasto", 1_000_000, "Vivienda"),
      tx("2026-11-12", "gasto", 500_000, "Entretenimiento"),
      tx("2026-10-05", "ingreso", 4_000_000, "Salario"),
      tx("2026-10-10", "gasto", 1_200_000, "Vivienda"),
      tx("2026-10-11", "gasto", 300_000, "Alimentación", "pendiente"),
      // Este mes no cuenta
      tx("2026-12-02", "gasto", 9_000_000, "Vivienda"),
    ];
    const p = promediosMensuales(txs, "2026-12-06");
    expect(p.mesesConDatos).toBe(2);
    expect(p.ingresos).toBe(4_000_000);
    expect(p.esenciales).toBe(1_100_000);
    expect(p.gastos).toBe(1_350_000);
  });
  it("sin meses completos usa lo que va de este mes", () => {
    const p = promediosMensuales([tx("2026-12-02", "gasto", 800_000, "Salud")], "2026-12-06");
    expect(p.mesesConDatos).toBe(0);
    expect(p.esenciales).toBe(800_000);
  });
});

describe("meta y ritmos", () => {
  it("meta = esenciales × meses, redondeada", () => {
    expect(metaFondo(1_234_567, 3)).toBe(3_710_000);
  });
  it("ritmos 5/10/20 % y meses para completar", () => {
    const r = ritmos(4_000_000, 2_000_000);
    expect(r.map((x) => x.monto)).toEqual([200_000, 400_000, 800_000]);
    expect(r.map((x) => x.meses)).toEqual([10, 5, 3]);
    expect(ritmos(0, 1_000_000)[0].meses).toBeNull();
  });
  it("sugiere el más fuerte que cabe en lo que sobra", () => {
    const r = ritmos(4_000_000, 2_000_000);
    expect(ritmoSugerido(r, 4_000_000, 3_000_000)).toBe("fuerte"); // sobra 1 M → 800 mil cabe
    expect(ritmoSugerido(r, 4_000_000, 3_400_000)).toBe("medio");
    expect(ritmoSugerido(r, 4_000_000, 4_500_000)).toBe("suave");
  });
});

describe("orden para ahorrar", () => {
  it("colchón, deudas caras, fondo, otras metas", () => {
    expect(pasoActual(500_000, 1_000_000, 3_000_000, true)).toBe(1);
    expect(pasoActual(1_000_000, 1_000_000, 3_000_000, true)).toBe(2);
    expect(pasoActual(1_000_000, 1_000_000, 3_000_000, false)).toBe(3);
    expect(pasoActual(3_000_000, 1_000_000, 3_000_000, false)).toBe(4);
  });
  it("deuda cara desde 1,5 % mensual (o su equivalente anual)", () => {
    const d = (id: string, interest_rate: number, status = "activa") => ({ id, interest_rate, pending_amount: 100, status }) as unknown as Debt;
    expect(deudasCaras([d("a", 2), d("b", 1), d("c", 24), d("d", 12), d("e", 3, "pagada")]).map((x) => x.id)).toEqual(["a", "c"]);
  });
});

describe("meta enlazada y sueldo", () => {
  it("busca la elegida o una que se llame emergencia", () => {
    const g = (id: string, name: string) => ({ id, name }) as SavingsGoal;
    const goals = [g("1", "Viaje"), g("2", "Fondo de Emergéncia")];
    expect(metaDelFondo(goals, "1")?.id).toBe("1");
    expect(metaDelFondo(goals, null)?.id).toBe("2");
    expect(metaDelFondo([g("1", "Viaje")], null)).toBeNull();
  });
  it("día de sueldo y aviso de 4 días una vez al mes", () => {
    const p = { mov: "ingreso", activo: true, tipo: "salario", categoria: "Salario", dia: 30 } as PagoFijo;
    expect(diaDeSueldo([p])).toBe(30);
    expect(diaDeSueldo([{ ...p, activo: false }])).toBeNull();
    // Febrero: el 30 cae el 28
    expect(avisoSueldo("2027-02-28", 30, null)).toBe(true);
    expect(avisoSueldo("2026-12-29", 30, null)).toBe(false);
    expect(avisoSueldo("2026-12-31", 30, null)).toBe(true);
    expect(avisoSueldo("2026-12-31", 30, "2026-12")).toBe(false);
    expect(avisoSueldo("2026-12-31", null, null)).toBe(false);
  });
});
