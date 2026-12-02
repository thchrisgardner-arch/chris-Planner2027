/**
 * Catálogo de los personajes aprobados (public/asistentes, paquete v2).
 *
 *   estaticos/<p>/expresiones/<p>-NN-<expresión>.png   (24)  · animaciones/<p>/expresiones/…gif (24)
 *   estaticos/<p>/poses/<p>-NN-<pose>.png              (8)   · animaciones/<p>/poses/…gif       (7, sin «preocupado»)
 *   estaticos/<p>/closet/<p>-NN-<accesorio>.png        (11)  · animaciones/<p>/closet/…gif      (11)
 *   animaciones/<p>/vinculo/<p>-vinculo-N-<etapa>.gif  (4) con -poster.png/.webp y la silueta de Leyenda
 *   animaciones/brote/entrenamiento/brote-NN-<ejercicio>.gif (35) y extras/brote-extra-<nombre>.gif, con -poster
 *
 * Al lado de cada GIF hay un .webp animado y de cada PNG un .webp estático (scripts/optimizar-asistentes.mjs).
 * Las estáticas de vínculo del paquete venían mal recortadas: se usan pósteres del primer cuadro del GIF.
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

/** Poses estáticas (8) y animadas (7): la animada no tiene «preocupado», así que la numeración cambia */
export const POSES_ESTATICAS = ["feliz", "celebrando", "saludando", "pensando", "preocupado", "dormido", "trabajando", "icono"] as const;
export const POSES_ANIMADAS = ["feliz", "celebrando", "saludando", "pensando", "dormido", "trabajando", "icono"] as const;
export type Pose = (typeof POSES_ESTATICAS)[number];

export const ACCESORIOS = [
  "gafas-de-sol", "helado", "bufanda", "audifonos", "capa", "dedo-de-espuma", "gorro-navideno", "gorro-de-chef", "patines", "sombrero-fedora", "corona",
] as const;
export type Accesorio = (typeof ACCESORIOS)[number];

export const ETAPAS_VINCULO = ["inicial", "crece", "experto", "leyenda"] as const;
export type EtapaAlcanzable = (typeof ETAPAS_VINCULO)[number];
/** «leyenda-silueta» solo existe en estática (la Leyenda bloqueada) */
export type EtapaVinculo = EtapaAlcanzable | "leyenda-silueta";

export type TipoAsistente = "expresion" | "pose" | "closet" | "vinculo" | "ejercicio" | "extra";
/** webp = se sirve primero · respaldo = GIF (animado) o PNG (estático) */
export type FormatoAsistente = "webp" | "respaldo";

/** Estado que se le pide al componente: «expresion:feliz», «pose:celebrando», «closet:capa», «vinculo:experto», «ejercicio:plancha» */
export type EstadoAsistente =
  | `expresion:${Expresion}`
  | `pose:${Pose}`
  | `closet:${Accesorio}`
  | `vinculo:${EtapaVinculo}`
  | `ejercicio:${string}`
  | `extra:${string}`;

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
  feliz: "feliz", celebrando: "celebrando", saludando: "saludando", pensando: "pensando", preocupado: "preocupado", dormido: "dormido",
  trabajando: "trabajando", icono: "",
};
export const NOMBRE_ACCESORIO: Record<Accesorio, string> = {
  "gafas-de-sol": "gafas de sol", helado: "helado", bufanda: "bufanda", audifonos: "audífonos", capa: "capa", "dedo-de-espuma": "dedo de espuma",
  "gorro-navideno": "gorro navideño", "gorro-de-chef": "gorro de chef", patines: "patines", "sombrero-fedora": "sombrero fedora", corona: "corona",
};
export const NOMBRE_ETAPA: Record<EtapaAlcanzable, string> = { inicial: "Inicial", crece: "Crece", experto: "Experto", leyenda: "Leyenda" };

/**
 * Tamaño relativo de cada etapa. El arte animado de vínculo llena el cuadro en las 4 etapas, así que el
 * crecimiento se nota escalando el dibujo completo (sin deformarlo) dentro del mismo cuadro.
 */
export const ESCALA_VINCULO: Record<EtapaVinculo, number> = { inicial: 0.7, crece: 0.8, experto: 0.9, leyenda: 1, "leyenda-silueta": 1 };

const dos = (n: number) => String(n).padStart(2, "0");

