/**
 * Optimiza el arte de los asistentes (public/asistentes):
 *  - animaciones/**.gif → .webp animado al lado (se sirve primero; el GIF queda de respaldo).
 *  - estaticos/**.png   → .webp estático al lado (el PNG queda de respaldo).
 *  - Las estáticas sirven de póster con movimiento reducido. Si una animación no tiene estática con el
 *    mismo nombre (entrenamiento de Brote y vínculo), se extrae su primer cuadro como <nombre>-poster.png/.webp.
 *  - Vínculo: <p>-vinculo-4-leyenda-silueta.png/.webp sale de la forma del primer cuadro de la Leyenda.
 * Idempotente: si la salida existe y es más nueva que el original, no la vuelve a generar.
 * Solo en desarrollo o build (sharp es dependencia de desarrollo).
 *
 *   node scripts/optimizar-asistentes.mjs [--forzar]
 */
import { readdir, stat } from "node:fs/promises";
import { join, sep } from "node:path";
import sharp from "sharp";

const RAIZ = join(process.cwd(), "public", "asistentes");
const forzar = process.argv.includes("--forzar");
const SIN_ESTATICA = ["entrenamiento", "vinculo"];

async function archivos(dir, fin) {
  const salida = [];
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) salida.push(...(await archivos(ruta, fin)));
    else if (fin(e.name)) salida.push(ruta);
  }
  return salida;
}

const mtime = async (f) => (await stat(f).catch(() => null))?.mtimeMs ?? 0;
const vieja = async (salida, fuente) => forzar || (await mtime(salida)) <= (await mtime(fuente));

async function peso(fin) {
  let total = 0;
  for (const f of await archivos(RAIZ, fin)) total += (await stat(f)).size;
  return total;
}
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

/** Corre tareas de a `cola` a la vez */
async function enCola(lista, cola, fn) {
  for (let i = 0; i < lista.length; i += cola) await Promise.all(lista.slice(i, i + cola).map(fn));
}

const gifs = await archivos(join(RAIZ, "animaciones"), (n) => n.endsWith(".gif"));
const pngs = await archivos(join(RAIZ, "estaticos"), (n) => n.endsWith(".png"));
let hechos = 0;
let saltados = 0;

await enCola(gifs, 4, async (gif) => {
  const base = gif.slice(0, -4);
  let trabajo = false;
  if (await vieja(`${base}.webp`, gif)) {
    await sharp(gif, { animated: true, limitInputPixels: false }).webp({ quality: 78, alphaQuality: 90, effort: 4, loop: 0 }).toFile(`${base}.webp`);
    trabajo = true;
  }
  // Póster (PNG + WebP) solo donde no hay estática con el mismo nombre: entrenamiento de Brote y vínculo
  // (las estáticas de vínculo del paquete v2 venían mal recortadas; ver assets-fuente/personajes/zip-v2-vinculo-recortes-defectuosos)
  if (SIN_ESTATICA.some((d) => gif.includes(`${sep}${d}${sep}`)) && ((await vieja(`${base}-poster.png`, gif)) || (await vieja(`${base}-poster.webp`, gif)))) {
    await sharp(gif, { page: 0 }).png({ compressionLevel: 9, palette: true }).toFile(`${base}-poster.png`);
    await sharp(gif, { page: 0 }).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(`${base}-poster.webp`);
    trabajo = true;
  }
  // Silueta de la etapa Leyenda bloqueada: la forma del primer cuadro, en un solo tono oscuro
  if (gif.endsWith("-vinculo-4-leyenda.gif") && (await vieja(`${base}-silueta.png`, gif))) {
    const { data, info } = await sharp(gif, { page: 0 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 0x2b;
      data[i + 1] = 0x2b;
      data[i + 2] = 0x2e;
    }
    const silueta = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
    await silueta.clone().png({ compressionLevel: 9, palette: true }).toFile(`${base}-silueta.png`);
    await silueta.clone().webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(`${base}-silueta.webp`);
    trabajo = true;
  }
  if (trabajo) hechos++;
  else saltados++;
});

await enCola(pngs, 8, async (png) => {
  const webp = `${png.slice(0, -4)}.webp`;
  if (await vieja(webp, png)) {
    await sharp(png).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(webp);
    hechos++;
  } else saltados++;
});

console.log(`Asistentes: ${gifs.length} GIF y ${pngs.length} PNG; ${hechos} optimizados, ${saltados} ya estaban al día.`);
console.log(
  `Peso: GIF ${mb(await peso((n) => n.endsWith(".gif")))} · WebP ${mb(await peso((n) => n.endsWith(".webp")))} · PNG ${mb(await peso((n) => n.endsWith(".png")))} · total ${mb(await peso(() => true))}`,
);
