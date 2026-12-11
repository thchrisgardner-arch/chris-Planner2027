import { describe, expect, it } from "vitest";
import { activarPlus, cancelarPlus, migrarPlus, REPARACIONES_MES, reparacionesLibres, simularPago, usarReparacion, vacioPlus } from "./plus";
import { progresoVacio, rachaReparable } from "@/lib/asistentes/progreso";

const HOY = "2026-12-11";

describe("Poku Poku Plus (pago simulado)", () => {
  it("sin Plus no hay reparaciones gratis; al activarlo hay 2 por mes", () => {
    const e = vacioPlus();
    expect(reparacionesLibres(e, HOY)).toBe(0);
    const a = activarPlus(e, "anual", HOY);
    expect(a).toMatchObject({ activo: true, plan: "anual", desde: HOY });
    expect(reparacionesLibres(a, HOY)).toBe(REPARACIONES_MES);
  });

  it("las reparaciones se gastan por mes y vuelven el mes siguiente", () => {
    let e = activarPlus(vacioPlus(), "mensual", HOY);
    e = usarReparacion(usarReparacion(usarReparacion(e, HOY), HOY), HOY);
    expect(reparacionesLibres(e, HOY)).toBe(0);
    expect(reparacionesLibres(e, "2027-01-02")).toBe(REPARACIONES_MES);
  });

  it("cancelar vuelve al plan gratis sin borrar el historial del mes", () => {
    const e = cancelarPlus(usarReparacion(activarPlus(vacioPlus(), "anual", HOY), HOY));
    expect(e).toMatchObject({ activo: false, plan: null, desde: null });
    expect(e.reparaciones["2026-12"]).toBe(1);
  });

  it("migrar descarta valores raros", () => {
    expect(migrarPlus({ activo: true, plan: "vip", reparaciones: { x: 3, "2026-12": 9 } })).toEqual({
      version: 1,
      activo: false,
      plan: null,
      desde: null,
      reparaciones: { "2026-12": REPARACIONES_MES },
    });
  });

  it("simularPago devuelve el resultado elegido, sin cobrar nada", async () => {
    await expect(simularPago("aprobado", 0)).resolves.toBe("aprobado");
    await expect(simularPago("rechazado", 0)).resolves.toBe("rechazado");
  });
});

describe("reparar la racha gratis con Plus", () => {
  // Racha de 5 días que se cortó ayer, sin XP para pagar la reparación
  const p = progresoVacio();
  p.racha.diasActivos = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"];

  it("sin XP no se puede reparar pagando", () => {
    expect(rachaReparable(p, HOY)).toBeNull();
  });

  it("con Plus se repara gratis aunque no alcance el XP", () => {
    expect(rachaReparable(p, HOY, { sinCosto: true })).toMatchObject({ dias: ["2026-12-10"], anterior: 5, costo: 0, gratis: true });
  });
});
