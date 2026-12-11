/**
 * Cuadros de los estados de racha de cada personaje (1024 × 1024), a partir del recorte limpio
 * (public/asistentes/racha/<id>-base.png, ver limpiar-bordes.cjs):
 *   <id>-<nivel>.png        sin fondo (para la App)
 *   <id>-<nivel>-fondo.png  con su fondo (cuadro de partida para animar en Higgsfield)
 *
 * Niveles: brillo (ojos con destellos) · ojos-candela · candela (llamas rojas detrás) · congelado (racha congelada:
 * hielo y copos) · bravo (fondo negro,
 * oscuro, ojos rojos y brazos cruzados). Estilo propio: destellos en estrella, llamas rojas, nada de rayos.
 *
 *   node scripts/racha/cuadros.cjs
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const DIR = path.join(__dirname, "../../public/asistentes/racha");
const L = 1024;
// El personaje ocupa 640 px, centrado y abajo, para que las llamas tengan espacio arriba
const P = { x: 192, y: 360, lado: 640 };
const k = P.lado / 512;

const OJOS = {
  centavo: [[199, 209], [314, 209]],
  brote: [[202, 235], [305, 235]],
  tuerca: [[173, 191], [277, 194]],
  tic: [[201, 186], [319, 185]],
  cima: [[209, 222], [307, 222]],
  antojo: [[167, 213], [276, 212]],
};
const CUERPO = {
  centavo: { relleno: "#feca2c", linea: "#431c05", y: 330 },
  brote: { relleno: "#98e43d", linea: "#233813", y: 335 },
  tuerca: { relleno: "#de8549", linea: "#451a05", y: 320 },
  tic: { relleno: "#163a92", linea: "#000326", y: 320 },
  cima: { relleno: "#fdefd5", linea: "#471d07", y: 320 },
  antojo: { relleno: "#d2ab9b", linea: "#2a0600", y: 325 },
};

const FONDOS = {
  brillo: `<linearGradient id="f" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#86f27a"/><stop offset="1" stop-color="#2fbf4f"/></linearGradient>`,
  "ojos-candela": `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2501f"/><stop offset=".7" stop-color="#f4a62a"/><stop offset="1" stop-color="#ffd84d"/></linearGradient>`,
  candela: `<radialGradient id="f" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#ffcf4a"/><stop offset=".55" stop-color="#ff9a1f"/><stop offset="1" stop-color="#f2780f"/></radialGradient>`,
  congelado: `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6f1ff"/><stop offset="1" stop-color="#6fb6ec"/></linearGradient>`,
  bravo: `<radialGradient id="f" cx=".5" cy=".55" r=".8"><stop offset="0" stop-color="#1e1e1e"/><stop offset="1" stop-color="#050505"/></radialGradient>`,
};

const ojo = (id, i) => [P.x + OJOS[id][i][0] * k, P.y + OJOS[id][i][1] * k];
const LLAMA = "M12 2c1 3.6 5.5 6.2 5.5 11.2A5.5 5.5 0 0 1 12 22a5.5 5.5 0 0 1-5.5-5.6c0-2.6 1.4-4.3 2.6-5.6.4 1.6 1.2 2.6 2.3 3C11 10 10.6 5.6 12 2Z";
const LLAMA_DENTRO = "M12 13.5c.6 1.4 2.6 2.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.5.8-2.4 1.6-3 .1.9.5 1.3 1 1.5-.3-1-.4-2.1 0-3.1Z";
const estrella = (x, y, r) => `M${x} ${y - r}C${x + r * 0.18} ${y - r * 0.18} ${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}C${x + r * 0.18} ${y + r * 0.18} ${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}C${x - r * 0.18} ${y + r * 0.18} ${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}C${x - r * 0.18} ${y - r * 0.18} ${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`;

function ojos(id, nivel) {
  if (nivel === "congelado") return "";
  return [0, 1]
    .map((i) => {
      const [x, y] = ojo(id, i);
      if (nivel === "brillo") {
        const s = i === 0 ? -1 : 1;
        return `<circle cx="${x}" cy="${y}" r="56" fill="#eaffd8" opacity=".75" filter="url(#b18)"/>
          <circle cx="${x}" cy="${y}" r="27" fill="#fff"/>
          <path d="${estrella(x - 4 * s, y - 2, 20)}" fill="#ffffff"/>
          <path d="${estrella(x + 46 * s, y - 52, 22)}" fill="#fffbe0"/>
          <path d="${estrella(x + 66 * s, y - 14, 11)}" fill="#ffffff"/>`;
      }
      if (nivel === "ojos-candela") {
        return `<circle cx="${x}" cy="${y}" r="58" fill="#ffd27a" opacity=".7" filter="url(#b18)"/>
          <circle cx="${x}" cy="${y}" r="38" fill="#fff"/>
          <g transform="translate(${x - 30} ${y - 40}) scale(2.5)"><path d="${LLAMA}" fill="#ff5a1f"/><path d="${LLAMA_DENTRO}" fill="#ffd23f"/></g>`;
      }
      if (nivel === "candela") {
        return `<circle cx="${x}" cy="${y}" r="70" fill="#fff3c4" opacity=".85" filter="url(#b24)"/>
          <circle cx="${x}" cy="${y}" r="34" fill="#fff"/>`;
      }
      // bravo: rojo brillante con el párpado caído hacia adentro
      const ang = i === 0 ? 18 : -18;
      return `<g><circle cx="${x}" cy="${y}" r="62" fill="#ff2a3c" opacity=".55" filter="url(#b18)"/>
        <clipPath id="c${i}"><ellipse cx="${x}" cy="${y}" rx="44" ry="34"/></clipPath>
        <g clip-path="url(#c${i})"><ellipse cx="${x}" cy="${y}" rx="44" ry="34" fill="#ff4256"/>
        <ellipse cx="${x - 12}" cy="${y + 8}" rx="12" ry="9" fill="#ffb3bb"/>
        <rect x="${x - 70}" y="${y - 110}" width="140" height="100" fill="#141414" transform="rotate(${ang} ${x} ${y - 6})"/></g></g>`;
    })
    .join("");
}

/** Bloque de hielo encima del personaje y copos alrededor */
const copo = (x, y, r) => `<g stroke="#ffffff" stroke-width="${r / 4}" stroke-linecap="round" opacity=".95">${[0, 60, 120].map((g) => `<line x1="${x}" y1="${y - r}" x2="${x}" y2="${y + r}" transform="rotate(${g} ${x} ${y})"/>`).join("")}</g>`;
const HIELO = `<rect x="168" y="318" width="688" height="676" rx="64" fill="#e8f7ff" opacity=".28" stroke="#ffffff" stroke-width="10" stroke-opacity=".85"/>
  <path d="M220 380l60-30M220 430l120-60M760 900l60-30" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity=".8"/>
  <path d="M168 820c80-10 120 30 200 20M656 360c60 10 120-20 200 0" stroke="#ffffff" stroke-width="6" opacity=".5" fill="none"/>
  ${copo(120, 200, 34)}${copo(900, 150, 26)}${copo(860, 300, 16)}${copo(160, 620, 20)}${copo(520, 180, 22)}`;

