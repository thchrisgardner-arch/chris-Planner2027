// Separa la cara (ojos, boca y lengua de tinta) del cuerpo en cada pose aprobada, para animarla.
//
// Uso: node scripts/personajes-limpio/caras.cjs [personaje…]   (sin argumentos: los 6)
//
// Lee  public/personajes/svg/<nombre>/<pose>.svg  (los SVG aprobados; no se modifican)
// Escribe:
//  - public/personajes/svg/<nombre>/<pose>.cuerpo.svg  → la misma pose sin ojos ni boca
//  - src/components/personajes/caras/<nombre>.json      → por pose: anclas (ojos y boca) y las piezas originales
//
// Cómo encuentra la cara: junta los tramos de tinta que se tocan en piezas; el par de ojos son dos piezas de
// tamaño parecido, separadas en horizontal y casi a la misma altura; la boca es la pieza que queda entre los
// dos ojos y más abajo (con la lengua rosada que tenga encima). La tinta de accesorios (portátil, lista…) se queda en el cuerpo.
const fs = require("fs");
const path = require("path");

const BASE = path.join("public", "personajes", "svg");
const SAL = path.join("src", "components", "personajes", "caras");
/**
 * Ajustes por personaje:
 *  - lumTinta: qué tan oscuro debe ser algo para contar como tinta (Tic: la orilla de su cuerpo casi negro no)
 *  - sinBoca: no tiene boca de tinta (Tic tiene pico): la cara generada no dibuja boca
 *  - bocaFija: la boca va siempre la original (Tuerca: nariz y dientes son parte de ella)
 *  - sinCaraEn: poses cuya cara no se separa (Tic celebrando: su guiño no se reconoce bien); se anima solo el cuerpo
 *  - sinCara: los ojos no son de tinta (Antojo: brillos claros dentro del antifaz); se anima solo el cuerpo
 */
const OPCIONES = {
  tic: { sinBoca: true, sinCaraEn: ["celebrando"] },
  tuerca: { bocaFija: true },
  antojo: { sinCara: true },
};
const POSES = ["feliz", "celebrando", "saludando", "pensando", "preocupado", "dormido", "trabajando", "icono"];

