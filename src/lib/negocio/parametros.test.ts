import { describe, expect, it } from "vitest";
import datos from "../../../supabase/datos/parametros-legales.json";
import { agruparParametros, avisosParametros, estadoVigencia, exigirParametro, FaltaParametro, formatoParametro, valorVigente } from "./parametros";
import type { ParametroLegal } from "./tipos";

const lista: ParametroLegal[] = datos.parametros.map((p, i) => ({
  ...p,
  id: `p${i}`,
  unidad: p.unidad as ParametroLegal["unidad"],
  fuente_fecha: null,
  verificado_en: datos.verificado_en,
}));

describe("parámetros legales: valor vigente por fecha", () => {
  it("el recargo dominical cambia el 1 de julio de 2026", () => {
    expect(exigirParametro(lista, "recargo_dominical_pct", "2026-06-30")).toBe(80);
    expect(exigirParametro(lista, "recargo_dominical_pct", "2026-07-01")).toBe(90);
    expect(exigirParametro(lista, "recargo_dominical_pct", "2027-07-01")).toBe(100);
  });
  it("la jornada baja a 42 h el 15 de julio de 2026", () => {
    expect(exigirParametro(lista, "jornada_max_semanal", "2026-07-14")).toBe(44);
    expect(exigirParametro(lista, "jornada_max_semanal", "2026-07-15")).toBe(42);
  });
  it("si falta el valor, no se inventa: error", () => {
    expect(() => exigirParametro(lista, "smlmv", "2027-01-15")).toThrow(FaltaParametro);
    expect(valorVigente(lista, "no_existe", "2026-11-28")).toBeNull();
  });
  it("cada parámetro trae su fuente", () => {
    expect(lista.every((p) => p.fuente_nombre.trim().length > 0)).toBe(true);
  });
});

describe("formato es-CO", () => {
  it.each([
    [{ valor: 1750905, unidad: "cop" }, "$1.750.905"],
    [{ valor: 8.5, unidad: "pct" }, "8,5 %"],
    [{ valor: 3500, unidad: "uvt" }, "3.500 UVT"],
    [{ valor: 2, unidad: "smlmv" }, "2 SMLMV"],
    [{ valor: 42, unidad: "horas" }, "42 h"],
    [{ valor: 19, unidad: "hora" }, "7:00 p. m."],
    [{ valor: 6, unidad: "hora" }, "6:00 a. m."],
  ] as const)("%o → %s", (p, esperado) => {
    expect(formatoParametro(p)).toBe(esperado);
  });
});

describe("vigencias y avisos", () => {
  it("estado de una vigencia", () => {
    expect(estadoVigencia({ vigente_desde: "2026-01-01", vigente_hasta: "2026-12-31" }, "2026-11-28")).toBe("vigente");
    expect(estadoVigencia({ vigente_desde: "2027-07-01", vigente_hasta: null }, "2026-11-28")).toBe("proxima");
    expect(estadoVigencia({ vigente_desde: "2025-07-01", vigente_hasta: "2026-06-30" }, "2026-11-28")).toBe("vencida");
  });
  it("agrupa por clave con la vigencia de hoy", () => {
    const g = agruparParametros(lista, "2026-11-28").find((x) => x.clave === "recargo_dominical_pct")!;
    expect(g.vigente?.valor).toBe(90);
    expect(g.vigencias).toHaveLength(3);
  });
  it("avisa que la usura de noviembre vence sin la de diciembre", () => {
    const a = avisosParametros(lista, "2026-11-28");
    expect(a.some((x) => x.clave === "tasa_usura_consumo_ea" && x.tipo === "por_vencer")).toBe(true);
  });
  it("después de diciembre, el SMLMV de 2026 queda sin valor vigente", () => {
    expect(avisosParametros(lista, "2027-01-10").some((x) => x.clave === "smlmv" && x.tipo === "falta")).toBe(true);
  });
});
