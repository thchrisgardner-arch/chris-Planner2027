// Copia los SVG limpios aprobados a public/personajes/svg/<nombre>/<pose>.svg (los usa <Personaje>).
// Uso: node scripts/personajes-limpio/publicar.cjs
const fs = require("fs"), path = require("path");
const ENT = path.join("assets-fuente", "personajes", "svg", "limpios");
const SAL = path.join("public", "personajes", "svg");
let n = 0;
for (const p of fs.readdirSync(ENT)) {
  const dest = path.join(SAL, p.toLowerCase());
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(path.join(ENT, p)).filter((x) => x.endsWith(".svg"))) {
    const pose = f.replace(/^.*_\d+-/, "").replace(/\.svg$/, "");
    // Se quita el salto de línea final y se deja el viewBox (escala sin perder calidad)
    fs.writeFileSync(path.join(dest, pose + ".svg"), fs.readFileSync(path.join(ENT, p, f), "utf8").trim());
    n++;
  }
}
console.log(`${n} SVG publicados en ${SAL}`);