const lum = (h) => {
  const n = parseInt(h.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
};
const esRosado = (h) => {
  const n = parseInt(h.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return r > 200 && g < 175 && b < 175 && r - g > 50;
};
const bbox = (d) => {
  const n = (d.match(/-?\d+\.?\d*/g) || []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const unir = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const cerca = (a, b, m) => a[0] - m <= b[2] && b[0] - m <= a[2] && a[1] - m <= b[3] && b[1] - m <= a[3];
const centro = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const r1 = (n) => Math.round(n * 10) / 10;

function analizar(svg, opc = {}) {
  const LUM = opc.lumTinta ?? 45;
  const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const W = vb[2], H = vb[3];
  const elementos = [...svg.matchAll(/<path ([^>]*?)d="([^"]*)"([^>]*)\/>/g)].map((m, k) => {
    const attrs = (m[1] + m[3]).trim();
    const fill = (attrs.match(/fill="(#[0-9a-fA-F]{6})"/) || [])[1];
    const stroke = (attrs.match(/stroke="(#[0-9a-fA-F]{6})"/) || [])[1];
    return { k, attrs, fill, stroke, d: m[2], subs: m[2].split(/(?=M)/).map((s) => s.trim()).filter(Boolean).map((d) => ({ d, bb: bbox(d) })) };
  });
  // Piezas de tinta: rellenos casi negros y trazos oscuros chicos (no el contorno grande)
  const tramos = [];
  for (const e of elementos) {
    const col = e.fill || e.stroke;
    if (!col || lum(col) >= LUM) continue;
    e.subs.forEach((s, i) => {
      const [x0, y0, x1, y1] = s.bb;
      if ((x1 - x0) * (y1 - y0) > W * H * 0.04) return;
      tramos.push({ e: e.k, i, bb: s.bb, relleno: !!e.fill });
    });
  }
  // Agrupar tramos que se tocan: los trazos se cortan en pedazos pegados (margen 9 px); los rellenos ya son
  // piezas completas y solo se juntan si se montan (si no, un ojo pegado a la boca se uniría con ella)
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const montados = (a, b) => area([Math.max(a.bb[0], b.bb[0]), Math.max(a.bb[1], b.bb[1]), Math.min(a.bb[2], b.bb[2]), Math.min(a.bb[3], b.bb[3])]) > 0.3 * Math.min(area(a.bb), area(b.bb));
  const juntar = (a, b) => (a.relleno && b.relleno ? montados(a, b) : cerca(a.bb, b.bb, 9));
  const grupos = [];
  for (const t of tramos) {
    const juntos = grupos.filter((g) => g.tramos.some((u) => juntar(u, t)));
    const g = { bb: t.bb, tramos: [t] };
    for (const j of juntos) {
      g.bb = unir(g.bb, j.bb);
      g.tramos.push(...j.tramos);
      grupos.splice(grupos.indexOf(j), 1);
    }
    grupos.push(g);
  }
  // Repetir la unión hasta que no cambie (una pieza puede unir dos grupos ya formados)
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (let a = 0; a < grupos.length && !cambio; a++)
      for (let b = a + 1; b < grupos.length; b++)
        if (grupos[a].tramos.some((u) => grupos[b].tramos.some((v) => juntar(u, v)))) {
          grupos[a].bb = unir(grupos[a].bb, grupos[b].bb);
          grupos[a].tramos.push(...grupos[b].tramos);
          grupos.splice(b, 1);
          cambio = true;
          break;
        }
  }
  const piezas = grupos.filter((g) => (g.bb[2] - g.bb[0]) * (g.bb[3] - g.bb[1]) > 60);
  // Un ojo no es una línea: las piezas muy alargadas (orillas del cuerpo, bordes de objetos) no compiten como ojo
  const alargada = (b) => { const w = b[2] - b[0], h = b[3] - b[1]; return h / w > 2.2 || w / h > 4.5; };
  // Par de ojos
  let mejor = null;
  for (let a = 0; a < piezas.length; a++)
    for (let b = a + 1; b < piezas.length; b++) {
      const [pa, pb] = [piezas[a], piezas[b]];
      const ca = centro(pa.bb), cb = centro(pb.bb);
      const dx = Math.abs(ca[0] - cb[0]), dy = Math.abs(ca[1] - cb[1]);
      const wa = pa.bb[2] - pa.bb[0], wb = pb.bb[2] - pb.bb[0];
      const ha = pa.bb[3] - pa.bb[1], hb = pb.bb[3] - pb.bb[1];
      if (dx < W * 0.07 || dx > W * 0.5) continue;
      if (alargada(pa.bb) || alargada(pb.bb)) continue;
      const tam = Math.abs(wa - wb) / Math.max(wa, wb) + Math.abs(ha - hb) / Math.max(ha, hb);
      if (tam > 1.1 || Math.max(wa, wb) > W * 0.2) continue;
      // Si hay una pieza entre los dos (la boca), es una cara: puntaje mejor
      const medio = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2];
      const hayBoca = piezas.some((p, i) => i !== a && i !== b && Math.hypot(centro(p.bb)[0] - medio[0], centro(p.bb)[1] - medio[1]) < dx * 0.75);
      // Más arriba en el dibujo = más probable que sea la cara
      const puntaje = dy / dx + tam * 0.3 - (hayBoca ? 0.5 : 0) + ((ca[1] + cb[1]) / 2 / H) * 0.6;
      if (dy / dx > 0.75) continue;
      if (!mejor || puntaje < mejor.puntaje) mejor = { a, b, puntaje };
    }
  if (!mejor) return { W, H, vb, cara: null };
  let [ojoI, ojoD] = [piezas[mejor.a], piezas[mejor.b]];
  if (centro(ojoI.bb)[0] > centro(ojoD.bb)[0]) [ojoI, ojoD] = [ojoD, ojoI];
  const cI = centro(ojoI.bb), cD = centro(ojoD.bb);
  const dist = Math.hypot(cD[0] - cI[0], cD[1] - cI[1]);
  // Boca: entre los ojos (proyección 0,15–0,85) y del lado de abajo de la línea de los ojos
  const ux = (cD[0] - cI[0]) / dist, uy = (cD[1] - cI[1]) / dist;
  const nx = -uy, ny = ux; // normal (hacia abajo si los ojos están casi horizontales)
  let boca = null;
  for (const p of opc.sinBoca ? [] : piezas) {
    if (p === ojoI || p === ojoD) continue;
    const c = centro(p.bb);
    const t = ((c[0] - cI[0]) * ux + (c[1] - cI[1]) * uy) / dist;
    const h = (c[0] - cI[0]) * nx + (c[1] - cI[1]) * ny;
    if (t < 0.1 || t > 0.9 || h < -dist * 0.05 || h > dist * 0.75) continue;
    if (!boca || Math.abs(t - 0.5) + h / dist < Math.abs(boca.t - 0.5) + boca.h / dist) boca = { p, t, h };
  }
  // Lengua y rosados dentro de la boca
  const rosados = [];
  if (boca) {
    for (const e of elementos) {
      if (!e.fill || !esRosado(e.fill)) continue;
      e.subs.forEach((s, i) => {
        const ab = (b) => (b[2] - b[0]) * (b[3] - b[1]);
        const cb = boca.p.bb, w = cb[2] - cb[0], h = cb[3] - cb[1];
        const zona = [cb[0] - w * 0.3, cb[1] - h * 0.3, cb[2] + w * 0.3, cb[3] + h * 0.3];
        const c = centro(s.bb);
        if (ab(s.bb) < ab(cb) * 3 && c[0] > zona[0] && c[0] < zona[2] && c[1] > zona[1] && c[1] < zona[3]) rosados.push({ e: e.k, i, bb: s.bb });
      });
    }
  }
  const quitar = new Set([...ojoI.tramos, ...ojoD.tramos, ...(boca ? boca.p.tramos : []), ...rosados].map((t) => `${t.e}:${t.i}`));
  // Piezas originales de la cara (para dibujarlas aparte y animarlas)
  const piezasDe = (lista) => {
    const porEl = new Map();
    for (const t of lista) {
      if (!porEl.has(t.e)) porEl.set(t.e, []);
      porEl.get(t.e).push(elementos[t.e].subs[t.i].d);
    }
    return [...porEl].map(([k, ds]) => ({ attrs: elementos[k].attrs, d: ds.join("") }));
  };
  // Cuerpo: el SVG sin las subpiezas de la cara
  let cuerpo = svg;
  for (const e of elementos) {
    const quedan = e.subs.filter((_, i) => !quitar.has(`${e.k}:${i}`));
    if (quedan.length === e.subs.length) continue;
    const original = `<path ${e.attrs.replace(/\s*$/, "")}`;
    const re = new RegExp(`<path [^>]*?d="${e.d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*/>`);
    cuerpo = cuerpo.replace(re, quedan.length ? `${original} d="${quedan.map((s) => s.d).join("")}"/>` : "");
  }
  const bbBoca = boca ? (rosados.length ? rosados.reduce((a, r) => unir(a, r.bb), boca.p.bb) : boca.p.bb) : null;
  return {
    W,
    H,
    vb,
    cuerpo,
    cara: {
      ojos: [ojoI.bb.map(r1), ojoD.bb.map(r1)],
      boca: bbBoca ? bbBoca.map(r1) : null,
      // Color de la tinta (el más oscuro de los ojos)
      tinta: (elementos[ojoI.tramos[0].e].fill || elementos[ojoI.tramos[0].e].stroke).toLowerCase(),
      original: {
        ojoI: piezasDe(ojoI.tramos),
        ojoD: piezasDe(ojoD.tramos),
        boca: boca ? piezasDe(boca.p.tramos) : [],
        lengua: piezasDe(rosados),
      },
    },
  };
}

