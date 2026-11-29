/**
 * «Escribe como hablas» del espacio Negocio (simplificación, punto 4).
 * Instancia propia: no importa nada de Personal (las reglas de montos son una copia adaptada de
 * src/lib/captura). Entiende ventas, fiados, abonos, gastos y pagos a proveedores:
 *   «vendí 25 mil por nequi» · «don carlos se llevó 180 mil fiado en 4 cuotas» ·
 *   «don carlos abonó 45 mil» · «pagué 300 mil al distribuidor».
 * Nunca guarda: devuelve una propuesta que la persona confirma (o completa en el formulario).
 * Montos en PESOS (enteros); la pantalla los pasa a centavos.
 */
import type { MedioPago } from "../tipos";

export type TipoNegocioCaptura = "venta" | "fiado" | "abono" | "gasto" | "pago_proveedor";
export type FrecuenciaFiado = "semanal" | "quincenal" | "mensual" | "libre";

export interface ContextoNegocio {
  clientes: { id: string; nombre: string }[];
  proveedores: { id: string; nombre: string }[];
}

export interface PropuestaNegocio {
  tipo: TipoNegocioCaptura | null;
  /** Pesos */
  monto: number | null;
  medio: MedioPago | null;
  /** Cliente conocido, o el nombre de uno nuevo («Don Carlos») */
  cliente: { id: string | null; nombre: string } | null;
  proveedor: { id: string | null; nombre: string } | null;
  cuotas: number | null;
  frecuencia: FrecuenciaFiado | null;
  /** Categoría de gasto (las mismas de la caja) */
  categoria: string | null;
  /** Lo que queda del texto: «arroz y aceite» */
  concepto: string | null;
  /** Hay tipo y monto (y, si toca, cliente o proveedor): se puede guardar sin formulario */
  completa: boolean;
}

export const NOMBRE_TIPO: Record<TipoNegocioCaptura, string> = {
  venta: "Venta",
  fiado: "Fiado",
  abono: "Abono",
  gasto: "Gasto",
  pago_proveedor: "Pago a proveedor",
};

/* ═════════ Texto ═════════ */

/** Minúsculas y sin tildes, misma longitud */
export function normalizar(s: string): string {
  return s
    .split("")
    .map((c) => (c.normalize("NFD")[0] ?? c).toLowerCase().slice(0, 1) || c)
    .join("");
}

/** Texto con partes «tapadas» a medida que se reconocen (para que el concepto sea lo que sobra) */
class Texto {
  readonly orig: string;
  readonly n: string;
  private tapado: boolean[];
  constructor(s: string) {
    this.orig = s;
    this.n = normalizar(s);
    this.tapado = new Array(s.length).fill(false);
  }
  vista() {
    let out = "";
    for (let i = 0; i < this.n.length; i++) out += this.tapado[i] ? " " : this.n[i];
    return out;
  }
  tapar(desde: number, hasta: number) {
    for (let i = desde; i < hasta && i < this.tapado.length; i++) this.tapado[i] = true;
  }
  buscar(re: RegExp): RegExpExecArray | null {
    re.lastIndex = 0;
    const m = re.exec(this.vista());
    if (m) this.tapar(m.index, m.index + m[0].length);
    return m;
  }
  /** Tapa todas las coincidencias (no solo la primera) */
  taparTodo(re: RegExp) {
    while (this.buscar(re));
  }
  resto() {
    let out = "";
    for (let i = 0; i < this.orig.length; i++) out += this.tapado[i] ? " " : this.orig[i];
    return out;
  }
}

/* ═════════ Montos («25 mil», «1,2 millones», «180k», «medio palo», «$25.000») ═════════ */

const NUM_PALABRA: Record<string, number> = {
  un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300,
  cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};
const PALABRAS_NUM = Object.keys(NUM_PALABRA).join("|");
const MULT: Record<string, number> = {
  mil: 1e3, k: 1e3, luca: 1e3, lucas: 1e3, barra: 1e3, barras: 1e3,
  millon: 1e6, millones: 1e6, mill: 1e6, m: 1e6, palo: 1e6, palos: 1e6,
};
const SUF = "millones|millon|mill|palos|palo|mil|lucas|luca|barras|barra|k|m";

