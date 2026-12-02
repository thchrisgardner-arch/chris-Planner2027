import { describe, expect, it } from "vitest";
import { GRUPO_DE } from "@/lib/salud/entrenamiento";
import { accesorioArte, ejercicioDeTexto, etapaVinculo, etiquetaAsistente, rutaAsistente } from "./catalogo";
import { estadoDeAnimo, estadoLegado } from "./mapeoLegado";

describe("catálogo de asistentes", () => {
  it("arma las rutas con el número del archivo", () => {
    expect(rutaAsistente({ personaje: "brote", tipo: "expresion", nombre: "feliz" })).toBe("/asistentes/animaciones/brote/expresiones/brote-02-feliz.webp");
    expect(rutaAsistente({ personaje: "brote", tipo: "expresion", nombre: "feliz", animado: false, formato: "respaldo" })).toBe(
      "/asistentes/estaticos/brote/expresiones/brote-02-feliz.png",
    );
    // La pose animada no tiene «preocupado»: el número cambia entre estática y animada
    expect(rutaAsistente({ personaje: "tic", tipo: "pose", nombre: "dormido", formato: "respaldo" })).toBe("/asistentes/animaciones/tic/poses/tic-05-dormido.gif");
    expect(rutaAsistente({ personaje: "tic", tipo: "pose", nombre: "dormido", animado: false })).toBe("/asistentes/estaticos/tic/poses/tic-06-dormido.webp");
    expect(rutaAsistente({ personaje: "tic", tipo: "pose", nombre: "preocupado" })).toBe("/asistentes/animaciones/tic/expresiones/tic-19-preocupado.webp");
    expect(rutaAsistente({ personaje: "cima", tipo: "closet", nombre: "sombrero-fedora", formato: "respaldo" })).toBe("/asistentes/animaciones/cima/closet/cima-10-sombrero-fedora.gif");
    expect(rutaAsistente({ personaje: "cima", tipo: "vinculo", nombre: "experto", animado: false })).toBe("/asistentes/animaciones/cima/vinculo/cima-vinculo-3-experto-poster.webp");
    expect(rutaAsistente({ personaje: "cima", tipo: "vinculo", nombre: "leyenda-silueta" })).toBe("/asistentes/animaciones/cima/vinculo/cima-vinculo-4-leyenda-silueta.webp");
    expect(rutaAsistente({ personaje: "brote", tipo: "ejercicio", nombre: "plancha", formato: "respaldo" })).toBe("/asistentes/animaciones/brote/entrenamiento/brote-20-plancha.gif");
    expect(rutaAsistente({ personaje: "centavo", tipo: "ejercicio", nombre: "plancha" })).toBeNull();
  });

  it("traduce las claves guardadas al arte", () => {
    expect(accesorioArte("gafas-sol")).toBe("gafas-de-sol");
    expect(accesorioArte("chef")).toBe("gorro-de-chef");
    expect(accesorioArte("gafas")).toBeNull();
    expect(etapaVinculo("rey")).toBe("leyenda");
    expect([2, 5, 8, 10].map((n) => etapaVinculo(n))).toEqual(["inicial", "crece", "experto", "leyenda"]);
  });

  it("etiqueta en español", () => {
    expect(etiquetaAsistente("brote", "expresion:feliz")).toBe("Brote, feliz");
    expect(etiquetaAsistente("tic", "pose:icono")).toBe("Tic");
    expect(etiquetaAsistente("centavo", "closet:gafas-de-sol")).toBe("Centavo con gafas de sol");
    expect(etiquetaAsistente("brote", "vinculo:experto")).toBe("Brote, nivel Experto");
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
