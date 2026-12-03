import { describe, expect, it } from "vitest";
import { LIGAS } from "@/lib/salud/fuerza";
import { NIVELES_CORPORALES, NOMBRE_NIVEL, PERSONAJES_ENTRENO, nivelDeLiga, rutaArte, tieneArte } from "./personajes";

describe("personajes de entrenamiento", () => {
  it("son 6 personajes con 5 niveles: 30 ilustraciones", () => {
    expect(PERSONAJES_ENTRENO.length * NIVELES_CORPORALES.length).toBe(30);
    expect(NOMBRE_NIVEL[1]).toBe("Delgado");
    expect(NOMBRE_NIVEL[5]).toBe("Fisicoculturista");
  });

  it("el nivel corporal sigue a la liga y nunca baja al subir de liga", () => {
    const niveles = LIGAS.map((l) => nivelDeLiga(l.id));
    expect(niveles).toEqual([1, 2, 3, 4, 5, 5, 5]);
    for (let i = 1; i < niveles.length; i++) expect(niveles[i]).toBeGreaterThanOrEqual(niveles[i - 1]);
  });

  it("rutas por personaje, nivel y variante", () => {
    expect(rutaArte("gorilla", 3)).toBe("/personajes/entrenamiento/gorilla/level-03.svg");
    expect(rutaArte("tiger", 1, "pose:flexionando")).toBe("/personajes/entrenamiento/tiger/poses/flexionando/level-01.svg");
    expect(rutaArte("kangaroo", 5, "expresion:feliz")).toBe("/personajes/entrenamiento/kangaroo/expresiones/feliz/level-05.svg");
  });

  it("sin arte aprobado todavía, todo es placeholder", () => {
    for (const id of PERSONAJES_ENTRENO) for (const n of NIVELES_CORPORALES) expect(tieneArte(id, n)).toBe(false);
  });
});