/** "1.200.000" → 1200000 · "1,2" (con sufijo) → 1.2 · "25.000" → 25000 */
function numeroDe(raw: string, conSufijo: boolean): number {
  const partes = raw.split(/[.,]/);
  if (partes.length === 1) return Number(raw);
  const ultima = partes[partes.length - 1];
  if (partes.length === 2 && (ultima.length !== 3 || conSufijo)) return Number(`${partes[0]}.${ultima}`);
  if (ultima.length !== 3) return Number(`${partes.slice(0, -1).join("")}.${ultima}`);
  return Number(partes.join(""));
}

/** Lo que sigue a los millones: «1 millón 200» · «dos millones quinientos mil» · «millón y medio» */
function complementoMillones(v: string, desde: number): { extra: number; largo: number } {
  const resto = v.slice(desde);
  const medio = /^\s+y\s+medio\b/.exec(resto);
  if (medio) return { extra: 500_000, largo: medio[0].length };
  const m = new RegExp(`^\\s+(?:y\\s+)?(\\d{1,3}|${PALABRAS_NUM})(?:\\s+mil)?\\b(?!\\s*(?:${SUF}|cuotas?|pagos?|semanas?|meses|dias?))`).exec(resto);
  if (!m) return { extra: 0, largo: 0 };
  const n = /^\d/.test(m[1]) ? Number(m[1]) : NUM_PALABRA[m[1]];
  return { extra: n * 1000, largo: m[0].length };
}

/** El primer monto del texto (y lo tapa) */
function leerMontoTexto(t: Texto): number | null {
  const v = t.vista();
  const cands: { valor: number; desde: number; hasta: number }[] = [];
  const reNum = new RegExp(`(\\$\\s*)?\\b(\\d+(?:[.,]\\d+)*)(?:\\s*(${SUF})\\b)?(?:\\s+(?:de\\s+)?pesos\\b)?`, "g");
  let m: RegExpExecArray | null;
  while ((m = reNum.exec(v))) {
    const [todo, dolar, cifra, suf] = m;
    // «4 cuotas», «2 libras»: un número pequeño sin sufijo ni $ no es plata
    const despues = v.slice(m.index + todo.length);
    if (!dolar && !suf && /^\s*(cuotas?|pagos?|semanas?|quincenas?|meses|dias?|libras?|kilos?|kg|unidades|und|paquetes?)\b/.test(despues)) continue;
    let valor = numeroDe(cifra, !!suf) * (suf ? MULT[suf] : 1);
    let hasta = m.index + todo.length;
    const pesos = /pesos/.test(todo);
    if (!(dolar || suf || pesos || valor >= 1000)) continue;
    if (suf && MULT[suf] === 1e6) {
      const c = complementoMillones(v, hasta);
      valor += c.extra;
      hasta += c.largo;
    }
    cands.push({ valor: Math.round(valor), desde: m.index, hasta });
  }
  const rePal = new RegExp(`\\b(${PALABRAS_NUM})\\s+(millones|millon|palos|palo|mil|lucas|luca|barras|barra)\\b`, "g");
  while ((m = rePal.exec(v))) {
    const mult = MULT[m[2]];
    let valor = NUM_PALABRA[m[1]] * mult;
    let hasta = m.index + m[0].length;
    if (mult === 1e6) {
      const c = complementoMillones(v, hasta);
      valor += c.extra;
      hasta += c.largo;
    }
    cands.push({ valor: Math.round(valor), desde: m.index, hasta });
  }
  const reSolo = /\b(?:un\s+palo|una\s+luca|mil\s+pesos)\b/g;
  while ((m = reSolo.exec(v))) {
    if (cands.some((c) => m!.index >= c.desde && m!.index < c.hasta)) continue;
    cands.push({ valor: /palo/.test(m[0]) ? 1e6 : 1000, desde: m.index, hasta: m.index + m[0].length });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.desde - b.desde);
  t.tapar(cands[0].desde, cands[0].hasta);
  return cands[0].valor > 0 ? cands[0].valor : null;
}

/* ═════════ Medio de pago ═════════ */

const MEDIOS: [RegExp, MedioPago][] = [
  [/\b(?:por|con|en|a|al)?\s*(?:el\s+)?(?:bre\s*-?\s*b|breb|llave\s+bre\s*-?\s*b|llave)\b/, "breb"],
  [/\b(?:por|con|en|a|al)?\s*(?:el\s+)?nequi\b/, "nequi"],
  [/\b(?:por|con|en|a|al)?\s*(?:el\s+)?(?:datafono|tarjeta(?:\s+de\s+(?:credito|debito))?|debito|credito)\b/, "tarjeta"],
  [/\b(?:por|con|en)?\s*(?:el\s+)?(?:codigo\s+)?qr\b/, "qr"],
  [/\b(?:por|con|en)?\s*(?:el\s+)?link(?:\s+de\s+pago)?\b/, "link_pago"],
  [/\b(?:en|de)?\s*(?:efectivo|billete|cash|contado)\b/, "efectivo"],
  [/\b(?:por|con|en|a)?\s*(?:daviplata|transferencia|consignacion)\b/, "otro"],
];

