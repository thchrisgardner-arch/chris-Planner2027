/**
 * Nuevas fuentes de ingreso (Mi negocio → /negocio/fuentes). Ver docs/negocio/PLAN-FUENTES-INGRESO.md.
 *  1. Perfil para emprender (sin IA) y cuánto debe dejarte cada hora.
 *  2. Ideas (IA): fichas con costo, tiempo, dificultad, crecimiento, mantenimiento y competencia; orden y favoritas.
 *  3. Plan de producto digital (IA): pasos con casilla, precio, venta, entrega y mantenimiento.
 *  4. Sistema de contenido (IA): plataformas, reutilizar piezas y cómo cada fuente alimenta a las otras.
 *  5. Tablero «Mis fuentes»: meta al mes por fuente, lo que anotas que entró y, si quieres, las ventas del negocio.
 * Se guarda en el dispositivo por negocio (`poku:negocio-emprender`); en el demo del negocio vive en memoria.
 */
import { useSyncExternalStore } from "react";

/* ───────── Tipos ───────── */

export type Riesgo = "bajo" | "medio" | "alto";
export type TipoIdea = "producto_digital" | "servicio" | "contenido" | "producto_fisico" | "otro";
/** 1 (poco) a 5 (mucho) */
export type Nivel = 1 | 2 | 3 | 4 | 5;

export interface PerfilEmprender {
  habilidades: string[];
  intereses: string;
  horasSemana: number;
  /** Plata para empezar (COP) */
  presupuesto: number;
  riesgo: Riesgo;
  /** Lo que quieres que te deje al mes (COP) */
  metaMes: number;
  plazoMeses: 3 | 6 | 12;
  actualizado: string;
}

export interface Idea {
  id: string;
  titulo: string;
  descripcion: string;
  tipo: TipoIdea;
  costoInicio: number;
  semanasLanzar: number;
  dificultad: Nivel;
  crecimiento: Nivel;
  /** Trabajo para mantenerla: 1 casi nada, 5 mucho */
  mantenimiento: Nivel;
  competencia: Nivel;
  /** Rango posible al mes cuando ya funciona (orientativo) */
  ingresoMin: number;
  ingresoMax: number;
  primerPaso: string;
}

export interface PasoPlan {
  titulo: string;
  semana: number;
  hecho: boolean;
}

export interface PlanProducto {
  id: string;
  ideaId: string | null;
  titulo: string;
  formato: string;
  pasos: PasoPlan[];
  precio: number;
  razonPrecio: string;
  venta: string[];
  entrega: string;
  mantenimiento: string;
  creado: string;
}

export interface PlanContenido {
  plataformas: { nombre: string; frecuencia: string; formato: string }[];
  reutilizar: string[];
  flujo: { de: string; a: string; como: string }[];
  primerMes: string[];
  creado: string;
}

export interface Fuente {
  id: string;
  nombre: string;
  metaMes: number;
  /** Suma las ventas del negocio (Vender) de cada mes */
  usaVentas: boolean;
  ideaId: string | null;
  /** Lo que la persona anota que entró */
  registros: { id: string; fecha: string; monto: number; nota: string }[];
  creado: string;
}

export interface EspacioEmprender {
  perfil: PerfilEmprender | null;
  ideas: Idea[];
  favoritas: string[];
  productos: PlanProducto[];
  contenido: PlanContenido | null;
  fuentes: Fuente[];
}

export interface DatosEmprender {
  version: 1;
  porNegocio: Record<string, EspacioEmprender>;
}

export const espacioVacio = (): EspacioEmprender => ({ perfil: null, ideas: [], favoritas: [], productos: [], contenido: null, fuentes: [] });

/* ───────── Almacén (localStorage; en el demo del negocio, en memoria) ───────── */

const CLAVE = "poku:negocio-emprender";
const enDemo = () => typeof window !== "undefined" && window.sessionStorage.getItem("poku:negocio-demo") === "1";
let cache: DatosEmprender | null = null;
const oyentes = new Set<() => void>();
const SERVIDOR: DatosEmprender = { version: 1, porNegocio: {} };

export function migrarEmprender(crudo: unknown): DatosEmprender {
  const c = (crudo ?? {}) as Partial<DatosEmprender>;
  const porNegocio: Record<string, EspacioEmprender> = {};
  for (const [id, e] of Object.entries(c.porNegocio ?? {})) porNegocio[id] = { ...espacioVacio(), ...(e as Partial<EspacioEmprender>) };
  return { version: 1, porNegocio };
}

