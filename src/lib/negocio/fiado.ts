/**
 * Fiado y ventas a cuotas (C3): cuotas, saldo, atraso, semáforo, mensajes y lo que suma a la caja.
 * Montos en centavos COP. El estado del fiado lo pone el servidor (1007); aquí solo se lee.
 */
import { addDays, diffDays } from "@/utils/dates";
import { formatoMonto, type Semaforo, type Tramo } from "./cartera";
import type { AbonoFiado, Cliente, DatosFiado, Fiado, FrecuenciaFiado, MedioPago } from "./tipos";

export const FRECUENCIA_FIADO: { id: FrecuenciaFiado; nombre: string; plural: string }[] = [
  { id: "semanal", nombre: "Semanales", plural: "semanas" },
  { id: "quincenal", nombre: "Quincenales", plural: "quincenas" },
  { id: "mensual", nombre: "Mensuales", plural: "meses" },
  { id: "libre", nombre: "Cuando pueda", plural: "" },
];

export const MEDIOS_ABONO: { id: MedioPago; nombre: string }[] = [
  { id: "efectivo", nombre: "Efectivo" },
  { id: "nequi", nombre: "Nequi" },
  { id: "breb", nombre: "Bre-B" },
  { id: "tarjeta", nombre: "Tarjeta" },
  { id: "otro", nombre: "Otro" },
];

/** Suma meses a una fecha ISO sin pasarse del último día del mes */
function sumarMeses(iso: string, n: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  const f = new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo), 12));
  return f.toISOString().slice(0, 10);
}

export interface Cuota {
  numero: number;
  fecha: string;
  monto: number;
}

/** Cuotas del plan. La última absorbe el redondeo. «Cuando pueda»: sin cuotas. */
export function cuotasFiado(f: Pick<Fiado, "total" | "num_cuotas" | "frecuencia" | "fecha_inicio">): Cuota[] {
  if (f.frecuencia === "libre" || !f.num_cuotas) return [];
  const n = f.num_cuotas;
  const base = Math.floor(f.total / n / 100) * 100; // cuotas redondas al peso
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1,
    fecha: f.frecuencia === "mensual" ? sumarMeses(f.fecha_inicio, i) : addDays(f.fecha_inicio, i * (f.frecuencia === "semanal" ? 7 : 15)),
    monto: i === n - 1 ? f.total - base * (n - 1) : base,
  }));
}

export function abonosVigentes(f: Pick<Fiado, "id">, abonos: AbonoFiado[]): AbonoFiado[] {
  return abonos.filter((a) => a.fiado_id === f.id && !a.anulado_en);
}

export function pagadoFiado(f: Pick<Fiado, "id">, abonos: AbonoFiado[]): number {
  return abonosVigentes(f, abonos).reduce((s, a) => s + a.monto, 0);
}

export interface EstadoFiado {
  saldo: number;
  pagado: number;
  cuotasPagadas: number;
  cuotasTotal: number;
  /** Próxima cuota por pagar (o la atrasada) */
  proxima: Cuota | null;
  /** Lo que debería llevar pagado a hoy y no ha pagado */
  atrasado: number;
  diasAtraso: number;
  semaforo: Semaforo | null;
  tramo: Tramo | null;
  /** «2 de 4 cuotas · atrasado 5 días» */
  texto: string;
}

export function estadoFiado(f: Fiado, abonos: AbonoFiado[], hoy: string): EstadoFiado {
  const pagado = pagadoFiado(f, abonos);
  const saldo = f.estado === "anulado" ? 0 : Math.max(0, f.total - pagado);
  const cuotas = cuotasFiado(f);
  let acumulado = 0;
  let cuotasPagadas = 0;
  let proxima: Cuota | null = null;
  let debido = 0;
  for (const c of cuotas) {
    acumulado += c.monto;
    if (acumulado <= pagado) cuotasPagadas++;
    else if (!proxima) proxima = c;
    if (c.fecha < hoy) debido = acumulado;
  }
  const atrasado = Math.max(0, debido - pagado);
  const diasAtraso = atrasado > 0 && proxima ? Math.max(0, diffDays(hoy, proxima.fecha)) : 0;

  if (f.estado === "anulado") return { saldo: 0, pagado, cuotasPagadas, cuotasTotal: cuotas.length, proxima: null, atrasado: 0, diasAtraso: 0, semaforo: null, tramo: null, texto: "Anulado" };
  if (saldo <= 0) return { saldo: 0, pagado, cuotasPagadas: cuotas.length, cuotasTotal: cuotas.length, proxima: null, atrasado: 0, diasAtraso: 0, semaforo: null, tramo: null, texto: "Pagado" };

  const enDias = proxima ? diffDays(proxima.fecha, hoy) : null;
  const semaforo: Semaforo = diasAtraso > 0 ? "late" : enDias !== null && enDias <= 7 ? "warn" : "ok";
  const tramo: Tramo = diasAtraso > 30 ? "mora_31_mas" : diasAtraso > 0 ? "mora_1_30" : semaforo === "warn" ? "por_vencer" : "al_dia";
  const partes: string[] = [];
  if (cuotas.length) partes.push(`${cuotasPagadas} de ${cuotas.length} cuotas`);
  if (f.frecuencia === "libre") partes.push("cuando pueda");
  else if (diasAtraso > 0) partes.push(`atrasado ${diasAtraso} ${diasAtraso === 1 ? "día" : "días"}`);
  else if (enDias === 0) partes.push("cuota hoy");
  else if (enDias === 1) partes.push("cuota mañana");
  else if (proxima) partes.push(`próxima cuota en ${enDias} días`);
  return { saldo, pagado, cuotasPagadas, cuotasTotal: cuotas.length, proxima, atrasado, diasAtraso, semaforo, tramo, texto: partes.join(" · ") };
}

