/**
 * Pagos (Parte 2, etapa 1): PLANEAR la nómina y los pagos a proveedores. Poku Poku no mueve dinero:
 * calcula cuánto, a quién y cuándo, avisa si no alcanza y exporta el lote para cargarlo en el banco.
 * Montos en centavos COP.
 */
import { addDays, daysInMonth, diffDays } from "@/utils/dates";
import { calcularCostoEmpleado } from "@/lib/calculadoras/costoEmpleado";
import type { Parametros } from "@/lib/calculadoras/comun";
import { formatoMonto } from "./cartera";
import type { Punto } from "./caja";
import type { DeudaProveedor, Empleado, PagoNomina, Proveedor } from "./tipos";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/* ───────── Cuánto se paga ───────── */

export interface CalculoEmpleado {
  auxilio: number;
  /** Aportes del trabajador (salud y pensión) que se descuentan del salario */
  deducciones: number;
  netoMes: number;
  /** Lo que se paga en cada fecha (la mitad si es quincenal) */
  pagoNeto: number;
  costoMensual: number;
}

/** Con la calculadora «Costo real de un empleado» y los aportes del trabajador. Entra y sale en centavos. */
export function calcularPagoEmpleado(salario: number, frecuencia: Empleado["frecuencia"], arlClase: Empleado["arl_clase"], exonerado: boolean, P: Parametros): CalculoEmpleado {
  const pesos = salario / 100;
  const r = calcularCostoEmpleado({ salario: pesos, arlClase, exonerado }, P);
  const deducciones = Math.round(pesos * ((Number(P.salud_trabajador_pct ?? 4) + Number(P.pension_trabajador_pct ?? 4)) / 100));
  const netoMes = Math.round(pesos + r.auxilio - deducciones);
  return {
    auxilio: Math.round(r.auxilio * 100),
    deducciones: deducciones * 100,
    netoMes: netoMes * 100,
    pagoNeto: Math.round((frecuencia === "quincenal" ? netoMes / 2 : netoMes) * 100),
    costoMensual: Math.round(r.total * 100),
  };
}

/** Prima de un semestre completo: (salario + auxilio) × 180 / 360 */
export function primaSemestral(e: Pick<Empleado, "salario" | "auxilio">): number {
  return Math.round((e.salario + e.auxilio) / 2);
}

/* ───────── Cuándo ───────── */

export interface FechaPago {
  fecha: string;
  periodo: string;
  concepto: string;
}

/** Fechas de pago de nómina entre dos fechas (incluidas). Quincenal: el 15 y el último día del mes. */
export function fechasPagoEmpleado(e: Pick<Empleado, "frecuencia" | "dia_pago">, desde: string, hasta: string): FechaPago[] {
  const fechas: FechaPago[] = [];
  let mes = desde.slice(0, 7);
  for (let i = 0; i < 36 && mes <= hasta.slice(0, 7); i++) {
    const ultimo = daysInMonth(mes);
    const nombreMes = MESES[Number(mes.slice(5, 7)) - 1];
    const candidatos: FechaPago[] =
      e.frecuencia === "quincenal"
        ? [
            { fecha: `${mes}-15`, periodo: `${mes}-1`, concepto: `Primera quincena de ${nombreMes}` },
            { fecha: `${mes}-${String(ultimo).padStart(2, "0")}`, periodo: `${mes}-2`, concepto: `Segunda quincena de ${nombreMes}` },
          ]
        : [{ fecha: `${mes}-${String(Math.min(e.dia_pago, ultimo)).padStart(2, "0")}`, periodo: mes, concepto: `Nómina de ${nombreMes}` }];
    for (const c of candidatos) if (c.fecha >= desde && c.fecha <= hasta) fechas.push(c);
    const [a, m] = mes.split("-").map(Number);
    mes = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  }
  return fechas;
}

/** Las dos primas del año: a más tardar el 30 de junio y el 20 de diciembre */
export function fechasPrima(anio: number): FechaPago[] {
  return [
    { fecha: `${anio}-06-30`, periodo: `prima-${anio}-1`, concepto: `Prima de junio ${anio}` },
    { fecha: `${anio}-12-20`, periodo: `prima-${anio}-2`, concepto: `Prima de diciembre ${anio}` },
  ];
}

/* ───────── Lo que viene ───────── */

export interface PagoPlaneado {
  id: string;
  tipo: "nomina" | "prima" | "proveedor";
  quien: string;
  concepto: string;
  monto: number;
  fecha: string;
  /** Llave o cuenta, solo como dato */
  referencia: string | null;
  empleadoId?: string;
  periodo?: string;
  deudaId?: string;
  /** Ya se marcó como pagado */
  pagado: boolean;
}

/**
 * Pagos de nómina, primas y proveedores desde hace 15 días (lo atrasado) hasta `dias` adelante.
 * Las primas se recuerdan desde 30 días antes de su fecha límite.
 */
