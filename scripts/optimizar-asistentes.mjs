/**
 * Genera, junto a cada GIF de public/asistentes, un WebP animado y un póster PNG (primer cuadro).
 * Idempotente: si la salida existe y es más nueva que el GIF, no la vuelve a generar.
 * El GIF se conserva como respaldo. Solo se usa en desarrollo o build (sharp es dependencia de desarrollo).
 *
 *   node scripts/optimizar-asistentes.mjs [--forzar]
 */
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const RAIZ = join(process.cwd(), "public", "asistentes");
const forzar = process.argv.includes("--forzar");

async function gifs(dir) {
  const salida = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) salida.push(...(await gifs(ruta)));
    else if (e.name.endsWith(".gif")) salida.push(ruta);
  }
  return salida;
}

const mtime = async (f) => (await stat(f).catch(() => null))?.mtimeMs ?? 0;

async function pesoTotal(dir, ext) {
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) total += await pesoTotal(ruta, ext);
    else if (!ext || e.name.endsWith(ext)) total += (await stat(ruta)).size;
  }
  return total;
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

const lista = await gifs(RAIZ);
let hechos = 0;
let saltados = 0;
const COLA = 4;
for (let i = 0; i < lista.length; i += COLA) {
  await Promise.all(
    lista.slice(i, i + COLA).map(async (gif) => {
      const base = gif.slice(0, -4);
      const fuente = await mtime(gif);
      const webp = `${base}.webp`;
      const poster = `${base}-poster.png`;
      let trabajo = false;
      if (forzar || (await mtime(webp)) <= fuente) {
        await sharp(gif, { animated: true, limitInputPixels: false }).webp({ quality: 78, alphaQuality: 90, effort: 4, loop: 0 }).toFile(webp);
        trabajo = true;
      }
      if (forzar || (await mtime(poster)) <= fuente) {
        await sharp(gif, { page: 0 }).png({ compressionLevel: 9, palette: true }).toFile(poster);
        trabajo = true;
      }
      if (trabajo) hechos++;
      else saltados++;
    }),
  );
}

console.log(`Asistentes: ${lista.length} GIF, ${hechos} optimizados, ${saltados} ya estaban al día.`);
console.log(`Peso: GIF ${mb(await pesoTotal(RAIZ, ".gif"))} · WebP ${mb(await pesoTotal(RAIZ, ".webp"))} · pósteres ${mb(await pesoTotal(RAIZ, "-poster.png"))} · total ${mb(await pesoTotal(RAIZ))}`);
