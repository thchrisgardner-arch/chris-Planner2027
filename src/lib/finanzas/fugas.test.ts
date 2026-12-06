import { describe, expect, it } from "vitest";
import { avanceReto, detectarFugas, totalFuga } from "./fugas";
import type { Transaction } from "../../types/db";

let n = 0;
const g = (date: string, description: string, amount: number, status: "completado" | "pendiente" = "completado") =>
  ({ id: `t${n++}`, date, description, amount, type: "gasto", status, category: null, account_id: "c" }) as unknown as Transaction;
const HOY = "2026-12-06";

describe("detector de fugas", () => {
  it("domicilios: mitad de lo gastado en 30 días", () => {
    const f = detectarFugas([g("2026-12-01", "RAPPI*123 BOG", 40_000), g("2026-11-20", "Domicilio pizza", 30_000), g("2026-10-01", "Rappi", 99_000)], HOY);
    const d = f.find((x) => x.id === "domicilios")!;
    expect(d.mensual).toBe(70_000);
    expect(d.veces).toBe(2);
    expect(d.ahorroMes).toBe(35_000);
    expect(d.ahorroAnio).toBe(420_000);
    expect(d.impacto).toBe("medio");
  });

  it("gasto hormiga: 6 o más veces, menos de $20.000", () => {
    const cafes = Array.from({ length: 6 }, (_, i) => g(`2026-12-0${i + 1}`, "Café Juan Valdez", 9_000));
    const pocos = Array.from({ length: 5 }, (_, i) => g(`2026-12-0${i + 1}`, "Empanada", 3_000));
    const caros = Array.from({ length: 7 }, (_, i) => g(`2026-11-2${i}`, "Almuerzo", 25_000));
    const f = detectarFugas([...cafes, ...pocos, ...caros], HOY);
    expect(f.filter((x) => x.tipo === "hormiga")).toHaveLength(1);
    expect(f[0].mensual).toBe(54_000);
    expect(f[0].ahorroMes).toBe(27_000);
    expect(f[0].facilidad).toBe("facil");
  });

  it("comisiones del banco", () => {
    const f = detectarFugas([g("2026-12-01", "Cuota de manejo", 18_000), g("2026-12-02", "GMF 4x1000", 2_000), g("2026-12-02", "Comisión retiro", 7_000)], HOY);
    expect(f[0].id).toBe("comisiones");
    expect(f[0].mensual).toBe(27_000);
  });

  it("suscripciones que se pisan: ahorras todas menos la más cara", () => {
    const meses = ["2026-10-05", "2026-11-05", "2026-12-05"];
    const txs = meses.flatMap((d) => [g(d, "Netflix", 38_900), g(d, "Disney+", 32_900), g(d, "Spotify", 26_900)]);
    const f = detectarFugas(txs, HOY);
    const v = f.find((x) => x.id === "duplicadas:video")!;
    expect(v.ahorroMes).toBe(33_000);
    expect(f.find((x) => x.id === "duplicadas:musica")).toBeUndefined();
  });

  it("los pendientes no cuentan", () => {
    expect(detectarFugas([g("2026-12-01", "Rappi", 40_000, "pendiente")], HOY)).toEqual([]);
  });
});

describe("reto de 30 días", () => {
  it("ahorro = lo esperado al ritmo de antes − lo gastado", () => {
    const reto = { inicio: "2026-12-01", fugas: [{ id: "domicilios", titulo: "Domicilios", base: 300_000, criterio: { tipo: "domicilios" as const } }] };
    const txs = [g("2026-12-03", "Rappi", 20_000), g("2026-11-30", "Rappi", 99_000)];
    const a = avanceReto(reto, txs, "2026-12-10");
    expect(a.dia).toBe(10);
    expect(a.porFuga[0].esperado).toBe(100_000);
    expect(a.porFuga[0].gastado).toBe(20_000);
    expect(a.ahorro).toBe(80_000);
    expect(a.terminado).toBe(false);
    expect(avanceReto(reto, txs, "2027-01-15").terminado).toBe(true);
    expect(avanceReto(reto, txs, "2027-01-15").dia).toBe(30);
  });
  it("totalFuga mide un gasto hormiga aunque no llegue a 6 veces", () => {
    expect(totalFuga({ tipo: "hormiga", claves: ["cafe"] }, [g("2026-12-02", "Café", 8_000), g("2026-12-03", "cafe", 9_000)], "2026-12-01", HOY)).toBe(17_000);
  });
});
