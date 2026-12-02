/**
 * Catálogo de los personajes animados (GIF aprobados, public/asistentes).
 *
 *   public/asistentes/<personaje>/expresiones/<personaje>-NN-<expresión>.gif   (24)
 *   public/asistentes/<personaje>/poses/<personaje>-NN-<pose>.gif              (7)
 *   public/asistentes/brote/entrenamiento/brote-NN-<ejercicio>.gif             (35)
 *   public/asistentes/brote/entrenamiento/extras/brote-extra-<nombre>.gif
 *
 * Junto a cada GIF hay un .webp animado y un -poster.png (scripts/optimizar-asistentes.mjs).
 * scripts/verificar-asistentes.mjs comprueba que cada ruta de este catálogo exista.
 */
import { ejerciciosBrote, extrasBrote } from "./ejerciciosBrote";

export { ejerciciosBrote, extrasBrote };
export type { EjercicioBrote, ExtraBrote } from "./ejerciciosBrote";

export const PERSONAJES = ["centavo", "brote", "tuerca", "tic", "cima", "antojo"] as const;
export type Personaje = (typeof PERSONAJES)[number];

export const EXPRESIONES = [
  "neutral", "feliz", "muy-feliz", "guino", "ojos-brillantes", "enamorado", "risa", "llanto", "sudor", "shock", "confundido", "aplausos",
  "pulgar-arriba", "vamos", "plis", "gracias", "asomandose", "dudoso", "preocupado", "apenado", "triste", "cansado", "dormido", "especial",
] as const;
export type Expresion = (typeof EXPRESIONES)[number];

export const POSES = ["feliz", "celebrando", "saludando", "pensando", "dormido", "trabajando", "icono"] as const;
export type Pose = (typeof POSES)[number];

export type TipoAsistente = "expresion" | "pose" | "ejercicio" | "extra";
export type FormatoAsistente = "gif" | "webp" | "poster";

/** Estado que se le pide al componente: «expresion:feliz», «pose:celebrando», «ejercicio:plancha» */
export type EstadoAsistente = `expresion:${Expresion}` | `pose:${Pose}` | `ejercicio:${string}` | `extra:${string}`;

export const NOMBRE_PERSONAJE: Record<Personaje, string> = { centavo: "Centavo", brote: "Brote", tuerca: "Tuerca", tic: "Tic", cima: "Cima", antojo: "Antojo" };

/** Qué es la expresión 24 («especial») de cada uno */
export const ESPECIAL: Record<Personaje, string> = {
  centavo: "ahorrando",
  brote: "en racha",
  tuerca: "listo",
  tic: "atención",
  cima: "meta lograda",
  antojo: "pensándolo dos veces",
};

const ETIQUETA_EXPRESION: Record<Expresion, string> = {
  neutral: "tranquilo", feliz: "feliz", "muy-feliz": "muy feliz", guino: "guiñando un ojo", "ojos-brillantes": "con ojos brillantes",
  enamorado: "enamorado", risa: "riéndose", llanto: "llorando", sudor: "sudando", shock: "sorprendido", confundido: "confundido",
  aplausos: "aplaudiendo", "pulgar-arriba": "con el pulgar arriba", vamos: "animando", plis: "pidiendo por favor", gracias: "agradeciendo",
  asomandose: "asomándose", dudoso: "dudando", preocupado: "preocupado", apenado: "apenado", triste: "triste", cansado: "cansado",
  dormido: "dormido", especial: "especial",
};
const ETIQUETA_POSE: Record<Pose, string> = {
  feliz: "feliz", celebrando: "celebrando", saludando: "saludando", pensando: "pensando", dormido: "dormido", trabajando: "trabajando", icono: "",
};

const dos = (n: number) => String(n).padStart(2, "0");

/**
 * Ruta pública de un asset; null si el nombre no está en el catálogo.
 *   rutaAsistente("brote", "expresion", "feliz", "webp") → /asistentes/brote/expresiones/brote-02-feliz.webp
 *   rutaAsistente("brote", "ejercicio", "plancha", "poster") → /asistentes/brote/entrenamiento/brote-20-plancha-poster.png
 */
export function rutaAsistente(personaje: Personaje, tipo: TipoAsistente, nombre: string, formato: FormatoAsistente = "gif"): string | null {
  let base: string;
  if (tipo === "expresion") {
    const i = EXPRESIONES.indexOf(nombre as Expresion);
    if (i < 0) return null;
    base = `/asistentes/${personaje}/expresiones/${personaje}-${dos(i + 1)}-${nombre}`;
  } else if (tipo === "pose") {
    const i = POSES.indexOf(nombre as Pose);
    if (i < 0) return null;
    base = `/asistentes/${personaje}/poses/${personaje}-${dos(i + 1)}-${nombre}`;
  } else if (tipo === "ejercicio") {
    const e = personaje === "brote" ? ejerciciosBrote.find((x) => x.slug === nombre) : undefined;
    if (!e) return null;
    base = `/asistentes/brote/entrenamiento/brote-${e.numero}-${e.slug}`;
  } else {
    const e = personaje === "brote" ? extrasBrote.find((x) => x.slug === nombre) : undefined;
    if (!e) return null;
    base = `/asistentes/brote/entrenamiento/extras/brote-extra-${e.slug}`;
  }
  return formato === "poster" ? `${base}-poster.png` : `${base}.${formato}`;
}

