/**
 * Detector de fugas y reto de 30 días (`lifeos:fugas`, versión 1). Fase 3 de docs/finanzas/plan-herramientas.md.
 * Busca en los gastos de los últimos 30 días:
 *  - Domicilios (Rappi, iFood, DiDi Food, Uber Eats, «domicilio»…).
 *  - Gastos hormiga: el mismo concepto, menos de $20.000 cada vez, 6 veces o más.
 *  - Comisiones del banco (comisión, cuota de manejo, 4x1000/GMF, intereses de mora).
 *  - Suscripciones que se pisan: dos o más de música, o dos o más de video, cobradas cada mes.
 * Cada fuga dice cuánto ahorrarías al mes y al año, qué tan fácil es y su impacto. El reto compara lo que
 * gastas en las fugas que decidiste recortar con lo que gastabas antes (la base). Funciones puras.
 */
import type { Transaction } from "../../types/db";
import { addDays, diffDays } from "../../utils/dates";
import { crearAlmacen } from "../almacenLocal";
import { cobrosRepetidos } from "./cobrosRepetidos";
import { normalizarConcepto } from "./conceptos";

export type TipoFuga = "domicilios" | "hormiga" | "comisiones" | "duplicadas";
export type Facilidad = "facil" | "media";
export type Impacto = "alto" | "medio" | "bajo";

/** Cómo reconocer los gastos de una fuga (sirve para medirla en cualquier rango de fechas) */
export interface CriterioFuga {
  tipo: TipoFuga;
  /** Conceptos normalizados (gastos hormiga y suscripciones) */
  claves?: string[];
}