export interface PedidoRuta {
  personaje: Personaje;
  tipo: TipoAsistente;
  nombre: string;
  /** Por defecto true */
  animado?: boolean;
  /** Por defecto webp */
  formato?: FormatoAsistente;
}

/** Ruta sin extensión de un asset (y si su estática es un póster); null si no está en el catálogo */
function base(personaje: Personaje, tipo: TipoAsistente, nombre: string, animado: boolean): { ruta: string; poster: boolean } | null {
  const a = `/asistentes/animaciones/${personaje}`;
  const e = `/asistentes/estaticos/${personaje}`;
  switch (tipo) {
    case "expresion": {
      const i = EXPRESIONES.indexOf(nombre as Expresion);
      return i < 0 ? null : { ruta: `${animado ? a : e}/expresiones/${personaje}-${dos(i + 1)}-${nombre}`, poster: false };
    }
    case "pose": {
      if (animado) {
        // «preocupado» no tiene pose animada: se usa la expresión animada
        if (nombre === "preocupado") return base(personaje, "expresion", "preocupado", true);
        const i = POSES_ANIMADAS.indexOf(nombre as (typeof POSES_ANIMADAS)[number]);
        return i < 0 ? null : { ruta: `${a}/poses/${personaje}-${dos(i + 1)}-${nombre}`, poster: false };
      }
      const i = POSES_ESTATICAS.indexOf(nombre as Pose);
      return i < 0 ? null : { ruta: `${e}/poses/${personaje}-${dos(i + 1)}-${nombre}`, poster: false };
    }
    case "closet": {
      const i = ACCESORIOS.indexOf(nombre as Accesorio);
      return i < 0 ? null : { ruta: `${animado ? a : e}/closet/${personaje}-${dos(i + 1)}-${nombre}`, poster: false };
    }
    case "vinculo": {
      if (nombre === "leyenda-silueta") return { ruta: `${a}/vinculo/${personaje}-vinculo-4-leyenda-silueta`, poster: false };
      const i = ETAPAS_VINCULO.indexOf(nombre as EtapaAlcanzable);
      return i < 0 ? null : { ruta: `${a}/vinculo/${personaje}-vinculo-${i + 1}-${nombre}`, poster: !animado };
    }
    case "ejercicio": {
      const x = personaje === "brote" ? ejerciciosBrote.find((j) => j.slug === nombre) : undefined;
      return x ? { ruta: `${a}/entrenamiento/brote-${x.numero}-${x.slug}`, poster: !animado } : null;
    }
    case "extra": {
      const x = personaje === "brote" ? extrasBrote.find((j) => j.slug === nombre) : undefined;
      return x ? { ruta: `${a}/entrenamiento/extras/brote-extra-${x.slug}`, poster: !animado } : null;
    }
  }
}

/** La silueta solo existe en estática */
const soloEstatico = (tipo: TipoAsistente, nombre: string) => tipo === "vinculo" && nombre === "leyenda-silueta";

/**
 * Ruta pública de un asset; null si el nombre no está en el catálogo.
 *   rutaAsistente({ personaje: "brote", tipo: "expresion", nombre: "feliz" })
 *     → /asistentes/animaciones/brote/expresiones/brote-02-feliz.webp
 *   rutaAsistente({ personaje: "tic", tipo: "pose", nombre: "dormido", animado: false, formato: "respaldo" })
 *     → /asistentes/estaticos/tic/poses/tic-06-dormido.png
 */
export function rutaAsistente({ personaje, tipo, nombre, animado = true, formato = "webp" }: PedidoRuta): string | null {
  const anim = animado && !soloEstatico(tipo, nombre);
  const b = base(personaje, tipo, nombre, anim);
  if (!b) return null;
  if (anim) return `${b.ruta}.${formato === "webp" ? "webp" : "gif"}`;
  return `${b.ruta}${b.poster ? "-poster" : ""}.${formato === "webp" ? "webp" : "png"}`;
}

/** Separa «pose:celebrando» en tipo y nombre */
export function partesEstado(estado: EstadoAsistente): { tipo: TipoAsistente; nombre: string } {
  const i = estado.indexOf(":");
  return { tipo: estado.slice(0, i) as TipoAsistente, nombre: estado.slice(i + 1) };
}

