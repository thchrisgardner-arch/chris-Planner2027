import { describe, expect, it } from "vitest";
import { debeBloquear } from "./bloqueo";

describe("bloqueo de la app", () => {
  const t0 = 1_000_000;
  it("apagado, nunca bloquea", () => {
    expect(debeBloquear({ activo: false, tras: 0 }, t0, t0 + 999_999)).toBe(false);
  });
  it("«apenas salgas» bloquea al volver", () => {
    expect(debeBloquear({ activo: true, tras: 0 }, t0, t0 + 1)).toBe(true);
  });
  it("con 1 minuto, una salida corta no bloquea y una larga sí", () => {
    expect(debeBloquear({ activo: true, tras: 60 }, t0, t0 + 59_000)).toBe(false);
    expect(debeBloquear({ activo: true, tras: 60 }, t0, t0 + 60_000)).toBe(true);
  });
  it("sin salida registrada no bloquea", () => {
    expect(debeBloquear({ activo: true, tras: 0 }, null, t0)).toBe(false);
  });
});
