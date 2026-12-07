import { describe, expect, it } from "vitest";
import type { Account, Transaction } from "@/types/db";
import { accountBalance, totalBalance } from "@/modules/finance/selectors";
import { formatoMonto, monedaDelMovimiento, montoEnCuenta, parseMonto, saldoEnMoneda, saldoEnPesos } from "./monedaCuentas";

const tasas = { USD: 4000, EUR: 4500 };
const cuenta = (id: string, currency: string, initial_balance = 0): Account =>
  ({ id, name: id, type: "banco", initial_balance, currency, user_id: "u", created_at: "2026-01-01" }) as Account;
let n = 0;
const tx = (p: Partial<Transaction>): Transaction =>
  ({
    id: `t${++n}`,
    type: "gasto",
    description: "",
    amount: 0,
    category: null,
    account_id: "cop",
    to_account_id: null,
    date: "2026-12-01",
    payment_method: null,
    status: "completado",
    beneficiary: null,
    notes: null,
    user_id: "u",
    created_at: "2026-12-01",
    ...p,
  }) as Transaction;

const cop = cuenta("cop", "COP", 1_000_000);
const usd = cuenta("usd", "USD", 100);

describe("montos en dólares y euros", () => {
  it("lee lo que escribe la persona", () => {
    expect(parseMonto("1.234,56", "USD")).toBe(1234.56);
    expect(parseMonto("12.5", "USD")).toBe(12.5);
    expect(parseMonto("1.000", "EUR")).toBe(1000);
    expect(parseMonto("", "USD")).toBeNull();
    expect(parseMonto("96.000", "COP")).toBe(96000);
  });

  it("muestra el símbolo y los centavos", () => {
    expect(formatoMonto(1234.5, "USD")).toBe("US$ 1.234,50");
    expect(formatoMonto(-20, "EUR")).toBe("−€ 20,00");
  });

  it("no deja transferir directo entre dólares y euros", () => {
    expect(monedaDelMovimiento("USD", "EUR").error).toBeTruthy();
    expect(monedaDelMovimiento("COP", "USD").moneda).toBe("USD");
    expect(monedaDelMovimiento("COP", null).moneda).toBeNull();
  });
});

describe("saldo de una cuenta en dólares", () => {
  const txs = [
    tx({ account_id: "usd", amount: 80_000, original_amount: 20, original_currency: "USD" }), // gasto US$20
    tx({ type: "ingreso", account_id: "usd", amount: 205_000, original_amount: 50, original_currency: "USD" }), // ingreso US$50
    // Pasa $400.000 de pesos a dólares: llegan US$98 (con comisión)
    tx({ type: "transferencia", account_id: "cop", to_account_id: "usd", amount: 400_000, original_amount: 98, original_currency: "USD" }),
    tx({ account_id: "cop", amount: 50_000 }),
  ];

  it("se lleva en dólares con lo que de verdad se movió", () => {
    expect(saldoEnMoneda(usd, txs, undefined, tasas)).toBe(228); // 100 − 20 + 50 + 98
    expect(saldoEnMoneda(cop, txs, undefined, tasas)).toBe(550_000); // 1.000.000 − 400.000 − 50.000
  });

  it("en pesos usa la tasa de hoy; sin tasa no suma", () => {
    expect(saldoEnPesos(usd, txs, undefined, tasas)).toBe(912_000);
    expect(saldoEnPesos(usd, txs, undefined, {})).toBe(0);
  });

  it("un movimiento sin valor original se pasa con la tasa", () => {
    expect(montoEnCuenta(tx({ account_id: "usd", amount: 40_000 }), usd, tasas)).toBe(10);
  });

  it("las cuentas en pesos no cambian", () => {
    expect(accountBalance(cop, txs)).toBe(550_000);
    expect(totalBalance([cop], txs)).toBe(550_000);
  });
});
