/**
 * Personajes de entrenamiento (estilo LINE Character): 6 especies × 5 niveles corporales.
 * Arte aprobado: la hoja «Progresión muscular» (assets-fuente/personajes/entrenamiento/hoja-progresion.png),
 * mejorada con ChatGPT (alta resolución y fondo transparente, mismo diseño) y cortada figura por figura.
 * Lo que no tenga arte en ARTE se ve como placeholder marcado.
 *
 * Recursos servidos:  public/personajes/entrenamiento/<id>/level-0N.webp (lienzo 480 px, misma escala para todos)
 * Poses futuras:      public/personajes/entrenamiento/<id>/poses/<pose>/level-0N.webp
 * Expresiones futuras: public/personajes/entrenamiento/<id>/expresiones/<expresion>/level-0N.webp
 * Originales:         assets-fuente/personajes/entrenamiento/<id>/level-0N.png
 *
 * Para activar un archivo nuevo: copiarlo a public/… y anotarlo en ARTE (abajo). Ver docs/entrenamiento/PERSONAJES.md.
 */
import { crearAlmacen } from "@/lib/almacenLocal";

export const PERSONAJES_ENTRENO = ["gorilla", "tiger", "capybara", "donkey", "rhinoceros", "kangaroo"] as const;
export type PersonajeEntreno = (typeof PERSONAJES_ENTRENO)[number];

export const NOMBRE_ENTRENO: Record<PersonajeEntreno, string> = {
  gorilla: "Gorila",
  tiger: "Tigre",
  capybara: "Capibara",
  donkey: "Burro",
  rhinoceros: "Rinoceronte",
  kangaroo: "Canguro",
};

export const NIVELES_CORPORALES = [1, 2, 3, 4, 5] as const;
export type NivelCorporal = (typeof NIVELES_CORPORALES)[number];
export const NOMBRE_NIVEL: Record<NivelCorporal, string> = {
  1: "Delgado",
  2: "Delgado atlético",
  3: "Atlético",
  4: "Musculoso",
  5: "Fisicoculturista",
};

/** Variante del dibujo: «base» es el personaje de pie; las poses y expresiones se suman sin cambiar el sistema */
export type VarianteEntreno = "base" | `pose:${string}` | `expresion:${string}`;

/**
 * Arte disponible por personaje y variante: los niveles que ya tienen su archivo aprobado en public/.
 * Lo que falte se muestra como placeholder, sin pedir nada a la red.
 */
const TODOS: NivelCorporal[] = [1, 2, 3, 4, 5];
export const ARTE: Partial<Record<PersonajeEntreno, Partial<Record<VarianteEntreno, NivelCorporal[]>>>> = {
  gorilla: { base: TODOS },
  tiger: { base: TODOS },
  capybara: { base: TODOS },
  donkey: { base: TODOS },
  rhinoceros: { base: TODOS },
  kangaroo: { base: TODOS },
};

export function tieneArte(id: PersonajeEntreno, nivel: NivelCorporal, variante: VarianteEntreno = "base") {
  return ARTE[id]?.[variante]?.includes(nivel) ?? false;
}

export function rutaArte(id: PersonajeEntreno, nivel: NivelCorporal, variante: VarianteEntreno = "base") {
  const archivo = `level-0${nivel}.webp`;
  if (variante === "base") return `/personajes/entrenamiento/${id}/${archivo}`;
  const [tipo, nombre] = variante.split(":");
  return `/personajes/entrenamiento/${id}/${tipo === "pose" ? "poses" : "expresiones"}/${nombre}/${archivo}`;
}

/**
 * El cuerpo crece con la constancia en el gimnasio, igual para todos: cada 4 semanas completas de entrenamiento
 * (acumuladas, no hace falta que sean seguidas) sube un nivel. Nunca baja. La persona elige su animal, no su cuerpo.
 */
export const SEMANAS_POR_NIVEL = 4;
export function nivelPorSemanas(semanasCompletas: number): NivelCorporal {
  return Math.min(5, 1 + Math.floor(Math.max(0, semanasCompletas) / SEMANAS_POR_NIVEL)) as NivelCorporal;
}
/** Semanas completas que faltan para el siguiente nivel (null en el nivel 5) */
export function semanasParaSubir(semanasCompletas: number): number | null {
  const nivel = nivelPorSemanas(semanasCompletas);
  if (nivel === 5) return null;
  return nivel * SEMANAS_POR_NIVEL - Math.max(0, semanasCompletas);
}

/** Personaje elegido (preferencia del dispositivo; en demo vive solo en memoria) */
interface PreferenciaEntreno {
  version: 1;
  personaje: PersonajeEntreno;
}
export const almacenPersonajeEntreno = crearAlmacen<PreferenciaEntreno>(
  "lifeos:entreno-personaje",
  () => ({ version: 1, personaje: "gorilla" }),
  (c) => ({ version: 1, personaje: PERSONAJES_ENTRENO.includes(c.personaje as PersonajeEntreno) ? (c.personaje as PersonajeEntreno) : "gorilla" }),
);
export const elegirPersonajeEntreno = (personaje: PersonajeEntreno) => almacenPersonajeEntreno.cambiar((v) => ({ ...v, personaje }));
