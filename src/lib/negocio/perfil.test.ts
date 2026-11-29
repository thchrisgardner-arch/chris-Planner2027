import { describe, expect, it } from "vitest";
import { edad, tiempoEnEquipo } from "./perfil";

const HOY = "2026-11-29";

describe("tiempo en el equipo", () => {
  it.each([
    [HOY, "Desde hoy"],
    ["2026-11-28", "1 día"],
    ["2026-11-15", "2 semanas"],
    ["2026-10-29", "1 mes"],
    ["2026-06-30", "4 meses"],
    ["2025-11-29", "1 año"],
    ["2024-08-10", "2 años y 3 meses"],
  ])("desde %s → %s", (desde, texto) => {
    expect(tiempoEnEquipo(desde, HOY)).toBe(texto);
  });
  it("sin fecha o con fecha futura, nada", () => {
    expect(tiempoEnEquipo(null, HOY)).toBeNull();
    expect(tiempoEnEquipo("2027-01-01", HOY)).toBeNull();
  });
});

describe("edad", () => {
  it("cumple años el día exacto, no antes", () => {
    expect(edad("1999-11-29", HOY)).toBe(27);
    expect(edad("1999-11-30", HOY)).toBe(26);
    expect(edad("2000-02-29", "2026-02-28")).toBe(25);
  });
  it("sin fecha, nada", () => {
    expect(edad(null, HOY)).toBeNull();
  });
});
