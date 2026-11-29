import { describe, expect, it } from "vitest";
import { cierreDelDia, frasesCierre, mensajeCierre } from "./cierreDia";
import type { FilaFiado } from "./fiado";
import type { Venta } from "./tipos";

const HOY = "2026-11-29";
const venta = (id: string, monto: number, medio: Venta["medio_pago"], p: Partial<Venta> = {}): Venta => ({
  id, negocio_id: "n", caja_id: "c", turno_id: null, vendida_en: `${HOY}T15:00:00Z`, monto, medio_pago: medio, tarifa_clave: null, plazo_acreditacion: "inmediato",
  comision: 0, neto: monto, cliente_id: null, nota: null, anulada_en: null, motivo_anulacion: null, creado_por: "u", created_at: `${HOY}T15:00:00Z`, ...p,
});
const fiado = (nombre: string, atrasado: number, semaforo: "late" | "ok") => ({ cliente: { nombre }, estado: { semaforo, atrasado } }) as unknown as FilaFiado;

describe("cerrar el día", () => {
  const ventas = [venta("1", 2_000_000, "efectivo"), venta("2", 3_000_000, "nequi"), venta("3", 900_000, "efectivo", { anulada_en: `${HOY}T16:00:00Z` }), venta("4", 5_000, "efectivo", { vendida_en: "2026-11-28T15:00:00Z" })];
  it("suma lo de hoy sin anuladas, cuenta fiados atrasados y mira el próximo pago", () => {
    const c = cierreDelDia(ventas, [fiado("Don Carlos", 4_500_000, "late"), fiado("Ana", 0, "ok")], [{ fecha: "2026-12-01", monto: 1_000_000, texto: "Cobro", tipo: "cobro" }, { fecha: "2026-12-05", monto: -120_000_000, texto: "Arriendo", tipo: "gasto" }], 100_000_000, HOY);
    expect(c.ventas.total).toBe(5_000_000);
    expect(c.ventas.cantidad).toBe(2);
    expect(c.atrasados).toEqual({ cantidad: 1, total: 4_500_000, nombres: ["Don Carlos"] });
    expect(c.proximoPago).toMatchObject({ fecha: "2026-12-05", monto: 120_000_000, falta: 19_000_000 });
    const f = frasesCierre(c);
    expect(f[0]).toBe("Vendiste $50.000 en 2 ventas.");
    expect(f.join(" ")).toContain("Don Carlos va atrasado con $45.000");
    expect(f.join(" ")).toContain("te faltan $190.000");
  });
  it("si alcanza, lo dice; y el mensaje lleva los medios de pago", () => {
    const c = cierreDelDia(ventas, [], [{ fecha: "2026-12-05", monto: -1_000_000, texto: "Internet", tipo: "gasto" }], 100_000_000, HOY);
    expect(frasesCierre(c).join(" ")).toContain("te alcanza");
    const m = mensajeCierre(c, "Tienda Doña Rosa", HOY);
    expect(m).toContain("Cierre del día · Tienda Doña Rosa");
    expect(m).toContain("• Efectivo: $20.000");
    expect(m).toContain("• Nequi: $30.000");
  });
  it("un día sin ventas no rompe", () => {
    const c = cierreDelDia([], [], [], null, HOY);
    expect(frasesCierre(c)).toEqual(["Hoy no se registraron ventas."]);
    expect(c.proximoPago).toBeNull();
  });
});

describe("cerrar el día · el próximo pago en palabras", () => {
  it("a un proveedor: «pagarle a …» con su nombre tal cual", () => {
    const c = cierreDelDia([], [], [{ fecha: "2026-11-30", monto: -18_000_000, texto: "Proveedor: Huevos La Granja", tipo: "gasto" }], 100_000_000, "2026-11-29");
    expect(frasesCierre(c).join(" ")).toContain("toca pagarle a Huevos La Granja ($180.000)");
  });
});
