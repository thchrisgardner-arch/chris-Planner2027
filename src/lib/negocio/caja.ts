/**
 * Caja futura del negocio (N3): saldo de hoy, proyección a 30, 60 y 90 días, alertas, bolsillo de
 * impuestos, fechas tributarias de Tic y sueldo sugerido del dueño. Funciones puras.
 *
 * Reglas:
 *  - Saldo de hoy = saldo que la persona registró (fecha base) + movimientos posteriores
 *    + los fijos que ya tocaron desde esa fecha (se dan por hechos).
 *  - Disponible = saldo − bolsillo de impuestos (lo apartado no se gasta).
 *  - Proyección: cobros abiertos en su fecha límite (los vencidos se esperan en 7 días, con riesgo),
 *    gastos e ingresos programados y fijos. Cada ingreso futuro ya descuenta el % del bolsillo.
 *  - Solo pesos (COP). Los cobros en dólares entran cuando se registre cuánto llegó en pesos (N6).
 * La app nunca mueve dinero: solo proyecta.
 */
import { addDays, diffDays } from "@/utils/dates";
import { filasCartera } from "./cartera";
import type { Cartera, DeudaProveedor, Finanzas, FechaTributaria, Movimiento, Proveedor, Recurrencia, Regimen } from "./tipos";
import { fechaSalidaDeuda } from "./inventario";
import { eventosFiado, type FilaFiado } from "./fiado";

export const CATEGORIA_SUELDO = "Sueldo del dueño";
/** Gastos que salen del bolsillo de impuestos */
export const CATEGORIAS_IMPUESTOS = ["Impuestos", "Seguridad social"];

export const CATEGORIAS_GASTO = ["Nómina", "Arriendo", "Servicios", "Software", "Publicidad", "Transporte", "Materiales", ...CATEGORIAS_IMPUESTOS, CATEGORIA_SUELDO, "Otros gastos"];
export const CATEGORIAS_INGRESO = ["Proyectos", "Cobros", "Mensualidades", "Otros ingresos"];

/** Monto en pesos (unidades menores) de un movimiento; null si es en otra moneda sin conversión */
export function enPesos(m: Pick<Movimiento, "moneda" | "monto" | "monto_cop">): number | null {
  return m.moneda === "COP" ? m.monto : m.monto_cop;
}

/* ───────── Repeticiones de los fijos ───────── */

