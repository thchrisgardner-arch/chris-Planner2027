import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { caminoLinea, diaCorto, escalaLineal, finito, marcasEje, mesCorto, partesApiladas, pesosCortos, pesosLargos, porcentaje, segmentosMedidor, textoVariacion, tramos, variacion, zonasNegativas, anchoEje } from "./calculos";

describe("escalas y marcas", () => {
  it("escala lineal y dominio sin ancho", () => {
    expect(escalaLineal([0, 100], [200, 0])(25)).toBe(150);
    expect(escalaLineal([5, 5], [0, 100])(5)).toBe(50);
    expect(escalaLineal([0, 10], [0, 100])(Number.NaN)).toBe(0);
  });
  it("marcas bonitas, con cero si hay negativos", () => {
    expect(marcasEje(0, 412_000).marcas).toEqual([0, 100_000, 200_000, 300_000, 400_000, 500_000]);
    const { marcas, dominio } = marcasEje(-1_200_000, 3_400_000);
    expect(marcas).toContain(0);
    expect(dominio[0]).toBeLessThanOrEqual(-1_200_000);
    expect(dominio[1]).toBeGreaterThanOrEqual(3_400_000);
  });
  it("todo en cero o vacío no rompe", () => {
    expect(marcasEje(0, 0).marcas).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(marcasEje(Number.NaN, Number.POSITIVE_INFINITY).marcas.length).toBeGreaterThan(1);
  });
  it("valores enormes", () => {
    const m = marcasEje(0, 9.87e12).marcas;
    expect(m[m.length - 1]).toBeGreaterThanOrEqual(9.87e12);
    expect(m.length).toBeLessThan(10);
  });
});

describe("formatos es-CO", () => {
  it("cortos en ejes y largos en tooltips", () => {
    expect(pesosCortos(1_200_000)).toBe("$1,2 M");
    expect(pesosCortos(274_500)).toBe("$274,5 K");
    expect(pesosCortos(8_500)).toBe("$8.500");
    expect(pesosCortos(-40_000)).toBe("−$40 K");
    expect(pesosCortos(3.2e12)).toBe("$3,2 B");
    expect(pesosLargos(274_500)).toBe("$274.500");
    expect(pesosLargos(-1_234)).toBe("−$1.234");
    expect(pesosLargos(Number.NaN)).toBe("$0");
    expect(porcentaje(12.345, 1)).toBe("12,3 %");
  });
  it("variación con flecha", () => {
    expect(textoVariacion(variacion(112, 100))).toBe("↗ +12 %");
    expect(textoVariacion(variacion(97, 100))).toBe("↘ −3 %");
    expect(textoVariacion(variacion(100, 100))).toBe("= 0 %");
    expect(variacion(5, 0)).toBeNull();
  });
  it("días y meses cortos en español", () => {
    expect(diaCorto("2026-11-30")).toBe("lun");
    expect(diaCorto("2026-11-28")).toBe("sáb");
    expect(mesCorto("2026-11")).toBe("nov");
    expect(mesCorto("basura")).toBe("");
  });
});

describe("geometría", () => {
  it("medidor: llenos según la fracción, sin pasarse", () => {
    expect(segmentosMedidor(41, 100, 22).llenos).toBe(9);
    expect(segmentosMedidor(500, 100, 22).llenos).toBe(22);
    expect(segmentosMedidor(-5, 100, 22).llenos).toBe(0);
    expect(segmentosMedidor(5, 0, 22).llenos).toBe(0);
    const a = segmentosMedidor(1, 2, 20).angulos;
    expect(a[0]).toBeCloseTo(175.5);
    expect(a[19]).toBeCloseTo(4.5);
  });
  it("línea con huecos y camino SVG", () => {
    expect(tramos([1, 2, null, 4])).toEqual([[{ i: 0, v: 1 }, { i: 1, v: 2 }], [{ i: 3, v: 4 }]]);
    expect(caminoLinea([{ x: 0, y: 10.04 }, { x: 5.55, y: 2 }])).toBe("M0 10 L5.6 2");
  });
  it("zonas bajo cero", () => {
    expect(zonasNegativas([3, -1, -2, 4, -5])).toEqual([[1, 2], [4, 4]]);
    expect(zonasNegativas([])).toEqual([]);
  });
  it("barra apilada: ceros y negativos no ocupan", () => {
    const p = partesApiladas([30, 0, 70, -10]);
    expect(p.map((x) => Math.round(x.pct))).toEqual([30, 0, 70, 0]);
    expect(p[2].desde).toBeCloseTo(0.3);
    expect(partesApiladas([0, 0]).every((x) => x.ancho === 0)).toBe(true);
  });
  it("finito limpia lo raro", () => {
    expect(finito("3")).toBe(0);
    expect(finito(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

describe("ningún color fuera de los tokens", () => {
  it("no hay hex, rgb() ni hsl() sueltos en src/components/graficas", () => {
    const dir = __dirname;
    const sueltos = readdirSync(dir)
      .filter((n) => /\.(tsx?|css)$/.test(n) && !n.endsWith(".test.ts"))
      .flatMap((n) => {
        const texto = readFileSync(join(dir, n), "utf8")
          // Los comentarios pueden nombrar colores sin usarlos
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\/\/.*$/gm, "");
        const hallados = texto.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? [];
        return hallados.map((h) => `${n}: ${h}`);
      });
    expect(sueltos).toEqual([]);
  });
});

describe("anchoEje", () => {
  it("crece con la etiqueta más larga y respeta el mínimo", () => {
    expect(anchoEje(["$0", "$1 M"])).toBe(40);
    expect(anchoEje(["$700.000 M"])).toBeGreaterThan(70);
    expect(anchoEje([])).toBe(40);
  });
});
