// Redibujo limpio: rellenos planos (potrace) + líneas por esqueleto con grosor uniforme.
const sharp = require("sharp"), potrace = require("potrace"), fs = require("fs");

const lab = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// Lab → RGB (para pintar un color extra exacto)
const labRgb = ([l, a, b]) => { const fy = (l + 16) / 116, fx = fy + a / 500, fz = fy - b / 200; const f = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787); const X = 0.95047 * f(fx), Y = f(fy), Z = 1.08883 * f(fz); const r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, bb = 0.0557 * X - 0.204 * Y + 1.057 * Z; const c = (v) => 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v); return [c(r), c(g), c(bb)]; };
const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const traceMask = (m, W, H, turd = 40) =>
  new Promise((ok, mal) =>
    sharp(m, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer().then((png) =>
      potrace.trace(png, { turdSize: turd, alphaMax: 1.2, optCurve: true, optTolerance: 0.5, threshold: 128, blackOnWhite: true }, (e, s) =>
        e ? mal(e) : ok((s.match(/ d="([^"]*)"/) || [])[1] || ""),
      ),
    ),
  );
const red = (d) => d.replace(/-?\d+\.\d+/g, (v) => (+v).toFixed(1)).replace(/, /g, " ");

function paleta(src, bg, W, H, fusion) {
  const N = W * H;
  const L = new Array(N);
  for (let i = 0; i < N; i++) if (!bg[i]) L[i] = lab([src[i * 3], src[i * 3 + 1], src[i * 3 + 2]]);
  const lisos = [];
  for (let y = 3; y < H - 3; y += 2)
    for (let x = 3; x < W - 3; x += 2) {
      const i = y * W + x;
      if (bg[i]) continue;
      let mx = 0;
      for (let dy = -3; dy <= 3; dy += 3)
        for (let dx = -3; dx <= 3; dx += 3) {
          const j = (y + dy) * W + x + dx;
          if (bg[j]) { mx = 1e9; break; }
          mx = Math.max(mx, d2(L[i], L[j]));
        }
      if (mx < 16) lisos.push(i);
    }
  const km = (pts, k) => {
    let C = [];
    for (let n = 0; n < k; n++) C.push(L[pts[Math.floor(((n + 0.5) * pts.length) / k)]].slice());
    let cnt = [];
    for (let it = 0; it < 10; it++) {
      const s = C.map(() => [0, 0, 0, 0]);
      for (const i of pts) {
        let b = 0, bd = 1e9;
        for (let j = 0; j < C.length; j++) { const d = d2(L[i], C[j]); if (d < bd) { bd = d; b = j; } }
        const q = s[b]; q[0] += L[i][0]; q[1] += L[i][1]; q[2] += L[i][2]; q[3]++;
      }
      C = C.map((c, j) => (s[j][3] ? [s[j][0] / s[j][3], s[j][1] / s[j][3], s[j][2] / s[j][3]] : c));
      cnt = s.map((q) => q[3]);
    }
    return C.map((c, j) => ({ c, n: cnt[j] })).filter((o) => o.n > pts.length * 0.002);
  };
  let G = km(lisos, 16);
  let cambio = true;
  while (cambio) {
    cambio = false;
    let m = null;
    for (let a = 0; a < G.length; a++) for (let b = a + 1; b < G.length; b++) { const d = Math.sqrt(d2(G[a].c, G[b].c)); if (d < fusion && (!m || d < m.d)) m = { a, b, d }; }
    if (m) { const A = G[m.a], B = G[m.b]; const k = A.n >= B.n ? A : B; k.n = A.n + B.n; G = G.filter((g) => g !== (k === A ? B : A)); cambio = true; }
  }
  const PAL = G.map((g) => g.c);
  const todos = [];
  for (let i = 0; i < N; i += 3) if (!bg[i]) todos.push(i);
  const segD = (p, a, b) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
    let u = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / l2; u = Math.max(0, Math.min(1, u));
    return Math.sqrt(d2(p, [a[0] + u * ab[0], a[1] + u * ab[1], a[2] + u * ab[2]]));
  };
  for (const o of km(todos, 20).filter((o) => o.n > todos.length * 0.003)) {
    const lejos = Math.min(...PAL.map((p) => Math.sqrt(d2(o.c, p))));
    if (lejos < 22) continue;
    let mez = false;
    for (let a = 0; a < PAL.length && !mez; a++) for (let b = a + 1; b < PAL.length; b++) if (segD(o.c, PAL[a], PAL[b]) < 7) { mez = true; break; }
    if (!mez) PAL.push(o.c);
  }
  return { PAL, L };
}

// Adelgazamiento Zhang-Suen
function adelgazar(m, W, H) {
  const a = new Uint8Array(m);
  const P = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : a[y * W + x]);
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const paso of [0, 1]) {
      const borrar = [];
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          if (!a[y * W + x]) continue;
          const p = [P(x, y - 1), P(x + 1, y - 1), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1), P(x - 1, y + 1), P(x - 1, y), P(x - 1, y - 1)];
          const B = p.reduce((s, v) => s + v, 0);
          if (B < 2 || B > 6) continue;
          let A = 0;
          for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
          if (A !== 1) continue;
          if (paso === 0) { if (p[0] * p[2] * p[4]) continue; if (p[2] * p[4] * p[6]) continue; }
          else { if (p[0] * p[2] * p[6]) continue; if (p[0] * p[4] * p[6]) continue; }
          borrar.push(y * W + x);
        }
      for (const i of borrar) a[i] = 0;
      if (borrar.length) cambio = true;
    }
  }
  return a;
}

