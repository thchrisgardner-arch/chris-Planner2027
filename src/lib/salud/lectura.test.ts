import { describe, expect, it } from "vitest";
import { alternarPagina, fusionarLectura, habitoDeLectura, leerHasta, migrarLectura, nuevoLibro, progreso } from "./lectura";
import type { Habit } from "@/types/db";

const libro = () => nuevoLibro("  Cien años de soledad ", "García Márquez", 10, "2026-12-01", "l1")!;

describe("Mi libro", () => {
  it("crea el libro limpio y rechaza datos vacíos", () => {
    expect(libro()).toMatchObject({ titulo: "Cien años de soledad", paginas: 10, leidas: [], inicio: "2026-12-01" });
    expect(nuevoLibro("", "", 10, "2026-12-01")).toBeNull();
    expect(nuevoLibro("X", "", 0, "2026-12-01")).toBeNull();
  });

  it("tacha y destacha páginas y lleva la cuenta del día", () => {
    let l = alternarPagina(libro(), 3, "2026-12-01");
    l = alternarPagina(l, 1, "2026-12-01");
    expect(l.leidas).toEqual([1, 3]);
    expect(l.porDia["2026-12-01"]).toBe(2);
    l = alternarPagina(l, 3, "2026-12-01");
    expect(l.leidas).toEqual([1]);
    expect(l.porDia["2026-12-01"]).toBe(1);
    // Fuera de rango no cambia
    expect(alternarPagina(l, 11, "2026-12-01")).toBe(l);
  });

  it("«Leí hasta la página» tacha de la 1 a la N", () => {
    const l = leerHasta(alternarPagina(libro(), 8, "2026-12-01"), 4, "2026-12-02");
    expect(l.leidas).toEqual([1, 2, 3, 4, 8]);
    expect(l.porDia).toEqual({ "2026-12-01": 1, "2026-12-02": 4 });
  });

  it("progreso: porcentaje, siguiente página, ritmo y fecha estimada", () => {
    const l = leerHasta(libro(), 4, "2026-12-01"); // 4 páginas el día 1
    const p = progreso(l, "2026-12-02"); // 2 días → 2 pág/día, faltan 6 → 3 días
    expect(p).toMatchObject({ leidas: 4, faltan: 6, porcentaje: 40, siguiente: 5, ritmo: 2, terminaria: "2026-12-05", hoy: 0 });
    const fin = progreso(leerHasta(l, 10, "2026-12-02"), "2026-12-02");
    expect(fin).toMatchObject({ faltan: 0, siguiente: null, terminaria: null, porcentaje: 100 });
  });

  it("reconoce el hábito de leer", () => {
    const h = (name: string) => ({ id: name, name }) as Habit;
    expect(habitoDeLectura([h("Entrenar"), h("Leer 20 minutos")])?.name).toBe("Leer 20 minutos");
    expect(habitoDeLectura([h("Entrenar")])).toBeNull();
  });

  it("migra datos dañados sin romperse", () => {
    const d = migrarLectura({ actual: { titulo: "A", paginas: 5, leidas: [1, 1, 9, "x", 2] }, leidos: [null, { titulo: "" }] });
    expect(d.actual?.leidas).toEqual([1, 2]);
    expect(d.leidos).toEqual([]);
  });

  it("sincroniza: el mismo libro junta las páginas de los dos dispositivos", () => {
    const base = libro();
    const celular = { version: 1 as const, actual: leerHasta(base, 3, "2026-12-01"), leidos: [] };
    const pc = { version: 1 as const, actual: alternarPagina(base, 7, "2026-12-02"), leidos: [] };
    const r = fusionarLectura(celular, pc);
    expect(r.actual?.leidas).toEqual([1, 2, 3, 7]);
    expect(r.actual?.porDia).toEqual({ "2026-12-01": 3, "2026-12-02": 1 });
    // Si en el otro ya lo terminó, pasa a leídos y deja de ser el actual
    const terminado = fusionarLectura(celular, { version: 1, actual: null, leidos: [{ ...base, fin: "2026-12-05" }] });
    expect(terminado.actual).toBeNull();
    expect(terminado.leidos.map((l) => l.id)).toEqual(["l1"]);
  });
});
