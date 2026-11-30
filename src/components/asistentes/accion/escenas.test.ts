/**
 * Cada ejercicio que puede salir en la rutina tiene su escena de Brote, y cada escena es válida
 * (al menos 2 poses, duración positiva, implementos con posición en todas las poses).
 */
import { describe, expect, it } from "vitest";
import { rutinaSemanal } from "@/lib/salud/entrenamiento";
import type { Lugar, Nivel, Objetivo } from "@/lib/salud/perfil";
import { ESCENAS_EJERCICIO, ESCENAS_HABITO, escenaDeHabito } from "./escenas";

const LUGARES: Lugar[] = ["gym", "casa"];
const NIVELES: Nivel[] = ["principiante", "intermedio", "avanzado"];
const OBJETIVOS: Objetivo[] = ["perder", "mantener", "ganar"];

describe("Brote en acción", () => {
  it("todos los ejercicios de cualquier rutina tienen animación", () => {
    const sinEscena = new Set<string>();
    for (const lugar of LUGARES)
      for (const nivel of NIVELES)
        for (const objetivo of OBJETIVOS)
          for (let n = 1; n <= 7; n++) {
            const dias = Array.from({ length: n }, (_, i) => i);
            for (const d of rutinaSemanal(dias, lugar, nivel, objetivo)) for (const e of d.ejercicios) if (!ESCENAS_EJERCICIO[e.nombre]) sinEscena.add(e.nombre);
          }
    expect([...sinEscena]).toEqual([]);
  });

  it("las escenas son válidas", () => {
    for (const [nombre, e] of [...Object.entries(ESCENAS_EJERCICIO), ...Object.entries(ESCENAS_HABITO)]) {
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
