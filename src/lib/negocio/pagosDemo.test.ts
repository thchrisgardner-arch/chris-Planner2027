import { describe, expect, it } from "vitest";
import { categoriaSugerida, enmascarar, errorMonto, mensajeComprobante, normalizarCelular, normalizarTarjeta, textoDestino, tipoLlave, validarCuenta } from "./pagosDemo";
import type { SimulacionPago } from "./tipos";

describe("celular colombiano", () => {
  it.each([
    ["300 123 4567", "3001234567"],
    ["+57 300-123-4567", "3001234567"],
    ["573001234567", "3001234567"],
  ])("%s → %s", (t, d) => expect(normalizarCelular(t)).toBe(d));
  it.each(["6051234567", "30012345", "30012345678"])("%s no es celular", (t) => expect(normalizarCelular(t)).toBeNull());
});

describe("llave Bre-B", () => {
  it("reconoce los cuatro tipos", () => {
    expect(tipoLlave("+57 310 555 1234")).toEqual({ tipo: "celular", valor: "3105551234" });
    expect(tipoLlave("Rosa@Tienda.co")).toEqual({ tipo: "correo", valor: "rosa@tienda.co" });
    expect(tipoLlave("1.045.678.901")).toEqual({ tipo: "documento", valor: "1045678901" });
    expect(tipoLlave("@ElPrado")).toEqual({ tipo: "alfanumerica", valor: "@elprado" });
  });
  it("rechaza lo que no es llave", () => {
    for (const t of ["", "@ab", "@con espacio", "rosa@", "123", "hola"]) expect(tipoLlave(t)).toBeNull();
  });
});

describe("cuenta y montos", () => {
  it("valida la cuenta por campo", () => {
    expect(validarCuenta({ banco: "Bancolombia", tipo: "ahorros", numero: "123-456789-01", titular: "Rosa Díaz" })).toEqual({});
    const e = validarCuenta({ banco: "Banco X", tipo: "ahorros", numero: "12", titular: "R" });
    expect(Object.keys(e).sort()).toEqual(["banco", "numero", "titular"]);
  });
  it("respeta los topes de cada flujo", () => {
    expect(errorMonto(1_000_000, "recarga")).toBeNull();
    expect(errorMonto(50_000, "recarga")).toMatch(/entre \$1\.000 y \$200\.000/);
    expect(errorMonto(30_000_000, "recarga")).not.toBeNull();
    expect(errorMonto(500_000_000, "transferencia")).toBeNull();
    expect(errorMonto(null, "transferencia")).not.toBeNull();
  });
  it("tarjeta y enmascarado", () => {
    expect(normalizarTarjeta("1234 5678 9012")).toBe("123456789012");
    expect(normalizarTarjeta("123")).toBeNull();
    expect(enmascarar("3001234567")).toBe("•••• 4567");
  });
});

describe("comprobante", () => {
  const s: SimulacionPago = {
    id: "1",
    negocio_id: "n",
    tipo: "recarga",
    referencia: "DEMO-ABC",
    monto: 2_000_000,
    datos: { recarga: "celular", operador: "claro", numero: "•••• 4567" },
    movimiento_id: null,
    created_at: "2026-11-29T10:00:00-05:00",
  };
  it("siempre dice que es demo", () => {
    const m = mensajeComprobante(s, "Tienda Doña Rosa");
    expect(m).toContain("Recarga de $20.000 · Tienda Doña Rosa");
    expect(m).toContain("Recarga de celular · Claro · •••• 4567");
    expect(m).toContain("DEMO · no se movió dinero");
  });
  it("destino de una transferencia a cuenta y categoría sugerida", () => {
    const t = { tipo: "transferencia" as const, datos: { destino: "cuenta" as const, banco: "Davivienda", tipo_cuenta: "corriente" as const, numero: "•••• 9012", titular: "El Prado" } };
    expect(textoDestino(t)).toBe("Davivienda · Corriente · •••• 9012 · El Prado");
    expect(categoriaSugerida(t)).toBe("Otros gastos");
    expect(categoriaSugerida({ tipo: "recarga", datos: { recarga: "transporte" } })).toBe("Transporte");
  });
});
