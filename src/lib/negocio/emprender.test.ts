import { describe, expect, it } from "vitest";
import {
  avancePlan,
  faltantesPerfil,
  limpiarContenido,
  limpiarIdeas,
  limpiarProducto,
  migrarEmprender,
  ordenarIdeas,
  perfilParaIA,
  tablero,
  valorHora,
  ventasNetasPorMes,
  ventasParaMeta,
  type Fuente,
  type PerfilEmprender,
} from "./emprender";
import { CONTENIDO_DEMO, IDEAS_DEMO, PERFIL_DEMO, PRODUCTO_DEMO } from "./emprenderDemo";

const perfil: PerfilEmprender = { ...PERFIL_DEMO, habilidades: [...PERFIL_DEMO.habilidades], actualizado: "2026-12-06" };

describe("perfil", () => {
  it("cuánto debe dejar cada hora", () => {
    // 8 h/semana ≈ 34,7 h/mes → 2.000.000 / 34,7 ≈ 57.692 → 58.000
    expect(valorHora(perfil)).toBe(58_000);
    expect(valorHora({ metaMes: 0, horasSemana: 8 })).toBeNull();
  });
  it("lo que falta y lo que se envía a la IA", () => {
    expect(faltantesPerfil(null)).toEqual(["qué sabes hacer", "horas a la semana", "meta al mes"]);
    expect(faltantesPerfil(perfil)).toEqual([]);
    const d = perfilParaIA(perfil);
    expect(d["Qué sé hacer"]).toBe("Diseño, Redes sociales, Enseñar");
    expect(Object.values(d).every((v) => typeof v === "string" || typeof v === "number")).toBe(true);
  });
});

describe("ideas", () => {
  it("limpia lo que devuelve la IA", () => {
    const ideas = limpiarIdeas({ ideas: [...IDEAS_DEMO.ideas, { titulo: "", tipo: "x" }, { titulo: "Rara", tipo: "nada", dificultad: 9, ingresoMin: 500, ingresoMax: 100, semanasLanzar: -2 }] });
    expect(ideas).toHaveLength(IDEAS_DEMO.ideas.length + 1);
    const rara = ideas[ideas.length - 1];
    expect(rara.tipo).toBe("otro");
    expect(rara.dificultad).toBe(5);
    expect(rara.ingresoMax).toBe(500);
    expect(rara.semanasLanzar).toBe(1);
    expect(limpiarIdeas(null)).toEqual([]);
  });
  it("ordena por rapidez, costo y lo que encaja", () => {
    const ideas = limpiarIdeas(IDEAS_DEMO);
    expect(ordenarIdeas(ideas, "rapida", perfil)[0].semanasLanzar).toBe(1);
    expect(ordenarIdeas(ideas, "barata", perfil)[0].costoInicio).toBe(0);
    expect(ordenarIdeas(ideas, "crece", perfil)[0].crecimiento).toBe(5);
    // Para ti: no gana una que necesita más plata de la que hay
    const pobre = { ...perfil, presupuesto: 70_000, riesgo: "bajo" as const };
    expect(ordenarIdeas(ideas, "para-ti", pobre)[0].costoInicio).toBeLessThanOrEqual(70_000);
  });
});

describe("producto y contenido", () => {
  it("plan con pasos por semana y avance", () => {
    const p = limpiarProducto(PRODUCTO_DEMO, "i1", "2026-12-06")!;
    expect(p.pasos).toHaveLength(6);
    expect(p.pasos.every((x) => !x.hecho)).toBe(true);
    expect(avancePlan({ ...p, pasos: p.pasos.map((x, i) => ({ ...x, hecho: i < 3 })) }).pct).toBe(50);
    expect(limpiarProducto({}, null, "2026-12-06")).toBeNull();
    expect(ventasParaMeta(89_000, 2_000_000)).toBe(23);
    expect(ventasParaMeta(0, 2_000_000)).toBeNull();
  });
  it("sistema de contenido", () => {
    const c = limpiarContenido(CONTENIDO_DEMO, "2026-12-06")!;
    expect(c.plataformas.map((x) => x.nombre)).toEqual(["Instagram", "Boletín por correo", "TikTok"]);
    expect(c.flujo).toHaveLength(4);
    expect(limpiarContenido({ plataformas: [] }, "2026-12-06")).toBeNull();
  });
});

describe("tablero", () => {
  const f = (id: string, metaMes: number, usaVentas: boolean, registros: [string, number][]): Fuente => ({
    id,
    nombre: id,
    metaMes,
    usaVentas,
    ideaId: null,
    registros: registros.map(([fecha, monto], i) => ({ id: `${id}${i}`, fecha, monto, nota: "" })),
    creado: "2026-10-01",
  });
  it("suma lo anotado y las ventas del negocio por mes", () => {
    const ventas = ventasNetasPorMes([
      { vendida_en: "2026-12-02T10:00:00Z", neto: 300_000, anulada_en: null },
      { vendida_en: "2026-12-03T10:00:00Z", neto: 999_000, anulada_en: "2026-12-03" },
      { vendida_en: "2026-11-20T10:00:00Z", neto: 500_000, anulada_en: null },
    ]);
    expect(ventas).toEqual({ "2026-12": 300_000, "2026-11": 500_000 });
    const t = tablero(
      [f("diseno", 1_000_000, true, []), f("plantillas", 400_000, false, [["2026-11-10", 200_000], ["2026-12-01", 100_000]])],
      ["2026-10", "2026-11", "2026-12"],
      ventas,
      2_000_000,
    );
    expect(t.filas[0].mes).toBe(300_000);
    expect(t.filas[0].ultimos).toEqual([0, 500_000, 300_000]);
    expect(t.filas[0].quieta).toBe(true);
    expect(t.filas[1].pct).toBe(25);
    expect(t.totalMes).toBe(400_000);
    expect(t.pctTotal).toBe(20);
  });
  it("sin meta en el perfil usa la suma de las metas", () => {
    expect(tablero([f("a", 300_000, false, [])], ["2026-12"], {}, 0).metaTotal).toBe(300_000);
  });
});

describe("almacén", () => {
  it("migra datos viejos o rotos", () => {
    expect(migrarEmprender(null)).toEqual({ version: 1, porNegocio: {} });
    const m = migrarEmprender({ porNegocio: { n1: { perfil: null, ideas: [] } } });
    expect(m.porNegocio.n1.fuentes).toEqual([]);
    expect(m.porNegocio.n1.contenido).toBeNull();
  });
});
