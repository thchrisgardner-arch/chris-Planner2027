/**
 * Plan para salir de deudas (`lifeos:plan-deudas`, versión 1). Compara tres estrategias con el dinero que la
 * persona puede poner cada mes (todas las cuotas mínimas + un extra) y simula mes a mes hasta que todo queda en 0:
 *  - Bola de nieve: el sobrante va a la deuda de menor saldo.
 *  - Avalancha: el sobrante va a la deuda de mayor interés.
 *  - Híbrida: primero las que se cierran en 3 meses o menos (de menor a mayor saldo), luego por interés.
 * Las deudas en mora van primero en las tres. Cuando una deuda se cierra, su cuota pasa a la siguiente.
 * Todo se calcula en el dispositivo y es aproximado (el banco cobra a su manera). Solo local + respaldo.
 * Ver docs/finanzas/plan-deudas.md.
 */
import type { Debt } from "../../types/db";
import { addMonths, monthKey } from "../../utils/dates";
import { crearAlmacen } from "../almacenLocal";

export type Estrategia = "bola" | "avalancha" | "hibrida";
export type TipoTasa = "mensual" | "anual";

export const ESTRATEGIAS: { id: Estrategia; nombre: string; idea: string }[] = [
  { id: "bola", nombre: "Bola de nieve", idea: "La más pequeña primero" },
  { id: "avalancha", nombre: "Avalancha", idea: "La de mayor interés primero" },
  { id: "hibrida", nombre: "Híbrida", idea: "Las que cierras rápido, luego por interés" },
];
export const NOMBRE_ESTRATEGIA: Record<Estrategia, string> = { bola: "Bola de nieve", avalancha: "Avalancha", hibrida: "Híbrida" };

/* ───────── Almacén ───────── */

export interface DatosPlanDeudas {
  version: 1;
  /** «Usar este plan» ya se tocó */
  activo: boolean;
  estrategia: Estrategia;
  /** Pesos extra al mes, además de las cuotas */
  extra: number;
  /** Cómo leer la tasa de cada deuda (si la persona lo cambió); si no, se adivina con tipoTasaSugerido */
  tipos: Record<string, TipoTasa>;
  /** Fecha (AAAA-MM-DD) en que se activó */
  creado: string | null;
}

export const almacenPlanDeudas = crearAlmacen<DatosPlanDeudas>(
  "lifeos:plan-deudas",
  () => ({ version: 1, activo: false, estrategia: "avalancha", extra: 0, tipos: {}, creado: null }),
  (c) => {
    const tipos: Record<string, TipoTasa> = {};
    for (const [k, v] of Object.entries((c.tipos as Record<string, unknown>) ?? {})) if (v === "mensual" || v === "anual") tipos[k] = v;
    const est = c.estrategia;
    return {
      version: 1,
      activo: !!c.activo,
      estrategia: est === "bola" || est === "hibrida" ? est : "avalancha",
      extra: typeof c.extra === "number" && c.extra > 0 ? Math.round(c.extra) : 0,
      tipos,
      creado: typeof c.creado === "string" ? c.creado : null,
    };
  },
);

/* ───────── Tasas ───────── */

/** Hasta 5 % se lee como mensual (lo usual en tarjetas y créditos en Colombia); más, como efectiva anual. */
export function tipoTasaSugerido(tasa: number | null): TipoTasa {
  return tasa != null && tasa > 5 ? "anual" : "mensual";
}

/** Tasa mensual en fracción (1,6 % mensual → 0,016; 24 % E.A. → 0,0181) */
export function tasaMensual(tasa: number | null, tipo: TipoTasa): number {
  if (tasa == null || tasa <= 0) return 0;
  return tipo === "anual" ? Math.pow(1 + tasa / 100, 1 / 12) - 1 : tasa / 100;
}

/* ───────── Simulación ───────── */

export interface DeudaPlan {
  id: string;
  nombre: string;
  saldo: number;
  /** Cuota mínima al mes (0 si no se anotó) */
  cuota: number;
  /** Tasa mensual en fracción */
  tasa: number;
  /** Tasa como la anotó la persona (para mostrarla) */
  tasaOriginal: number | null;
  tipoTasa: TipoTasa;
  enMora: boolean;
}

