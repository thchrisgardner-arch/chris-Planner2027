/**
 * Recargar y Transferir (D4) · DEMO. Poku Poku NUNCA mueve dinero: estas reglas validan como si fuera
 * de verdad (formatos colombianos, topes, doble confirmación) para que el diseño quede listo si un día
 * se conecta a un aliado con licencia. Montos en centavos, como en todo el espacio Negocio.
 */
import { formatoMonto } from "./cartera";
import type { SimulacionPago } from "./tipos";

export const AVISO_DEMO = "Simulación: Poku Poku no mueve dinero";
export const SELLO_DEMO = "DEMO · no se movió dinero";

/* ───────── Recargar ───────── */

export type TipoRecarga = "celular" | "datos" | "transporte";

export const TIPOS_RECARGA: { id: TipoRecarga; nombre: string; ayuda: string }[] = [
  { id: "celular", nombre: "Recarga de celular", ayuda: "Saldo para llamadas y mensajes." },
  { id: "datos", nombre: "Paquete de datos", ayuda: "Internet para el celular." },
  { id: "transporte", nombre: "Tarjeta Transmetro", ayuda: "Pasajes del sistema de Barranquilla." },
];

export const OPERADORES = [
  { id: "claro", nombre: "Claro" },
  { id: "movistar", nombre: "Movistar" },
  { id: "tigo", nombre: "Tigo" },
  { id: "wom", nombre: "WOM" },
] as const;
export type Operador = (typeof OPERADORES)[number]["id"];

/** Montos rápidos en centavos: $5.000, $10.000, $20.000, $50.000 */
export const MONTOS_RAPIDOS = [500_000, 1_000_000, 2_000_000, 5_000_000];

export const LIMITES = {
  recarga: { min: 100_000, max: 20_000_000 }, // $1.000 a $200.000
  transferencia: { min: 100_000, max: 1_000_000_000 }, // $1.000 a $10.000.000
} as const;

/** Arriba de $1.000.000 se pide confirmar dos veces */
export const DOBLE_CONFIRMACION = 100_000_000;

/** Celular colombiano: 10 dígitos que empiezan por 3 (acepta +57, espacios y guiones). Devuelve los 10 dígitos o null. */
export function normalizarCelular(texto: string): string | null {
  let d = texto.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("57")) d = d.slice(2);
  return /^3\d{9}$/.test(d) ? d : null;
}

/** Número de tarjeta Transmetro (en la demo: entre 8 y 16 dígitos) */
export function normalizarTarjeta(texto: string): string | null {
  const d = texto.replace(/\D/g, "");
  return /^\d{8,16}$/.test(d) ? d : null;
}

/* ───────── Transferir ───────── */

export type DestinoTransferencia = "llave" | "cuenta" | "contacto";

export type TipoLlave = "celular" | "correo" | "documento" | "alfanumerica";

export const NOMBRE_LLAVE: Record<TipoLlave, string> = {
  celular: "Celular",
  correo: "Correo",
  documento: "Documento",
  alfanumerica: "Llave alfanumérica",
};

/** Reconoce una llave Bre-B: celular, correo, documento (5 a 12 dígitos) o alfanumérica (@ y 3 a 20 letras o números) */
export function tipoLlave(texto: string): { tipo: TipoLlave; valor: string } | null {
  const t = texto.trim();
  if (!t) return null;
  if (t.startsWith("@")) return /^@[a-zA-Z0-9]{3,20}$/.test(t) ? { tipo: "alfanumerica", valor: t.toLowerCase() } : null;
  if (t.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) ? { tipo: "correo", valor: t.toLowerCase() } : null;
  const cel = normalizarCelular(t);
  if (cel) return { tipo: "celular", valor: cel };
  if (/^[\d\s.-]+$/.test(t)) {
    const d = t.replace(/\D/g, "");
    if (/^\d{5,12}$/.test(d)) return { tipo: "documento", valor: d };
  }
  return null;
}

export const BANCOS = [
  "Bancolombia",
  "Davivienda",
  "Banco de Bogotá",
  "BBVA",
  "Banco de Occidente",
  "Banco Popular",
  "Banco AV Villas",
  "Banco Caja Social",
  "Scotiabank Colpatria",
  "Banco Agrario",
  "Itaú",
  "Banco Falabella",
  "Nequi",
  "Daviplata",
  "Nu",
  "Lulo Bank",
];

export type TipoCuenta = "ahorros" | "corriente";

export interface CuentaDestino {
  banco: string;
  tipo: TipoCuenta;
  numero: string;
  titular: string;
}

/** Errores de una cuenta, por campo (vacío si está bien) */
export function validarCuenta(c: CuentaDestino): Partial<Record<keyof CuentaDestino, string>> {
  const e: Partial<Record<keyof CuentaDestino, string>> = {};
  if (!BANCOS.includes(c.banco)) e.banco = "Elige el banco.";
  if (!/^\d{6,20}$/.test(c.numero.replace(/[\s-]/g, ""))) e.numero = "El número de cuenta tiene entre 6 y 20 dígitos.";
  if (c.titular.trim().length < 3) e.titular = "Escribe el nombre del titular.";
  return e;
}

/* ───────── Comunes ───────── */

/** «Ingresa un valor entre $1.000 y $200.000» o null si está bien */
export function errorMonto(monto: number | null, tipo: keyof typeof LIMITES): string | null {
  const { min, max } = LIMITES[tipo];
  if (!monto || monto < min || monto > max) return `Ingresa un valor entre ${formatoMonto(min)} y ${formatoMonto(max)}.`;
  return null;
}

/** Deja ver solo los últimos 4 (en el historial nunca se guarda el número completo) */
export function enmascarar(numero: string): string {
  const d = numero.replace(/\D/g, "");
  return d.length <= 4 ? d : `•••• ${d.slice(-4)}`;
}

/** Texto corto del destino para el resumen y el historial */
export function textoDestino(s: Pick<SimulacionPago, "tipo" | "datos">): string {
  const d = s.datos;
  if (s.tipo === "recarga") {
    const tipo = TIPOS_RECARGA.find((t) => t.id === d.recarga)?.nombre ?? "Recarga";
    const op = OPERADORES.find((o) => o.id === d.operador)?.nombre;
    return [tipo, op, d.numero].filter(Boolean).join(" · ");
  }
  if (d.destino === "cuenta") return [d.banco, d.tipo_cuenta === "corriente" ? "Corriente" : "Ahorros", d.numero, d.titular].filter(Boolean).join(" · ");
  return [d.titular, d.llave].filter(Boolean).join(" · ");
}

/** Mensaje del comprobante para WhatsApp. Siempre dice que es una demo. */
export function mensajeComprobante(s: SimulacionPago, negocio: string): string {
  const que = s.tipo === "recarga" ? "Recarga" : "Transferencia";
  return [
    `${que} de ${formatoMonto(s.monto)} · ${negocio}`,
    textoDestino(s),
    `Referencia: ${s.referencia}`,
    SELLO_DEMO,
  ].join("\n");
}

/** Categoría sugerida al «Anotar como gasto en mi caja» */
export function categoriaSugerida(s: Pick<SimulacionPago, "tipo" | "datos">): string {
  if (s.tipo === "recarga") return s.datos.recarga === "transporte" ? "Transporte" : "Servicios";
  return "Otros gastos";
}
