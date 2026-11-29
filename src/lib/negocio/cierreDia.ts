/**
 * «Cerrar el día» (simplificación, punto 5): el resumen de Centavo para el final de la jornada.
 * Lo vendido (por medio de pago), los fiados atrasados y lo que falta para el próximo pago.
 */
import { formatoMonto } from "./cartera";
import type { Evento } from "./caja";
import type { FilaFiado } from "./fiado";
import { nombreMedio, resumenVentas, fechaBogota, type ResumenVentas } from "./ventas";
import type { Venta } from "./tipos";

export interface CierreDia {
  ventas: ResumenVentas;
  atrasados: { cantidad: number; total: number; nombres: string[] };
  /** El próximo gasto de la caja proyectada y si alcanza con lo disponible */
  proximoPago: { fecha: string; texto: string; monto: number; falta: number } | null;
  disponible: number | null;
}

export function cierreDelDia(ventas: Venta[], fiados: FilaFiado[], eventos: Evento[], disponible: number | null, hoy: string): CierreDia {
  const deHoy = ventas.filter((v) => fechaBogota(v.vendida_en) === hoy);
  const late = fiados.filter((f) => f.estado.semaforo === "late");
  const pago = eventos.find((e) => e.fecha > hoy && e.monto < 0) ?? null;
  // Lo que entra antes del pago también cuenta para pagarlo
  const entra = pago ? eventos.filter((e) => e.fecha > hoy && e.fecha <= pago.fecha && e.monto > 0).reduce((s, e) => s + e.monto, 0) : 0;
  return {
    ventas: resumenVentas(deHoy),
    atrasados: { cantidad: late.length, total: late.reduce((s, f) => s + f.estado.atrasado, 0), nombres: late.map((f) => f.cliente?.nombre ?? "Cliente").slice(0, 3) },
    proximoPago: pago && disponible !== null ? { fecha: pago.fecha, texto: pago.texto, monto: -pago.monto, falta: Math.max(0, -pago.monto - (disponible + entra)) } : null,
    disponible,
  };
}

const fechaLarga = (iso: string) => new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).format(new Date(`${iso}T12:00:00-05:00`));

/** «Proveedor: El Prado» → «pagarle a El Prado» · «Arriendo» → «pagar arriendo» */
function queToca(texto: string): string {
  const prov = /^Proveedor:\s*(.+)$/.exec(texto);
  return prov ? `pagarle a ${prov[1]}` : `pagar ${texto.charAt(0).toLowerCase()}${texto.slice(1)}`;
}

/** Lo que dice Centavo, en frases */
export function frasesCierre(c: CierreDia): string[] {
  const f: string[] = [];
  f.push(c.ventas.cantidad ? `Vendiste ${formatoMonto(c.ventas.total)} en ${c.ventas.cantidad} ${c.ventas.cantidad === 1 ? "venta" : "ventas"}.` : "Hoy no se registraron ventas.");
  if (c.ventas.comision) f.push(`Las comisiones fueron ${formatoMonto(c.ventas.comision)}: te llegan ${formatoMonto(c.ventas.neto)}.`);
  if (c.atrasados.cantidad) f.push(`${c.atrasados.cantidad === 1 ? `${c.atrasados.nombres[0]} va atrasado` : `${c.atrasados.cantidad} fiados van atrasados`} con ${formatoMonto(c.atrasados.total)}.`);
  if (c.proximoPago) {
    f.push(
      c.proximoPago.falta > 0
        ? `El ${fechaLarga(c.proximoPago.fecha)} toca ${queToca(c.proximoPago.texto)} (${formatoMonto(c.proximoPago.monto)}): te faltan ${formatoMonto(c.proximoPago.falta)}.`
        : `El ${fechaLarga(c.proximoPago.fecha)} toca ${queToca(c.proximoPago.texto)} (${formatoMonto(c.proximoPago.monto)}): con lo que tienes, te alcanza.`,
    );
  }
  return f;
}

/** Texto para compartir por WhatsApp (sin datos de clientes más allá del nombre) */
export function mensajeCierre(c: CierreDia, negocio: string, hoy: string): string {
  const medios = c.ventas.porMedio.filter((m) => m.total > 0).map((m) => `• ${nombreMedio(m.medio)}: ${formatoMonto(m.total)}`);
  return [`Cierre del día · ${negocio} · ${fechaLarga(hoy)}`, ...frasesCierre(c), ...(medios.length ? ["", "Por medio de pago:", ...medios] : [])].join("\n");
}