export function pagosPlaneados(empleados: Empleado[], pagos: PagoNomina[], deudas: DeudaProveedor[], proveedores: Proveedor[], hoy: string, dias = 30): PagoPlaneado[] {
  const desde = addDays(hoy, -15);
  const hasta = addDays(hoy, dias);
  const hecho = new Set(pagos.map((p) => `${p.empleado_id}|${p.periodo}`));
  const lista: PagoPlaneado[] = [];
  for (const e of empleados.filter((x) => x.activo)) {
    for (const f of fechasPagoEmpleado(e, desde, hasta)) {
      lista.push({ id: `n-${e.id}-${f.periodo}`, tipo: "nomina", quien: e.nombre, concepto: f.concepto, monto: e.pago_neto, fecha: f.fecha, referencia: e.referencia_pago, empleadoId: e.id, periodo: f.periodo, pagado: hecho.has(`${e.id}|${f.periodo}`) });
    }
    for (const anio of [Number(hoy.slice(0, 4)), Number(hoy.slice(0, 4)) + 1]) {
      for (const f of fechasPrima(anio)) {
        if (f.fecha < desde || f.fecha > addDays(hoy, Math.max(dias, 30))) continue;
        lista.push({ id: `p-${e.id}-${f.periodo}`, tipo: "prima", quien: e.nombre, concepto: f.concepto, monto: primaSemestral(e), fecha: f.fecha, referencia: e.referencia_pago, empleadoId: e.id, periodo: f.periodo, pagado: hecho.has(`${e.id}|${f.periodo}`) });
      }
    }
  }
  for (const d of deudas) {
    if (d.pagado_en || !d.vence_en || d.vence_en > hasta) continue;
    const p = proveedores.find((x) => x.id === d.proveedor_id);
    lista.push({ id: `d-${d.id}`, tipo: "proveedor", quien: p?.nombre ?? "Proveedor", concepto: d.concepto, monto: d.monto, fecha: d.vence_en, referencia: p?.llave_breb || p?.cuenta_banco || null, deudaId: d.id, pagado: false });
  }
  // Lo ya pagado de hace más de unos días no hace falta mostrarlo
  return lista.filter((p) => !p.pagado || p.fecha >= addDays(hoy, -3)).sort((a, b) => a.fecha.localeCompare(b.fecha) || b.monto - a.monto);
}

/* ───────── ¿Alcanza? ───────── */

/** «hoy», «mañana», «el viernes» (esta semana) o «el 5 de diciembre» */
export function textoDia(fecha: string, hoy: string): string {
  const d = diffDays(fecha, hoy);
  if (d === 0) return "hoy";
  if (d === 1) return "mañana";
  if (d > 1 && d < 7) return `el ${new Intl.DateTimeFormat("es-CO", { weekday: "long", timeZone: "America/Bogota" }).format(new Date(`${fecha}T12:00:00-05:00`))}`;
  return `el ${Number(fecha.slice(8, 10))} de ${MESES[Number(fecha.slice(5, 7)) - 1]}`;
}

export interface AlertaPagos {
  fecha: string;
  pagas: number;
  tienes: number;
  texto: string;
}

/**
 * El primer día con pagos pendientes en que lo que tienes (según la caja proyectada, al cierre del día
 * anterior) no alcanza: «El viernes pagas $5.250.000 y tienes $4.000.000».
 */
export function alertaPagos(planeados: PagoPlaneado[], disponibleHoy: number, puntos: Pick<Punto, "fecha" | "saldo">[], hoy: string): AlertaPagos | null {
  const porDia = new Map<string, number>();
  for (const p of planeados) if (!p.pagado && p.fecha >= hoy) porDia.set(p.fecha, (porDia.get(p.fecha) ?? 0) + p.monto);
  for (const [fecha, pagas] of [...porDia].sort((a, b) => a[0].localeCompare(b[0]))) {
    const anterior = addDays(fecha, -1);
    const tienes = fecha === hoy ? disponibleHoy : (puntos.find((p) => p.fecha === anterior)?.saldo ?? disponibleHoy);
    if (tienes < pagas) {
      const dia = textoDia(fecha, hoy);
      return { fecha, pagas, tienes, texto: `${dia.charAt(0).toUpperCase()}${dia.slice(1)} pagas ${formatoMonto(pagas)} y tienes ${formatoMonto(Math.max(0, tienes))}.` };
    }
  }
  return null;
}

/* ───────── Lote para el banco ───────── */

const celda = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV con lo pendiente, para cargarlo en el banco (cada banco pide su formato: ajústalo si hace falta) */
export function csvLote(planeados: PagoPlaneado[]): string {
  const filas = planeados.filter((p) => !p.pagado).map((p) => [p.quien, p.referencia ?? "", String(Math.round(p.monto / 100)), p.concepto, p.fecha]);
  return ["Nombre,Llave o cuenta,Valor,Concepto,Fecha", ...filas.map((f) => f.map(celda).join(","))].join("\r\n");
}