/** Separa «pose:celebrando» en tipo y nombre */
export function partesEstado(estado: EstadoAsistente): { tipo: TipoAsistente; nombre: string } {
  const i = estado.indexOf(":");
  return { tipo: estado.slice(0, i) as TipoAsistente, nombre: estado.slice(i + 1) };
}

/** Rutas (GIF, WebP y póster) de un estado; si no existe, las de la expresión neutral */
export function rutasEstado(personaje: Personaje, estado: EstadoAsistente) {
  const { tipo, nombre } = partesEstado(estado);
  const ok = rutaAsistente(personaje, tipo, nombre, "gif") ? { tipo, nombre } : { tipo: "expresion" as const, nombre: "neutral" };
  return {
    gif: rutaAsistente(personaje, ok.tipo, ok.nombre, "gif")!,
    webp: rutaAsistente(personaje, ok.tipo, ok.nombre, "webp")!,
    poster: rutaAsistente(personaje, ok.tipo, ok.nombre, "poster")!,
  };
}

/** «Brote, feliz» · «Tic» (ícono) · «Brote, plancha» */
export function etiquetaAsistente(personaje: Personaje, estado: EstadoAsistente, nombrePropio?: string): string {
  const quien = nombrePropio || NOMBRE_PERSONAJE[personaje];
  const { tipo, nombre } = partesEstado(estado);
  let que = "";
  if (tipo === "expresion") que = nombre === "especial" ? ESPECIAL[personaje] : (ETIQUETA_EXPRESION[nombre as Expresion] ?? "");
  else if (tipo === "pose") que = ETIQUETA_POSE[nombre as Pose] ?? "";
  else if (tipo === "ejercicio") que = (ejerciciosBrote.find((e) => e.slug === nombre)?.nombre ?? "").toLowerCase();
  else que = (extrasBrote.find((e) => e.slug === nombre)?.nombre ?? "").toLowerCase();
  return que ? `${quien}, ${que}` : quien;
}

/** Todas las rutas del catálogo, en los tres formatos (para la verificación) */
export function todasLasRutas(): string[] {
  const rutas: string[] = [];
  const formatos: FormatoAsistente[] = ["gif", "webp", "poster"];
  const agregar = (p: Personaje, t: TipoAsistente, n: string) => formatos.forEach((f) => rutas.push(rutaAsistente(p, t, n, f)!));
  for (const p of PERSONAJES) {
    EXPRESIONES.forEach((e) => agregar(p, "expresion", e));
    POSES.forEach((e) => agregar(p, "pose", e));
  }
  ejerciciosBrote.forEach((e) => agregar("brote", "ejercicio", e.slug));
  extrasBrote.forEach((e) => agregar("brote", "extra", e.slug));
  return rutas;
}

/* ───────── Hábitos de gimnasio → ejercicio de Brote ───────── */

const VACIAS = new Set(["de", "del", "en", "con", "a", "al", "el", "la", "los", "las", "una", "un", "bajo", "y"]);
export const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** La palabra del texto coincide con la clave (igual, o plural/singular: «zancada» ~ «zancadas») */
const coincide = (clave: string, palabra: string) => palabra === clave || (clave.length > 4 && (palabra === `${clave}s` || `${palabra}s` === clave || palabra === `${clave}es`));

/**
 * Ejercicio de Brote que corresponde a un texto (nombre del hábito o del ejercicio): por slug exacto, o porque
 * todas las palabras clave del ejercicio aparecen en el texto (sin tildes ni mayúsculas). Gana el más específico.
 * Si ninguno de los 35 coincide, prueba con los extras. null = sin coincidencia.
 */
export function ejercicioDeTexto(texto: string): EstadoAsistente | null {
  const t = normalizar(texto);
  if (!t) return null;
  const enTexto = t.split(" ");
  const elegir = (lista: readonly { slug: string }[]) => {
    let mejor: { slug: string; n: number } | null = null;
    for (const e of lista) {
      if (t.replace(/ /g, "-") === e.slug) return e.slug;
      const claves = e.slug.split("-").filter((p) => p && !VACIAS.has(p));
      if (!claves.length || !claves.every((c) => enTexto.some((w) => coincide(c, w)))) continue;
      if (!mejor || claves.length > mejor.n) mejor = { slug: e.slug, n: claves.length };
    }
    return mejor?.slug ?? null;
  };
  const principal = elegir(ejerciciosBrote);
  if (principal) return `ejercicio:${principal}`;
  const extra = elegir(extrasBrote);
  return extra ? `extra:${extra}` : null;
}
