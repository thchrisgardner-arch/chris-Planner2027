import { describe, expect, it } from "vitest";
import { GRUPO_DE } from "@/lib/salud/entrenamiento";
import { ejercicioDeTexto, etiquetaAsistente, rutaAsistente, todasLasRutas } from "./catalogo";
import { estadoDeAnimo, estadoLegado } from "./mapeoLegado";

describe("catálogo de asistentes", () => {
  it("arma las rutas con el número del archivo", () => {
    expect(rutaAsistente("brote", "expresion", "feliz", "webp")).toBe("/asistentes/brote/expresiones/brote-02-feliz.webp");
    expect(rutaAsistente("tic", "pose", "icono", "poster")).toBe("/asistentes/tic/poses/tic-07-icono-poster.png");
    expect(rutaAsistente("brote", "ejercicio", "plancha", "gif")).toBe("/asistentes/brote/entrenamiento/brote-20-plancha.gif");
    expect(rutaAsistente("centavo", "ejercicio", "plancha")).toBeNull();
    expect(todasLasRutas()).toHaveLength((6 * 31 + 35 + 12) * 3);
  });

  it("etiqueta en español", () => {
    expect(etiquetaAsistente("brote", "expresion:feliz")).toBe("Brote, feliz");
    expect(etiquetaAsistente("tic", "pose:icono")).toBe("Tic");
  });

  it("empareja los ejercicios de la rutina con los GIF de Brote", () => {
    const sinGif = Object.keys(GRUPO_DE).filter((n) => !ejercicioDeTexto(n)?.startsWith("ejercicio:"));
    expect(sinGif.sort()).toEqual(["Dead bug", "Hiperextensiones en banco romano", "Peck deck (aperturas)"]);
    expect(ejercicioDeTexto("Sentadilla en máquina Smith")).toBe("ejercicio:sentadilla-en-maquina-smith");
    expect(ejercicioDeTexto("SENTADILLAS")).toBe("ejercicio:sentadilla");
    expect(ejercicioDeTexto("Flexiones pica (pike)")).toBe("ejercicio:flexiones-pica");
    expect(ejercicioDeTexto("Abdominales")).toBe("extra:abdominales");
    expect(ejercicioDeTexto("Entrenar")).toBeNull();
    expect(ejercicioDeTexto("Leer 20 minutos")).toBeNull();
  });

  it("traduce el ánimo y los nombres viejos", () => {
    expect(estadoDeAnimo("tranquilo")).toBe("expresion:neutral");
    expect(estadoDeAnimo("radiante", 0)).toBe("pose:celebrando");
    expect(estadoDeAnimo("radiante", 1)).toBe("expresion:muy-feliz");
    expect(estadoLegado({ personaje: "tuerca", momento: "aprobando" })).toBe("expresion:especial");
    expect(estadoLegado({ personaje: "brote", momento: "aprobando" })).toBe("expresion:pulgar-arriba");
    expect(estadoLegado({ personaje: "brote", momento: "celebrando", size: 40 })).toBe("pose:icono");
  });
});
