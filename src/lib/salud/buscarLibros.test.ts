import { describe, expect, it } from "vitest";
import { capitulosDeEdiciones, leerCapitulosIA, leerResultados } from "./buscarLibros";

describe("buscar libros", () => {
  it("lee Open Library, quita repetidos y pone primero los completos", () => {
    const r = leerResultados({
      docs: [
        { key: "/w/1", title: "Sin portada", author_name: ["A"] },
        { key: "/w/2", title: "Don Quijote", author_name: ["Cervantes"], number_of_pages_median: 1056, cover_i: 99, first_publish_year: 1605 },
        { key: "/w/3", title: "Don Quijote", author_name: ["Cervantes"] },
        { title: "" },
      ],
    });
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ clave: "/w/2", titulo: "Don Quijote", autor: "Cervantes", paginas: 1056, portada: "https://covers.openlibrary.org/b/id/99-M.jpg", anio: 1605 });
    expect(leerResultados(null)).toEqual([]);
  });
});

describe("detectar capítulos", () => {
  it("cuenta los capítulos del índice y ajusta sus páginas", () => {
    const r = capitulosDeEdiciones(
      [
        { number_of_pages: 300, table_of_contents: [{ title: "Reseña larga de contraportada" }, { title: "Otra reseña" }, { title: "Y otra" }] },
        { number_of_pages: 100, table_of_contents: [{ title: "Prólogo", pagenum: "1" }, { label: "Chapter 1", pagenum: "5" }, { label: "Chapter 2", pagenum: "30" }, { label: "Chapter 3", pagenum: "60" }] },
      ],
      200,
    );
    expect(r).toEqual({ cantidad: 3, inicios: [1, 51, 111] });
  });

  it("acepta «1. Título» sin páginas y no inventa si no hay capítulos", () => {
    expect(capitulosDeEdiciones([{ table_of_contents: [{ title: "1. Le survivant" }, { title: "2. Une vitre" }, { title: "3. Les lettres" }] }], 300)).toEqual({ cantidad: 3, inicios: null });
    expect(capitulosDeEdiciones([{ table_of_contents: [{ title: "Presentación" }, { title: "Lo que sé de Gabriel" }, { title: "Para darle nombre" }] }], 300)).toBeNull();
  });
});

describe("capítulos con IA", () => {
  it("acepta solo respuestas seguras", () => {
    expect(leerCapitulosIA({ resultado: { conocido: true, capitulos: 75, confianza: "alta" } })).toBe(75);
    expect(leerCapitulosIA({ resultado: { conocido: true, capitulos: 75, confianza: "baja" } })).toBeNull();
    expect(leerCapitulosIA({ resultado: { conocido: false, capitulos: 0, confianza: "alta" } })).toBeNull();
    expect(leerCapitulosIA({ error: "x" })).toBeNull();
  });
});
