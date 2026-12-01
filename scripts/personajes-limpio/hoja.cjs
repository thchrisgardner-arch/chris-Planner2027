// Hoja: fila de originales (arriba) contra fila de SVG limpios (abajo) para un personaje.
const sharp = require("sharp"), fs = require("fs"), path = require("path");
const [, , BASE, quien, sal] = process.argv;
const R = path.join(BASE, "recortes", quien), V = path.join(BASE, "limpios", quien);
const T = 250;
(async () => {
  const f = fs.readdirSync(R).filter((x) => x.endsWith(".png")).sort();
  const capas = [];
  for (let i = 0; i < f.length; i++) {
    capas.push({ input: await sharp(path.join(R, f[i])).resize(T, T, { fit: "contain", background: "#fff" }).flatten({ background: "#fff" }).png().toBuffer(), left: 10 + i * (T + 10), top: 10 });
    capas.push({ input: await sharp(path.join(V, f[i].replace(".png", ".svg")), { density: 150 }).resize(T, T, { fit: "contain", background: "#fff" }).flatten({ background: "#fff" }).png().toBuffer(), left: 10 + i * (T + 10), top: T + 30 });
  }
  await sharp({ create: { width: f.length * (T + 10) + 10, height: 2 * T + 40, channels: 3, background: "#fff" } }).composite(capas).png().toFile(sal);
  console.log("hoja lista");
})();