function sumarMeses(iso: string, meses: number, dia: number): string {
  const [a, m] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** Fechas en que se repite un fijo dentro de (desde, hasta] — `desde` excluido */
export function ocurrencias(fecha: string, recurrencia: Recurrencia | null, desde: string, hasta: string): string[] {
  const dia = Number(fecha.slice(8, 10));
  const salida: string[] = [];
  for (let i = 0; i < 2000; i++) {
    const f =
      recurrencia === "semanal"
        ? addDays(fecha, i * 7)
        : recurrencia === "quincenal"
          ? addDays(fecha, i * 15)
          : recurrencia === "anual"
            ? sumarMeses(fecha, i * 12, dia)
            : sumarMeses(fecha, i, dia);
    if (f > hasta) break;
    if (f > desde) salida.push(f);
    if (!recurrencia) break;
  }
  return salida;
}

/* ───────── Saldo de hoy y bolsillo ───────── */

export function saldoHoy(f: Finanzas, hoy: string): number {
  if (!f.caja) return 0;
  const base = f.caja.fecha_base;
  let saldo = f.caja.saldo_base;
  for (const m of f.movimientos) {
    const v = enPesos(m);
    if (v === null) continue;
    const signo = m.tipo === "ingreso" ? 1 : -1;
    if (m.es_fijo) saldo += signo * v * ocurrencias(m.fecha, m.recurrencia, base, hoy).length;
    else if (m.fecha > base && m.fecha <= hoy) saldo += signo * v;
  }
  return saldo;
}

/** Lo apartado para impuestos y seguridad social, menos lo que ya se pagó de esas categorías */
export function saldoBolsillo(f: Finanzas, hoy: string): number {
  const apartado = f.bolsillo.filter((b) => b.fecha <= hoy).reduce((s, b) => s + b.monto_apartado, 0);
  const usado = f.movimientos
    .filter((m) => !m.es_fijo && m.tipo === "gasto" && CATEGORIAS_IMPUESTOS.includes(m.categoria) && m.fecha <= hoy)
    .reduce((s, m) => s + (enPesos(m) ?? 0), 0);
  return Math.max(0, apartado - usado);
}

/** Gastos fijos de un mes (para el colchón): cada fijo llevado a su valor mensual */
export function fijosMensuales(f: Finanzas): number {
  const factor: Record<Recurrencia, number> = { mensual: 1, quincenal: 2, semanal: 52 / 12, anual: 1 / 12 };
  return Math.round(
    f.movimientos.filter((m) => m.es_fijo && m.tipo === "gasto").reduce((s, m) => s + (enPesos(m) ?? 0) * factor[m.recurrencia ?? "mensual"], 0),
  );
}

/* ───────── Proyección ───────── */

export interface Evento {
  fecha: string;
  monto: number; // con signo, ya descontado el bolsillo en los ingresos
  texto: string;
  tipo: "cobro" | "ingreso" | "gasto";
  /** Cobro vencido o por vencer: puede no llegar */
  riesgo?: boolean;
  cobroId?: string;
  cliente?: string | null;
  gastoFijo?: boolean;
}

export interface Punto {
  fecha: string;
  saldo: number;
  eventos: Evento[];
}

/** Ingresos y gastos que vienen. Los fiados (C3) entran con sus cuotas pendientes; «cuando pueda» no. */
export function eventosFuturos(f: Finanzas, cartera: Pick<Cartera, "cobros" | "pagos" | "clientes"> | null, hoy: string, dias: number, fiados: FilaFiado[] = [], deudas: DeudaProveedor[] = [], proveedores: Pick<Proveedor, "id" | "nombre">[] = [], nomina: { fecha: string; monto: number; quien: string; tipo: string }[] = []): Evento[] {
  const hasta = addDays(hoy, dias);
  const pct = Math.min(100, Math.max(0, f.config.porcentaje_apartar)) / 100;
  const ev: Evento[] = [];
  for (const fila of cartera ? filasCartera(cartera, hoy) : []) {
    if (fila.cobro.moneda !== "COP") continue;
    const vence = fila.cobro.vence_en;
    const fecha = !vence ? addDays(hoy, 30) : vence < hoy ? addDays(hoy, 7) : vence;
    if (fecha > hasta) continue;
    ev.push({
      fecha,
      monto: Math.round(fila.saldo * (1 - pct)),
      texto: `Cobro: ${fila.cliente?.nombre ?? "sin cliente"}`,
      tipo: "cobro",
      riesgo: fila.semaforo !== "ok",
      cobroId: fila.cobro.id,
      cliente: fila.cliente?.nombre ?? null,
    });
  }
  for (const e of eventosFiado(fiados, hoy, dias, pct)) ev.push({ ...e, tipo: "cobro" });
  // Pagos (Parte 2): nómina y primas pendientes en su fecha (las atrasadas, mañana)
  for (const p of nomina) {
    const fecha = p.fecha <= hoy ? addDays(hoy, 1) : p.fecha;
    if (fecha > hasta) continue;
    ev.push({ fecha, monto: -p.monto, texto: `${p.tipo === "prima" ? "Prima" : "Nómina"}: ${p.quien}`, tipo: "gasto" });
  }
  // C5: lo que les debes a tus proveedores sale en su fecha de vencimiento
  for (const d of deudas) {
    if (d.pagado_en) continue;
    const fecha = fechaSalidaDeuda(d, hoy);
    if (fecha > hasta) continue;
    ev.push({ fecha, monto: -d.monto, texto: `Proveedor: ${proveedores.find((p) => p.id === d.proveedor_id)?.nombre ?? "sin nombre"}`, tipo: "gasto" });
  }
  for (const m of f.movimientos) {
    const v = enPesos(m);
    if (v === null) continue;
    const fechas = m.es_fijo ? ocurrencias(m.fecha, m.recurrencia, hoy, hasta) : m.fecha > hoy && m.fecha <= hasta ? [m.fecha] : [];
    for (const fecha of fechas) {
      ev.push({
        fecha,
        monto: m.tipo === "ingreso" ? Math.round(v * (1 - pct)) : -v,
        texto: m.descripcion?.trim() || m.categoria,
        tipo: m.tipo,
        gastoFijo: m.es_fijo && m.tipo === "gasto",
      });
    }
  }
  return ev.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.monto - a.monto);
}

