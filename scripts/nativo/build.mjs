/**
 * Build de las apps instaladas: exportación estática en out/.
 *  - iPhone/Mac (Capacitor):  npm run build:nativo
 *  - Android (Capacitor):     npm run build:nativo:android  (= este script con --android → PLATAFORMA=android)
 *  - Windows (Tauri):         npm run build:nativo:windows  (= este script con --windows → PLATAFORMA=windows)
 *
 * La web usa Cache Components y `export const instant = false;` en páginas y layouts; la exportación estática
 * no admite ninguno de los dos. Este script quita esas líneas solo mientras dura la build y SIEMPRE las
 * restaura (también si la build falla o se interrumpe con Ctrl+C). La web no cambia.
 * Después ajusta out/ para el WebView (iOS o WebView2 de Windows): quita los GIF de respaldo y copia los segmentos de precarga
 * con el nombre que pide el navegador.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PLATAFORMA = process.argv.includes("--windows") ? "windows" : process.argv.includes("--android") ? "android" : "ios";
const LINEA = /^export const instant = false;\r?\n?/m;

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /^(page|layout)\.tsx$/.test(n) ? [ruta] : [];
  });
}

const originales = new Map();
for (const ruta of archivos(join(raiz, "src", "app"))) {
  const texto = readFileSync(ruta, "utf8");
  if (LINEA.test(texto)) originales.set(ruta, texto);
}

// Manifest e íconos generados: Next solo los reconoce con su nombre exacto (no admiten el sufijo .web) y no se
// pueden exportar estáticos con Cache Components. En la app nativa no se usan (el ícono lo pone Capacitor):
// se apartan durante la build.
const APARTAR = ["manifest.ts", "icon.tsx", "apple-icon.tsx"].map((n) => join(raiz, "src", "app", n)).filter((r) => existsSync(r));

let restaurado = false;
function restaurar() {
  if (restaurado) return;
  restaurado = true;
  for (const [ruta, texto] of originales) writeFileSync(ruta, texto);
  for (const ruta of APARTAR) if (existsSync(`${ruta}.nativo-aparte`)) renameSync(`${ruta}.nativo-aparte`, ruta);
  console.log(`build:nativo · restauradas ${originales.size} páginas y ${APARTAR.length} archivos de íconos`);
}
for (const senal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(senal, () => {
    restaurar();
    process.exit(130);
  });
}
process.on("exit", restaurar);

let codigo = 1;
try {
  for (const [ruta, texto] of originales) writeFileSync(ruta, texto.replace(LINEA, ""));
  for (const ruta of APARTAR) renameSync(ruta, `${ruta}.nativo-aparte`);
  console.log(`build:nativo (${PLATAFORMA}) · ${originales.size} páginas sin «instant» durante la build`);
  const r = spawnSync("npx", ["next", "build"], { cwd: raiz, stdio: "inherit", shell: true, env: { ...process.env, NATIVO: "1", PLATAFORMA } });
  codigo = r.status ?? 1;
} finally {
  restaurar();
}

// Los GIF de los personajes son el respaldo para navegadores sin WebP animado; el WebView de iOS (16+) sí lo
// tiene, igual que WebView2 en Windows, así que en la app no se descargan nunca. Se quitan del paquete solo los que tienen su .webp al lado.
if (codigo === 0) {
  let quitados = 0;
  let bytes = 0;
  const limpiar = (dir) => {
    for (const n of readdirSync(dir)) {
      const ruta = join(dir, n);
      if (statSync(ruta).isDirectory()) limpiar(ruta);
      else if (n.endsWith(".gif") && existsSync(ruta.slice(0, -4) + ".webp")) {
        bytes += statSync(ruta).size;
        rmSync(ruta);
        quitados++;
      }
    }
  };
  const asistentes = join(raiz, "out", "asistentes");
  if (existsSync(asistentes)) limpiar(asistentes);
  console.log(`build:nativo · ${quitados} GIF de respaldo fuera del paquete (${Math.round(bytes / 1048576)} MB)`);

  // Precarga de páginas: la exportación guarda los segmentos en carpetas (salud/__next.!KGFwcCk/salud/__PAGE__.txt)
  // pero el navegador los pide con nombre plano (salud/__next.!KGFwcCk.salud.__PAGE__.txt). Se copian también así.
  let planos = 0;
  const aplanar = (dir) => {
    for (const n of readdirSync(dir)) {
      const ruta = join(dir, n);
      if (!statSync(ruta).isDirectory()) continue;
      if (n.startsWith("__next.")) {
        const copiar = (sub, prefijo) => {
          for (const m of readdirSync(sub)) {
            const r = join(sub, m);
            if (statSync(r).isDirectory()) copiar(r, `${prefijo}.${m}`);
            else {
              copyFileSync(r, join(dir, `${prefijo}.${m}`));
              planos++;
            }
          }
        };
        copiar(ruta, n);
      } else aplanar(ruta);
    }
  };
  aplanar(join(raiz, "out"));
  console.log(`build:nativo · ${planos} segmentos de precarga con nombre plano`);

  // Windows: ventana de bienvenida (src-tauri/bienvenida.html) con la letra Inter de la app y la versión
  if (PLATAFORMA === "windows") {
    const inicio = readFileSync(join(raiz, "out", "index.html"), "utf8");
    const fuentes = [...inicio.matchAll(/href="(\/_next\/static\/media\/[^"]+\.woff2)"/g)].map((m) => m[1]);
    const fuente = fuentes.length
      ? `@font-face { font-family: "Inter Poku"; src: ${fuentes.map((f) => `url("${f}") format("woff2")`).join(", ")}; font-weight: 100 900; font-display: block; }`
      : "";
    const { version } = JSON.parse(readFileSync(join(raiz, "src-tauri", "tauri.conf.json"), "utf8"));
    const html = readFileSync(join(raiz, "src-tauri", "bienvenida.html"), "utf8").replace("__FUENTE__", fuente).replace("__VERSION__", version);
    writeFileSync(join(raiz, "out", "bienvenida.html"), html);
    console.log(`build:nativo · bienvenida de Windows (v${version}, ${fuentes.length ? "con" : "sin"} letra Inter)`);
  }
}
process.exit(codigo);
