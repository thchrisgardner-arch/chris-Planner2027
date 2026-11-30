import { describe, expect, it } from "vitest";
import { marca, puntajeGeneral, puntajes, rangoDe, resumenCompartible, subidaSemana, subidasNuevas, gruposOlvidados, type Cargas } from "./fuerza";
import { GRUPO_DE } from "./entrenamiento";

const HOY = "2026-11-30"; // lunes
const semana = (lunesIso: string, k: number) => {
  const d = new Date(`${lunesIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7 * k);
  return d.toISOString().slice(0, 10);
};

describe("marca de una serie", () => {
  it("1RM estimado con Epley", () => {
    expect(marca("Press de pecho en máquina", { kg: 60, reps: 10 })).toBeCloseTo(80);
  });
  it("peso corporal: fracción del peso + el extra", () => {
    expect(marca("Flexiones", { kg: 0, reps: 15 }, 80)).toBeCloseTo(0.64 * 80 * 1.5);
    expect(marca("Sentadilla búlgara en silla", { kg: 10, reps: 0.0001 }, 80)).toBeCloseTo(70, 0);
  });
  it("la plancha se mide en segundos", () => {
    expect(marca("Plancha", { kg: 0, reps: 45 })).toBe(45);
  });
});

describe("rangos", () => {
  it("ligas con divisiones III, II, I", () => {
    expect(rangoDe(0).nombre).toBe("Hierro III");
    expect(rangoDe(399).nombre).toBe("Hierro I");
    expect(rangoDe(400).nombre).toBe("Bronce III");
    expect(rangoDe(1600).nombre).toBe("Oro III");
    expect(rangoDe(5000).nombre).toBe("Leyenda");
    expect(rangoDe(9999).faltan).toBeNull();
  });
  it("cuánto falta para el siguiente escalón", () => {
    const r = rangoDe(450);
    expect(r.clave).toBe("bronce-3");
    expect(r.faltan).toBe(117);
  });
});

describe("puntaje por músculo", () => {
  // 8 semanas de pierna: la prensa sube de 100 a 140 kg (×10)
  const cargas: Cargas = {};
  for (let k = 0; k < 8; k++) cargas[semana("2026-10-05", k)] = { "Prensa 45°": { kg: 100 + k * 5, reps: 10 } };

  it("todos los ejercicios de la rutina tienen grupo", () => {
    expect(GRUPO_DE["Prensa 45°"]).toBe("pierna");
    expect(GRUPO_DE["Plancha"]).toBe("core");
  });

  it("progreso propio + constancia (las máquinas no suman fuerza relativa)", () => {
    const p = puntajes(cargas, 78, HOY).pierna;
    expect(p.semanas).toBe(8);
    expect(p.constancia).toBe(480);
    // Base: la mejor de las 2 primeras semanas (105 kg); mejor: 135 kg → +28,6 %
    expect(p.mejora).toBeCloseTo(135 / 105 - 1, 3);
    expect(p.relativa).toBe(0);
    expect(p.puntaje).toBe(p.progreso + p.constancia);
  });

  it("los ejercicios comparables suman fuerza relativa al peso corporal", () => {
    const c: Cargas = { "2026-11-02": { "Sentadilla en máquina Smith": { kg: 60, reps: 10 } } };
    expect(puntajes(c, 80, HOY).pierna.relativa).toBe(Math.round((80 / 80) * 150));
  });

  it("nunca baja: agregar semanas solo suma", () => {
    const antes = puntajes(cargas, 78, "2026-11-08").pierna.puntaje;
    const despues = puntajes({ ...cargas, "2026-11-28": { "Prensa 45°": { kg: 90, reps: 8 } } }, 78, HOY).pierna.puntaje;
    expect(despues).toBeGreaterThanOrEqual(antes);
  });

  it("subida de la semana", () => {
    const c = { ...cargas, "2026-11-30": { "Prensa 45°": { kg: 150, reps: 10 } } };
    const s = subidaSemana(c, 78, HOY);
    expect(s.porGrupo.pierna).toBeGreaterThan(0);
    expect(s.porGrupo.pecho).toBe(0);
  });

  it("general = promedio de los 6 grupos", () => {
    const p = puntajes(cargas, 78, HOY);
    expect(puntajeGeneral(p)).toBe(Math.round(p.pierna.puntaje / 6));
  });

  it("aviso de grupos olvidados (3 semanas sin entrenarlos)", () => {
    const p = puntajes({ "2026-11-01": { "Jalón al pecho en polea": { kg: 40, reps: 10 } } }, 78, HOY);
    expect(gruposOlvidados(p, HOY)).toEqual(["espalda"]);
  });

  it("cada subida de rango se celebra una sola vez", () => {
    const p = puntajes(cargas, 78, HOY);
    const nuevas = subidasNuevas(p, {});
    expect(nuevas.map((n) => n.id)).toContain("pierna");
    const vistos = Object.fromEntries(nuevas.map((n) => [n.id, n.rango.clave]));
    expect(subidasNuevas(p, vistos)).toEqual([]);
  });
});

describe("lo que se compartirá con amigos", () => {
  it("solo rango, puntaje y apodo (nunca kilos ni peso corporal)", () => {
    const p = puntajes({ "2026-11-02": { "Prensa 45°": { kg: 180, reps: 10 } } }, 92, HOY);
    const r = resumenCompartible(p, "  Chris  ");
    expect(Object.keys(r).sort()).toEqual(["apodo", "puntaje", "rango", "rangos"]);
    expect(r.apodo).toBe("Chris");
    const texto = JSON.stringify(r);
    expect(texto).not.toMatch(/180|92|kg/);
    expect(Object.values(r.rangos).every((x) => /^(Hierro|Bronce|Plata|Oro|Platino|Diamante|Leyenda)/.test(x))).toBe(true);
  });
});
