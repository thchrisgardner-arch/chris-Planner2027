import { describe, expect, it } from "vitest";
import { NIVELES_CORPORALES, NOMBRE_NIVEL, PERSONAJES_ENTRENO, nivelPorSemanas, rutaArte, semanasParaSubir, tieneArte } from "./personajes";

describe("personajes de entrenamiento", () => {
  it("son 6 personajes con 5 niveles: 30 ilustraciones", () => {
    expect(PERSONAJES_ENTRENO.length * NIVELES_CORPORALES.length).toBe(30);
    expect(NOMBRE_NIVEL[1]).toBe("Delgado");
    expect(NOMBRE_NIVEL[5]).toBe("Fisicoculturista");
  });

  it("cada 4 semanas completas de gym sube un nivel, hasta el 5", () => {
    expect([0, 3, 4, 7, 8, 12, 16, 40].map(nivelPorSemanas)).toEqual([1, 1, 2, 2, 3, 4, 5, 5]);
    expect(semanasParaSubir(0)).toBe(4);
    expect(semanasParaSubir(5)).toBe(3);
    expect(semanasParaSubir(16)).toBeNull();
  });

  it("rutas por personaje, nivel y variante", () => {
    expect(rutaArte("gorilla", 3)).toBe("/personajes/entrenamiento/gorilla/level-03.webp");
    expect(rutaArte("tiger", 1, "pose:flexionando")).toBe("/personajes/entrenamiento/tiger/poses/flexionando/level-01.webp");
    expect(rutaArte("kangaroo", 5, "expresion:feliz")).toBe("/personajes/entrenamiento/kangaroo/expresiones/feliz/level-05.webp");
  });

  it("los 6 personajes tienen sus 5 niveles con arte aprobado", () => {
    for (const id of PERSONAJES_ENTRENO) for (const n of NIVELES_CORPORALES) expect(tieneArte(id, n)).toBe(true);
    expect(tieneArte("gorilla", 1, "pose:flexionando")).toBe(false);
  });
});
