import { describe, expect, it } from "vitest";
import type { Account } from "@/types/db";
import { cuentasParaElegir, sumaAlTotal, totalBalance } from "./selectors";

const cuenta = (id: string, initial_balance: number, extra: Partial<Account> = {}): Account =>
  ({ id, name: id, type: "banco", initial_balance, currency: "COP", user_id: "u", created_at: "2026-01-01", ...extra }) as Account;

const activa = cuenta("activa", 500_000);
const aparte = cuenta("aparte", 200_000, { excluded_from_total: true });
const vieja = cuenta("vieja", 50_000, { archived: true });

describe("cuentas archivadas y aparte", () => {
  it("el total solo suma las cuentas activas que cuentan", () => {
    expect(totalBalance([activa, aparte, vieja], [])).toBe(500_000);
    expect([activa, aparte, vieja].filter(sumaAlTotal).map((a) => a.id)).toEqual(["activa"]);
  });

  it("al elegir cuenta no sale la archivada, salvo si ya estaba elegida", () => {
    expect(cuentasParaElegir([activa, aparte, vieja], "").map((a) => a.id)).toEqual(["activa", "aparte"]);
    expect(cuentasParaElegir([activa, aparte, vieja], "vieja").map((a) => a.id)).toEqual(["activa", "aparte", "vieja"]);
  });
});
