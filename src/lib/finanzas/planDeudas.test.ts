import { describe, expect, it } from "vitest";
import { deudasParaPlan, mesDeCierre, recomendar, simular, simularTodas, tasaMensual, tipoTasaSugerido, type DeudaPlan } from "./planDeudas";
import type { Debt } from "../../types/db";

const d = (id: string, saldo: number, cuota: number, tasa: number, enMora = false): DeudaPlan => ({
  id,
  nombre: id,
  saldo,
  cuota,
  tasa,
  tasaOriginal: tasa * 100,
  tipoTasa: "mensual",
  enMora,
});
const fmt = (n: number) => `$${n}`;

describe("tasas", () => {
  it("hasta 5 % es mensual; más, efectiva anual", () => {
    expect(tipoTasaSugerido(1.6)).toBe("mensual");
    expect(tipoTasaSugerido(5)).toBe("mensual");
    expect(tipoTasaSugerido(24)).toBe("anual");
    expect(tipoTasaSugerido(null)).toBe("mensual");
  });
  it("convierte a tasa mensual", () => {
    expect(tasaMensual(1.6, "mensual")).toBeCloseTo(0.016);
    // 26,82 % E.A. ≈ 2 % mensual
    expect(tasaMensual(26.82, "anual")).toBeCloseTo(0.02, 3);
    expect(tasaMensual(null, "mensual")).toBe(0);
  });
});

describe("simulación", () => {
  it("una deuda sin interés: saldo / cuota meses", () => {
    const r = simular([d("a", 1_000_000, 250_000, 0)], 0, "avalancha");
    expect(r.meses).toBe(4);
    expect(r.interesesTotales).toBe(0);
    expect(r.cierres).toEqual({ a: 4 });
    expect(r.saldos).toEqual([750_000, 500_000, 250_000, 0]);
    expect(r.pagosEsteMes).toEqual({ a: 250_000 });
  });

  it("el extra acorta el plazo", () => {
    const sin = simular([d("a", 1_000_000, 250_000, 0)], 0, "avalancha");
    const con = simular([d("a", 1_000_000, 250_000, 0)], 250_000, "avalancha");
    expect(con.meses).toBe(2);
    expect(con.meses).toBeLessThan(sin.meses);
  });

  it("bola de nieve paga primero la pequeña; avalancha la de mayor interés", () => {
    const deudas = [d("grande-cara", 3_000_000, 100_000, 0.03), d("chica-barata", 500_000, 50_000, 0.01)];
    const bola = simular(deudas, 200_000, "bola");
    const ava = simular(deudas, 200_000, "avalancha");
    expect(bola.orden[0]).toBe("chica-barata");
    expect(ava.pagosEsteMes["grande-cara"]).toBeGreaterThan(bola.pagosEsteMes["grande-cara"]);
    // Avalancha nunca paga más intereses que bola de nieve
    expect(ava.interesesTotales).toBeLessThanOrEqual(bola.interesesTotales);
  });

  it("cuando una deuda se cierra, su cuota pasa a la siguiente", () => {
    const r = simular([d("a", 100_000, 100_000, 0), d("b", 1_000_000, 100_000, 0)], 0, "bola");
    // Mes 1: a se cierra; desde el mes 2, b recibe 200.000 → 900.000 / 200.000 = 4,5 → 5 meses más
    expect(r.cierres).toEqual({ a: 1, b: 6 });
  });

  it("la deuda en mora va primero en las tres", () => {
    const deudas = [d("mora", 2_000_000, 100_000, 0.01, true), d("chica", 200_000, 50_000, 0.03)];
    for (const e of ["bola", "avalancha", "hibrida"] as const) {
      const r = simular(deudas, 300_000, e);
      expect(r.pagosEsteMes.mora).toBe(400_000);
    }
  });

  it("híbrida: primero las que se cierran rápido, luego por interés", () => {
    const deudas = [d("cara", 5_000_000, 200_000, 0.03), d("rapida", 300_000, 50_000, 0.01), d("media", 2_000_000, 100_000, 0.02)];
    const r = simular(deudas, 100_000, "hibrida");
    expect(r.orden[0]).toBe("rapida");
    // Este mes el sobrante va a la rápida (más que su cuota mínima)
    expect(r.pagosEsteMes.rapida).toBeGreaterThan(50_000);
    // Después, por interés: paga menos intereses que bola de nieve
    expect(r.interesesTotales).toBeLessThanOrEqual(simular(deudas, 100_000, "bola").interesesTotales);
  });

  it("si lo que pagas no cubre los intereses, avisa que no baja", () => {
    const r = simular([d("a", 10_000_000, 50_000, 0.03)], 0, "avalancha");
    expect(r.nunca).toBe(true);
  });

  it("sin deudas no hay plan", () => {
    expect(simular([], 100_000, "bola").meses).toBe(0);
  });
});