/** Rutas animadas (WebP y GIF) y estáticas (WebP y PNG) de un estado; si no existe, las de la expresión neutral */
export function rutasEstado(personaje: Personaje, estado: EstadoAsistente) {
  const partes = partesEstado(estado);
  const ok = base(personaje, partes.tipo, partes.nombre, false) ? partes : { tipo: "expresion" as const, nombre: "neutral" };
  const r = (animado: boolean, formato: FormatoAsistente) => rutaAsistente({ personaje, tipo: ok.tipo, nombre: ok.nombre, animado, formato })!;
  return {
    animado: { webp: r(true, "webp"), gif: r(true, "respaldo") },
    estatico: { webp: r(false, "webp"), png: r(false, "respaldo") },
  };
}

/** «Brote, feliz» · «Tic» (ícono) · «Centavo con gafas de sol» · «Brote, nivel Experto» · «Brote, plancha» */
export function etiquetaAsistente(personaje: Personaje, estado: EstadoAsistente, nombrePropio?: string): string {
  const quien = nombrePropio || NOMBRE_PERSONAJE[personaje];
  const { tipo, nombre } = partesEstado(estado);
  if (tipo === "closet") return `${quien} con ${NOMBRE_ACCESORIO[nombre as Accesorio] ?? "un accesorio"}`;
  if (tipo === "vinculo") {
    return nombre === "leyenda-silueta" ? `${quien}, nivel Leyenda por descubrir` : `${quien}, nivel ${NOMBRE_ETAPA[nombre as EtapaAlcanzable] ?? ""}`;
  }
  let que = "";
  if (tipo === "expresion") que = nombre === "especial" ? ESPECIAL[personaje] : (ETIQUETA_EXPRESION[nombre as Expresion] ?? "");
  else if (tipo === "pose") que = ETIQUETA_POSE[nombre as Pose] ?? "";
  else if (tipo === "ejercicio") que = (ejerciciosBrote.find((e) => e.slug === nombre)?.nombre ?? "").toLowerCase();
  else que = (extrasBrote.find((e) => e.slug === nombre)?.nombre ?? "").toLowerCase();
  return que ? `${quien}, ${que}` : quien;
}

/* ───────── Puentes con los datos que ya guarda la app (sin cambiar sus claves) ───────── */

/** Accesorio guardado (claves de lib/asistentes/tipos.ts) → arte. Los del editor sin arte («gafas», «gorro», «ninguno») → null */
const ARTE_ACCESORIO: Record<string, Accesorio> = {
  "gafas-sol": "gafas-de-sol",
  helado: "helado",
  bufanda: "bufanda",
  audifonos: "audifonos",
  capa: "capa",
  "dedo-espuma": "dedo-de-espuma",
  "gorro-navidad": "gorro-navideno",
  chef: "gorro-de-chef",
  patines: "patines",
  fedora: "sombrero-fedora",
  corona: "corona",
};
export const accesorioArte = (clave: string | null | undefined): Accesorio | null => (clave ? (ARTE_ACCESORIO[clave] ?? null) : null);

/** Etapa de crecimiento guardada (inicial · crece · experto · rey) o nivel de vínculo 1–10 → etapa del arte */
export function etapaVinculo(etapa: "inicial" | "crece" | "experto" | "rey" | number): EtapaAlcanzable {
  if (typeof etapa === "number") return etapa >= 10 ? "leyenda" : etapa >= 7 ? "experto" : etapa >= 4 ? "crece" : "inicial";
  return etapa === "rey" ? "leyenda" : etapa;
}

/** Todas las rutas del catálogo, animadas y estáticas, en sus dos formatos (para la verificación) */
export function todasLasRutas(): string[] {
  const rutas = new Set<string>();
  const agregar = (personaje: Personaje, tipo: TipoAsistente, nombre: string) => {
    for (const animado of [true, false]) for (const formato of ["webp", "respaldo"] as const) rutas.add(rutaAsistente({ personaje, tipo, nombre, animado, formato })!);
  };
  for (const p of PERSONAJES) {
    EXPRESIONES.forEach((n) => agregar(p, "expresion", n));
    POSES_ESTATICAS.forEach((n) => agregar(p, "pose", n));
    ACCESORIOS.forEach((n) => agregar(p, "closet", n));
    ETAPAS_VINCULO.forEach((n) => agregar(p, "vinculo", n));
    agregar(p, "vinculo", "leyenda-silueta");
  }
  ejerciciosBrote.forEach((e) => agregar("brote", "ejercicio", e.slug));
  extrasBrote.forEach((e) => agregar("brote", "extra", e.slug));
  return [...rutas];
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