/** Llamas rojas grandes detrás del personaje */
const AURA = `<g filter="url(#b3)" transform="translate(512 1000) scale(1.3 1.03) translate(-512 -1000)">
  <path d="M512 40c60 130 250 200 250 430 0 150-112 250-250 250S262 620 262 470c0-110 60-180 120-240 10 76 46 116 88 124-30-110-24-206 42-314Z" fill="#e3261f"/>
  <path d="M250 260c22 96 80 130 80 246-64-18-120-80-120-160 0-36 16-66 40-86ZM774 260c-22 96-80 130-80 246 64-18 120-80 120-160 0-36-16-66-40-86Z" fill="#e3261f"/>
  <path d="M220 470c30 80 110 110 110 220-80-10-150-70-150-150 0-30 16-54 40-70ZM804 470c-30 80-110 110-110 220 80-10 150-70 150-150 0-30-16-54-40-70Z" fill="#ff3b1f"/>
  <path d="M512 150c44 96 180 150 180 320 0 112-80 190-180 190s-180-78-180-190c0-80 44-132 88-176 8 56 34 86 64 92-22-82-18-152 28-236Z" fill="#ff5a1f"/>
  <path d="M512 290c26 60 110 92 110 196 0 70-50 118-110 118s-110-48-110-118c0-50 28-82 54-108 6 34 22 52 40 56-14-50-10-92 16-144Z" fill="#ffb52e"/>
</g>
<circle cx="300" cy="300" r="9" fill="#ffd27a"/><circle cx="740" cy="250" r="7" fill="#ffd27a"/><circle cx="820" cy="420" r="6" fill="#fff0b0"/><circle cx="210" cy="460" r="7" fill="#fff0b0"/>`;

