import { describe, expect, it } from "vitest";
import { nivelPorDias, nivelRacha } from "./nivelRacha";

const hoy = "2026-12-11";
const r = (actual: number, ultimoDia: string, diasActivos: string[] = [ultimoDia]) => ({ actual, ultimoDia, diasActivos });

describe("nivelPorDias", () => {
  it("sube con los días", () => {
    expect(nivelPorDias(1)).toBe("normal");
    expect(nivelPorDias(6)).toBe("normal");
    expect(nivelPorDias(7)).toBe("brillo");
    expect(nivelPorDias(30)).toBe("ojos-candela");
    expect(nivelPorDias(99)).toBe("ojos-candela");
    expect(nivelPorDias(100)).toBe("candela");
  });
});

describe("nivelRacha", () => {
  it("sin racha es normal", () => {
    expect(nivelRacha(r(0, ""), hoy, 20)).toBe("normal");
  });
  it("con lo de hoy hecho manda la cantidad de días, aunque sea de noche", () => {
    expect(nivelRacha(r(142, hoy), hoy, 22)).toBe("candela");
    expect(nivelRacha(r(30, hoy), hoy, 9)).toBe("ojos-candela");
  });
  it("hoy sin anotar: normal de día, bravo desde las 6 p. m.", () => {
    expect(nivelRacha(r(29, "2026-12-10"), hoy, 17)).toBe("brillo");
    expect(nivelRacha(r(29, "2026-12-10"), hoy, 18)).toBe("bravo");
  });
  it("si un protector salvó ayer, la racha está congelada", () => {
    expect(nivelRacha(r(47, "2026-12-08"), hoy, 10)).toBe("congelado");
    expect(nivelRacha(r(47, "2026-12-08"), hoy, 21)).toBe("congelado");
  });
});