export interface FilaFiado {
  fiado: Fiado;
  cliente: Cliente | null;
  estado: EstadoFiado;
}

const PESO: Record<Semaforo, number> = { ok: 0, warn: 1, late: 2 };

/** Fiados abiertos, del más atrasado al menos urgente */
export function filasFiado(d: DatosFiado, clientes: Cliente[], hoy: string): FilaFiado[] {
  const porId = new Map(clientes.map((c) => [c.id, c]));
  return d.fiados
    .filter((f) => f.estado === "abierto")
    .map((f) => ({ fiado: f, cliente: porId.get(f.cliente_id) ?? null, estado: estadoFiado(f, d.abonos, hoy) }))
    .filter((x) => x.estado.saldo > 0)
    .sort((a, b) => PESO[b.estado.semaforo ?? "ok"] - PESO[a.estado.semaforo ?? "ok"] || b.estado.diasAtraso - a.estado.diasAtraso || (a.cliente?.nombre ?? "").localeCompare(b.cliente?.nombre ?? "", "es"));
}

export interface ClienteFiado {
  cliente: Cliente | null;
  clienteId: string;
  saldo: number;
  filas: FilaFiado[];
  peor: Semaforo;
  /** «Don Carlos te debe $180.000 · 2 de 4 cuotas · atrasado 5 días» */
  frase: string;
}

export function fiadosPorCliente(filas: FilaFiado[]): ClienteFiado[] {
  const grupos = new Map<string, FilaFiado[]>();
  for (const f of filas) grupos.set(f.fiado.cliente_id, [...(grupos.get(f.fiado.cliente_id) ?? []), f]);
  return [...grupos].map(([clienteId, fs]) => {
    const saldo = fs.reduce((s, f) => s + f.estado.saldo, 0);
    const peor = fs.reduce<Semaforo>((p, f) => (PESO[f.estado.semaforo ?? "ok"] > PESO[p] ? (f.estado.semaforo ?? "ok") : p), "ok");
    const nombre = fs[0].cliente?.nombre ?? "Un cliente";
    const detalle = fs.length === 1 ? fs[0].estado.texto : `${fs.length} fiados${fs.some((f) => f.estado.diasAtraso > 0) ? ` · atrasado ${Math.max(...fs.map((f) => f.estado.diasAtraso))} días` : ""}`;
    return { cliente: fs[0].cliente, clienteId, saldo, filas: fs, peor, frase: `${nombre} te debe ${formatoMonto(saldo)}${detalle ? ` · ${detalle}` : ""}` };
  }).sort((a, b) => PESO[b.peor] - PESO[a.peor] || b.saldo - a.saldo);
}

export interface TotalesFiado {
  porCobrar: number;
  vencido: number;
  porVencer: number;
  alDia: number;
  /** De fiados «cuando pueda» (no se proyectan en la caja) */
  sinFecha: number;
  abiertos: number;
}

export function totalesFiado(filas: FilaFiado[]): TotalesFiado {
  const t: TotalesFiado = { porCobrar: 0, vencido: 0, porVencer: 0, alDia: 0, sinFecha: 0, abiertos: filas.length };
  for (const f of filas) {
    t.porCobrar += f.estado.saldo;
    if (f.fiado.frecuencia === "libre") t.sinFecha += f.estado.saldo;
    if (f.estado.semaforo === "late") t.vencido += f.estado.saldo;
    else if (f.estado.semaforo === "warn") t.porVencer += f.estado.saldo;
    else t.alDia += f.estado.saldo;
  }
  return t;
}

/** Tope del cliente: cuánto le queda por fiar (null = sin tope) */
export function disponibleTope(cliente: Pick<Cliente, "tope_fiado">, filas: FilaFiado[]): number | null {
  if (cliente.tope_fiado === null || cliente.tope_fiado === undefined) return null;
  return Math.max(0, cliente.tope_fiado - filas.reduce((s, f) => s + f.estado.saldo, 0));
}