function brazos(id) {
  const c = CUERPO[id];
  const y = P.y + c.y * k;
  const w = 220 * k;
  const h = 52 * k;
  const x = 512 - w / 2;
  const r = (g) => `<rect x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${c.relleno}" stroke="${c.linea}" stroke-width="${10 * k}" transform="rotate(${g} 512 ${y})"/>`;
  return r(-14) + r(14);
}

function svg(id, nivel, base64, conFondo) {
  const filtroCuerpo =
    nivel === "candela"
      ? `<filter id="cuerpo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1.05 .18 0 0 .06  .08 .9 0 0 .03  0 0 .7 0 0  0 0 0 1 0"/></filter>`
      : nivel === "congelado"
        ? `<filter id="cuerpo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".45 .25 .1 0 .12  .45 .35 .15 0 .22  .4 .35 .3 0 .4  0 0 0 1 0"/></filter>`
        : nivel === "bravo"
        ? `<filter id="cuerpo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".07 .07 .07 0 .015  .06 .06 .06 0 .01  .06 .06 .06 0 .01  0 0 0 1 0"/></filter>`
        : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${L}" height="${L}" viewBox="0 0 ${L} ${L}">
  <defs>${FONDOS[nivel]}
    <filter id="b18" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="b24" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="24"/></filter>
    <filter id="b3"><feGaussianBlur stdDeviation="3"/></filter>
    ${filtroCuerpo}
  </defs>
  ${conFondo ? `<rect width="${L}" height="${L}" fill="url(#f)"/>` : ""}
  ${nivel === "candela" ? AURA : ""}
  <g ${filtroCuerpo ? 'filter="url(#cuerpo)"' : ""}>
    <image x="${P.x}" y="${P.y}" width="${P.lado}" height="${P.lado}" xlink:href="data:image/png;base64,${base64}"/>
    ${nivel === "bravo" ? brazos(id) : ""}
  </g>
  ${ojos(id, nivel)}
  ${nivel === "congelado" ? HIELO : ""}
</svg>`;
}

(async () => {
  for (const id of Object.keys(OJOS)) {
    const base64 = fs.readFileSync(path.join(DIR, `${id}-base.png`)).toString("base64");
    for (const nivel of ["brillo", "ojos-candela", "candela", "congelado", "bravo"]) {
      for (const conFondo of [false, true]) {
        const archivo = path.join(DIR, `${id}-${nivel}${conFondo ? "-fondo" : ""}.png`);
        await sharp(Buffer.from(svg(id, nivel, base64, conFondo))).png({ compressionLevel: 9 }).toFile(archivo);
      }
    }
    console.log(id, "listo");
  }
})();
