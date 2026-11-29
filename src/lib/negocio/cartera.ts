/**
 * Cartera del negocio (N2): saldos, semáforo, recordatorios y mensajes de cobro.
 * Funciones puras: no leen ni escriben nada; la pantalla les pasa los datos y «hoy».
 *
 * Semáforo (paleta Cobalto, decisión C2):
 *   verde  = al día (vence en más de 7 días, o sin fecha)
 *   ámbar  = vence en 7 días o menos
 *   rojo   = vencido; los días de mora van en texto y se agrupan en «1 a 30 días» y «más de 30 días»
 * La app nunca mueve dinero: prepara el mensaje y la persona lo envía desde su WhatsApp.
 */
import { addDays, diffDays } from "@/utils/dates";
import { formatKpiCOP } from "@/utils/money";
import type { Cartera, Cliente, Cobro, PagoCobro, RecordatorioCobro, TonoRecordatorio } from "./tipos";

export type Semaforo = "ok" | "warn" | "late";

/* ───────── Dinero ───────── */

/** Unidades menores → texto es-CO: COP «$1.200.000», USD «US$900» o «US$900,50» */
export function formatoMonto(centavos: number, moneda = "COP"): string {
  const valor = centavos / 100;
  const decimales = moneda === "COP" || Number.isInteger(valor) ? 0 : 2;
  const cifra = valor.toLocaleString("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return moneda === "COP" ? `$${cifra}` : moneda === "USD" ? `US$${cifra}` : `${cifra} ${moneda}`;
}

/** Cifra protagonista (igual que los KPI de Personal): «$4,5 M», «$850 K», «US$900» */
export function formatoKpi(centavos: number, moneda = "COP"): string {
  return moneda === "COP" ? formatKpiCOP(centavos / 100) : formatoMonto(centavos, moneda);
}

/** Texto que escribe la persona («1.250.000», «$ 80000», «900,50») → unidades menores */
export function leerMonto(texto: string, moneda = "COP"): number | null {
  const limpio = texto.replace(/[^\d,]/g, "");
  if (!limpio) return null;
  const [enteros, dec = ""] = limpio.split(",");
  if (moneda === "COP") return enteros ? Number(enteros) * 100 : null;
  const n = Number(`${enteros || "0"}.${dec.slice(0, 2).padEnd(2, "0")}`);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/* ───────── WhatsApp ───────── */

/** Lo que escribe la persona → E.164. «300 123 4567» se asume de Colombia (+57). Sin número válido: null */
export function normalizarWhatsApp(texto: string): string | null {
  const t = texto.trim();
  if (!t) return null;
  const digitos = t.replace(/\D/g, "");
  if (t.startsWith("+")) return /^[1-9]\d{6,14}$/.test(digitos) ? `+${digitos}` : null;
  if (/^3\d{9}$/.test(digitos)) return `+57${digitos}`;
  if (/^57\d{10}$/.test(digitos)) return `+${digitos}`;
  return null;
}

/** Enlace wa.me con el mensaje listo. Sin número, WhatsApp deja elegir el contacto. */
export function enlaceWhatsApp(whatsapp: string | null | undefined, texto: string): string {
  const numero = whatsapp ? whatsapp.replace(/\D/g, "") : "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/* ───────── Saldos y semáforo ───────── */

export function pagado(cobro: Cobro, pagos: PagoCobro[]): number {
  return pagos.filter((p) => p.cobro_id === cobro.id).reduce((s, p) => s + p.monto, 0);
}

export function saldo(cobro: Cobro, pagos: PagoCobro[]): number {
  return cobro.estado === "anulado" ? 0 : Math.max(0, cobro.monto - pagado(cobro, pagos));
}

/** Días que faltan para vencer (negativo: días de mora). Sin fecha: null */
export function diasParaVencer(cobro: Pick<Cobro, "vence_en">, hoy: string): number | null {
  return cobro.vence_en ? diffDays(cobro.vence_en, hoy) : null;
}

/** Semáforo de un cobro con saldo. Pagado o anulado: null (no está en la cartera) */
export function semaforo(cobro: Cobro, pagos: PagoCobro[], hoy: string): Semaforo | null {
  if (saldo(cobro, pagos) <= 0) return null;
  const d = diasParaVencer(cobro, hoy);
  if (d === null || d > 7) return "ok";
  return d < 0 ? "late" : "warn";
}

export type Tramo = "al_dia" | "por_vencer" | "mora_1_30" | "mora_31_mas";

export function tramo(cobro: Cobro, pagos: PagoCobro[], hoy: string): Tramo | null {
  const s = semaforo(cobro, pagos, hoy);
  if (!s) return null;
  if (s === "ok") return "al_dia";
  if (s === "warn") return "por_vencer";
  return -(diasParaVencer(cobro, hoy) ?? 0) > 30 ? "mora_31_mas" : "mora_1_30";
}

export const TRAMO_NOMBRE: Record<Tramo, string> = {
  al_dia: "Al día",
  por_vencer: "Vence pronto",
  mora_1_30: "1 a 30 días vencido",
  mora_31_mas: "Más de 30 días vencido",
};

/** Texto del estado, siempre con palabras (el color nunca va solo) */
export function textoEstado(cobro: Cobro, pagos: PagoCobro[], hoy: string): string {
  if (cobro.estado === "anulado") return "Anulado";
  if (saldo(cobro, pagos) <= 0) return "Pagado";
  const d = diasParaVencer(cobro, hoy);
  if (d === null) return "Sin fecha límite";
  if (d < 0) return `${-d} ${-d === 1 ? "día" : "días"} vencido`;
  if (d === 0) return "Vence hoy";
  if (d === 1) return "Vence mañana";
  return `Vence en ${d} días`;
}

export interface FilaCartera {
  cobro: Cobro;
  cliente: Cliente | null;
  saldo: number;
  pagado: number;
  semaforo: Semaforo;
  tramo: Tramo;
  /** Días de mora (0 si no está vencido) */
  mora: number;
}

/** Cobros con saldo, del más urgente al menos urgente */
export function filasCartera(cartera: Pick<Cartera, "cobros" | "pagos" | "clientes">, hoy: string): FilaCartera[] {
  const clientes = new Map(cartera.clientes.map((c) => [c.id, c]));
  const filas: FilaCartera[] = [];
  for (const cobro of cartera.cobros) {
    const sem = semaforo(cobro, cartera.pagos, hoy);
    const tr = tramo(cobro, cartera.pagos, hoy);
    if (!sem || !tr) continue;
    const d = diasParaVencer(cobro, hoy);
    filas.push({
      cobro,
      cliente: cobro.cliente_id ? (clientes.get(cobro.cliente_id) ?? null) : null,
      saldo: saldo(cobro, cartera.pagos),
      pagado: pagado(cobro, cartera.pagos),
      semaforo: sem,
      tramo: tr,
      mora: d !== null && d < 0 ? -d : 0,
    });
  }
  return filas.sort((a, b) => (diasParaVencer(a.cobro, hoy) ?? 9999) - (diasParaVencer(b.cobro, hoy) ?? 9999));
}

export interface TotalesMoneda {
  moneda: string;
  porCobrar: number;
  vencido: number;
  porVencer: number;
  alDia: number;
  cobros: number;
}

/** Totales por moneda (nunca se suman pesos con dólares) */
export function totales(filas: FilaCartera[]): TotalesMoneda[] {
  const porMoneda = new Map<string, TotalesMoneda>();
  for (const f of filas) {
    const t = porMoneda.get(f.cobro.moneda) ?? { moneda: f.cobro.moneda, porCobrar: 0, vencido: 0, porVencer: 0, alDia: 0, cobros: 0 };
    t.porCobrar += f.saldo;
    t.cobros += 1;
    if (f.semaforo === "late") t.vencido += f.saldo;
    else if (f.semaforo === "warn") t.porVencer += f.saldo;
    else t.alDia += f.saldo;
    porMoneda.set(f.cobro.moneda, t);
  }
  // COP primero
  return [...porMoneda.values()].sort((a, b) => (a.moneda === "COP" ? -1 : b.moneda === "COP" ? 1 : a.moneda.localeCompare(b.moneda)));
}

export interface ResumenCliente {
  cliente: Cliente;
  /** Saldo por moneda */
  saldos: { moneda: string; saldo: number }[];
  cobrosAbiertos: number;
  /** Mayor mora entre sus cobros (0 si ninguno vencido) */
  moraMaxima: number;
  peor: Semaforo | null;
}

const PESO: Record<Semaforo, number> = { ok: 0, warn: 1, late: 2 };

export function resumenPorCliente(cartera: Pick<Cartera, "cobros" | "pagos" | "clientes">, hoy: string): ResumenCliente[] {
  const filas = filasCartera(cartera, hoy);
  return cartera.clientes
    .map((cliente) => {
      const suyas = filas.filter((f) => f.cobro.cliente_id === cliente.id);
      const saldos = new Map<string, number>();
      for (const f of suyas) saldos.set(f.cobro.moneda, (saldos.get(f.cobro.moneda) ?? 0) + f.saldo);
      const peor = suyas.reduce<Semaforo | null>((p, f) => (!p || PESO[f.semaforo] > PESO[p] ? f.semaforo : p), null);
      return {
        cliente,
        saldos: [...saldos].map(([moneda, s]) => ({ moneda, saldo: s })),
        cobrosAbiertos: suyas.length,
        moraMaxima: suyas.reduce((m, f) => Math.max(m, f.mora), 0),
        peor,
      };
    })
    .sort((a, b) => (b.peor ? PESO[b.peor] : -1) - (a.peor ? PESO[a.peor] : -1) || b.moraMaxima - a.moraMaxima || a.cliente.nombre.localeCompare(b.cliente.nombre, "es"));
}

/* ───────── Recordatorios escalonados (los propone Centavo; los envía la persona) ───────── */

/** Cuándo toca cada tono, en días respecto a la fecha límite */
export const CALENDARIO_TONOS: { tono: TonoRecordatorio; dias: number }[] = [
  { tono: "amable", dias: -2 },
  { tono: "recordatorio", dias: 3 },
  { tono: "firme", dias: 15 },
];

export const TONO_NOMBRE: Record<TonoRecordatorio, string> = {
  amable: "Amable",
  recordatorio: "Recordatorio",
  firme: "Firme",
};

export interface Propuesta {
  tono: TonoRecordatorio;
  fecha: string;
}

/**
 * Recordatorio que toca para un cobro: el tono más reciente cuya fecha ya llegó y que la persona
 * no ha enviado ni descartado. También devuelve el próximo, para avisar cuándo.
 */
export function propuestaRecordatorio(fila: FilaCartera, recordatorios: RecordatorioCobro[], hoy: string): { ahora: Propuesta | null; proximo: Propuesta | null } {
  const vence = fila.cobro.vence_en;
  if (!vence || fila.saldo <= 0) return { ahora: null, proximo: null };
  const hechos = new Set(recordatorios.filter((r) => r.cobro_id === fila.cobro.id && r.estado !== "propuesto").map((r) => r.tono));
  const calendario = CALENDARIO_TONOS.map((t) => ({ tono: t.tono, fecha: addDays(vence, t.dias) }));
  const llegados = calendario.filter((t) => t.fecha <= hoy);
  const ultimo = llegados[llegados.length - 1];
  // Si ya se envió o descartó un tono, los anteriores no vuelven a salir
  const ahora = ultimo && !hechos.has(ultimo.tono) ? ultimo : null;
  const proximo = calendario.find((t) => t.fecha > hoy) ?? null;
  return { ahora, proximo };
}

/* ───────── Mensajes (español de Colombia, cercanos y sin culpa) ───────── */

export interface DatosMensaje {
  negocio: string;
  cliente: string | null;
  concepto: string;
  /** Lo que falta por pagar, ya con formato */
  monto: string;
  vence: string | null;
  mora: number;
  llaveBreb: string | null;
  tieneQr: boolean;
}

function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

function comoPagar(d: DatosMensaje): string {
  if (d.llaveBreb && d.tieneQr) return ` Puedes pagar a la llave Bre-B ${d.llaveBreb} o con el QR que te comparto.`;
  if (d.llaveBreb) return ` Puedes pagar a la llave Bre-B ${d.llaveBreb}.`;
  if (d.tieneQr) return " Te comparto el QR para pagar.";
  return "";
}

export type TonoMensaje = "cobro" | TonoRecordatorio;

export function mensajeCobro(tono: TonoMensaje, d: DatosMensaje): string {
  const hola = d.cliente ? `Hola, ${d.cliente}.` : "Hola.";
  const fecha = d.vence ? fechaLarga(d.vence) : null;
  const firma = `\n\n${d.negocio}`;
  const pagar = comoPagar(d);
  switch (tono) {
    case "cobro":
      return `${hola} Te comparto el cobro de ${d.concepto} por ${d.monto}${fecha ? `, con fecha límite el ${fecha}` : ""}.${pagar} ¡Gracias!${firma}`;
    case "amable":
      return `${hola} ¿Cómo vas? Te recuerdo el pago de ${d.concepto} por ${d.monto}${fecha ? `, que vence el ${fecha}` : ""}.${pagar} ¡Gracias!${firma}`;
    case "recordatorio":
      return `${hola} El pago de ${d.concepto} por ${d.monto}${fecha ? ` venció el ${fecha}` : " está pendiente"}. ¿Me confirmas cuándo lo puedes hacer?${pagar}${firma}`;
    case "firme":
      return `${hola} El pago de ${d.concepto} por ${d.monto} lleva ${d.mora} ${d.mora === 1 ? "día" : "días"} vencido. Necesito que lo resolvamos esta semana. ¿Qué día lo realizas?${pagar} Gracias.${firma}`;
  }
}
