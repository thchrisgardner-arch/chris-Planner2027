import { describe, expect, it } from "vitest";
import { dependenciaDe, fuentesIngreso, mesesDeAguante } from "./fuentesIngreso";
import type { Transaction } from "../../types/db";

const i = (date: string, amount: number, category: string | null, status: "completado" | "pendiente" = "completado") =>
  ({ id: date + amount, date, amount, category, status, type: "ingreso" }) as unknown as Transaction;

describe("fuentes de ingreso", () => {
  it("reparte los últimos 6 meses completos y compara con los 6 anteriores", () => {
    const txs = [
      i("2026-11-30", 8_000_000, "Salario"),
      i("2026-06-15", 1_000_000, "Freelance"),
      i("2026-06-20", 1_000_000, null),
      // Fuera: este mes, pendientes y antes de los 12 meses
      i("2026-12-01", 9_000_000, "Salario"),
      i("2026-10-01", 5_000_000, "Salario", "pendiente"),
      // Periodo anterior (dic 2025 – may 2026)
      i("2026-05-31", 4_000_000, "Salario"),
      i("2025-12-01", 1_000_000, "Freelance"),
      i("2025-11-30", 7_000_000, "Salario"),
    ];
    const r = fuentesIngreso(txs, "2026-12-06");
    expect(r.desde).toBe("2026-06");
    expect(r.hasta).toBe("2026-11");
    expect(r.total).toBe(10_000_000);
    expect(r.fuentes.map((f) => f.categoria)).toEqual(["Salario", "Freelance", "Otros ingresos"]);
    expect(r.fuentes[0].pct).toBe(80);
    expect(r.dependencia).toBe("alta");
    expect(r.fuentes[0].cambio).toBe(100);
    expect(r.fuentes[1].cambio).toBe(0);
    expect(r.fuentes[2].cambio).toBeNull();
    expect(r.promedioMes).toBe(1_666_667);
  });
  it("niveles de dependencia", () => {
    expect(dependenciaDe(80)).toBe("alta");
    expect(dependenciaDe(79.9)).toBe("media");
    expect(dependenciaDe(60)).toBe("media");
    expect(dependenciaDe(59)).toBe("baja");
    expect(fuentesIngreso([], "2026-12-06").dependencia).toBeNull();
  });
  it("meses que aguantas", () => {
    expect(mesesDeAguante(3_500_000, 1_000_000)).toBe(3.5);
    expect(mesesDeAguante(0, 1_000_000)).toBe(0);
    expect(mesesDeAguante(1_000_000, 0)).toBeNull();
  });
});