/** Saldo disponible día por día desde hoy (incluido) */
export function proyectar(disponibleHoy: number, eventos: Evento[], hoy: string, dias: number, excluir: Set<string> = new Set()): Punto[] {
  const puntos: Punto[] = [];
  let saldo = disponibleHoy;
  let i = 0;
  const propios = eventos.filter((e) => !e.cobroId || !excluir.has(e.cobroId));
  for (let d = 0; d <= dias; d++) {
    const fecha = addDays(hoy, d);
    const delDia: Evento[] = [];
    while (i < propios.length && propios[i].fecha <= fecha) {
      if (propios[i].fecha === fecha || d === 0) {
        saldo += propios[i].monto;
        delDia.push(propios[i]);
      }
      i++;
    }
    puntos.push({ fecha, saldo, eventos: delDia });
  }
  return puntos;
}

export interface Horizonte {
  dias: 30 | 60 | 90;
  saldo: number;
  minimo: number;
  fechaMinimo: string;
}

export function horizontes(puntos: Punto[]): Horizonte[] {
  return ([30, 60, 90] as const).map((dias) => {
    const tramo = puntos.slice(0, dias + 1);
    const min = tramo.reduce((m, p) => (p.saldo < m.saldo ? p : m), tramo[0]);
    return { dias, saldo: tramo[tramo.length - 1]?.saldo ?? 0, minimo: min?.saldo ?? 0, fechaMinimo: min?.fecha ?? "" };
  });
}

export interface AlertaCaja {
  nivel: "late" | "warn";
  fecha: string;
  falta: number;
  gasto: string;
  /** Cliente del que depende (si la alerta solo aparece cuando ese cobro no llega) */
  siNoPaga: string | null;
}

/** Primer día en que el disponible queda negativo: cuánto falta y para qué gasto */
function primerFaltante(puntos: Punto[]): { fecha: string; falta: number; gasto: string } | null {
  for (const p of puntos) {
    if (p.saldo < 0) {
      const gasto = p.eventos.filter((e) => e.monto < 0).sort((a, b) => a.monto - b.monto)[0];
      return { fecha: p.fecha, falta: -p.saldo, gasto: gasto?.texto ?? "tus gastos" };
    }
  }
  return null;
}

/**
 * Alertas de caja:
 *  - «late»: aunque todos paguen a tiempo, en tal fecha te faltan $X para tal gasto.
 *  - «warn»: te faltan $X para tal gasto si el cliente de un cobro en riesgo no paga.
 */
export function alertasCaja(disponibleHoy: number, eventos: Evento[], hoy: string, dias = 90): AlertaCaja[] {
  const base = primerFaltante(proyectar(disponibleHoy, eventos, hoy, dias));
  if (base) return [{ nivel: "late", ...base, siNoPaga: null }];
  // Cobros en riesgo, del más grande al más chico: ¿cuál, si no llega, deja un hueco?
  const riesgos = eventos.filter((e) => e.tipo === "cobro" && e.riesgo).sort((a, b) => b.monto - a.monto);
  const alertas: AlertaCaja[] = [];
  for (const r of riesgos) {
    const hueco = primerFaltante(proyectar(disponibleHoy, eventos, hoy, dias, new Set([r.cobroId!])));
    if (hueco) alertas.push({ nivel: "warn", ...hueco, siNoPaga: r.cliente ?? "ese cliente" });
    if (alertas.length >= 2) break;
  }
  return alertas;
}