function leer(): DatosEmprender {
  if (cache) return cache;
  if (typeof window === "undefined") return SERVIDOR;
  if (enDemo()) return (cache = { version: 1, porNegocio: {} });
  try {
    const raw = window.localStorage.getItem(CLAVE);
    cache = raw ? migrarEmprender(JSON.parse(raw)) : { version: 1, porNegocio: {} };
  } catch {
    cache = { version: 1, porNegocio: {} };
  }
  return cache;
}

function guardar(v: DatosEmprender) {
  cache = v;
  if (typeof window !== "undefined" && !enDemo()) {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(v));
    } catch {
      /* lleno: queda en memoria */
    }
  }
  oyentes.forEach((f) => f());
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

/** El demo cambia según la pestaña: al entrar o salir se vuelve a leer */
export function olvidarCacheEmprender() {
  cache = null;
}

export function useEmprender(negocioId: string | null | undefined): EspacioEmprender {
  const datos = useSyncExternalStore(suscribir, leer, () => SERVIDOR);
  return (negocioId && datos.porNegocio[negocioId]) || VACIO;
}
const VACIO = espacioVacio();

export function cambiarEmprender(negocioId: string, fn: (e: EspacioEmprender) => EspacioEmprender) {
  const d = leer();
  guardar({ ...d, porNegocio: { ...d.porNegocio, [negocioId]: fn(d.porNegocio[negocioId] ?? espacioVacio()) } });
}

export const nuevoId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ───────── Fase 1 · Perfil ───────── */

export const HABILIDADES_SUGERIDAS = [
  "Diseño",
  "Escribir",
  "Enseñar",
  "Programar",
  "Cocinar",
  "Fotografía",
  "Video",
  "Ventas",
  "Redes sociales",
  "Contabilidad",
  "Idiomas",
  "Manualidades",
];

export const RIESGOS: { id: Riesgo; nombre: string; idea: string }[] = [
  { id: "bajo", nombre: "Bajo", idea: "Prefiero arrancar con poca plata y crecer despacio." },
  { id: "medio", nombre: "Medio", idea: "Pongo algo de plata si la idea ya mostró señales." },
  { id: "alto", nombre: "Alto", idea: "Puedo arriesgar más por algo que crezca rápido." },
];

/** Horas al mes con N horas a la semana (52 semanas / 12 meses) */
export const horasMes = (horasSemana: number) => (horasSemana * 52) / 12;

/** Cuánto debe dejarte cada hora para llegar a la meta (redondeado a $1.000) */
export function valorHora(p: Pick<PerfilEmprender, "metaMes" | "horasSemana">): number | null {
  if (p.metaMes <= 0 || p.horasSemana <= 0) return null;
  return Math.round(p.metaMes / horasMes(p.horasSemana) / 1000) * 1000;
}

/** Lo que falta para que el perfil sirva a las ideas */
export function faltantesPerfil(p: Partial<PerfilEmprender> | null): string[] {
  const f: string[] = [];
  if (!p?.habilidades?.length) f.push("qué sabes hacer");
  if (!p?.horasSemana) f.push("horas a la semana");
  if (!p?.metaMes) f.push("meta al mes");
  return f;
}

/** El perfil en texto plano, para enviarlo a la IA (solo lo que la persona escribió) */
export function perfilParaIA(p: PerfilEmprender): Record<string, string | number> {
  return {
    "Qué sé hacer": p.habilidades.join(", "),
    ...(p.intereses.trim() ? { "Qué me gusta": p.intereses.trim() } : {}),
    "Horas a la semana": p.horasSemana,
    "Plata para empezar": p.presupuesto,
    "Riesgo que aguanto": p.riesgo,
    "Meta al mes": p.metaMes,
    "Plazo en meses": p.plazoMeses,
  };
}

/* ───────── Fase 2 · Ideas ───────── */

export type OrdenIdeas = "para-ti" | "rapida" | "barata" | "crece" | "facil";
export const ORDENES: { id: OrdenIdeas; nombre: string }[] = [
  { id: "para-ti", nombre: "Para ti" },
  { id: "rapida", nombre: "Más rápida" },
  { id: "barata", nombre: "Más barata" },
  { id: "crece", nombre: "Más crece" },
  { id: "facil", nombre: "Menos trabajo" },
];