/* ═════════ Intención ═════════ */

const RE_FIADO = /\b(?:fiad[oa]s?|fie|fiar|fiaron|a\s+credito|a\s+cuotas|quedo\s+debiendo|queda\s+debiendo|me\s+queda\s+debiendo|se\s+lo\s+deje|se\s+la\s+deje)\b/;
const RE_ABONO = /\b(?:abono|abonos|abonar|abonaron|me\s+abono|me\s+pago|me\s+pagaron|pago\s+(?:la|una|su)\s+cuota|trajo|me\s+trajo|me\s+dio|me\s+consigno)\b/;
const RE_ABONO_3P = /\b(?:abono|pago|cancelo)\b/; // «don carlos abonó / pagó»
const RE_PAGO_YO = /\b(?:pague|pagamos|le\s+pague|les\s+pague|cancele|consigne|transferi|le\s+gire)\b/;
const RE_GASTO = /\b(?:gaste|gastamos|gasto|gastos|compre|compramos|se\s+fue|salio|salieron|invertimos?)\b/;
const RE_VENTA = /\b(?:vendi|vendio|vendimos|vendieron|venta|ventas|me\s+compraron|me\s+compro|cobre|cobramos|entraron|entro|hice)\b/;
const RE_PROVEEDOR = /\b(?:al|a\s+la|a\s+los|del|de\s+la)?\s*(?:distribuidor(?:a|es)?|proveedor(?:a|es)?|mayorista|surtidor)\b/;

const CATEGORIAS: [RegExp, string][] = [
  [/\barriendo\b/, "Arriendo"],
  [/\b(?:luz|agua|gas|internet|energia|recibo|recibos|servicios|celular|plan)\b/, "Servicios"],
  [/\b(?:taxi|bus|transporte|gasolina|domicilio|domicilios|flete|moto|uber|didi)\b/, "Transporte"],
  [/\b(?:nomina|sueldo|salario|quincena\s+de|pago\s+a\s+(?:la|el)\s+(?:muchach[oa]|empleado|empleada|ayudante))\b/, "Nómina"],
  [/\b(?:publicidad|volantes|anuncio|pauta|instagram|facebook)\b/, "Publicidad"],
  [/\b(?:bolsas|empaques|insumos|materiales|material|aseo|mercancia|surtido)\b/, "Materiales"],
  [/\b(?:impuesto|impuestos|dian|ica|predial)\b/, "Impuestos"],
];

const CONECTORES = new Set(["de", "del", "en", "con", "para", "por", "el", "la", "los", "las", "a", "al", "y", "e", "un", "una", "unos", "unas", "mi", "mis", "que", "o", "lo", "le", "les", "me", "se", "hoy", "ayer", "ya", "pesos", "plata"]);

const capital = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const titulo = (s: string) => s.split(/\s+/).map(capital).join(" ");

/** «don carlos» → «Don Carlos» */
const TRATAMIENTOS = "don|dona|senora|senor|sra|sr|seno|la\\s+sena|el\\s+profe|la\\s+profe|profe|tia|tio|mama|vecin[oa]|compadre|comadre";

