import { describe, expect, it } from "vitest";
import { desmarcarDesde, alternarPagina, cambiarCapitulos, capitulosDe, capitulosRecienCompletos, destacados, fusionarLectura, habitoDeLectura, leerHasta, migrarLectura, moverCapitulo, nuevoLibro, progreso, repartirCapitulos, resenarCapitulo, almacenLectura, dejarLibro, empezarLibro, guardarLibro, terminarLibro, type DatosLectura, type Libro } from "./lectura";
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
    expect(d.leyendo[0].leidas).toEqual([1, 2]);
    expect(d.leidos).toEqual([]);
  });

  it("sincroniza: el mismo libro junta las páginas de los dos dispositivos", () => {
    const base = libro();
    const otro = nuevoLibro("Otro", "", 50, "2026-12-01", "l2")!;
    const v = (leyendo: Libro[], leidos: Libro[] = []): DatosLectura => ({ version: 2, leyendo, leidos, actual: leyendo[0] ?? null });
    const celular = v([leerHasta(base, 3, "2026-12-01")]);
    const pc = v([alternarPagina(base, 7, "2026-12-02"), otro]);
    const r = fusionarLectura(celular, pc);
    expect(r.leyendo.map((l) => l.id)).toEqual(["l1", "l2"]);
    expect(r.leyendo[0].leidas).toEqual([1, 2, 3, 7]);
    expect(r.leyendo[0].porDia).toEqual({ "2026-12-01": 3, "2026-12-02": 1 });
    // Si en el otro ya lo terminó, pasa a leídos y deja de estar en «leyendo»
    const terminado = fusionarLectura(celular, v([], [{ ...base, fin: "2026-12-05" }]));
    expect(terminado.leyendo).toEqual([]);
    expect(terminado.actual).toBeNull();
    expect(terminado.leidos.map((l) => l.id)).toEqual(["l1"]);
  });

  it("migra la versión de un solo libro y entiende a las apps viejas", () => {
    const viejo = { version: 1, actual: leerHasta(libro(), 2, "2026-12-01"), leidos: [] };
    const d = migrarLectura(viejo);
    expect(d.version).toBe(2);
    expect(d.leyendo.map((l) => l.id)).toEqual(["l1"]);
    // Una app vieja tacha más páginas en «actual»: se juntan con la lista
    const mezcla = migrarLectura({ ...d, actual: leerHasta(libro(), 5, "2026-12-02") });
    expect(mezcla.leyendo[0].leidas).toEqual([1, 2, 3, 4, 5]);
  });

  it("varios libros a la vez: empezar, guardar, terminar y dejar", () => {
    const a = nuevoLibro("A", "", 10, "2026-12-01", "a")!;
    const b = nuevoLibro("B", "", 10, "2026-12-01", "b")!;
    almacenLectura.guardar(migrarLectura({}));
    empezarLibro(a);
    empezarLibro(b);
    expect(almacenLectura.leer().leyendo.map((l) => l.id)).toEqual(["b", "a"]);
    guardarLibro(leerHasta(a, 4, "2026-12-02"));
    expect(almacenLectura.leer().leyendo[1].leidas).toHaveLength(4);
    terminarLibro("a", "2026-12-03", { estrellas: 5, nota: "" });
    expect(almacenLectura.leer().leidos[0]).toMatchObject({ id: "a", fin: "2026-12-03", resena: { estrellas: 5 } });
    dejarLibro("b");
    expect(almacenLectura.leer().leyendo).toEqual([]);
  });
});

describe("Capítulos, reseñas y destacados", () => {
  const conCaps = () => nuevoLibro("Libro", "", 100, "2026-12-01", "c1", { capitulos: 4, portada: "https://covers.openlibrary.org/b/id/1-M.jpg" })!;

  it("desmarca un capítulo mal marcado y los siguientes, con sus reseñas", () => {
    let l = leerHasta(conCaps(), 75, "2026-12-02");
    l = resenarCapitulo(resenarCapitulo(l, 1, { estrellas: 4, nota: "" }), 3, { estrellas: 2, nota: "" });
    const d = desmarcarDesde(l, 2, "2026-12-02");
    expect(d.leidas).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(Object.keys(d.resenasCap)).toEqual(["1"]);
    expect(d.porDia["2026-12-02"]).toBe(25);
    expect(desmarcarDesde(l, 9, "2026-12-02")).toBe(l);
  });

  it("reparte las páginas y arma los capítulos", () => {
    expect(repartirCapitulos(100, 4)).toEqual([1, 26, 51, 76]);
    expect(repartirCapitulos(3, 10)).toEqual([1, 2, 3]);
    const l = conCaps();
    expect(l.portada).toContain("https://");
    expect(capitulosDe(l).map((c) => [c.desde, c.hasta])).toEqual([[1, 25], [26, 50], [51, 75], [76, 100]]);
  });

  it("detecta el capítulo recién completado y permite moverlo", () => {
    const a = conCaps();
    const b = leerHasta(a, 25, "2026-12-01");
    expect(capitulosRecienCompletos(a, b)).toEqual([1]);
    expect(moverCapitulo(b, 2, 30).capitulos).toEqual([1, 30, 51, 76]);
    expect(moverCapitulo(b, 2, 60)).toBe(b);
    expect(moverCapitulo(b, 1, 5)).toBe(b);
  });

  it("guarda reseñas válidas y descarta las malas", () => {
    let l = resenarCapitulo(conCaps(), 2, { estrellas: 5, nota: " genial " });
    expect(l.resenasCap["2"]).toEqual({ estrellas: 5, nota: "genial" });
    l = resenarCapitulo(l, 3, { estrellas: 9, nota: "" });
    expect(l.resenasCap["3"]).toBeUndefined();
    expect(cambiarCapitulos(l, 1).resenasCap).toEqual({});
    expect(migrarLectura({ actual: { ...l, portada: "javascript:alert(1)" } }).actual?.portada).toBeNull();
  });

  it("los destacados salen de las reseñas y del ritmo", () => {
    let l = conCaps();
    l = resenarCapitulo(l, 1, { estrellas: 3, nota: "" });
    l = resenarCapitulo(l, 2, { estrellas: 5, nota: "el mejor" });
    l = { ...l, porDia: { "2026-12-01": 10, "2026-12-02": 10, "2026-12-03": 40, "2026-12-04": 40 }, fin: "2026-12-04" };
    const d = destacados(l, "2026-12-04");
    expect(d.dias).toBe(4);
    expect(d.pocasResenas).toBe(false);
    expect(d.tarjetas[0]).toMatchObject({ tipo: "favorito", cifra: "Cap. 2", detalle: "«el mejor»" });
    expect(d.tarjetas.map((t) => t.tipo)).toEqual(["favorito", "promedio", "mejorDia", "racha"]);
    expect(d.tarjetas[2].cifra).toBe("40");
    expect(destacados(nuevoLibro("X", "", 5, "2026-12-01", "x")!, "2026-12-01").pocasResenas).toBe(true);
  });
});
