import { describe, expect, it } from "vitest";
import { alAceptarInvitacion, destinoAlAbrirPersonal, type PreferenciaEspacio } from "./espacio";

const base: PreferenciaEspacio = { version: 1, recordar: false, ultimo: null, soloNegocio: false, tieneNegocio: false };

describe("destinoAlAbrirPersonal", () => {
  it("sin negocio se queda en Personal, como siempre", () => {
    expect(destinoAlAbrirPersonal(base, null, false)).toBeNull();
  });
  it("un dispositivo solo para el negocio nunca abre Personal, ni con elección en la pestaña", () => {
    const p = { ...base, soloNegocio: true, tieneNegocio: true };
    expect(destinoAlAbrirPersonal(p, null, false)).toBe("negocio");
    expect(destinoAlAbrirPersonal(p, "personal", false)).toBe("negocio");
  });
  it("?espacio=negocio lleva al negocio", () => {
    expect(destinoAlAbrirPersonal(base, null, true)).toBe("negocio");
  });
  it("con negocio y sin recordar, pregunta", () => {
    expect(destinoAlAbrirPersonal({ ...base, tieneNegocio: true }, null, false)).toBe("elegir");
  });
  it("con la elección recordada, va directo", () => {
    expect(destinoAlAbrirPersonal({ ...base, tieneNegocio: true, recordar: true, ultimo: "personal" }, null, false)).toBeNull();
    expect(destinoAlAbrirPersonal({ ...base, tieneNegocio: true, recordar: true, ultimo: "negocio" }, null, false)).toBe("negocio");
  });
  it("la elección de esta pestaña manda mientras siga abierta", () => {
    expect(destinoAlAbrirPersonal({ ...base, tieneNegocio: true }, "personal", false)).toBeNull();
  });
});

describe("alAceptarInvitacion (P1 = a)", () => {
  it("sin datos personales, el dispositivo queda solo para el negocio", () => {
    expect(alAceptarInvitacion(false)).toMatchObject({ soloNegocio: true, recordar: true });
  });
  it("con datos personales, conserva Personal y usa el selector", () => {
    expect(alAceptarInvitacion(true).soloNegocio).toBeUndefined();
  });
});