function cadenas(sk, W, H) {
  const vec = (i) => {
    const x = i % W, y = (i / W) | 0, r = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (sk[j]) r.push(j);
    }
    return r;
  };
  const grado = new Map();
  for (let i = 0; i < W * H; i++) if (sk[i]) grado.set(i, vec(i).length);
  const usado = new Set();
  const clave = (a, b) => (a < b ? a + "," + b : b + "," + a);
  const res = [];
  const caminar = (ini, sig) => {
    const c = [ini];
    let prev = ini, cur = sig;
    usado.add(clave(ini, sig));
    while (true) {
      c.push(cur);
      if (grado.get(cur) !== 2) break;
      const n = vec(cur).filter((j) => j !== prev && !usado.has(clave(cur, j)));
      if (!n.length) break;
      usado.add(clave(cur, n[0]));
      prev = cur; cur = n[0];
      if (cur === ini) { c.push(cur); break; }
    }
    return c;
  };
  for (const [i, g] of grado) if (g !== 2) for (const j of vec(i)) if (!usado.has(clave(i, j))) res.push(caminar(i, j));
  for (const [i, g] of grado) if (g === 2) for (const j of vec(i)) if (!usado.has(clave(i, j))) res.push(caminar(i, j));
  return res.map((c) => c.map((i) => [i % W, (i / W) | 0]));
}

function rdp(p, e) {
  if (p.length < 3) return p;
  let mx = 0, k = 0;
  const a = p[0], b = p[p.length - 1];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L;
    if (d > mx) { mx = d; k = i; }
  }
  return mx > e ? rdp(p.slice(0, k + 1), e).slice(0, -1).concat(rdp(p.slice(k), e)) : [a, b];
}
function suave(p) {
  const n = p.length;
  if (n < 5) return p;
  const r = [p[0]];
  for (let i = 1; i < n - 1; i++) {
    let sx = 0, sy = 0, c = 0;
    for (let k = -3; k <= 3; k++) { const j = Math.max(0, Math.min(n - 1, i + k)); sx += p[j][0]; sy += p[j][1]; c++; }
    r.push([sx / c, sy / c]);
  }
  r.push(p[n - 1]);
  return r;
}
function trazoD(p) {
  const f = (v) => v.toFixed(1);
  if (p.length < 2) return "";
  if (p.length === 2) return `M${f(p[0][0])} ${f(p[0][1])}L${f(p[1][0])} ${f(p[1][1])}`;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const ult = i === p.length - 2;
    const mx = ult ? p[i + 1][0] : (p[i][0] + p[i + 1][0]) / 2, my = ult ? p[i + 1][1] : (p[i][1] + p[i + 1][1]) / 2;
    d += `Q${f(p[i][0])} ${f(p[i][1])} ${f(mx)} ${f(my)}`;
  }
  return d;
}

/**
 * Tono del contorno de cada personaje (en Lab). «naranja» es el de Centavo (aprobado): no cambiar.
 * «verde»: el verde oscuro de Brote (L* 32–45, a* ≈ −40, b* ≈ +40); el verde medio del caparazón (L* ≥ 56) queda como relleno.
 */