describe("recomendación", () => {
  it("no recomienda bola de nieve cuando cuesta bastante más", () => {
    const deudas = [d("grande-cara", 8_000_000, 200_000, 0.03), d("chica-barata", 3_000_000, 100_000, 0.005)];
    const r = simularTodas(deudas, 100_000);
    expect(r.bola.interesesTotales - r.avalancha.interesesTotales).toBeGreaterThan(150_000);
    expect(recomendar(r, deudas, fmt).estrategia).not.toBe("bola");
  });
  it("avalancha dice cuánto ahorra frente a bola de nieve", () => {
    // Las dos deudas pesan igual de cuota: la híbrida no tiene ninguna que se cierre rápido antes
    const deudas = [d("cara", 6_000_000, 150_000, 0.03), d("barata", 5_000_000, 150_000, 0.005)];
    const r = simularTodas(deudas, 200_000);
    const rec = recomendar(r, deudas, fmt);
    expect(rec.estrategia).toBe("avalancha");
    expect(rec.razon).toContain("Te ahorra");
    expect(rec.estrategia).not.toBe("bola");
  });
  it("bola de nieve cuando cuesta casi lo mismo y cierras una antes", () => {
    const deudas = [d("grande", 3_000_000, 150_000, 0.011), d("chica", 200_000, 50_000, 0.01)];
    const r = simularTodas(deudas, 50_000);
    const rec = recomendar(r, deudas, fmt);
    expect(rec.estrategia).toBe("bola");
    expect(rec.razon).toContain("cierras chica");
  });
});

describe("datos de la app", () => {
  it("toma solo las activas con saldo y adivina el tipo de tasa", () => {
    const base = { user_id: "u", created_at: "", updated_at: "", type: "otro", total_amount: 0, installments: null, installments_paid: 0, payment_day: null, due_date: null, overdue_days: 0, notes: null } as const;
    const debts = [
      { ...base, id: "1", creditor: "Nu", pending_amount: 1_000_000, installment_amount: 100_000, interest_rate: 2.1, overdue_amount: 0, status: "activa" },
      { ...base, id: "2", creditor: "Banco", pending_amount: 5_000_000, installment_amount: null, interest_rate: 24, overdue_amount: 100_000, status: "en_mora" },
      { ...base, id: "3", creditor: "Pagada", pending_amount: 0, installment_amount: 100_000, interest_rate: 1, overdue_amount: 0, status: "pagada" },
    ] as unknown as Debt[];
    const p = deudasParaPlan(debts);
    expect(p.map((x) => x.id)).toEqual(["1", "2"]);
    expect(p[1].tipoTasa).toBe("anual");
    expect(p[1].cuota).toBe(0);
    expect(p[1].enMora).toBe(true);
    expect(deudasParaPlan(debts, { "1": "anual" })[0].tasa).toBeLessThan(0.021);
  });
  it("mes de cierre: 1 = este mes", () => {
    expect(mesDeCierre(1, "2026-12-06")).toBe("2026-12");
    expect(mesDeCierre(4, "2026-12-06")).toBe("2027-03");
  });
});