/* ───────── Caja proyectada ───────── */

export interface EventoFiado {
  fecha: string;
  monto: number;
  texto: string;
  riesgo: boolean;
  /** «fiado:<id>», para poder excluirlo en las alertas («si no paga…») */
  cobroId: string;
  cliente: string | null;
}

/**
 * Cuotas pendientes como ingresos esperados (ya descontado el bolsillo de impuestos). Las atrasadas
 * entran a 7 días y marcadas como riesgo, igual que los cobros vencidos. «Cuando pueda» no se proyecta.
 */
export function eventosFiado(filas: FilaFiado[], hoy: string, dias: number, pctBolsillo: number): EventoFiado[] {
  const hasta = addDays(hoy, dias);
  const ev: EventoFiado[] = [];
  for (const { fiado, cliente, estado } of filas) {
    if (fiado.frecuencia === "libre") continue;
    let pagado = estado.pagado;
    let atrasado = 0;
    for (const c of cuotasFiado(fiado)) {
      const cubre = Math.min(pagado, c.monto);
      pagado -= cubre;
      const falta = c.monto - cubre;
      if (falta <= 0) continue;
      if (c.fecha < hoy) {
        atrasado += falta;
        continue;
      }
      if (c.fecha > hasta) break;
      ev.push({ fecha: c.fecha, monto: Math.round(falta * (1 - pctBolsillo)), texto: `Fiado: ${cliente?.nombre ?? "cliente"}`, riesgo: false, cobroId: `fiado:${fiado.id}`, cliente: cliente?.nombre ?? null });
    }
    if (atrasado > 0) {
      ev.push({ fecha: addDays(hoy, 7), monto: Math.round(atrasado * (1 - pctBolsillo)), texto: `Fiado atrasado: ${cliente?.nombre ?? "cliente"}`, riesgo: true, cobroId: `fiado:${fiado.id}`, cliente: cliente?.nombre ?? null });
    }
  }
  return ev;
}

/* ───────── Mensajes por WhatsApp (cercanos y sin culpa) ───────── */

export type TonoFiado = "amable" | "recordatorio" | "firme";

/** El tono que conviene hoy: antes de la cuota, amable; atrasado, recordatorio; 15 días o más, firme */
export function tonoSugerido(e: EstadoFiado): TonoFiado {
  if (e.diasAtraso >= 15) return "firme";
  if (e.diasAtraso > 0) return "recordatorio";
  return "amable";
}

export interface DatosMensajeFiado {
  negocio: string;
  cliente: string | null;
  concepto: string;
  saldo: string;
  cuota: string | null;
  diasAtraso: number;
  llaveBreb: string | null;
}

export function mensajeFiado(tono: TonoFiado, d: DatosMensajeFiado): string {
  const hola = d.cliente ? `Hola, ${d.cliente}.` : "Hola.";
  const pagar = d.llaveBreb ? ` Si prefieres, puedes pagar a la llave Bre-B ${d.llaveBreb}.` : "";
  const firma = `\n\n${d.negocio}`;
  const cuota = d.cuota ? `la cuota de ${d.cuota}` : "un abono";
  switch (tono) {
    case "amable":
      return `${hola} ¿Cómo vas? Te recuerdo ${cuota} de lo que tienes fiado (${d.concepto}). Te quedan ${d.saldo} por pagar.${pagar} ¡Gracias!${firma}`;
    case "recordatorio":
      return `${hola} Quedó pendiente ${cuota} de tu fiado (${d.concepto}). ¿Cuándo pasas a abonar? Te quedan ${d.saldo}.${pagar}${firma}`;
    case "firme":
      return `${hola} Tu fiado (${d.concepto}) lleva ${d.diasAtraso} ${d.diasAtraso === 1 ? "día" : "días"} atrasado y quedan ${d.saldo} por pagar. Necesito que lo cuadremos esta semana. ¿Qué día pasas?${pagar} Gracias.${firma}`;
  }
}

/** Comprobante de abono para enviar por WhatsApp. Sin saldo (null) cuando lo envía el mostrador, que no ve cuánto debe el cliente. */
export function comprobanteAbono(d: { negocio: string; cliente: string | null; monto: string; fecha: string; saldo: string | null; concepto: string }): string {
  const hola = d.cliente ? `Hola, ${d.cliente}.` : "Hola.";
  const fecha = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d.fecha}T12:00:00Z`));
  const queda = d.saldo === null ? "" : d.saldo === formatoMonto(0) ? " ¡Quedaste a paz y salvo!" : ` Te quedan ${d.saldo} por pagar.`;
  return `${hola} Recibimos tu abono de ${d.monto} el ${fecha} (${d.concepto}).${queda} ¡Gracias!\n\n${d.negocio}`;
}