const TONOS_CONTORNO = {
  naranja: (l) => l[0] < 70 && l[2] > 22 && l[1] > 2 && l[1] < 42,
  verde: (l) => l[0] < 46 && l[1] < -22 && l[2] > 20,
  // Tuerca: café oscuro del contorno (L* 28–40). La cola (café medio, L* ≈ 60, b* ≈ 54) queda como relleno.
  cafe: (l) => l[0] < 44 && l[1] > 10 && l[1] < 42 && l[2] > 18 && l[2] < 58,
  // Tuerca: naranja del borde del casco (L* 60–68, b* ≈ 70)
  casco: (l) => l[0] >= 50 && l[0] < 74 && l[1] > 12 && l[1] < 38 && l[2] > 62,
  // Tic: borde naranja de los audífonos (L* 60–78, b* ≈ 72); el amarillo del audífono y los destellos no entran
  auricular: (l) => l[0] >= 55 && l[0] < 80 && l[1] > 14 && l[1] < 36 && l[2] > 58 && l[2] < 84,
  // Cima: café claro del contorno del cuerpo (L* 44–58, poco saturado); los cuernos y la roca no entran
  cuerpoCima: (l) => l[0] >= 40 && l[0] < 60 && l[1] > 5 && l[1] < 22 && l[2] > 18 && l[2] < 40,
  // Cima: café muy oscuro y poco saturado de la boca
  boca: (l) => l[0] < 42 && l[1] > 4 && l[1] < 22 && l[2] > 6 && l[2] < 28,
  // Tuerca: rejilla de la cola y borde café del casco en el ícono (café medio, más oscuro que la cola)
  rejilla: (l) => l[0] >= 42 && l[0] < 55 && l[1] > 20 && l[1] < 40 && l[2] > 40 && l[2] < 60,
};
/**
 * Detalles: líneas finas de un tono medio dentro del cuerpo (las placas del caparazón de Brote,
 * L* 46–64 en verde). Solo cuentan las partes delgadas, lejos del contorno (así no se toman sombras ni el
 * degradado del borde). Se dibujan con el mismo grosor que el contorno y su propio color.
 */
