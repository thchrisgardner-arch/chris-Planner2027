/**
 * Cómo te pagan y Cobrar por link (D2). Poku Poku solo MUESTRA los medios del negocio: la plata va
 * directo de quien paga al negocio. Montos en centavos COP.
 */
import { formatoMonto, normalizarWhatsApp } from "./cartera";
import type { EstadoLink, LinkCobro, TipoMedioCobro, VistaLinkCobro } from "./tipos";

export const TIPOS_MEDIO_COBRO: { id: TipoMedioCobro; nombre: string; ayuda: string; placeholder: string; esLink: boolean }[] = [
  { id: "breb", nombre: "Llave Bre-B", ayuda: "Tu celular, cédula, correo o la llave alfanumérica que te dio tu banco.", placeholder: "@minegocio o 3001234567", esLink: false },
  { id: "nequi", nombre: "Nequi", ayuda: "El número de celular de tu Nequi.", placeholder: "300 123 4567", esLink: false },
  { id: "daviplata", nombre: "Daviplata", ayuda: "El número de celular de tu Daviplata.", placeholder: "300 123 4567", esLink: false },
  { id: "mercadopago", nombre: "Mercado Pago", ayuda: "Tu link de pago de Mercado Pago (tarjeta, PSE y más).", placeholder: "https://mpago.la/…", esLink: true },
  { id: "wompi", nombre: "Wompi", ayuda: "Tu link de pago de Wompi.", placeholder: "https://checkout.wompi.co/l/…", esLink: true },
  { id: "bold", nombre: "Bold", ayuda: "Tu link de pago de Bold.", placeholder: "https://checkout.bold.co/…", esLink: true },
  { id: "otro", nombre: "Otro", ayuda: "Una cuenta o una indicación (por ejemplo, «Consignación Bancolombia ahorros 123…»).", placeholder: "Cuenta de ahorros…", esLink: false },
];

export const infoMedio = (t: TipoMedioCobro) => TIPOS_MEDIO_COBRO.find((x) => x.id === t)!;

/** Valida y normaliza lo que escribe la persona; devuelve el valor listo o un mensaje de error */
export function validarMedio(tipo: TipoMedioCobro, valor: string): { ok: true; valor: string } | { ok: false; error: string } {
  const v = valor.trim();
  if (!v) return { ok: false, error: "Escribe el dato para que te paguen." };
  if (infoMedio(tipo).esLink) {
    if (!/^https:\/\/[^\s]+$/.test(v)) return { ok: false, error: "El link debe empezar por https:// y no llevar espacios." };
    return { ok: true, valor: v };
  }
  if (tipo === "nequi" || tipo === "daviplata") {
    const tel = normalizarWhatsApp(v);
    if (!tel || !/^\+573\d{9}$/.test(tel)) return { ok: false, error: "Escribe un celular colombiano de 10 dígitos (empieza por 3)." };
    return { ok: true, valor: tel.slice(3) };
  }
  if (tipo === "breb" && v.length > 60) return { ok: false, error: "La llave es muy larga." };
  return { ok: true, valor: v };
}

/** Estado que ve la persona: un link activo cuya fecha ya pasó está «vencido» */
export function estadoLink(l: Pick<LinkCobro, "estado" | "vence_en">, hoy: string): EstadoLink | "vencido" {
  if (l.estado !== "activo") return l.estado;
  return l.vence_en && l.vence_en < hoy ? "vencido" : "activo";
}

export const ESTADO_LINK: Record<EstadoLink | "vencido", { texto: string; semaforo: "ok" | "warn" | "late" }> = {
  activo: { texto: "Por pagar", semaforo: "warn" },
  pagado: { texto: "Pagado", semaforo: "ok" },
  vencido: { texto: "Vencido", semaforo: "late" },
  anulado: { texto: "Anulado", semaforo: "late" },
};

export function urlLink(origen: string, token: string): string {
  return `${origen.replace(/\/$/, "")}/pagar/${token}`;
}

/** Mensaje para compartir el link por WhatsApp */
export function mensajeLink(d: { negocio: string; cliente: string | null; concepto: string; monto: number; url: string; vence: string | null }): string {
  const hola = d.cliente ? `Hola, ${d.cliente}.` : "Hola.";
  const vence = d.vence
    ? `, hasta el ${new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d.vence}T12:00:00Z`))}`
    : "";
  return `${hola} Te comparto el link para pagar ${d.concepto} por ${formatoMonto(d.monto)}${vence}:\n${d.url}\n\nAhí ves cómo pagarnos. ¡Gracias!\n\n${d.negocio}`;
}

export function resumenLinks(links: LinkCobro[], hoy: string): { porCobrar: number; activos: number; pagadosMes: number; cobradoMes: number } {
  const mes = hoy.slice(0, 7);
  const activos = links.filter((l) => estadoLink(l, hoy) === "activo");
  const pagadosMes = links.filter((l) => l.estado === "pagado" && l.pagado_en && l.pagado_en.slice(0, 7) === mes);
  return {
    porCobrar: activos.reduce((s, l) => s + l.monto, 0),
    activos: activos.length,
    pagadosMes: pagadosMes.length,
    cobradoMes: pagadosMes.reduce((s, l) => s + l.monto, 0),
  };
}

/* ───────── Demo: el link lleva sus datos (así se abre en otra pestaña sin servidor) ───────── */

const PREFIJO_DEMO = "demo.";

export function codificarLinkDemo(v: VistaLinkCobro): string {
  const json = JSON.stringify(v);
  const b64 = typeof btoa === "function" ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, "utf8").toString("base64");
  return PREFIJO_DEMO + b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodificarLinkDemo(token: string): VistaLinkCobro | null {
  if (!token.startsWith(PREFIJO_DEMO)) return null;
  try {
    const b64 = token.slice(PREFIJO_DEMO.length).replace(/-/g, "+").replace(/_/g, "/");
    const json = typeof atob === "function" ? decodeURIComponent(escape(atob(b64))) : Buffer.from(b64, "base64").toString("utf8");
    const v = JSON.parse(json) as VistaLinkCobro;
    return typeof v.concepto === "string" && typeof v.monto === "number" ? v : null;
  } catch {
    return null;
  }
}

export const esTokenDemo = (t: string) => t.startsWith(PREFIJO_DEMO);
