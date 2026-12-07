import { describe, expect, it } from "vitest";
import { accionAtras } from "./atrasAndroid";

describe("botón atrás de Android", () => {
  it("primero cierra la ventana abierta", () => {
    expect(accionAtras(true, true)).toBe("cerrar");
    expect(accionAtras(true, false)).toBe("cerrar");
  });
  it("luego vuelve, y si no hay a dónde, minimiza", () => {
    expect(accionAtras(false, true)).toBe("volver");
    expect(accionAtras(false, false)).toBe("minimizar");
  });
});
