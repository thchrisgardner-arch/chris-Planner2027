/**
 * Cuentas en dólares o euros.
 *
 * Regla de oro: `transaction.amount` SIEMPRE está en pesos (COP). Así todo lo demás (totales del mes, gráficas,
 * presupuestos, fugas, informes) sigue igual. Un movimiento de una cuenta en otra moneda guarda además lo que
 * realmente pasó en esa moneda: `original_amount` + `original_currency`. Los pesos se calculan con la tasa del
 * momento en que se anota.
 *
 * El saldo de una cuenta en dólares se lleva en dólares (saldo inicial en su moneda + sus movimientos en su
 * moneda). Para sumarlo con el resto se pasa a pesos con la tasa de hoy, la que escribe la persona
 * (lib/monedas → `lifeos:monedas`, la misma de la wishlist). Nada se consulta afuera.
 */
import { almacenMonedas, type Moneda } from "@/lib/monedas";
import type { Account, Transaction } from "@/types/db";
import { formatAmountInput, formatCOP, parseCOP } from "@/utils/money";

export type Tasas = Partial<Record<Moneda, number>>;

export const monedaCuenta = (a: Pick<Account, "currency"> | null | undefined): Moneda => (a?.currency === "USD" || a?.currency === "EUR" ? a.currency : "COP");

export const SIMBOLO: Record<Moneda, string> = { COP: "$", USD: "US$", EUR: "€" };

/** Tasas guardadas (en el servidor o en pruebas, ninguna) */
export function tasasActuales(): Tasas {
  if (typeof window === "undefined") return {};
  try {
    return almacenMonedas.leer().tasas;
  } catch {
    return {};
  }
}

/** "US$ 1.234,50" · "€ 20,00" · "$ 96.000" */
export function formatoMonto(n: number, m: Moneda): string {
  if (m === "COP") return formatCOP(n);
  const signo = n < 0 ? "−" : "";
  return `${signo}${SIMBOLO[m]} ${Math.abs(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Lo que escribe la persona: en pesos enteros; en dólares o euros, con centavos ("1.234,5" → 1234.5) */
export function parseMonto(texto: string, m: Moneda): number | null {
  if (m === "COP") return parseCOP(texto);
  const limpio = texto.replace(/[^\d,.]/g, "");
  if (!limpio) return null;
  // Con coma: la coma es el decimal y los puntos son miles. Sin coma: un solo punto seguido de 1 o 2 cifras es decimal.
  const normal = limpio.includes(",") ? limpio.replace(/\./g, "").replace(",", ".") : /^\d+\.\d{1,2}$/.test(limpio) ? limpio : limpio.replace(/\./g, "");
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Para llenar el campo al editar */
export function montoATexto(n: number | null | undefined, m: Moneda): string {
  if (n == null) return "";
  const v = Math.abs(n);
  if (m === "COP") return formatAmountInput(String(Math.round(v)));
  return v.toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Limpia lo que se escribe en un campo de otra moneda: dígitos, puntos y una coma con hasta 2 decimales */
export function escribirMonto(texto: string): string {
  const s = texto.replace(/[^\d,.]/g, "");
  const i = s.indexOf(",");
  return i < 0 ? s : `${s.slice(0, i + 1)}${s.slice(i + 1).replace(/[^\d]/g, "").slice(0, 2)}`;
}

/** Pesos de un valor en otra moneda (null si no hay tasa) */
export function aPesos(n: number, m: Moneda, tasas: Tasas = tasasActuales()): number | null {
  if (m === "COP") return Math.round(n);
  const t = tasas[m];
  return t && t > 0 ? Math.round(n * t) : null;
}

/** Cuánto movió este movimiento en la moneda de la cuenta (lo que suma o resta a su saldo) */
export function montoEnCuenta(t: Transaction, cuenta: Account, tasas: Tasas = tasasActuales()): number {
  const m = monedaCuenta(cuenta);
  if (m === "COP") return t.amount;
  if (t.original_currency === m && t.original_amount != null) return t.original_amount;
  // Movimiento sin el valor original (por ejemplo, un gasto fijo generado solo): se pasa con la tasa de hoy
  const tasa = tasas[m];
  return tasa && tasa > 0 ? Math.round((t.amount / tasa) * 100) / 100 : 0;
}

const cuenta = (t: Transaction) => t.status === "completado";

/** Saldo en la moneda de la cuenta (`until` incluido) */
export function saldoEnMoneda(a: Account, txs: Transaction[], until?: string, tasas: Tasas = tasasActuales()): number {
  const m = monedaCuenta(a);
  let saldo = m === "COP" ? Math.round(a.initial_balance) : a.initial_balance;
  for (const t of txs) {
    if (!cuenta(t) || (until && t.date > until)) continue;
    const toca = t.account_id === a.id || t.to_account_id === a.id;
    if (!toca) continue;
    const v = montoEnCuenta(t, a, tasas);
    if (t.type === "ingreso" && t.account_id === a.id) saldo += v;
    else if (t.type === "gasto" && t.account_id === a.id) saldo -= v;
    else if (t.type === "transferencia") {
      if (t.account_id === a.id) saldo -= v;
      if (t.to_account_id === a.id) saldo += v;
    }
  }
  return m === "COP" ? saldo : Math.round(saldo * 100) / 100;
}

/** Saldo en pesos (para sumar con las demás). Una cuenta en otra moneda sin tasa no suma (0). */
export function saldoEnPesos(a: Account, txs: Transaction[], until?: string, tasas: Tasas = tasasActuales()): number {
  const m = monedaCuenta(a);
  const s = saldoEnMoneda(a, txs, until, tasas);
  return m === "COP" ? s : (aPesos(s, m, tasas) ?? 0);
}

/**
 * Qué moneda «extranjera» lleva un movimiento según sus cuentas, o un error si no se puede (transferir entre
 * dólares y euros directamente). null = todo en pesos.
 */
export function monedaDelMovimiento(origen: Moneda, destino: Moneda | null): { moneda: Moneda | null; error?: string } {
  if (!destino || destino === origen) return { moneda: origen === "COP" ? null : origen };
  if (origen !== "COP" && destino !== "COP") return { moneda: null, error: "Para pasar entre dólares y euros, transfiere primero a una cuenta en pesos." };
  return { moneda: origen === "COP" ? destino : origen };
}
