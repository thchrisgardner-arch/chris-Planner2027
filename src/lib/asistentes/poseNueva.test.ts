import { describe, expect, it } from "vitest";
import { POSE_DE_EXPRESION, POSE_DE_MOMENTO, poseNueva } from "./poseNueva";
import { EXPRESIONES, MOMENTOS, MOMENTOS_REY } from "./tipos";

describe("equivalencias con los personajes nuevos", () => {
  it("cada momento y cada expresión tiene su pose", () => {
    for (const m of [...MOMENTOS, ...MOMENTOS_REY]) expect(POSE_DE_MOMENTO[m], m).toBeTruthy();
    for (const e of EXPRESIONES) expect(POSE_DE_EXPRESION[e], e).toBeTruthy();
  });
  it("tabla del inventario", () => {
    expect(poseNueva({ momento: "senalando" })).toBe("saludando");
    expect(poseNueva({ momento: "aburrido" })).toBe("dormido");
    expect(poseNueva({ momento: "rey-coronacion" })).toBe("celebrando");
    expect(poseNueva({ expresion: "molesto" })).toBe("preocupado");
    expect(poseNueva({ expresion: "idle" })).toBe("feliz");
    expect(poseNueva({})).toBe("feliz");
  });
  it("48 px o menos es el ícono", () => {
    expect(poseNueva({ momento: "celebrando", size: 48 })).toBe("icono");
    expect(poseNueva({ momento: "celebrando", size: 49 })).toBe("celebrando");
  });
  it("el momento manda sobre la expresión", () => {
    expect(poseNueva({ momento: "trabajando", expresion: "triste" })).toBe("trabajando");
  });
});
