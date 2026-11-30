/**
 * Datos de cada día de entrenamiento (`lifeos:entrenos`), además del hábito «Entrenar»:
 *
 *  - Estado del día: «Fui» es el registro del hábito (habit_logs), igual que siempre, así el inicio,
 *    los hábitos, el XP y la racha lo siguen entendiendo. «No fui» y «Pausa» (con un motivo opcional)
 *    se guardan aquí, por hábito y fecha. «Sin marcar» es no tener nada.
 *  - Detalle opcional de un día entrenado: tipo y duración.
 *
 * Versión 2 (2026-11-30): agrega `marcas`. La migración desde la versión 1 no convierte nada: lo que
 * estaba marcado ya es «Fui» (está en habit_logs) y lo que no, queda sin marcar (nunca «No fui»).
 * Funciona sin conexión; viaja en el respaldo y, con la copia en la nube encendida, se sincroniza
 * (documento «entrenos»).
 */
import { crearAlmacen } from "@/lib/almacenLocal";

export type TipoEntreno = "fuerza" | "cardio" | "pierna" | "tren-superior" | "otro";

export const TIPOS_ENTRENO: { value: TipoEntreno; label: string }[] = [
  { value: "fuerza", label: "Fuerza" },
  { value: "cardio", label: "Cardio" },
  { value: "pierna", label: "Pierna" },
  { value: "tren-superior", label: "Tren superior" },
  { value: "otro", label: "Otro" },
];

export interface DetalleEntreno {
  tipo: TipoEntreno | null;
  minutos: number | null;
}

/** Estado de un día. «fui» vive en habit_logs; los otros dos, aquí. */
export type EstadoEntreno = "fui" | "no_fui" | "pausa";
export type MotivoEntreno = "trabajo" | "cansancio" | "enfermo" | "viaje" | "otro";

export const MOTIVOS: { value: MotivoEntreno; label: string }[] = [
  { value: "trabajo", label: "Trabajo" },
  { value: "cansancio", label: "Cansancio" },
  { value: "enfermo", label: "Enfermo" },
  { value: "viaje", label: "Viaje" },
  { value: "otro", label: "Otro" },
];

export interface MarcaEntreno {
  estado: Exclude<EstadoEntreno, "fui">;
  motivo?: MotivoEntreno;
}

/** Marcas de un hábito: fecha (YYYY-MM-DD) → «No fui» o «Pausa» */
export type MarcasHabito = Record<string, MarcaEntreno>;

export interface DatosEntrenos {
  version: 2;
  /** Fecha → detalle */
  detalles: Record<string, DetalleEntreno>;
  /** Id del hábito → fecha → marca */
  marcas: Record<string, MarcasHabito>;
}

/** Como mucho 7 días de pausa por mes calendario */
export const LIMITE_PAUSAS_MES = 7;

const ESTADOS_GUARDADOS = new Set(["no_fui", "pausa"]);
const MOTIVOS_VALIDOS = new Set(MOTIVOS.map((m) => m.value));

/** Lee lo guardado (de cualquier versión) y lo deja en la versión 2. Ignora lo que no entiende. */
export function migrarEntrenos(c: Record<string, unknown>): DatosEntrenos {
  const marcas: DatosEntrenos["marcas"] = {};
  const crudas = c.version === 2 && c.marcas && typeof c.marcas === "object" ? (c.marcas as Record<string, unknown>) : {};
  for (const [habitId, porFecha] of Object.entries(crudas)) {
    if (!porFecha || typeof porFecha !== "object") continue;
    const limpias: MarcasHabito = {};
    for (const [fecha, m] of Object.entries(porFecha as Record<string, unknown>)) {
      const x = m as Partial<MarcaEntreno> | null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !x || !ESTADOS_GUARDADOS.has(x.estado as string)) continue;
      limpias[fecha] = { estado: x.estado as MarcaEntreno["estado"], ...(x.motivo && MOTIVOS_VALIDOS.has(x.motivo) ? { motivo: x.motivo } : {}) };
    }
    if (Object.keys(limpias).length) marcas[habitId] = limpias;
  }
  return { version: 2, detalles: (c.detalles as DatosEntrenos["detalles"]) ?? {}, marcas };
}

export const almacenEntrenos = crearAlmacen<DatosEntrenos>("lifeos:entrenos", () => ({ version: 2, detalles: {}, marcas: {} }), migrarEntrenos);

const SIN_MARCAS: MarcasHabito = Object.freeze({}) as MarcasHabito;

/** Marcas («No fui» y «Pausa») de un hábito */
export const marcasDe = (habitId: string, datos: DatosEntrenos = almacenEntrenos.leer()): MarcasHabito => datos.marcas[habitId] ?? SIN_MARCAS;

/** Días en pausa de un hábito (no rompen su racha ni cuentan en el porcentaje) */
export function pausasDe(habitId: string, datos: DatosEntrenos = almacenEntrenos.leer()): Set<string> {
  const m = marcasDe(habitId, datos);
  return new Set(Object.keys(m).filter((f) => m[f].estado === "pausa"));
}

/** Pausas de un hábito en el mes (YYYY-MM) */
export const pausasEnMes = (marcas: MarcasHabito, mes: string) => Object.entries(marcas).filter(([f, m]) => m.estado === "pausa" && f.startsWith(mes)).length;

/** Guarda «No fui» / «Pausa», o borra la marca (null). «Fui» no se guarda aquí: es el registro del hábito. */
export function guardarMarca(habitId: string, fecha: string, marca: MarcaEntreno | null) {
  almacenEntrenos.cambiar((x) => {
    const propias = { ...(x.marcas[habitId] ?? {}) };
    if (marca) propias[fecha] = marca;
    else delete propias[fecha];
    const marcas = { ...x.marcas };
    if (Object.keys(propias).length) marcas[habitId] = propias;
    else delete marcas[habitId];
    return { ...x, marcas };
  });
}

export function guardarDetalle(fecha: string, d: DetalleEntreno | null) {
  almacenEntrenos.cambiar((x) => {
    const detalles = { ...x.detalles };
    if (!d || (!d.tipo && !d.minutos)) delete detalles[fecha];
    else detalles[fecha] = d;
    return { ...x, detalles };
  });
}

/** "Pierna · 45 min" */
export function textoDetalle(d: DetalleEntreno | undefined): string | null {
  if (!d) return null;
  const partes = [d.tipo ? TIPOS_ENTRENO.find((t) => t.value === d.tipo)?.label : null, d.minutos ? `${d.minutos} min` : null].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}
