/**
 * Único lugar donde los nombres del dibujo anterior (momentos, expresiones y poses del rig SVG y de los
 * personajes en vector) se traducen a los estados de los GIF animados (lib/asistentes/catalogo.ts).
 * Así las pantallas que ya usaban <Asistente momento="aprobando" size={96} /> siguen igual.
 */
import type { PosePersonaje } from "@/components/personajes/Personaje";
/** Igual a `Animo` de lib/asistentes/animo.ts (se repite aquí para que el sitio web copie este archivo sin el motor) */
type Animo = "radiante" | "feliz" | "tranquilo" | "preocupado" | "triste" | "dormido";
import type { EstadoAsistente, Personaje } from "./catalogo";
import type { Expresion as ExpresionVieja, Momento } from "./tipos";

/** Momentos (Fase 4) → estado */
export const ESTADO_DE_MOMENTO: Record<Momento, EstadoAsistente> = {
  base: "pose:feliz",
  feliz: "expresion:feliz",
  enamorado: "expresion:enamorado",
  "en-racha": "expresion:especial",
  orgulloso: "expresion:ojos-brillantes",
  aprobando: "expresion:pulgar-arriba",
  asomado: "expresion:asomandose",
  euforico: "pose:celebrando",
  celebrando: "pose:celebrando",
  saludo: "pose:saludando",
  despedida: "pose:saludando",
  senalando: "expresion:vamos",
  pensativo: "pose:pensando",
  sorprendido: "expresion:shock",
  preocupado: "expresion:preocupado",
  triste: "expresion:triste",
  // Tono «sin culpa»: nada de enojo
  molesto: "expresion:dudoso",
  dormido: "pose:dormido",
  aburrido: "pose:dormido",
  trabajando: "pose:trabajando",
  "rey-trono": "pose:feliz",
  "rey-saludo": "pose:saludando",
  "rey-orgulloso": "expresion:ojos-brillantes",
  "rey-triste": "expresion:apenado",
  "rey-coronacion": "pose:celebrando",
};

/** Expresiones / poses del rig por capas → estado */
export const ESTADO_DE_EXPRESION_VIEJA: Record<ExpresionVieja, EstadoAsistente> = {
  idle: "expresion:neutral",
  feliz: "expresion:feliz",
  celebrando: "pose:celebrando",
  orgulloso: "expresion:ojos-brillantes",
  preocupado: "expresion:preocupado",
  triste: "expresion:triste",
  molesto: "expresion:dudoso",
  dormido: "pose:dormido",
};

/** Poses de los personajes en vector (components/personajes) → estado */
export const ESTADO_DE_POSE_VIEJA: Record<PosePersonaje, EstadoAsistente> = {
  feliz: "pose:feliz",
  celebrando: "pose:celebrando",
  saludando: "pose:saludando",
  pensando: "pose:pensando",
  preocupado: "expresion:preocupado",
  dormido: "pose:dormido",
  trabajando: "pose:trabajando",
  icono: "pose:icono",
};

/** Completar algo: Tuerca dice «¡Listo!» (su expresión especial); los demás, pulgar arriba */
const ESPECIAL_AL_COMPLETAR: Partial<Record<Personaje, true>> = { tuerca: true };

/** Lo que mide 48 px o menos (avatares, chips, menú) usa el ícono, como antes */
export const TAMANO_ICONO = 48;

export function estadoLegado(o: { personaje: Personaje; momento?: Momento | null; expresion?: ExpresionVieja | null; size?: number }): EstadoAsistente {
  if (o.size !== undefined && o.size <= TAMANO_ICONO) return "pose:icono";
  if (o.momento === "aprobando" && ESPECIAL_AL_COMPLETAR[o.personaje]) return "expresion:especial";
  if (o.momento) return ESTADO_DE_MOMENTO[o.momento] ?? "pose:feliz";
  if (o.expresion) return ESTADO_DE_EXPRESION_VIEJA[o.expresion] ?? "pose:feliz";
  return "pose:feliz";
}

/* ───────── Ánimo (lib/asistentes/animo.ts) → estado ───────── */

export const ESTADO_DE_ANIMO: Record<Animo, EstadoAsistente> = {
  radiante: "pose:celebrando",
  feliz: "expresion:feliz",
  tranquilo: "expresion:neutral",
  preocupado: "expresion:preocupado",
  triste: "expresion:triste",
  dormido: "pose:dormido",
};

/** Radiante alterna «celebrando» y «muy feliz» (cada día uno, o en cada vuelta si se pasa `vuelta`) */
export function estadoDeAnimo(animo: Animo, vuelta: string | number = 0): EstadoAsistente {
  if (animo !== "radiante") return ESTADO_DE_ANIMO[animo];
  const n = typeof vuelta === "number" ? vuelta : Number(vuelta.slice(-1)) || 0;
  return n % 2 ? "expresion:muy-feliz" : "pose:celebrando";
}

/** Racha rota: el personaje del módulo, apenado (nunca llanto ni enojo) */
export const ESTADO_RACHA_ROTA: EstadoAsistente = "expresion:apenado";
/** Recordatorio o vencimiento próximo: Tic, «¡Atención!» */
export const ESTADO_RECORDATORIO: EstadoAsistente = "expresion:especial";
