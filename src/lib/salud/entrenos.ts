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

/** Lo que se levantó en un ejercicio un día: peso (kg) y repeticiones (en la plancha, segundos) */
export interface Carga {
  kg: number;
  reps: number;
}

export interface DatosEntrenos {
  version: 3;
  /** Fecha → detalle */
  detalles: Record<string, DetalleEntreno>;
  /** Id del hábito → fecha → marca */
  marcas: Record<string, MarcasHabito>;
  /** Fecha → ejercicio → carga (la mejor serie del día). Versión 3. */
  cargas: Record<string, Record<string, Carga>>;
  /** Último rango ya celebrado por grupo («pierna» → «oro-2»): cada subida se celebra una sola vez */
  rangosVistos: Record<string, string>;
}

/** Como mucho 7 días de pausa por mes calendario */
export const LIMITE_PAUSAS_MES = 7;

const ESTADOS_GUARDADOS = new Set(["no_fui", "pausa"]);
const MOTIVOS_VALIDOS = new Set(MOTIVOS.map((m) => m.value));

/**
 * Lee lo guardado (de cualquier versión) y lo deja en la versión 3. Ignora lo que no entiende.
 * v1 → v2: agrega `marcas`; v2 → v3: agrega `cargas` y `rangosVistos` (vacíos: nada se inventa).
 */
export function migrarEntrenos(c: Record<string, unknown>): DatosEntrenos {
  const marcas: DatosEntrenos["marcas"] = {};
  const v = typeof c.version === "number" ? c.version : 1;
  const crudas = v >= 2 && c.marcas && typeof c.marcas === "object" ? (c.marcas as Record<string, unknown>) : {};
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
  const cargas: DatosEntrenos["cargas"] = {};
  const crudasC = v >= 3 && c.cargas && typeof c.cargas === "object" ? (c.cargas as Record<string, unknown>) : {};
  for (const [fecha, porEj] of Object.entries(crudasC)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !porEj || typeof porEj !== "object") continue;
    const limpias: Record<string, Carga> = {};
    for (const [ej, x] of Object.entries(porEj as Record<string, unknown>)) {
      const k = x as Partial<Carga> | null;
      if (!k || !Number.isFinite(k.kg) || !Number.isFinite(k.reps) || k.kg! < 0 || k.reps! <= 0) continue;
      limpias[ej] = { kg: k.kg!, reps: k.reps! };
    }
    if (Object.keys(limpias).length) cargas[fecha] = limpias;
  }
  const rangosVistos = v >= 3 && c.rangosVistos && typeof c.rangosVistos === "object" ? { ...(c.rangosVistos as Record<string, string>) } : {};
  return { version: 3, detalles: (c.detalles as DatosEntrenos["detalles"]) ?? {}, marcas, cargas, rangosVistos };
}

export const almacenEntrenos = crearAlmacen<DatosEntrenos>(
  "lifeos:entrenos",
  () => ({ version: 3, detalles: {}, marcas: {}, cargas: {}, rangosVistos: {} }),
  migrarEntrenos,
);

/** Guarda (o borra, con null) lo que se levantó en un ejercicio ese día */
export function guardarCarga(fecha: string, ejercicio: string, carga: Carga | null) {
  almacenEntrenos.cambiar((x) => {
    const delDia = { ...(x.cargas[fecha] ?? {}) };
    if (carga) delDia[ejercicio] = carga;
    else delete delDia[ejercicio];
    const cargas = { ...x.cargas };
    if (Object.keys(delDia).length) cargas[fecha] = delDia;
    else delete cargas[fecha];
    return { ...x, cargas };
  });
}

/** La última carga anotada de un ejercicio (para empezar con el mismo peso) */
export function ultimaCarga(ejercicio: string, hasta?: string, datos: DatosEntrenos = almacenEntrenos.leer()): { fecha: string; carga: Carga } | null {
  const fechas = Object.keys(datos.cargas)
    .filter((f) => (!hasta || f <= hasta) && datos.cargas[f][ejercicio])
    .sort();
  const f = fechas[fechas.length - 1];
  return f ? { fecha: f, carga: datos.cargas[f][ejercicio] } : null;
}

/** Marca como celebrados los rangos actuales */
export function verRangos(vistos: Record<string, string>) {
  almacenEntrenos.cambiar((x) => ({ ...x, rangosVistos: { ...x.rangosVistos, ...vistos } }));
}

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
