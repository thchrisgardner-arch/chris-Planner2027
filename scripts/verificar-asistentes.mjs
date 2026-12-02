/**
 * Comprueba que cada ruta del catálogo (src/lib/asistentes/catalogo.ts) exista en public/, animada y estática, en WebP y respaldo,
 * y que la lista de ejercicios de Brote coincida con los archivos de la carpeta. Sale con código 1 si falta algo.
 *
 *   node scripts/verificar-asistentes.mjs
 */
import { existsSync } from "node:fs";
import { register } from "node:module";
import { join } from "node:path";
import { leerEjercicios } from "./generar-ejercicios-brote.mjs";

// El catálogo es TypeScript con imports sin extensión: Node lo lee directo (type stripping) agregando «.ts»
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      try { return await next(s, c); } catch (e) { if (s.startsWith(".") && !s.endsWith(".ts")) return next(s + ".ts", c); throw e; }
    }`),
);
const { todasLasRutas, ejerciciosBrote, extrasBrote } = await import("../src/lib/asistentes/catalogo.ts");

const publico = join(process.cwd(), "public");
const rutas = todasLasRutas();
const faltan = rutas.filter((r) => !existsSync(join(publico, r)));

const { principales, extras } = leerEjercicios();
const distintos = [
  ...principales.filter((e) => !ejerciciosBrote.some((x) => x.slug === e.slug && x.numero === e.numero)).map((e) => `ejercicio sin catalogar: ${e.numero}-${e.slug}`),
  ...extras.filter((e) => !extrasBrote.some((x) => x.slug === e.slug)).map((e) => `extra sin catalogar: ${e.slug}`),
  ...(ejerciciosBrote.length !== principales.length ? [`el catálogo tiene ${ejerciciosBrote.length} ejercicios y la carpeta ${principales.length}`] : []),
];

if (faltan.length || distintos.length) {
  for (const r of faltan) console.error(`Falta: public${r}`);
  for (const d of distintos) console.error(d);
  console.error(`\n${faltan.length} rutas faltantes de ${rutas.length}. ${distintos.length ? "Corre node scripts/generar-ejercicios-brote.mjs." : ""}`);
  process.exit(1);
}
console.log(`Asistentes: las ${rutas.length} rutas del catálogo existen (${ejerciciosBrote.length} ejercicios y ${extrasBrote.length} extras de Brote).`);