export interface Fuga {
  id: string;
  tipo: TipoFuga;
  titulo: string;
  detalle: string;
  /** Lo que se fue en los últimos 30 días */
  mensual: number;
  veces: number;
  ahorroMes: number;
  ahorroAnio: number;
  facilidad: Facilidad;
  impacto: Impacto;
  criterio: CriterioFuga;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const RE_DOMICILIOS = /\b(rappi|ifood|didi ?food|uber ?eats|domicilios?|pedidos ?ya|merqueo|justo)\b/;
const RE_COMISIONES = /\b(comision(es)?|cuota de manejo|4 ?x ?1000|4 ?x ?mil|gmf|gravamen|intereses? de mora|interes moratorio|sobregiro)\b/;
const MUSICA = ["spotify", "apple music", "youtube music", "deezer", "tidal", "amazon music"];
const VIDEO = ["netflix", "disney", "prime video", "amazon prime", "hbo", "max", "star", "paramount", "apple tv", "crunchyroll", "vix", "mubi"];
const HORMIGA_MAX = 20_000;
const HORMIGA_VECES = 6;

const esDomicilio = (t: Transaction) => RE_DOMICILIOS.test(sinTildes(t.description));
const esComision = (t: Transaction) => RE_COMISIONES.test(sinTildes(t.description));
const palabra = (clave: string, n: string) => new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(clave);
const grupoDe = (clave: string): "musica" | "video" | null =>
  MUSICA.some((m) => palabra(clave, m)) ? "musica" : VIDEO.some((v) => palabra(clave, v)) ? "video" : null;

/** Gastos completados entre dos fechas (incluidas) */
function gastos(txs: Transaction[], desde: string, hasta: string) {
  return txs.filter((t) => t.type === "gasto" && t.status === "completado" && t.date >= desde && t.date <= hasta);
}

/** ¿Este gasto es parte de la fuga? */
export function esDeFuga(c: CriterioFuga, t: Transaction): boolean {
  if (c.tipo === "domicilios") return esDomicilio(t);
  if (c.tipo === "comisiones") return esComision(t);
  return !!c.claves?.includes(normalizarConcepto(t.description));
}

/** Total gastado en una fuga entre dos fechas */
export function totalFuga(c: CriterioFuga, txs: Transaction[], desde: string, hasta: string): number {
  return gastos(txs, desde, hasta).reduce((s, t) => (esDeFuga(c, t) ? s + t.amount : s), 0);
}

const impacto = (ahorroMes: number): Impacto => (ahorroMes >= 100_000 ? "alto" : ahorroMes >= 30_000 ? "medio" : "bajo");
const redondo = (n: number) => Math.round(n / 1000) * 1000;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function fuga(base: Omit<Fuga, "ahorroAnio" | "impacto">): Fuga {
  return { ...base, ahorroAnio: base.ahorroMes * 12, impacto: impacto(base.ahorroMes) };
}

export function detectarFugas(txs: Transaction[], hoy: string): Fuga[] {
  const desde = addDays(hoy, -29);
  const lista = gastos(txs, desde, hoy);
  const out: Fuga[] = [];

  const dom = lista.filter(esDomicilio);
  if (dom.length) {
    const total = dom.reduce((s, t) => s + t.amount, 0);
    out.push(
      fuga({
        id: "domicilios",
        tipo: "domicilios",
        titulo: "Domicilios",
        detalle: `${dom.length} ${dom.length === 1 ? "pedido" : "pedidos"} en 30 días. Si pides la mitad, ahorras la mitad.`,
        mensual: total,
        veces: dom.length,
        ahorroMes: redondo(total / 2),
        facilidad: "media",
        criterio: { tipo: "domicilios" },
      }),
    );
  }

  const com = lista.filter(esComision);
  if (com.length) {
    const total = com.reduce((s, t) => s + t.amount, 0);
    out.push(
      fuga({
        id: "comisiones",
        tipo: "comisiones",
        titulo: "Comisiones del banco",
        detalle: "Cuota de manejo, 4x1000, comisiones o intereses de mora. Pregunta por una cuenta sin cuota o marca una exenta del 4x1000.",
        mensual: total,
        veces: com.length,
        ahorroMes: redondo(total),
        facilidad: "media",
        criterio: { tipo: "comisiones" },
      }),
    );
  }

  // Gastos hormiga: mismo concepto, pequeño y frecuente (sin domicilios ni comisiones, que ya salen aparte)
  const porConcepto = new Map<string, Transaction[]>();
  for (const t of lista) {
    if (t.amount >= HORMIGA_MAX || esDomicilio(t) || esComision(t)) continue;
    const k = normalizarConcepto(t.description);
    if (k === "sin descripcion") continue;
    porConcepto.set(k, [...(porConcepto.get(k) ?? []), t]);
  }
  for (const [k, ts] of porConcepto) {
    if (ts.length < HORMIGA_VECES) continue;
    const total = ts.reduce((s, t) => s + t.amount, 0);
    out.push(
      fuga({
        id: `hormiga:${k}`,
        tipo: "hormiga",
        titulo: capital(k),
        detalle: `${ts.length} veces en 30 días, ${formatoCorto(Math.round(total / ts.length))} en promedio. Gasto hormiga: si lo haces la mitad de veces, ahorras la mitad.`,
        mensual: total,
        veces: ts.length,
        ahorroMes: redondo(total / 2),
        facilidad: "facil",
        criterio: { tipo: "hormiga", claves: [k] },
      }),
    );
  }

  // Suscripciones que se pisan: te quedas con la más cara y ahorras las demás
  const subs = cobrosRepetidos(txs, hoy);
  for (const g of ["musica", "video"] as const) {
    const del = subs.filter((s) => grupoDe(s.clave) === g);
    if (del.length < 2) continue;
    const total = del.reduce((s, x) => s + x.monto, 0);
    const max = Math.max(...del.map((x) => x.monto));
    out.push(
      fuga({
        id: `duplicadas:${g}`,
        tipo: "duplicadas",
        titulo: g === "musica" ? "Varias de música" : "Varias de video",
        detalle: `${del.map((x) => x.nombre).join(", ")}. Quédate con una y rota las demás cuando quieras ver algo.`,
        mensual: total,
        veces: del.length,
        ahorroMes: redondo(total - max),
        facilidad: "facil",
        criterio: { tipo: "duplicadas", claves: del.map((x) => x.clave) },
      }),
    );
  }

  return out.filter((f) => f.ahorroMes > 0).sort((a, b) => b.ahorroMes - a.ahorroMes);
}

/** «$8.500» sin depender de la configuración regional del navegador */
function formatoCorto(n: number) {
  return `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

/* ───────── Almacén y reto ───────── */

export type Decision = "recortar" | "necesario";

export interface RetoFugas {
  /** Día 1 (AAAA-MM-DD) */
  inicio: string;
  /** Fugas del reto con lo que se iba en 30 días antes de empezar */
  fugas: { id: string; titulo: string; base: number; criterio: CriterioFuga }[];
}

export interface DatosFugas {
  version: 1;
  decisiones: Record<string, Decision>;
  reto: RetoFugas | null;
  /** Retos terminados: inicio y ahorro */
  historial: { inicio: string; ahorro: number }[];
}

const criterioValido = (c: unknown): c is CriterioFuga => {
  const x = c as CriterioFuga;
  return !!x && ["domicilios", "hormiga", "comisiones", "duplicadas"].includes(x.tipo);
};

export const almacenFugas = crearAlmacen<DatosFugas>(
  "lifeos:fugas",
  () => ({ version: 1, decisiones: {}, reto: null, historial: [] }),
  (c) => {
    const decisiones: Record<string, Decision> = {};
    for (const [k, v] of Object.entries((c.decisiones as Record<string, unknown>) ?? {})) if (v === "recortar" || v === "necesario") decisiones[k] = v;
    const r = c.reto as RetoFugas | null | undefined;
    const reto = r && typeof r.inicio === "string" && Array.isArray(r.fugas) ? { inicio: r.inicio, fugas: r.fugas.filter((f) => f && typeof f.id === "string" && criterioValido(f.criterio)) } : null;
    const historial = Array.isArray(c.historial) ? (c.historial as DatosFugas["historial"]).filter((h) => h && typeof h.inicio === "string" && typeof h.ahorro === "number") : [];
    return { version: 1, decisiones, reto, historial };
  },
);

export const DIAS_RETO = 30;

export interface AvanceReto {
  /** Día del reto (1 a 30) */
  dia: number;
  terminado: boolean;
  /** Ahorro hasta hoy: lo que habrías gastado al ritmo de antes − lo que gastaste */
  ahorro: number;
  porFuga: { id: string; titulo: string; esperado: number; gastado: number; ahorro: number }[];
}

export function avanceReto(reto: RetoFugas, txs: Transaction[], hoy: string): AvanceReto {
  const dia = Math.min(DIAS_RETO, Math.max(1, diffDays(hoy, reto.inicio) + 1));
  const hasta = addDays(reto.inicio, dia - 1);
  const porFuga = reto.fugas.map((f) => {
    const esperado = Math.round((f.base * dia) / DIAS_RETO);
    const gastado = totalFuga(f.criterio, txs, reto.inicio, hasta);
    return { id: f.id, titulo: f.titulo, esperado, gastado, ahorro: esperado - gastado };
  });
  return { dia, terminado: diffDays(hoy, reto.inicio) + 1 >= DIAS_RETO, ahorro: porFuga.reduce((s, f) => s + f.ahorro, 0), porFuga };
}
