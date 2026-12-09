import { describe, expect, it } from "vitest";
import { rutinaSemanal } from "./entrenamiento";
import { aDiasRutina, agregar, copiarRecomendada, editar, migrarMiRutina, mover, pasarADia, quitar, renombrarDia, rutinaVacia } from "./miRutina";

const recomendada = rutinaSemanal([0, 2, 4], "gym", "intermedio", "ganar");

describe("Mi rutina", () => {
  it("copia la recomendada: mismos días de entreno y ejercicios", () => {
    const dias = copiarRecomendada(recomendada);
    expect(dias).toHaveLength(7);
    expect(dias[0].ejercicios.length).toBeGreaterThan(0);
    expect(dias[1].ejercicios).toHaveLength(0);
    expect(dias[0].ejercicios.map((e) => e.nombre)).toEqual(recomendada[0].ejercicios.map((e) => e.nombre));
  });

  it("mover cambia el orden dentro del día sin tocar la recomendada", () => {
    const dias = copiarRecomendada(recomendada);
    const [a, b] = dias[0].ejercicios.map((e) => e.nombre);
    const r = mover(dias, 0, 0, 1);
    expect(r[0].ejercicios[0].nombre).toBe(b);
    expect(r[0].ejercicios[1].nombre).toBe(a);
    expect(dias[0].ejercicios[0].nombre).toBe(a);
    expect(recomendada[0].ejercicios[0].nombre).toBe(a);
  });

  it("mover fuera de rango no cambia nada", () => {
    const dias = copiarRecomendada(recomendada);
    expect(mover(dias, 0, 0, 99)).toBe(dias);
  });

  it("pasa un ejercicio a otro día", () => {
    const dias = copiarRecomendada(recomendada);
    const nombre = dias[0].ejercicios[0].nombre;
    const r = pasarADia(dias, 0, 0, 1);
    expect(r[1].ejercicios.map((e) => e.nombre)).toEqual([nombre]);
    expect(r[0].ejercicios).toHaveLength(dias[0].ejercicios.length - 1);
  });

  it("agrega, edita, quita y renombra", () => {
    let dias = rutinaVacia();
    dias = agregar(dias, 3, { nombre: "  Hip thrust  ", series: 4, reps: "8" });
    expect(dias[3].ejercicios[0]).toEqual({ nombre: "Hip thrust", series: 4, reps: "8" });
    dias = editar(dias, 3, 0, { series: 5, reps: "6–8" });
    expect(dias[3].ejercicios[0].series).toBe(5);
    dias = renombrarDia(dias, 3, "Glúteo");
    expect(dias[3].titulo).toBe("Glúteo");
    dias = quitar(dias, 3, 0);
    expect(dias[3].ejercicios).toHaveLength(0);
    // Un nombre vacío no se agrega
    expect(agregar(dias, 3, { nombre: "  ", series: 3, reps: "10" })).toBe(dias);
  });

  it("se pinta como la recomendada: días sin ejercicios son descanso y el enfoque usa el músculo", () => {
    let dias = rutinaVacia();
    dias = agregar(dias, 0, { nombre: "Prensa 45°", series: 4, reps: "10" });
    dias = agregar(dias, 0, { nombre: "Mi ejercicio raro", series: 3, reps: "12" });
    const semana = aDiasRutina(renombrarDia(dias, 0, "Pierna"), { "Mi ejercicio raro": "core" });
    expect(semana[0]).toMatchObject({ dia: 0, entrena: true, titulo: "Pierna", enfoque: "Pierna · Core" });
    expect(semana[0].minutos).toBeGreaterThan(0);
    expect(semana[1]).toMatchObject({ entrena: false, titulo: "Descanso", minutos: 0 });
  });

  it("migra datos dañados sin romperse", () => {
    const m = migrarMiRutina({ activa: true, dias: [{ titulo: "A", ejercicios: [{ nombre: "X", series: "abc" }, null, { nombre: "" }] }], musculos: { X: "pecho", Y: "cola" } });
    expect(m.dias).toHaveLength(7);
    expect(m.dias![0].ejercicios).toEqual([{ nombre: "X", series: 3, reps: "10" }]);
    expect(m.musculos).toEqual({ X: "pecho" });
    expect(migrarMiRutina({ activa: true }).activa).toBe(false);
  });
});
