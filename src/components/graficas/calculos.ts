/**
 * Cálculos puros de las gráficas (sin React): escalas, marcas del eje, formatos es-CO y geometría.
 * Todo tolera vacíos, ceros, negativos y valores enormes sin romper el dibujo.
 */

/** Número usable: NaN, ±Infinity o no-número → 0 */
export const finito = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) ? n : 0);

/** Escala lineal de un dominio a un rango (si el dominio no tiene ancho, todo cae a la mitad) */
export function escalaLineal([d0, d1]: [number, number], [r0, r1]: [number, number]) {
  const a = finito(d0);
  const b = finito(d1);
  if (a === b) return () => (r0 + r1) / 2;
  return (v: number) => r0 + ((finito(v) - a) / (b - a)) * (r1 - r0);
}

/** Paso «bonito» (1, 2, 2,5 o 5 × 10ⁿ): el que deja unas `n` marcas y menos espacio vacío arriba */
function pasoBonito(lo: number, hi: number, n: number): number {
  const crudo = (hi - lo) / Math.max(1, n);
  const pot = 10 ** Math.floor(Math.log10(crudo));
  let mejor = 10 * pot;
  let puntaje = Number.POSITIVE_INFINITY;
  for (const f of [1, 2, 2.5, 5, 10]) {
    const paso = f * pot;
    const a = Math.floor(lo / paso) * paso;
    const b = Math.ceil(hi / paso) * paso;
    const cuantas = Math.round((b - a) / paso);
    const p = Math.abs(cuantas - n) + (b - a - (hi - lo)) / (hi - lo);
    if (p < puntaje) {
      puntaje = p;
      mejor = paso;
    }
  }
  return mejor;
}

/**
 * Marcas del eje entre min y max (incluye el 0 si hay negativos y positivos).
 * Devuelve también el dominio redondeado que las contiene.
 */
export function marcasEje(minimo: number, maximo: number, n = 4): { marcas: number[]; dominio: [number, number] } {
  let lo = Math.min(0, finito(minimo));
  let hi = Math.max(0, finito(maximo));
  if (lo === hi) hi = lo + 1;
  const paso = pasoBonito(lo, hi, n);
  lo = Math.floor(lo / paso) * paso;
  hi = Math.ceil(hi / paso) * paso;
  const marcas: number[] = [];
  for (let v = lo; v <= hi + paso / 2 && marcas.length < 50; v += paso) marcas.push(Math.round(v * 1e6) / 1e6);
  return { marcas, dominio: [lo, hi] };
}

/* ───────── Formatos es-CO ───────── */

const uno = (x: number) => x.toLocaleString("es-CO", { maximumFractionDigits: 1, minimumFractionDigits: 0 });

/** Ejes y tarjetas: «$1,2 M» · «$274,5 K» · «$8.500» · «−$40 K» (entra en PESOS) */
export function pesosCortos(valor: number): string {
  const n = Math.round(finito(valor));
  const abs = Math.abs(n);
  const signo = n < 0 ? "−" : "";
  if (abs >= 1e12) return `${signo}$${uno(abs / 1e12)} B`;
  if (abs >= 1e6) return `${signo}$${uno(abs / 1e6)} M`;
  if (abs >= 1e4) return `${signo}$${uno(abs / 1e3)} K`;
  return `${signo}$${abs.toLocaleString("es-CO")}`;
}

/** Tooltips y tablas: «$274.500» (entra en PESOS) */
export function pesosLargos(valor: number): string {
  const n = Math.round(finito(valor));
  return `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("es-CO")}`;
}

/** «12,5 %» */
export const porcentaje = (v: number, decimales = 0) => `${finito(v).toLocaleString("es-CO", { maximumFractionDigits: decimales })} %`;

/** Variación entre dos valores en % (null si antes era 0) */
export function variacion(actual: number, anterior: number): number | null {
  const a = finito(anterior);
  if (!a) return null;
  return ((finito(actual) - a) / Math.abs(a)) * 100;
}

/** «↗ +12 %» · «↘ −3 %» · «= 0 %» */
export function textoVariacion(pct: number | null): string | null {
  if (pct === null) return null;
  const r = Math.round(pct);
  if (r === 0) return "= 0 %";
  return `${r > 0 ? "↗ +" : "↘ −"}${Math.abs(r).toLocaleString("es-CO")} %`;
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

/** «2026-11-30» → «lun» (día de la semana, hora de Colombia) */
export function diaCorto(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00-05:00`);
  return Number.isNaN(d.getTime()) ? "" : DIAS[d.getUTCDay()];
}

/** «2026-11» o «2026-11-30» → «nov» */
export function mesCorto(iso: string): string {
  const m = Number(iso.slice(5, 7));
  return m >= 1 && m <= 12 ? MESES[m - 1] : "";
}

/* ───────── Geometría ───────── */

/** Segmentos de un medio círculo (de izquierda a derecha): ángulo central y cuántos van llenos */
export function segmentosMedidor(valor: number, maximo: number, n: number): { llenos: number; angulos: number[]; fraccion: number } {
  const total = Math.max(1, Math.round(n));
  const fraccion = finito(maximo) > 0 ? Math.min(1, Math.max(0, finito(valor) / finito(maximo))) : 0;
  const angulos = Array.from({ length: total }, (_, i) => 180 - (i + 0.5) * (180 / total));
  return { llenos: Math.round(fraccion * total), angulos, fraccion };
}

/** Puntos de una línea: si hay huecos (null), se cortan en tramos */
export function tramos(valores: (number | null)[]): { i: number; v: number }[][] {
  const salida: { i: number; v: number }[][] = [];
  let actual: { i: number; v: number }[] = [];
  valores.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) {
      if (actual.length) salida.push(actual);
      actual = [];
    } else actual.push({ i, v });
  });
  if (actual.length) salida.push(actual);
  return salida;
}

/** «M x y L x y …» de una lista de puntos (redondeado a 0,1 px para no inflar el SVG) */
export function caminoLinea(pts: { x: number; y: number }[]): string {
  return pts.map((p, i) => `${i ? "L" : "M"}${Math.round(p.x * 10) / 10} ${Math.round(p.y * 10) / 10}`).join(" ");
}

/** Rangos de índices donde la serie cae por debajo de cero (para la franja de «te faltaría») */
export function zonasNegativas(valores: number[]): [number, number][] {
  const zonas: [number, number][] = [];
  let ini = -1;
  valores.forEach((v, i) => {
    if (finito(v) < 0 && ini < 0) ini = i;
    if (finito(v) >= 0 && ini >= 0) {
      zonas.push([ini, i - 1]);
      ini = -1;
    }
  });
  if (ini >= 0) zonas.push([ini, valores.length - 1]);
  return zonas;
}

/** Reparte el ancho de una barra apilada entre partes (las de 0 no ocupan; los negativos cuentan como 0) */
export function partesApiladas(valores: number[]): { desde: number; ancho: number; pct: number }[] {
  const limpios = valores.map((v) => Math.max(0, finito(v)));
  const total = limpios.reduce((s, v) => s + v, 0);
  let acum = 0;
  return limpios.map((v) => {
    const pct = total ? v / total : 0;
    const r = { desde: acum, ancho: pct, pct: pct * 100 };
    acum += pct;
    return r;
  });
}

/** Ancho del margen del eje Y para que ninguna etiqueta se corte (11 px de letra ≈ 6,3 px por carácter) */
export function anchoEje(etiquetas: string[], minimo = 40): number {
  const largo = Math.max(0, ...etiquetas.map((e) => e.length));
  return Math.max(minimo, Math.ceil(largo * 6.3) + 14);
}
