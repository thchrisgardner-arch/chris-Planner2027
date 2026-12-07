import { describe, expect, it } from "vitest";
import { etiquetasUsadas, limpiarEtiqueta, MAX_ETIQUETAS, sumarEtiqueta, tieneEtiqueta, type PagoFijo } from "./pagosFijos";

const pago = (etiquetas: string[], mov?: "ingreso"): PagoFijo => ({
  id: Math.random().toString(36),
  nombre: "x",
  monto: 1,
  categoria: "Otros",
  cuentaId: null,
  dia: 1,
  tipo: "otro",
  activo: true,
  creado: "2026-12-01",
  etiquetas,
  ...(mov ? { mov } : {}),
});

describe("etiquetas de los fijos", () => {
  it("limpia lo que se escribe", () => {
    expect(limpiarEtiqueta("  #Casa   nueva ")).toBe("Casa nueva");
    expect(limpiarEtiqueta("###")).toBe("");
  });

  it("no repite (sin importar mayúsculas ni tildes) y tiene tope", () => {
    expect(sumarEtiqueta(["Mamá"], "mama")).toEqual(["Mamá"]);
    expect(sumarEtiqueta(["Casa"], "Trabajo")).toEqual(["Casa", "Trabajo"]);
    const llena = Array.from({ length: MAX_ETIQUETAS }, (_, i) => `e${i}`);
    expect(sumarEtiqueta(llena, "otra")).toBe(llena);
  });

  it("lista las usadas por tipo y filtra", () => {
    const pagos = [pago(["Trabajo", "casa"]), pago(["Casa"]), pago(["Cliente"], "ingreso")];
    expect(etiquetasUsadas(pagos, "gasto")).toEqual(["casa", "Trabajo"]);
    expect(etiquetasUsadas(pagos, "ingreso")).toEqual(["Cliente"]);
    expect(pagos.filter((p) => tieneEtiqueta(p, "CASA"))).toHaveLength(2);
  });
});