const TONOS_DETALLE = {
  verde: (l) => l[0] >= 46 && l[0] < 64 && l[1] < -30 && l[2] > 30,
};
/** Lengua: rosado dentro de la boca (si no, la limpieza de la tinta la vuelve negra) */
const esLengua = (l) => l[0] > 45 && l[0] < 88 && l[1] > 22 && l[2] > 0;
module.exports = Object.assign(async function (ent, sal, { grosor = 13, fusion = 11, png, contorno = "naranja", detalle = null, lengua = false, extras = [], minTramo = 0, minPunto = 20, haloTinta = 3, haloCroma = 45, engrosar = 1, rellenoOscuro = 0, tintaGruesa = 0, separarTonos = 0, bordeOscuro = null, colorPorTono = null, tintaAncha = 0, bordeTinta = 9, extrasFijos = false, tintaAnchaMin = 0, tintaChicaForma = 0 } = {}) {
  const { data: src, info } = await sharp(ent).flatten({ background: "#fff" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const bg = new Uint8Array(N);
  const st = [];
  for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
  const blanco = (i) => Math.min(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]) > 236;
  while (st.length) {
    const i = st.pop();
    if (bg[i] || !blanco(i)) continue;
    bg[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) st.push(i - 1); if (x < W - 1) st.push(i + 1); if (y > 0) st.push(i - W); if (y < H - 1) st.push(i + W);
  }
  const { PAL: PAL0, L } = paleta(src, bg, W, H, fusion);
  for (let i = 0; i < N; i++) if (!L[i]) L[i] = lab([src[i * 3], src[i * 3 + 1], src[i * 3 + 2]]);
  // Uno o varios tonos de contorno (p. ej. el verde de Brote y el café de su libro y su lápiz), cada uno con su color
  const tonos = (Array.isArray(contorno) ? contorno : [contorno]).map((t) => { if (!TONOS_CONTORNO[t]) throw new Error(`Tono de contorno desconocido: ${t}`); return TONOS_CONTORNO[t]; });
  const esCont = (l) => tonos.some((t) => t(l));
  const ink0 = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!bg[i] && ((L[i][0] < 22 && Math.hypot(L[i][1], L[i][2]) < 22) || (L[i][0] < 52 && Math.hypot(L[i][1], L[i][2]) < 19))) ink0[i] = 1;
  const dil = (m, r) => { let a = m; for (let k = 0; k < r; k++) { const b = new Uint8Array(a); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (a[i - 1] || a[i + 1] || a[i - W] || a[i + W]) b[i] = 1; } a = b; } return a; };
  // tintaAncha: zonas anchas de «tinta» son relleno (el cuerpo negro de Tic); su orilla más oscura sigue siendo línea.
  // El valor es el medio ancho mínimo (más que el radio de un ojo).
  let colorCuerpo = null;
  if (tintaAncha) {
    const no = new Uint8Array(N); for (let i = 0; i < N; i++) no[i] = ink0[i] ? 0 : 1;
    const e = dil(no, tintaAncha); const core = new Uint8Array(N); for (let i = 0; i < N; i++) core[i] = !e[i] && ink0[i] ? 1 : 0;
    // tintaAnchaMin: solo las zonas grandes (antifaz, anillos) son relleno; los puntos chicos (los de una burbuja) siguen siendo tinta
    if (tintaAnchaMin) { const vis = new Uint8Array(N); for (let s0 = 0; s0 < N; s0++) { if (!core[s0] || vis[s0]) continue; const comp = []; const pila = [s0]; vis[s0] = 1; while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && core[j] && !vis[j]) { vis[j] = 1; pila.push(j); } } if (comp.length < tintaAnchaMin) for (const i of comp) core[i] = 0; } }
    const zonaAncha = dil(core, tintaAncha + 2);
    const a3 = [[], [], []]; for (let i = 0; i < N; i++) if (core[i] && a3[0].length < 40000) for (let k = 0; k < 3; k++) a3[k].push(L[i][k]);
    if (a3[0].length > 400) {
      colorCuerpo = a3.map((a) => { const t = a.slice().sort((x, y) => x - y); return t[t.length >> 1]; });
      for (let i = 0; i < N; i++) if (zonaAncha[i] && ink0[i] && L[i][0] > colorCuerpo[0] - bordeTinta) ink0[i] = 0;
    }
  }
  // haloTinta: cuánto del borde difuminado de la tinta se limpia (Brote necesita más: si no, quedan manchas grises junto a ojos y boca)
  const inkZona = dil(ink0, haloTinta);
  const ink = new Uint8Array(N), cont = new Uint8Array(N);
  const inkLejos = dil(ink0, 7);
  for (let i = 0; i < N; i++) { if (bg[i]) continue; if (ink0[i] || (inkZona[i] && L[i][0] < 72 && !(lengua && esLengua(L[i])))) ink[i] = 1; else if (esCont(L[i]) && !inkLejos[i]) cont[i] = 1; }
  // separarTonos: un tono secundario (p. ej. la rejilla de Tuerca) no cuenta pegado al tono principal: ahí es solo el borde
  // difuminado del contorno, y saldría como una segunda línea paralela
  if (separarTonos && tonos.length > 1) {
    const prin = new Uint8Array(N); for (let i = 0; i < N; i++) prin[i] = cont[i] && tonos[0](L[i]) ? 1 : 0;
    const cerca = dil(prin, separarTonos);
    for (let i = 0; i < N; i++) if (cont[i] && !prin[i] && cerca[i] && !tonos.slice(1, -1).some((t) => t(L[i]))) cont[i] = 0;
  }
  // rellenoOscuro: zonas anchas del tono del contorno son relleno, no línea (la cola de Tuerca es del mismo café que el contorno).
  // El valor es el medio ancho mínimo en px para considerarla zona (el contorno mide ~12 px de ancho).
  let colorOscuro = null;
  if (rellenoOscuro) {
    const nucleo = (() => { const no = new Uint8Array(N); for (let i = 0; i < N; i++) no[i] = cont[i] ? 0 : 1; const d = dil(no, rellenoOscuro); const r = new Uint8Array(N); for (let i = 0; i < N; i++) r[i] = d[i] ? 0 : 1; return r; })();
    const ancha = dil(nucleo, rellenoOscuro + 2);
    const lab3 = [[], [], []]; let n = 0;
    // bordeOscuro: el borde más oscuro de esa zona sí es contorno (la orilla de la cola)
    const esBorde = bordeOscuro ? TONOS_CONTORNO[bordeOscuro] : () => false;
    for (let i = 0; i < N; i++) if (cont[i] && ancha[i] && !esBorde(L[i])) { cont[i] = 0; n++; if (lab3[0].length < 30000) for (let k = 0; k < 3; k++) lab3[k].push(L[i][k]); }
    if (n > 400) colorOscuro = lab3.map((a) => { const t = a.slice().sort((x, y) => x - y); return t[t.length >> 1]; });
  }
  // Detalles finos (placas): tono medio, delgados y lejos del contorno y de la tinta
  const det = new Uint8Array(N);
  if (detalle) {
    const esDet = TONOS_DETALLE[detalle];
    if (!esDet) throw new Error(`Tono de detalle desconocido: ${detalle}`);
    const cerca = dil(cont, 2), cercaInk = dil(ink, 3);
    const m0 = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (!bg[i] && !cont[i] && !ink[i] && !cerca[i] && !cercaInk[i] && esDet(L[i])) m0[i] = 1;
    const inv = (m) => { const r = new Uint8Array(N); for (let i = 0; i < N; i++) r[i] = m[i] ? 0 : 1; return r; };
    const grueso = dil(inv(dil(inv(m0), 8)), 9); // apertura: lo que sobrevive es mancha ancha (sombra), no línea (las placas miden ~10 px)
    // Solo se descartan las manchas anchas grandes (sombras); los cruces de placas (anchos pero chicos) se quedan
    const sombra = new Uint8Array(N);
    { const vis = new Uint8Array(N); for (let s0 = 0; s0 < N; s0++) { if (!grueso[s0] || !m0[s0] || vis[s0]) continue; const comp = []; const pila = [s0]; vis[s0] = 1;
        while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && grueso[j] && m0[j] && !vis[j]) { vis[j] = 1; pila.push(j); } }
        if (comp.length > 900) for (const i of comp) sombra[i] = 1; } }
    const fino = new Uint8Array(N); for (let i = 0; i < N; i++) fino[i] = m0[i] && !sombra[i] ? 1 : 0;
    if (process.env.DEPURAR) { const c=(m)=>{let n=0;for(let i=0;i<N;i++)if(m[i])n++;return n;}; console.error("m0",c(m0),"grueso",c(grueso),"fino",c(fino),"cerca",c(cerca)); }
    const vis = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) { if (!fino[s0] || vis[s0]) continue; const comp = []; const pila = [s0]; vis[s0] = 1;
      while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (fino[j] && !vis[j]) { vis[j] = 1; pila.push(j); } } }
      if (comp.length >= 150) for (const i of comp) det[i] = 1; }
  }
  if (process.env.DEPURAR) { let a=0,b=0,c=0,e=0; for (let i=0;i<N;i++){ if(det[i])a++; if(cont[i])b++; if(!bg[i]&&TONOS_DETALLE.verde(L[i]))c++; if(!bg[i]&&esLengua(L[i]))e++; } console.error("det",a,"cont",b,"tonoDetalle",c,"lengua",e); }
  const linTodo = new Uint8Array(N); for (let i = 0; i < N; i++) linTodo[i] = ink[i] || cont[i] || det[i];
  const fuera = new Uint8Array(N);
  { const dist = new Int16Array(N).fill(-1); const cola = []; for (let i = 0; i < N; i++) if (bg[i]) { dist[i] = 0; cola.push(i); } for (let h = 0; h < cola.length; h++) { const i = cola[h]; if (dist[i] >= 6) continue; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && dist[j] < 0 && !linTodo[j]) { dist[j] = dist[i] + 1; cola.push(j); fuera[j] = 1; } } }
  const chaflan = (m) => { const cd = new Float32Array(N); for (let i = 0; i < N; i++) cd[i] = m[i] ? 1e9 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!cd[i]) continue; let v = cd[i]; if (x > 0) v = Math.min(v, cd[i - 1] + 1); if (y > 0) v = Math.min(v, cd[i - W] + 1); if (x > 0 && y > 0) v = Math.min(v, cd[i - W - 1] + 1.414); if (x < W - 1 && y > 0) v = Math.min(v, cd[i - W + 1] + 1.414); cd[i] = v; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!cd[i]) continue; let v = cd[i]; if (x < W - 1) v = Math.min(v, cd[i + 1] + 1); if (y < H - 1) v = Math.min(v, cd[i + W] + 1); if (x < W - 1 && y < H - 1) v = Math.min(v, cd[i + W + 1] + 1.414); if (x > 0 && y < H - 1) v = Math.min(v, cd[i + W - 1] + 1.414); cd[i] = v; } return cd; };
  const cdI = chaflan(ink);
  const inkGrueso = new Uint8Array(N);
  { const cola = []; const r = new Float32Array(N); for (let i = 0; i < N; i++) if (cdI[i] >= 9) { inkGrueso[i] = 1; r[i] = cdI[i] + 1; cola.push(i); }
    for (let h = 0; h < cola.length; h++) { const i = cola[h]; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && ink[j] && !inkGrueso[j] && r[i] > -4) { inkGrueso[j] = 1; r[j] = r[i] - 1; cola.push(j); } } }
  const gZ = dil(inkGrueso, 2); const inkFino = new Uint8Array(N); for (let i = 0; i < N; i++) inkFino[i] = ink0[i] && !gZ[i] ? 1 : 0;
  // extras: colores planos que la paleta automática toma por mezcla de borde (p. ej. las placas del caparazón)
  const extrasTodos = [...extras, ...(colorOscuro ? [colorOscuro] : []), ...(colorCuerpo ? [colorCuerpo] : [])];
  const PALbase = PAL0.filter((c) => !esCont(c) && c[0] >= 30);
  const PAL = [...PALbase, ...extrasTodos.filter((e) => (extrasFijos && extras.includes(e)) || !PALbase.some((c) => Math.sqrt(d2(c, e)) < 8))];
  const K = PAL.length;
  const K0 = PALbase.length; // los extras van al final (no se usan pegados al contorno)
  const pegadoCont = extras.length ? dil(cont, 5) : null;
  const fill = new Int16Array(N).fill(-2);
  const q = [];
  for (let i = 0; i < N; i++) {
    // haloCroma: el halo claro por fuera del contorno se borra si no es muy saturado (en Brote el halo es verde: se sube el límite)
    if (bg[i] || (fuera[i] && L[i][0] > 70 && Math.hypot(L[i][1], L[i][2]) < haloCroma)) { fill[i] = -1; q.push(i); continue; }
    if (linTodo[i]) continue;
    let b = 0, bd = 1e9;
    // Junto al contorno no se usan los colores extra (si no, el borde difuminado queda como una línea de otro verde)
    const lim = pegadoCont && pegadoCont[i] ? K0 : K;
    for (let j = 0; j < lim; j++) { const d = d2(L[i], PAL[j]); if (d < bd) { bd = d; b = j; } }
    fill[i] = b; q.push(i);
  }
  for (let h = 0; h < q.length; h++) { const i = q[h]; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && fill[j] === -2) { fill[j] = fill[i]; q.push(j); } }
  { const nu = new Int16Array(fill); const cnt = new Int32Array(K);
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (fill[i] < 0) continue; cnt.fill(0); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const l = fill[i + dy * W + dx]; if (l >= 0) cnt[l]++; } let m = fill[i], mv = 0; for (let j = 0; j < K; j++) if (cnt[j] > mv) { mv = cnt[j]; m = j; } nu[i] = m; }
    fill.set(nu); }
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const linZ = dil(linTodo, 1);
  const rgb = PAL.map(() => [[], [], []]);
  for (let i = 0; i < N; i++) { const l = fill[i]; if (l < 0 || linZ[i] || rgb[l][0].length > 30000) continue; for (let k = 0; k < 3; k++) rgb[l][k].push(src[i * 3 + k]); }
  const COL = rgb.map((c) => (c[0].length ? c.map(med) : [0, 0, 0]));
  // extrasFijos: los colores extra que pidió el personaje se pintan tal cual (si no, la mediana se ensucia con bordes grises)
  if (extrasFijos) for (let j = K0; j < K; j++) if (extras.some((e) => e === PAL[j])) COL[j] = labRgb(PAL[j]);
  const aF = new Array(K).fill(0);
  for (let i = 0; i < N; i++) if (fill[i] >= 0) aF[fill[i]]++;
  const orden = [...Array(K).keys()].filter((j) => aF[j] > 0).sort((a, b) => aF[b] - aF[a]);
  const pos = new Int16Array(K).fill(999); orden.forEach((j, n) => (pos[j] = n));
  let out = "";
  for (let n = 0; n < orden.length; n++) { const j = orden[n]; const m = Buffer.alloc(N, 255); for (let i = 0; i < N; i++) { const l = fill[i]; if (l >= 0 && pos[l] >= n) m[i] = 0; } const d = await traceMask(m, W, H, 30); if (d) out += '<path fill="' + hex(COL[j]) + '" fill-rule="evenodd" d="' + red(d) + '"/>'; }
  const cs = (m, cond) => { const a = [[], [], []]; for (let i = 0; i < N; i++) if (m[i] && cond(i) && a[0].length < 30000) for (let k = 0; k < 3; k++) a[k].push(src[i * 3 + k]); return hex(a.map(med)); };
  const cT = cs(ink0, () => true), cB = cs(cont, (i) => L[i][0] < 60);
  const inkM = dil(ink0, 1);
  const gruposP = new Map(), gruposT = new Map();
  // tintaGruesa: la parte gruesa de un trazo de tinta (la nariz de Tuerca unida a la boca) va como forma sólida, el resto como línea
  const gruesaTinta = tintaGruesa ? (() => { const core = new Uint8Array(N); for (let i = 0; i < N; i++) core[i] = cdI[i] >= tintaGruesa ? 1 : 0; const g = dil(core, tintaGruesa + 1); for (let i = 0; i < N; i++) g[i] = g[i] && inkM[i] ? 1 : 0; return g; })() : null;
  { const vis = new Uint8Array(N);
    for (let s = 0; s < N; s++) { if (!inkM[s] || vis[s]) continue; const comp = []; const pila = [s]; vis[s] = 1;
      while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && inkM[j] && !vis[j]) { vis[j] = 1; pila.push(j); } }
      if (comp.length < minPunto) continue;
      const m = new Uint8Array(N); for (const i of comp) m[i] = 1;
      let largo = 0; const sk = adelgazar(m, W, H); for (const i of comp) if (sk[i]) largo++;
      const grosorC = comp.length / Math.max(1, largo);
      const nucleo = comp.filter((i) => ink0[i]); const cc = hex([0, 1, 2].map((k) => med(nucleo.map((i) => src[i * 3 + k]))).map((v) => Math.round(v / 6) * 6));
      // tintaChicaForma: dibujos chicos de tinta (el carrito de la bolsa) se calcan como forma; con línea gruesa se vuelven una mancha
      let chico = false; if (tintaChicaForma) { let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const i of comp) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } chico = Math.max(x1 - x0, y1 - y0) < tintaChicaForma; }
      const G = largo < 2.6 * grosorC || chico ? gruposP : gruposT;
      if (G === gruposT && gruesaTinta) { const sol = comp.filter((i) => gruesaTinta[i]); if (sol.length > 80) { if (!gruposP.has(cc)) gruposP.set(cc, []); gruposP.get(cc).push(...sol); } }
      if (!G.has(cc)) G.set(cc, []); G.get(cc).push(...comp); } }
  for (const [cc, comp] of gruposP) { const m = Buffer.alloc(N, 255); for (const i of comp) m[i] = 0; const d = await traceMask(m, W, H, 10); if (d) out += '<path fill="' + cc + '" fill-rule="evenodd" d="' + red(d) + '"/>'; }
  if (lengua) { const zona = dil(ink0, 12); const m = Buffer.alloc(N, 255); let n = 0; for (let i = 0; i < N; i++) if (zona[i] && !bg[i] && esLengua(L[i])) { m[i] = 0; n++; } if (n > 15) { const d = await traceMask(m, W, H, 5); const col = (() => { const a = [[], [], []]; for (let i = 0; i < N; i++) if (m[i] === 0 && L[i][1] > 30) for (let k = 0; k < 3; k++) a[k].push(src[i * 3 + k]); return a[0].length ? hex(a.map(med)) : "#f08080"; })(); if (d) out += '<path fill="' + col + '" fill-rule="evenodd" d="' + red(d) + '"/>'; } }
  const podar = (sk, n) => { for (let k = 0; k < n; k++) { const quitar = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!sk[i]) continue; let v = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && sk[i + dy * W + dx]) v++; if (v <= 1) quitar.push(i); } for (const i of quitar) sk[i] = 0; } return sk; };
  // engrosar: cuánto se ensancha la máscara antes del esqueleto (más = línea más pareja si el contorno viene delgado)
  const lineas = async (m, color, poda = 5, ens = engrosar, porTono = null) => { const sk = podar(adelgazar(dil(m, ens), W, H), poda);
    // minTramo: quita pedacitos sueltos de línea (puntos de contorno que no son parte del dibujo)
    if (minTramo) { const vis = new Uint8Array(N); for (let s0 = 0; s0 < N; s0++) { if (!sk[s0] || vis[s0]) continue; const comp = []; const pila = [s0]; vis[s0] = 1; while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (sk[j] && !vis[j]) { vis[j] = 1; pila.push(j); } } } if (comp.length < minTramo) for (const i of comp) sk[i] = 0; } } let d = ""; // porTono: cada tramo toma el color del tono que más tiene a su alrededor (el esqueleto sigue siendo uno solo: la línea no se corta)
    if (porTono) { const tn = porTono.map((n) => TONOS_CONTORNO[n]); const dd = tn.map(() => ""); const px = tn.map(() => [[], [], []]);
      for (const c of cadenas(sk, W, H)) { if (c.length < 2) continue; const v = tn.map(() => 0);
        for (let k = 0; k < c.length; k += 2) { const [cx, cy] = c[k]; for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (!m[i]) continue; tn.forEach((t, j) => { if (t(L[i])) { v[j]++; if (px[j][0].length < 30000) for (let q = 0; q < 3; q++) px[j][q].push(src[i * 3 + q]); } }); } }
        const j = v.indexOf(Math.max(...v)); dd[j] += trazoD(rdp(suave(c), 0.8)); }
      dd.forEach((d, j) => { if (d) out += '<path d="' + d + '" fill="none" stroke="' + (px[j][0].length ? hex(px[j].map(med)) : color) + '" stroke-width="' + grosor + '" stroke-linecap="round" stroke-linejoin="round"/>'; });
      return; }
    for (const c of cadenas(sk, W, H)) { if (c.length < 2) continue; d += trazoD(rdp(suave(c), 0.8)); } if (d) out += '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + grosor + '" stroke-linecap="round" stroke-linejoin="round"/>'; };
  // tintaChicaForma también vale para el contorno: pedacitos chicos (partes cafés del carrito) se calcan como forma
  if (tintaChicaForma) { const vis = new Uint8Array(N); for (let s0 = 0; s0 < N; s0++) { if (!cont[s0] || vis[s0]) continue; const comp = []; const pila = [s0]; vis[s0] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0; while (pila.length) { const i = pila.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (cont[j] && !vis[j]) { vis[j] = 1; pila.push(j); } } } if (Math.max(x1 - x0, y1 - y0) < tintaChicaForma && comp.length >= 20) { const m = Buffer.alloc(N, 255); for (const i of comp) { m[i] = 0; cont[i] = 0; } const d = await traceMask(m, W, H, 5); if (d) out += '<path fill="' + cs(Uint8Array.from(m, (v) => (v ? 0 : 1)), () => true) + '" fill-rule="evenodd" d="' + red(d) + '"/>'; } } }
  if (colorPorTono) await lineas(cont, cB, 5, engrosar, colorPorTono);
  else if (tonos.length === 1) await lineas(cont, cB);
  else for (const t of tonos) { const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = cont[i] && t(L[i]) ? 1 : 0; await lineas(m, cs(m, (i) => L[i][0] < 60)); }
  if (detalle) await lineas(det, cs(det, () => true), 3);
  for (const [cc, comp] of gruposT) { const m = new Uint8Array(N); for (const i of comp) m[i] = 1; await lineas(m, cc, 2, 1); }
  const K2 = K;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${out}</svg>`;
  fs.writeFileSync(sal, svg);
  if (png) await sharp(Buffer.from(svg)).flatten({ background: "#fff" }).png().toFile(png);
  return { K: K2, bytes: svg.length };
}, { TONOS_CONTORNO });
if (require.main === module) {
  const [, , e, s, p] = process.argv;
  module.exports(e, s, { png: p }).then((r) => console.log(JSON.stringify(r)));
}
