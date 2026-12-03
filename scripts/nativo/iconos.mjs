/**
 * Fuentes del ícono y del splash de la app nativa (assets/), con la misma composición que el ícono de la web
 * (lib/avisos/iconoMarca: el rostro de Centavo al 74 % sobre #111412). Luego @capacitor/assets genera
 * todos los tamaños de iOS.
 *
 * Uso:  npm run iconos:nativo
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const fuente = join(raiz, "public", "asistentes", "estaticos", "centavo", "poses", "centavo-08-icono.png");
const salida = join(raiz, "assets");
mkdirSync(salida, { recursive: true });

async function centavo(ancho) {
  return sharp(fuente).trim().resize({ width: ancho, height: ancho, fit: "inside" }).png().toBuffer();
}

async function lienzo(lado, fondo, ancho, archivo) {
  await sharp({ create: { width: lado, height: lado, channels: 4, background: fondo } })
    .composite([{ input: await centavo(ancho), gravity: "center" }])
    .flatten({ background: fondo })
    .png()
    .toFile(join(salida, archivo));
  console.log(`assets/${archivo}`);
}

// Ícono: sin transparencia (App Store la rechaza); iOS redondea las esquinas
await lienzo(1024, "#111412", Math.round(1024 * 0.74), "icon-only.png");
// Splash: el fondo de la app con Centavo pequeño al centro (claro y oscuro)
await lienzo(2732, "#f4f4f2", 520, "splash.png");
await lienzo(2732, "#111412", 520, "splash-dark.png");
