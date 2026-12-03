/**
 * Build de la app nativa (iPhone/Mac con Capacitor): exportación estática en out/.
 *
 * La web usa Cache Components y `export const instant = false;` en páginas y layouts; la exportación estática
 * no admite ninguno de los dos. Este script quita esas líneas solo mientras dura la build y SIEMPRE las
 * restaura (también si la build falla o se interrumpe con Ctrl+C). La web no cambia.
 *
 * Uso:  npm run build:nativo
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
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
  console.log(`build:nativo · ${originales.size} páginas sin «instant» durante la build`);
  const r = spawnSync("npx", ["next", "build"], { cwd: raiz, stdio: "inherit", shell: true, env: { ...process.env, NATIVO: "1" } });
  codigo = r.status ?? 1;
} finally {
  restaurar();
}
process.exit(codigo);