const quienes = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(BASE);
fs.mkdirSync(SAL, { recursive: true });
for (const nombre of quienes) {
  const opc = OPCIONES[nombre] ?? {};
  const datos = { _ajustes: { sinBoca: !!opc.sinBoca, bocaFija: !!opc.bocaFija, sinCara: !!opc.sinCara } };
  for (const pose of POSES) {
    if (opc.sinCara) break;
    const f = path.join(BASE, nombre, `${pose}.svg`);
    if (!fs.existsSync(f) || (opc.sinCaraEn ?? []).includes(pose)) continue;
    const r = analizar(fs.readFileSync(f, "utf8"), opc);
    if (!r.cara) {
      console.log(`${nombre}/${pose}: sin cara reconocida (queda fija)`);
      continue;
    }
    fs.writeFileSync(path.join(BASE, nombre, `${pose}.cuerpo.svg`), r.cuerpo);
    datos[pose] = { vb: r.vb, ...r.cara };
    console.log(`${nombre}/${pose}: ojos ${JSON.stringify(r.cara.ojos)} boca ${JSON.stringify(r.cara.boca)} lengua ${r.cara.original.lengua.length}`);
  }
  fs.writeFileSync(path.join(SAL, `${nombre}.json`), JSON.stringify(datos));
}