export const NOMBRE_TIPO: Record<TipoIdea, string> = {
  producto_digital: "Producto digital",
  servicio: "Servicio",
  contenido: "Contenido",
  producto_fisico: "Producto físico",
  otro: "Otro",
};

/** Qué tan bien encaja con el perfil (más alto, mejor) */
export function puntaje(i: Idea, p: PerfilEmprender | null): number {
  let s = i.crecimiento * 2 - i.dificultad - i.mantenimiento - i.competencia * 0.5 - Math.min(6, i.semanasLanzar / 2);
  if (p) {
    if (i.costoInicio > p.presupuesto) s -= p.riesgo === "alto" ? 1 : p.riesgo === "medio" ? 3 : 5;
    if (p.riesgo === "bajo") s -= i.dificultad * 0.5;
    if (i.semanasLanzar > p.plazoMeses * 4) s -= 3;
  }
  return s;
}

export function ordenarIdeas(ideas: Idea[], orden: OrdenIdeas, p: PerfilEmprender | null): Idea[] {
  const cmp: Record<OrdenIdeas, (a: Idea, b: Idea) => number> = {
    "para-ti": (a, b) => puntaje(b, p) - puntaje(a, p),
    rapida: (a, b) => a.semanasLanzar - b.semanasLanzar || a.costoInicio - b.costoInicio,
    barata: (a, b) => a.costoInicio - b.costoInicio || a.semanasLanzar - b.semanasLanzar,
    crece: (a, b) => b.crecimiento - a.crecimiento || b.ingresoMax - a.ingresoMax,
    facil: (a, b) => a.mantenimiento - b.mantenimiento || a.dificultad - b.dificultad,
  };
  return [...ideas].sort(cmp[orden]);
}

const texto = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
const nivel = (v: unknown): Nivel => Math.min(5, Math.max(1, Math.round(typeof v === "number" ? v : 3))) as Nivel;
const TIPOS: TipoIdea[] = ["producto_digital", "servicio", "contenido", "producto_fisico", "otro"];

/** Limpia lo que devuelve la IA (por si un número viene raro) */
export function limpiarIdeas(crudo: unknown): Idea[] {
  const lista = (crudo as { ideas?: unknown[] } | null)?.ideas;
  if (!Array.isArray(lista)) return [];
  return lista
    .map((x): Idea | null => {
      const o = (x ?? {}) as Record<string, unknown>;
      const titulo = texto(o.titulo, 120);
      if (!titulo) return null;
      const min = numero(o.ingresoMin);
      return {
        id: nuevoId("i"),
        titulo,
        descripcion: texto(o.descripcion),
        tipo: TIPOS.includes(o.tipo as TipoIdea) ? (o.tipo as TipoIdea) : "otro",
        costoInicio: numero(o.costoInicio),
        semanasLanzar: Math.max(1, numero(o.semanasLanzar) || 1),
        dificultad: nivel(o.dificultad),
        crecimiento: nivel(o.crecimiento),
        mantenimiento: nivel(o.mantenimiento),
        competencia: nivel(o.competencia),
        ingresoMin: min,
        ingresoMax: Math.max(min, numero(o.ingresoMax)),
        primerPaso: texto(o.primerPaso, 300),
      };
    })
    .filter((x): x is Idea => !!x)
    .slice(0, 15);
}

/* ───────── Fase 3 · Producto ───────── */

export function limpiarProducto(crudo: unknown, ideaId: string | null, hoy: string): PlanProducto | null {
  const o = (crudo ?? {}) as Record<string, unknown>;
  const titulo = texto(o.titulo, 120);
  if (!titulo) return null;
  const pasos = Array.isArray(o.pasos)
    ? (o.pasos as Record<string, unknown>[])
        .map((p) => ({ titulo: texto(p?.titulo, 200), semana: Math.max(1, numero(p?.semana) || 1), hecho: false }))
        .filter((p) => p.titulo)
        .slice(0, 20)
    : [];
  const venta = Array.isArray(o.venta) ? (o.venta as unknown[]).map((v) => texto(v, 300)).filter(Boolean).slice(0, 8) : [];
  return {
    id: nuevoId("p"),
    ideaId,
    titulo,
    formato: texto(o.formato, 80),
    pasos: pasos.sort((a, b) => a.semana - b.semana),
    precio: numero(o.precio),
    razonPrecio: texto(o.razonPrecio),
    venta,
    entrega: texto(o.entrega),
    mantenimiento: texto(o.mantenimiento),
    creado: hoy,
  };
}