/** «En 3 semanas», «En 10 días», «Mañana», «Hoy» */
export function cuandoTexto(fecha: string, hoy: string): string {
  const d = diffDays(fecha, hoy);
  if (d <= 0) return "Hoy";
  if (d === 1) return "Mañana";
  if (d < 14) return `En ${d} días`;
  const semanas = Math.round(d / 7);
  return semanas < 9 ? `En ${semanas} semanas` : `En ${Math.round(d / 30)} meses`;
}

/* ───────── Sueldo del dueño ───────── */

/**
 * Cuánto se puede pagar el dueño hoy sin quedarse corto: lo mínimo que tendrá disponible en los
 * próximos 60 días, menos un colchón de un mes de gastos fijos. Redondeado hacia abajo a $50.000.
 */
export function sueldoSugerido(puntos: Punto[], colchon: number): number {
  const minimo = puntos.slice(0, 61).reduce((m, p) => Math.min(m, p.saldo), Infinity);
  const libre = (Number.isFinite(minimo) ? minimo : 0) - colchon;
  const paso = 50_000_00;
  return libre > 0 ? Math.floor(libre / paso) * paso : 0;
}

/* ───────── Fechas tributarias (las recuerda Tic) ───────── */

/**
 * Plantilla de NOMBRES por régimen, sin fechas: las fechas cambian cada año y según el NIT, así que
 * cada negocio las escribe (o copia las del año anterior) y las puede editar. Nada quemado.
 */
export const PLANTILLA_TRIBUTARIA: Record<Regimen, string[]> = {
  simple: [
    "Anticipo bimestral Régimen Simple (1.er bimestre)",
    "Anticipo bimestral Régimen Simple (2.º bimestre)",
    "Anticipo bimestral Régimen Simple (3.er bimestre)",
    "Anticipo bimestral Régimen Simple (4.º bimestre)",
    "Anticipo bimestral Régimen Simple (5.º bimestre)",
    "Anticipo bimestral Régimen Simple (6.º bimestre)",
    "Declaración anual del Régimen Simple",
  ],
  ordinario: ["Declaración de renta", "Declaración de IVA (periodo 1)", "Declaración de IVA (periodo 2)", "Declaración de IVA (periodo 3)", "Retención en la fuente", "Información exógena"],
  no_responsable: ["Declaración de renta"],
  otro: ["Declaración de renta"],
};

export interface RecordatorioTic {
  fecha: FechaTributaria;
  dias: number;
}

/** Fechas que Tic recuerda hoy: las que están dentro de su aviso (recordar_dias_antes) y no han pasado */
export function recordatoriosTic(fechas: FechaTributaria[], hoy: string): RecordatorioTic[] {
  return fechas
    .map((fecha) => ({ fecha, dias: diffDays(fecha.fecha, hoy) }))
    .filter((r) => r.dias >= 0 && r.dias <= r.fecha.recordar_dias_antes)
    .sort((a, b) => a.dias - b.dias);
}

export function proximasFechas(fechas: FechaTributaria[], hoy: string, max = 5): FechaTributaria[] {
  return fechas
    .filter((f) => f.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(0, max);
}

/** Sugerencia para el año nuevo: las mismas fechas del año anterior corridas un año (la persona confirma) */
export function copiarAnio(fechas: FechaTributaria[], anioOrigen: number): { nombre: string; fecha: string; descripcion: string | null; recordar_dias_antes: number }[] {
  return fechas
    .filter((f) => f.anio === anioOrigen)
    .map((f) => ({ nombre: f.nombre, fecha: sumarMeses(f.fecha, 12, Number(f.fecha.slice(8, 10))), descripcion: f.descripcion, recordar_dias_antes: f.recordar_dias_antes }));
}
