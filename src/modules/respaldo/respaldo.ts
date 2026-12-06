/**
 * Respaldo completo de Personal (.json): crear, leer y aplicar. Lo usan Configuración → Tus datos y, en la app
 * nativa, el aviso del primer arranque («¿Ya usabas Poku Poku?»). Un solo formato para web, iPhone y Mac.
 * Negocio no viaja aquí: vive en la nube y se separa de Personal.
 */
import { almacenDocumentos } from "@/lib/proyectos/documentos";
import { almacenVistas } from "@/lib/proyectos/vistas";
import { almacenDinero } from "@/lib/proyectos/avisosDinero";
import { almacenEntrenos } from "@/lib/salud/entrenos";
import { almacenAportes } from "@/lib/finanzas/aportes";
import { almacenConceptos } from "@/modules/finance/EnQueSeVa";
import { almacenRecomendar } from "@/lib/recomendar";
import { almacenCobrosIgnorados } from "@/lib/finanzas/cobrosRepetidos";
import { almacenPresupuestos } from "@/lib/finanzas/presupuestos";
import { almacenPlanDeudas } from "@/lib/finanzas/planDeudas";
import { almacenPlanAhorro } from "@/lib/finanzas/fondoEmergencia";
import { almacenFugas } from "@/lib/finanzas/fugas";
import { exportarAsistentes } from "@/lib/asistentes/estado";
import { exportarProgreso } from "@/modules/asistentes/Gamificacion";
import { guardarArchivo, leerArchivo, leerEspacio } from "@/lib/proyectos/espacio";
import { almacenCaptura } from "@/lib/captura/aprendizaje";
import { almacenAnimo } from "@/lib/animoUsuario";
import { almacenEnfoque } from "@/modules/enfoque/ModoEnfoque";
import { almacenConexiones } from "@/modules/asistentes/ConexionDelDia";
import { almacenPagosFijos } from "@/lib/finanzas/pagosFijos";
import { TABLES, type Database, type Profile } from "@/types/db";

/** Claves extra del navegador que viajan en el respaldo (perfil físico, espacio de proyectos, captura y pagos fijos) */
export const EXTRAS = {
  salud: "lifeos:salud",
  espacio: "lifeos:espacio",
  captura: almacenCaptura.clave,
  pagosFijos: almacenPagosFijos.clave,
  animo: almacenAnimo.clave,
  enfoque: almacenEnfoque.clave,
  conexiones: almacenConexiones.clave,
  documentos: almacenDocumentos.clave,
  vistas: almacenVistas.clave,
  dinero: almacenDinero.clave,
  entrenos: almacenEntrenos.clave,
  aportes: almacenAportes.clave,
  conceptos: almacenConceptos.clave,
  recomendar: almacenRecomendar.clave,
  cobrosIgnorados: almacenCobrosIgnorados.clave,
  presupuestos: almacenPresupuestos.clave,
  planDeudas: almacenPlanDeudas.clave,
  planAhorro: almacenPlanAhorro.clave,
  fugas: almacenFugas.clave,
} as const;
type Extra = keyof typeof EXTRAS;

export type Respaldo = {
  app?: string;
  exported_at?: string;
  profile?: Profile | null;
  data?: Record<string, unknown>;
  asistentes?: unknown;
  progreso?: unknown;
  notasVoz?: { id: string; tipo?: string; audio: string }[];
} & Partial<Record<Extra, unknown>>;

const leerExtra = (k: string) => {
  try {
    const raw = window.localStorage.getItem(k);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const aDataUrl = (blob: Blob) =>
  new Promise<string>((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(blob);
  });

export const nombreRespaldo = (hoy: string) => `life-for-life-respaldo-${hoy}.json`;

/** Arma el respaldo completo de este dispositivo */
export async function crearRespaldo(db: Database, profile: Profile | null): Promise<Respaldo> {
  // Notas de voz con su audio (en base64): así el respaldo se restaura completo en otro equipo
  const notasVoz: { id: string; tipo: string; audio: string }[] = [];
  for (const v of leerEspacio().voz) {
    const blob = await leerArchivo(v.id);
    if (blob) notasVoz.push({ id: v.id, tipo: blob.type || v.tipo, audio: await aDataUrl(blob) });
  }
  const extras = Object.fromEntries((Object.keys(EXTRAS) as Extra[]).map((k) => [k, leerExtra(EXTRAS[k])]));
  return {
    app: "Poku Poku",
    exported_at: new Date().toISOString(),
    profile,
    data: db,
    asistentes: exportarAsistentes(),
    progreso: exportarProgreso(),
    ...extras,
    notasVoz,
  };
}

export type Lectura = { ok: true; respaldo: Respaldo; registros: number; fecha: string } | { ok: false; error: string };

/** Lee y valida el texto de un archivo de respaldo */
export function leerRespaldo(texto: string): Lectura {
  let r: Respaldo;
  try {
    r = JSON.parse(texto);
  } catch {
    return { ok: false, error: "Ese archivo no es un respaldo válido (no es JSON)." };
  }
  if (!r?.data || !TABLES.some((t) => Array.isArray(r.data![t]))) return { ok: false, error: "Ese archivo no parece un respaldo de Poku Poku." };
  const registros = TABLES.reduce((n, t) => n + (Array.isArray(r.data![t]) ? (r.data![t] as unknown[]).length : 0), 0);
  const fecha = r.exported_at ? new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" }).format(new Date(r.exported_at)) : "fecha desconocida";
  return { ok: true, respaldo: r, registros, fecha };
}

/** Escribe el respaldo en este dispositivo (reemplaza lo actual). Después conviene recargar la página. */
export async function aplicarRespaldo(r: Respaldo, importAll: (data: Database, profile: Profile | null) => Promise<void>) {
  const escribir = (k: string, v: unknown) => (v == null ? window.localStorage.removeItem(k) : window.localStorage.setItem(k, JSON.stringify(v)));
  if (r.asistentes) escribir("lifeos:asistentes", r.asistentes);
  if (r.progreso) escribir("lifeos:progreso", r.progreso);
  for (const k of Object.keys(EXTRAS) as Extra[]) if (r[k]) escribir(EXTRAS[k], r[k]);
  // Audios de las notas de voz
  for (const n of Array.isArray(r.notasVoz) ? r.notasVoz : []) {
    if (typeof n?.id !== "string" || typeof n.audio !== "string" || !n.audio.startsWith("data:")) continue;
    await guardarArchivo(n.id, await (await fetch(n.audio)).blob());
  }
  await importAll(r.data as unknown as Database, r.profile ?? null);
}