/** Busca un nombre conocido (el más largo primero) o uno nuevo con tratamiento («doña Ana») */
function buscarPersona<T extends { id: string; nombre: string }>(t: Texto, lista: T[], permitirNuevo: boolean): { id: string | null; nombre: string } | null {
  const v = t.vista();
  const porLargo = [...lista].sort((a, b) => b.nombre.length - a.nombre.length);
  for (const p of porLargo) {
    const n = normalizar(p.nombre).trim();
    if (n.length < 3) continue;
    const i = v.search(new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`));
    if (i >= 0) {
      t.tapar(i, i + n.length);
      return { id: p.id, nombre: p.nombre };
    }
  }
  // Solo el primer nombre de alguien conocido («carlos» para «Don Carlos»)
  for (const p of porLargo) {
    const partes = normalizar(p.nombre).split(/\s+/).filter((x) => x.length >= 4 && !new RegExp(`^(?:${TRATAMIENTOS})$`).test(x));
    for (const parte of partes) {
      const i = v.search(new RegExp(`\\b${parte}\\b`));
      if (i >= 0) {
        // Tapa también el tratamiento que lo acompañe
        const antes = new RegExp(`\\b(?:${TRATAMIENTOS})\\s+$`).exec(v.slice(0, i));
        t.tapar(antes ? antes.index : i, i + parte.length);
        return { id: p.id, nombre: p.nombre };
      }
    }
  }
  if (!permitirNuevo) return null;
  const m = t.buscar(new RegExp(`\\b(${TRATAMIENTOS})\\s+([a-zn]{2,})(?:\\s+([a-zn]{3,}))?\\b`));
  if (m) {
    const inicio = m.index + m[0].indexOf(m[1]);
    const orig = t.orig.slice(inicio, m.index + m[0].length);
    // Un segundo nombre solo si no es una palabra de la frase («don carlos abono»)
    const palabras = orig.split(/\s+/);
    const segunda = palabras.length > 2 ? normalizar(palabras[palabras.length - 1]) : "";
    const esVerbo = segunda && /^(?:se|le|me|abono|pago|fiado|llevo|debe|compro|trajo|dio|ya|hoy|ayer|en|con|por|de|del)$/.test(segunda);
    return { id: null, nombre: titulo(esVerbo ? palabras.slice(0, -1).join(" ") : orig) };
  }
  return null;
}

function buscarCuotas(t: Texto): { cuotas: number | null; frecuencia: FrecuenciaFiado | null } {
  let cuotas: number | null = null;
  let frecuencia: FrecuenciaFiado | null = null;
  const c = t.buscar(new RegExp(`\\b(?:en|a)?\\s*(\\d{1,2}|${PALABRAS_NUM})\\s+(?:cuotas?|pagos|partes|contados)\\b`));
  if (c) cuotas = /^\d/.test(c[1]) ? Number(c[1]) : (NUM_PALABRA[c[1]] ?? null);
  if (t.buscar(/\b(?:semanal(?:es)?|cada\s+semana|por\s+semana|los\s+sabados|los\s+viernes)\b/)) frecuencia = "semanal";
  else if (t.buscar(/\b(?:quincenal(?:es)?|cada\s+quince(?:\s+dias)?|cada\s+quincena|por\s+quincena)\b/)) frecuencia = "quincenal";
  else if (t.buscar(/\b(?:mensual(?:es)?|cada\s+mes|por\s+mes)\b/)) frecuencia = "mensual";
  if (t.buscar(/\b(?:cuando\s+pueda|sin\s+fecha|cuando\s+tenga)\b/)) frecuencia = "libre";
  if (cuotas && !frecuencia) frecuencia = "semanal";
  if (cuotas !== null && (cuotas < 1 || cuotas > 52)) cuotas = null;
  return { cuotas, frecuencia };
}

function limpiarConcepto(resto: string): string | null {
  const palabras = resto
    .replace(/[,.;:!¡?¿$()]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  // Quita conectores de los extremos
  while (palabras.length && CONECTORES.has(normalizar(palabras[0]))) palabras.shift();
  while (palabras.length && CONECTORES.has(normalizar(palabras[palabras.length - 1]))) palabras.pop();
  const s = palabras.join(" ").trim();
  return s.length >= 2 ? capital(s) : null;
}

/** Interpreta una frase del negocio. Nunca lanza: lo que no entiende queda en null. */
export function interpretarNegocio(texto: string, ctx: ContextoNegocio): PropuestaNegocio {
  const t = new Texto(texto.trim());
  const v0 = t.vista();

  // 1) Qué es (el orden importa: «vendí fiado» es fiado; «me pagó» es abono; «pagué al distribuidor», proveedor)
  let tipo: TipoNegocioCaptura | null = null;
  const nombraProveedor = RE_PROVEEDOR.test(v0) || ctx.proveedores.some((p) => normalizar(p.nombre).length >= 3 && v0.includes(normalizar(p.nombre)));
  if (RE_FIADO.test(v0) || /\bse\s+llevo\b/.test(v0)) tipo = "fiado";
  else if (RE_ABONO.test(v0)) tipo = "abono";
  else if (RE_PAGO_YO.test(v0)) tipo = nombraProveedor ? "pago_proveedor" : "gasto";
  else if (RE_ABONO_3P.test(v0) && !RE_VENTA.test(v0)) tipo = nombraProveedor ? "pago_proveedor" : "abono";
  else if (RE_GASTO.test(v0)) tipo = nombraProveedor ? "pago_proveedor" : "gasto";
  else if (RE_VENTA.test(v0)) tipo = "venta";

  // 2) Cuánto y cómo
  const fiado = tipo === "fiado";
  const { cuotas, frecuencia } = fiado ? buscarCuotas(t) : { cuotas: null, frecuencia: null };
  const monto = leerMontoTexto(t);
  let medio: MedioPago | null = null;
  for (const [re, id] of MEDIOS) {
    if (t.buscar(re)) {
      medio = id;
      break;
    }
  }

  // 3) A quién
  const cliente = tipo === "fiado" || tipo === "abono" || tipo === "venta" ? buscarPersona(t, ctx.clientes, tipo !== "venta") : null;
  let proveedor: PropuestaNegocio["proveedor"] = null;
  if (tipo === "pago_proveedor") {
    proveedor = buscarPersona(t, ctx.proveedores, false);
    if (!proveedor) {
      const m = t.buscar(RE_PROVEEDOR);
      // «al distribuidor»: si hay un solo proveedor con esa palabra, es ese
      const palabra = m ? normalizar(m[0]).replace(/^(?:al|a la|a los|del|de la)\s+/, "").trim().slice(0, 8) : "";
      const candidatos = ctx.proveedores.filter((p) => palabra && normalizar(p.nombre).includes(palabra));
      proveedor = candidatos.length === 1 ? { id: candidatos[0].id, nombre: candidatos[0].nombre } : ctx.proveedores.length === 1 ? { id: ctx.proveedores[0].id, nombre: ctx.proveedores[0].nombre } : null;
    }
  }
  let categoria: string | null = null;
  if (tipo === "gasto") {
    categoria = CATEGORIAS.find(([re]) => re.test(v0))?.[1] ?? "Otros gastos";
  }

  // 4) El resto es el concepto (sin los verbos que ya se entendieron)
  t.taparTodo(/\b(?:vendi|vendio|vendimos|vendieron|me\s+compraron|me\s+compro|cobre|cobramos|entraron|entro|hice\s+una\s+venta\s+de|hice)\b/);
  t.taparTodo(/\b(?:se\s+llevo|fiad[oa]s?|fie|fiar|fiaron|a\s+credito|quedo\s+debiendo|queda\s+debiendo|me\s+queda\s+debiendo)\b/);
  t.taparTodo(/\b(?:me\s+abono|abono|abonos|abonar|abonaron|me\s+pago|me\s+pagaron|pago|me\s+trajo|trajo|me\s+dio)\b/);
  t.taparTodo(/\b(?:le\s+pague|les\s+pague|pague|pagamos|cancele|gaste|gastamos|compre|compramos|gasto|gastos|se\s+fue|salio)\b/);
  t.taparTodo(/\b(?:una\s+venta|venta|ventas)\b/);
  const concepto = limpiarConcepto(t.resto());

  const completa =
    !!tipo &&
    !!monto &&
    (tipo === "venta" || tipo === "gasto" || (tipo === "pago_proveedor" ? !!proveedor : !!cliente));

  return { tipo, monto, medio, cliente, proveedor, cuotas, frecuencia, categoria, concepto, completa };
}

/** «Venta · $25.000 · Nequi» */
export function resumenPropuesta(p: PropuestaNegocio, nombreMedio: (m: MedioPago) => string): string {
  if (!p.tipo) return "No entendí del todo";
  const plata = p.monto ? `$${p.monto.toLocaleString("es-CO")}` : "sin valor";
  const partes: string[] = [NOMBRE_TIPO[p.tipo]];
  if (p.cliente) partes.push(p.cliente.nombre + (p.cliente.id ? "" : " (nuevo)"));
  if (p.proveedor) partes.push(p.proveedor.nombre);
  if (p.tipo === "gasto" && p.categoria) partes.push(p.categoria);
  partes.push(plata);
  if (p.tipo === "fiado") partes.push(p.frecuencia === "libre" ? "cuando pueda" : p.cuotas ? `${p.cuotas} ${p.cuotas === 1 ? "cuota" : "cuotas"} ${p.frecuencia === "quincenal" ? "quincenales" : p.frecuencia === "mensual" ? "mensuales" : "semanales"}` : "un solo pago");
  if (p.medio && p.tipo !== "fiado") partes.push(nombreMedio(p.medio));
  return partes.join(" · ");
}
