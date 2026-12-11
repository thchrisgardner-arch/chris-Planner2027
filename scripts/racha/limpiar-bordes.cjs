/**
 * Limpia el recorte de los personajes para la racha: quita la línea clara que queda por fuera del contorno
 * (restos del fondo blanco) y tiñe el borde suavizado con el color del contorno, para que se vea limpio sobre
 * fondos de color. Salida: public/asistentes/racha/<id>-base.png (1024 × 1024).
 *
 *   node scripts/racha/limpiar-bordes.cjs
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const IDS = ["centavo", "brote", "tuerca", "tic", "cima", "antojo"];
const LADO = 1024;
const RADIO = 8; // píxeles (a 1024) del anillo exterior que se limpian; el contorno mide unos 26
const SALIDA = path.join(__dirname, "../../public/asistentes/racha");

async function limpiar(id) {
  const src = path.join(__dirname, `../../public/asistentes/estaticos/${id}/expresiones/${id}-01-neutral.png`);
  const { data, info } = await sharp(src).resize(LADO, LADO, { kernel: "lanczos3" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const px = new Uint8ClampedArray(data);
  const a = (x, y) => px[(y * W + x) * 4 + 3];
  const lum = (i) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];

  // 1 · Distancia aproximada al fondo transparente (BFS desde los píxeles casi transparentes)
  const dist = new Int16Array(W * H).fill(32767);
  const cola = [];
  for (let i = 0; i < W * H; i++) if (px[i * 4 + 3] < 24) {
    dist[i] = 0;
    cola.push(i);
  }
  for (let k = 0; k < cola.length; k++) {
    const p = cola[k];
    const d = dist[p];
    if (d >= RADIO + 2) continue;
    const x = p % W;
    const y = (p / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx;
      if (dist[q] > d + 1) {
        dist[q] = d + 1;
        cola.push(q);
      }
    }
  }

  // Color del contorno: el más oscuro y opaco cerca del borde
  let contorno = [60, 30, 10];
  let min = 999;
  for (let i = 0; i < W * H; i++) {
    if (dist[i] > 2 && dist[i] <= 10 && px[i * 4 + 3] > 250) {
      const l = lum(i * 4);
      if (l < min) {
        min = l;
        contorno = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
      }
    }
  }

  // 2 · Lo claro pegado al exterior es resto de fondo: fuera. El resto del anillo exterior toma el color del contorno.
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (dist[i] > RADIO) continue;
    // Los píxeles transparentes también llevan el color del contorno: el suavizado del paso 3 los vuelve visibles
    if (px[j + 3] > 0 && lum(j) > 110) px[j + 3] = 0;
    // Lo casi transparente forma un halo borroso: fuera, para que el borde quede nítido
    if (px[j + 3] < 90) px[j + 3] = 0;
    {
      // El anillo exterior está dentro del contorno grueso: se pinta del color del contorno (sin mezclas claras)
      px[j] = contorno[0];
      px[j + 1] = contorno[1];
      px[j + 2] = contorno[2];
    }
  }

  // 3 · Borde suave: un desenfoque mínimo solo del canal alfa
  const alfa = await sharp(Buffer.from(px.buffer), { raw: { width: W, height: H, channels: 4 } }).extractChannel(3).blur(0.6).raw().toBuffer();
  for (let i = 0; i < W * H; i++) px[i * 4 + 3] = Math.min(px[i * 4 + 3] || alfa[i], alfa[i]);

  fs.mkdirSync(SALIDA, { recursive: true });
  await sharp(Buffer.from(px.buffer), { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(SALIDA, `${id}-base.png`));
  console.log(id, "contorno", contorno.join(","));
}

(async () => {
  for (const id of IDS) await limpiar(id);
})();
