import { describe, expect, it } from "vitest";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../modules/finance/constants";
import { interpretarLocal, type ContextoCaptura } from "./interpretar";

const ctx: ContextoCaptura = {
  hoy: "2026-12-07",
  cuentas: [
    { id: "bcol", name: "Bancolombia", type: "banco" },
    { id: "nequi", name: "Nequi", type: "billetera" },
    { id: "visa", name: "Visa Oro", type: "tarjeta_credito" },
  ],
  categoriasGasto: EXPENSE_CATEGORIES,
  categoriasIngreso: INCOME_CATEGORIES,
  cuentaPorDefecto: "bcol",
};

describe("pago de la tarjeta de crédito en la captura", () => {
  it("«pagué la tarjeta» es una transferencia a la tarjeta, no un gasto en ella", () => {
    const p = interpretarLocal("pagué la tarjeta 500 mil", ctx);
    expect(p.pagoTarjeta).toBe("visa");
    expect(p.cuentaId).toBe("bcol");
    expect(p.monto).toBe(500000);
    expect(p.categoria).toBeNull();
    expect(p.descripcion).toBe("Pago Visa Oro");
  });

  it("respeta la cuenta desde la que se paga", () => {
    const p = interpretarLocal("abono a la tc 300 mil desde nequi", ctx);
    expect(p.pagoTarjeta).toBe("visa");
    expect(p.cuentaId).toBe("nequi");
  });

  it("también por el nombre de la tarjeta", () => {
    expect(interpretarLocal("pago visa oro 1.200.000", ctx).pagoTarjeta).toBe("visa");
  });

  it("comprar con la tarjeta sigue siendo un gasto en la tarjeta", () => {
    const p = interpretarLocal("almuerzo 25 mil con tarjeta", ctx);
    expect(p.pagoTarjeta).toBeNull();
    expect(p.cuentaId).toBe("visa");
    expect(interpretarLocal("pagué el almuerzo con tarjeta 25 mil", ctx).pagoTarjeta).toBeNull();
  });

  it("sin tarjeta de crédito registrada no cambia nada", () => {
    const sin = { ...ctx, cuentas: ctx.cuentas!.filter((c) => c.type !== "tarjeta_credito") };
    expect(interpretarLocal("pagué la tarjeta 500 mil", sin).pagoTarjeta).toBeNull();
  });
});
