/** Cada escena de hábito es válida (al menos 2 poses, duración positiva, implementos con posición en todas las poses). */
import { describe, expect, it } from "vitest";
import { ESCENAS_HABITO, escenaDeHabito } from "./escenas";

describe("Brote en acción", () => {
  it("las escenas son válidas", () => {
    for (const [nombre, e] of Object.entries(ESCENAS_HABITO)) {
      expect(e.poses.length, nombre).toBeGreaterThanOrEqual(2);
      expect(e.dur, nombre).toBeGreaterThan(0);
      expect(e.nombre, nombre).toMatch(/^Brote /);
      for (const id of Object.keys(e.props ?? {})) for (const p of e.poses) expect(p.q?.[id], `${nombre} · ${id}`).toBeDefined();
    }
  });

  it("tomar agua y leer se reconocen por el nombre del hábito", () => {
    expect(escenaDeHabito("Tomar 2 L de agua")).toBe(ESCENAS_HABITO.agua);
    expect(escenaDeHabito("Leer 20 minutos")).toBe(ESCENAS_HABITO.leer);
    expect(escenaDeHabito("Dormir antes de las 11")).toBeNull();
  });
});