/** Deudas activas con saldo, listas para simular */
export function deudasParaPlan(debts: Debt[], tipos: Record<string, TipoTasa> = {}): DeudaPlan[] {
  return debts
    .filter((d) => d.status !== "pagada" && d.pending_amount > 0)
    .map((d) => {
      const tipoTasa = tipos[d.id] ?? tipoTasaSugerido(d.interest_rate);
      return {
        id: d.id,
        nombre: d.creditor,
        saldo: d.pending_amount,
        cuota: Math.max(0, d.installment_amount ?? 0),
        tasa: tasaMensual(d.interest_rate, tipoTasa),
        tasaOriginal: d.interest_rate,
        tipoTasa,
        enMora: d.overdue_amount > 0,
      };
    });
}

export interface ResultadoPlan {
  estrategia: Estrategia;
  /** Meses hasta que todo queda en 0 (0 si no hay deudas) */
  meses: number;
  interesesTotales: number;
  /** Mes (1 = este mes) en que se cierra cada deuda */
  cierres: Record<string, number>;
  /** Ids en el orden en que se cierran */
  orden: string[];
  /** Saldo total al final de cada mes */
  saldos: number[];
  /** Cuánto pagarle a cada deuda este mes */
  pagosEsteMes: Record<string, number>;
  /** Con este dinero las deudas no bajan (o tardarían más de 30 años) */
  nunca: boolean;
}

const MAX_MESES = 360;
/** Una deuda «se cierra rápido» (híbrida) si se paga en este número de meses o menos */
const MESES_RAPIDA = 3;

function prioridad(activas: { d: DeudaPlan; saldo: number }[], estrategia: Estrategia, sobrante: number): { d: DeudaPlan; saldo: number }[] {
  const porSaldo = (a: { saldo: number }, b: { saldo: number }) => a.saldo - b.saldo;
  const porTasa = (a: { d: DeudaPlan; saldo: number }, b: { d: DeudaPlan; saldo: number }) => b.d.tasa - a.d.tasa || a.saldo - b.saldo;
  const mora = activas.filter((x) => x.d.enMora).sort(porSaldo);
  const resto = activas.filter((x) => !x.d.enMora);
  if (estrategia === "bola") return [...mora, ...resto.sort(porSaldo)];
  if (estrategia === "avalancha") return [...mora, ...resto.sort(porTasa)];
  const rapida = (x: { d: DeudaPlan; saldo: number }) => x.saldo <= (x.d.cuota + sobrante) * MESES_RAPIDA;
  return [...mora, ...resto.filter(rapida).sort(porSaldo), ...resto.filter((x) => !rapida(x)).sort(porTasa)];
}

export function simular(deudas: DeudaPlan[], extra: number, estrategia: Estrategia): ResultadoPlan {
  const estado = deudas.map((d) => ({ d, saldo: d.saldo }));
  // Lo que se paga cada mes no cambia: las cuotas de las deudas que se cierran pasan a las demás
  const presupuesto = deudas.reduce((s, d) => s + d.cuota, 0) + Math.max(0, extra);
  const cierres: Record<string, number> = {};
  const saldos: number[] = [];
  const pagosEsteMes: Record<string, number> = {};
  let intereses = 0;
  let mes = 0;
  const vacio = { estrategia, meses: 0, interesesTotales: 0, cierres, orden: [], saldos, pagosEsteMes, nunca: false };
  if (!deudas.length) return vacio;

  while (estado.some((x) => x.saldo > 0.5)) {
    mes++;
    if (mes > MAX_MESES) return { ...vacio, meses: MAX_MESES, interesesTotales: Math.round(intereses), saldos, nunca: true };
    const activas = estado.filter((x) => x.saldo > 0.5);
    const antes = activas.reduce((s, x) => s + x.saldo, 0);
    for (const x of activas) {
      const i = x.saldo * x.d.tasa;
      x.saldo += i;
      intereses += i;
    }
    let disponible = presupuesto;
    const pagar = (x: { d: DeudaPlan; saldo: number }, monto: number) => {
      const p = Math.min(monto, x.saldo, disponible);
      if (p <= 0) return;
      x.saldo -= p;
      disponible -= p;
      if (mes === 1) pagosEsteMes[x.d.id] = (pagosEsteMes[x.d.id] ?? 0) + p;
    };
    // 1) la cuota mínima de cada una
    for (const x of activas) pagar(x, x.d.cuota);
    // 2) el sobrante, por orden de la estrategia
    for (const x of prioridad(activas, estrategia, disponible)) pagar(x, disponible);
    for (const x of activas) if (x.saldo <= 0.5 && cierres[x.d.id] === undefined) {
      x.saldo = 0;
      cierres[x.d.id] = mes;
    }
    const despues = estado.reduce((s, x) => s + x.saldo, 0);
    saldos.push(Math.round(despues));
    // Si el saldo total no baja en el primer año, no se va a cerrar nunca
    if (mes <= 12 && despues >= antes - 1 && despues > 0) return { ...vacio, meses: MAX_MESES, interesesTotales: Math.round(intereses), saldos, nunca: true };
  }
  const orden = Object.keys(cierres).sort((a, b) => cierres[a] - cierres[b] || deudas.findIndex((d) => d.id === a) - deudas.findIndex((d) => d.id === b));
  for (const k of Object.keys(pagosEsteMes)) pagosEsteMes[k] = Math.round(pagosEsteMes[k]);
  return { estrategia, meses: mes, interesesTotales: Math.round(intereses), cierres, orden, saldos, pagosEsteMes, nunca: false };
}

