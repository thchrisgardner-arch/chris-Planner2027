/**
 * Escribe src/lib/asistentes/ejerciciosBrote.ts a partir de los archivos reales de
 * public/asistentes/animaciones/brote/entrenamiento (y extras/). Los slugs salen tal cual del nombre del archivo;
 * el nombre legible solo agrega tildes y mayúscula inicial.
 *
 *   node scripts/generar-ejercicios-brote.mjs
 */
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "public", "asistentes", "animaciones", "brote", "entrenamiento");
const TILDES = {
  maquina: "máquina", biceps: "bíceps", triceps: "tríceps", cuadriceps: "cuádriceps", extension: "extensión",
  elevacion: "elevación", jalon: "jalón", gluteo: "glúteo", bulgara: "búlgara", eliptica: "elíptica",
  "45": "45°", smith: "Smith",
};
const legible = (slug) => {
  if (slug === "y-t-w-en-el-piso") return "Y-T-W en el piso";
  const t = slug.split("-").map((p) => TILDES[p] ?? p).join(" ").replace("peck deck", "(peck deck)").replace("deltoide posterior (peck deck)", "Deltoide posterior en peck deck");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export function leerEjercicios() {
  const principales = readdirSync(DIR)
    .filter((f) => /^brote-\d{2}-.+\.gif$/.test(f))
    .sort()
    .map((f) => { const m = f.match(/^brote-(\d{2})-(.+)\.gif$/); return { numero: m[1], slug: m[2] }; });
  const extras = readdirSync(join(DIR, "extras"))
    .filter((f) => /^brote-extra-.+\.gif$/.test(f))
    .sort()
    .map((f) => ({ slug: f.match(/^brote-extra-(.+)\.gif$/)[1] }));
  return { principales, extras };
}

if (process.argv[1]?.endsWith("generar-ejercicios-brote.mjs")) {
  const { principales, extras } = leerEjercicios();
  const fila = (o) => `  { ${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} },`;
  const ts = `/**
 * Generado por scripts/generar-ejercicios-brote.mjs a partir de public/asistentes/animaciones/brote/entrenamiento.
 * No lo edites a mano: vuelve a correr el script si cambian los archivos.
 */

export interface EjercicioBrote {
  /** Número del archivo (brote-NN-<slug>.gif) */
  numero: string;
  slug: string;
  nombre: string;
}

export interface ExtraBrote {
  slug: string;
  nombre: string;
}

export const ejerciciosBrote: readonly EjercicioBrote[] = [
${principales.map((e) => fila({ numero: e.numero, slug: e.slug, nombre: legible(e.slug) })).join("\n")}
];

export const extrasBrote: readonly ExtraBrote[] = [
${extras.map((e) => fila({ slug: e.slug, nombre: legible(e.slug) })).join("\n")}
];
`;
  writeFileSync(join(process.cwd(), "src", "lib", "asistentes", "ejerciciosBrote.ts"), ts);
  console.log(`ejerciciosBrote.ts: ${principales.length} ejercicios y ${extras.length} extras.`);
}
