/**
 * Equivalencias del dibujo viejo (momentos y expresiones del rig por capas) a las 8 poses nuevas en
 * vector limpio. Tabla aprobada en docs/personajes/INVENTARIO.md (sección 3).
 */
import type { Expresion, Momento } from "./tipos";

export type PoseNueva = "feliz" | "celebrando" | "saludando" | "pensando" | "preocupado" | "dormido" | "trabajando" | "icono";

export const POSE_DE_MOMENTO: Record<Momento, PoseNueva> = {
  base: "feliz",
  feliz: "feliz",
  enamorado: "feliz",
  "en-racha": "feliz",
  orgulloso: "feliz",
  aprobando: "feliz",
  asomado: "feliz",
  euforico: "celebrando",
  celebrando: "celebrando",
  saludo: "saludando",
  despedida: "saludando",
  senalando: "saludando",
  pensativo: "pensando",
  sorprendido: "pensando",
  preocupado: "preocupado",
  triste: "preocupado",
  molesto: "preocupado",
  dormido: "dormido",
  aburrido: "dormido",
  trabajando: "trabajando",
  "rey-trono": "feliz",
  "rey-saludo": "saludando",
  "rey-orgulloso": "feliz",
  "rey-triste": "preocupado",
  "rey-coronacion": "celebrando",
};

export const POSE_DE_EXPRESION: Record<Expresion, PoseNueva> = {
  idle: "feliz",
  feliz: "feliz",
  celebrando: "celebrando",
  orgulloso: "feliz",
  preocupado: "preocupado",
  triste: "preocupado",
  molesto: "preocupado",
  dormido: "dormido",
};

/** Todo lo que mide 48 px o menos (avatares, chips, menú) usa el ícono */
export const TAMANO_ICONO = 48;

export function poseNueva(o: { momento?: Momento | null; expresion?: Expresion | null; size?: number }): PoseNueva {
  if (o.size !== undefined && o.size <= TAMANO_ICONO) return "icono";
  if (o.momento) return POSE_DE_MOMENTO[o.momento] ?? "feliz";
  if (o.expresion) return POSE_DE_EXPRESION[o.expresion] ?? "feliz";
  return "feliz";
}