export function avancePlan(p: PlanProducto): { hechos: number; total: number; pct: number } {
  const hechos = p.pasos.filter((x) => x.hecho).length;
  return { hechos, total: p.pasos.length, pct: p.pasos.length ? Math.round((hechos / p.pasos.length) * 100) : 0 };
}

/** Cuántas ventas al mes hacen falta para la meta con ese precio */
export function ventasParaMeta(precio: number, metaMes: number): number | null {
  if (precio <= 0 || metaMes <= 0) return null;
  return Math.ceil(metaMes / precio);
}

/* ───────── Fase 4 · Contenido ───────── */

export const PLATAFORMAS = ["Instagram", "TikTok", "YouTube", "Threads", "Boletín por correo", "Blog", "Podcast", "LinkedIn", "WhatsApp"];

export function limpiarContenido(crudo: unknown, hoy: string): PlanContenido | null {
  const o = (crudo ?? {}) as Record<string, unknown>;
  const lista = <T>(v: unknown, f: (x: Record<string, unknown>) => T | null, n: number): T[] =>
    Array.isArray(v) ? (v as Record<string, unknown>[]).map((x) => f(x ?? {})).filter((x): x is T => x !== null).slice(0, n) : [];
  const frases = (v: unknown, n: number) => (Array.isArray(v) ? (v as unknown[]).map((x) => texto(x, 300)).filter(Boolean).slice(0, n) : []);
  const plataformas = lista(o.plataformas, (x) => (texto(x.nombre, 40) ? { nombre: texto(x.nombre, 40), frecuencia: texto(x.frecuencia, 80), formato: texto(x.formato, 160) } : null), 8);
  if (!plataformas.length) return null;
  return {
    plataformas,
    reutilizar: frases(o.reutilizar, 8),
    flujo: lista(o.flujo, (x) => (texto(x.de, 60) && texto(x.a, 60) ? { de: texto(x.de, 60), a: texto(x.a, 60), como: texto(x.como, 200) } : null), 10),
    primerMes: frases(o.primerMes, 8),
    creado: hoy,
  };
}

/* ───────── Fase 5 · Tablero ───────── */

export interface FilaTablero {
  fuente: Fuente;
  /** Lo que entró este mes */
  mes: number;
  pct: number;
  /** Lo que entró en cada uno de los últimos 3 meses (del más viejo al actual) */
  ultimos: number[];
  /** Este mes va por debajo del anterior y aún no llega a la meta */
  quieta: boolean;
}

export interface Tablero {
  filas: FilaTablero[];
  totalMes: number;
  metaTotal: number;
  pctTotal: number;
}

/** `ventasPorMes`: neto de las ventas del negocio por mes (AAAA-MM), para las fuentes que lo usan */
export function tablero(fuentes: Fuente[], meses: string[], ventasPorMes: Record<string, number>, metaPerfil: number): Tablero {
  const actual = meses[meses.length - 1];
  const delMes = (f: Fuente, m: string) => f.registros.filter((r) => r.fecha.startsWith(m)).reduce((s, r) => s + r.monto, 0) + (f.usaVentas ? (ventasPorMes[m] ?? 0) : 0);
  const filas = fuentes.map((f) => {
    const ultimos = meses.map((m) => delMes(f, m));
    const mes = ultimos[ultimos.length - 1];
    const antes = ultimos[ultimos.length - 2] ?? 0;
    return { fuente: f, mes, ultimos, pct: f.metaMes > 0 ? Math.min(999, Math.round((mes / f.metaMes) * 100)) : 0, quieta: mes < antes && mes < f.metaMes };
  });
  const totalMes = filas.reduce((s, x) => s + x.mes, 0);
  const metaTotal = metaPerfil > 0 ? metaPerfil : fuentes.reduce((s, f) => s + f.metaMes, 0);
  void actual;
  return { filas, totalMes, metaTotal, pctTotal: metaTotal > 0 ? Math.round((totalMes / metaTotal) * 100) : 0 };
}

/** Neto de ventas no anuladas por mes */
export function ventasNetasPorMes(ventas: { vendida_en: string; neto: number; anulada_en: string | null }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of ventas) {
    if (v.anulada_en) continue;
    const m = v.vendida_en.slice(0, 7);
    out[m] = (out[m] ?? 0) + v.neto;
  }
  return out;
}
