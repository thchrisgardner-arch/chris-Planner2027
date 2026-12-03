import { describe, expect, it } from "vitest";
import type { Database, Habit, HabitLog, Transaction } from "@/types/db";
import { mesesEnPalabras, resumenAnio, temporadaResumen, xpDelAnio } from "./anio";
import { progresoVacio } from "@/lib/asistentes/progreso";

const vacia = (): Database => ({
  accounts: [],
  transactions: [],
  transaction_categories: [],
  savings_goals: [],
  debts: [],
  debt_payments: [],
  projects: [],
  tasks: [],
  habits: [],
  habit_logs: [],
  wishlist_items: [],
  annual_goals: [],
  calendar_events: [],
});
let n = 0;
const base = { user_id: "u", created_at: "2026-01-01T00:00:00Z" };
const tx = (date: string, type: Transaction["type"], amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  ...base,
  id: `t${n++}`,
  type,
  description: "Movimiento",
  amount,
  category: null,
  account_id: "a",
  to_account_id: null,
  date,
  payment_method: null,
  status: "completado",
  beneficiary: null,
  notes: null,
  ...extra,
});

describe("temporada del resumen", () => {
  it("diciembre muestra el año en curso y la primera quincena de enero el anterior", () => {
    expect(temporadaResumen("2026-12-01")).toBe(2026);
    expect(temporadaResumen("2027-01-15")).toBe(2026);
    expect(temporadaResumen("2027-01-16")).toBeNull();
    expect(temporadaResumen("2026-11-30")).toBeNull();
  });
});

describe("finanzas del año", () => {
  it("ahorro, variación, mejor mes, categoría y gasto hormiga salen de los movimientos", () => {
    const db = vacia();
    db.transactions.push(
      tx("2025-03-01", "ingreso", 1_000_000),
      tx("2025-03-02", "gasto", 500_000),
      tx("2026-06-01", "ingreso", 2_000_000),
      tx("2026-06-03", "gasto", 400_000, { category: "Mercado" }),
      tx("2026-07-01", "ingreso", 500_000),
      tx("2026-07-02", "gasto", 300_000, { category: "Transporte" }),
      tx("2026-08-01", "gasto", 50_000, { status: "pendiente" }),
    );
    for (let i = 0; i < 12; i++) db.transactions.push(tx(`2026-09-${String(i + 1).padStart(2, "0")}`, "gasto", 3_000, { description: "Tinto", category: "Café" }));
    const r = resumenAnio({ db, progreso: null, cargas: {}, pesoKg: null, anio: 2026, hoy: "2026-12-10" });
    expect(r.finanzas).not.toBeNull();
    const f = r.finanzas!;
    expect(f.ingresos).toBe(2_500_000);
    expect(f.gastos).toBe(736_000);
    expect(f.ahorro).toBe(1_764_000);
    expect(Math.round(f.variacion!)).toBe(253); // 500.000 → 1.764.000
    expect(f.mejorMes).toEqual({ mes: 6, ahorro: 1_600_000 });
    expect(f.categoria).toEqual({ nombre: "Mercado", pct: 54 });
    expect(f.hormiga).toEqual({ nombre: "Tinto", veces: 12, total: 36_000 });
  });

  it("sin movimientos del año no inventa cifras", () => {
    const r = resumenAnio({ db: vacia(), progreso: null, cargas: {}, pesoKg: null, anio: 2026, hoy: "2026-12-10" });
    expect(r.finanzas).toBeNull();
    expect(r.personaje).toBeNull();
    expect(r.rangoGym).toBeNull();
    expect(r.logros).toEqual([]);
  });
});

describe("hábitos del año", () => {
  it("cuenta registros, gym, top y semanas cumplidas", () => {
    const db = vacia();
    const h = (id: string, name: string, days: number[]): Habit => ({ ...base, id, name, color: "#000", days });
    db.habits.push(h("g", "Gimnasio", [0, 2]), h("a", "Tomar agua", [0, 1, 2, 3, 4, 5, 6]));
    const log = (habit_id: string, date: string): HabitLog => ({ ...base, id: `l${n++}`, habit_id, date });
    // Semana del lunes 5 de enero de 2026: gym 2/2 y agua 6/7 = 8/9 → cumplida
    for (const d of ["05", "07"]) db.habit_logs.push(log("g", `2026-01-${d}`));
    for (const d of ["05", "06", "07", "08", "09", "10"]) db.habit_logs.push(log("a", `2026-01-${d}`));
    const r = resumenAnio({ db, progreso: null, cargas: {}, pesoKg: null, anio: 2026, hoy: "2026-01-11" });
    expect(r.habitos.registros).toBe(8);
    expect(r.habitos.gym).toBe(2);
    expect(r.habitos.top[0]).toEqual({ nombre: "Tomar agua", veces: 6 });
    expect(r.habitos.semanasCumplidas).toBe(1);
    expect(r.habitos.semanas).toBe(2); // semana del 29 dic (incluye el 1 de enero) y la del 5
  });
});

describe("personaje del año", () => {
  it("es el que más XP ganó en el año (eventos e histórico)", () => {
    const p = progresoVacio();
    p.eventos.push({ id: "1", tipo: "habito", xp: 30, fecha: "2026-05-01", refId: "x", asistente: "brote" } as never);
    p.eventos.push({ id: "2", tipo: "habito", xp: 500, fecha: "2025-05-01", refId: "y", asistente: "centavo" } as never);
    p.historico["2026-02"] = { "gasto:centavo": 20, "habito:brote": 15 };
    const xp = xpDelAnio(p, 2026);
    expect(xp.brote).toBe(45);
    expect(xp.centavo).toBe(20);
    const r = resumenAnio({ db: vacia(), progreso: p, cargas: {}, pesoKg: null, anio: 2026, hoy: "2026-12-10" });
    expect(r.personaje).toEqual({ id: "brote", xp: 45 });
  });
});

describe("texto", () => {
  it("meses en palabras", () => {
    expect(mesesEnPalabras(11)).toBe("Once meses");
    expect(mesesEnPalabras(1)).toBe("Un mes");
  });
});