export function simularTodas(deudas: DeudaPlan[], extra: number): Record<Estrategia, ResultadoPlan> {
  return { bola: simular(deudas, extra, "bola"), avalancha: simular(deudas, extra, "avalancha"), hibrida: simular(deudas, extra, "hibrida") };
}

/* ───────── Recomendación ───────── */

export interface Recomendacion {
  estrategia: Estrategia;
  razon: string;
}

/** Diferencia en intereses que se considera «casi lo mismo»: 2 % (mínimo $50.000), nunca más de $150.000 */
const casiIgual = (a: number, b: number) => Math.abs(a - b) <= Math.min(150_000, Math.max(50_000, Math.max(a, b) * 0.02));

export function recomendar(r: Record<Estrategia, ResultadoPlan>, deudas: DeudaPlan[], fmt: (n: number) => string): Recomendacion {
  const nombre = (id: string | undefined) => deudas.find((d) => d.id === id)?.nombre ?? "";
  const primera = (e: Estrategia) => r[e].orden[0];
  const mesPrimera = (e: Estrategia) => r[e].cierres[primera(e)] ?? 0;
  const a = r.avalancha;
  if (a.nunca) return { estrategia: "avalancha", razon: "Primero hay que subir lo que pagas al mes: así las deudas no bajan." };
  // Bola de nieve cuesta casi lo mismo y da una victoria antes: motiva
  if (casiIgual(r.bola.interesesTotales, a.interesesTotales) && mesPrimera("bola") < mesPrimera("avalancha"))
    return { estrategia: "bola", razon: `Cuesta casi lo mismo y cierras ${nombre(primera("bola"))} en ${mesPrimera("bola")} ${mesPrimera("bola") === 1 ? "mes" : "meses"}.` };
  if (casiIgual(r.hibrida.interesesTotales, a.interesesTotales) && mesPrimera("hibrida") < mesPrimera("avalancha"))
    return { estrategia: "hibrida", razon: `Cuesta casi lo mismo y cierras ${nombre(primera("hibrida"))} en ${mesPrimera("hibrida")} ${mesPrimera("hibrida") === 1 ? "mes" : "meses"}.` };
  const ahorro = r.bola.interesesTotales - a.interesesTotales;
  if (ahorro > 0) return { estrategia: "avalancha", razon: `Te ahorra ${fmt(ahorro)} en intereses frente a bola de nieve.` };
  return { estrategia: "avalancha", razon: "Es la que menos intereses te cobra." };
}

/* ───────── Fechas ───────── */

/** Mes (AAAA-MM) en que se cierra algo que se paga en el mes n (1 = este mes) */
export function mesDeCierre(n: number, hoy: string): string {
  return addMonths(monthKey(hoy), Math.max(0, n - 1));
}
