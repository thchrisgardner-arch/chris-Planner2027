/**
 * Avisos de las apps de iPhone y Android: el teléfono los programa él mismo (notificaciones locales), sin servidor
 * y sin que nada salga del dispositivo. En el WebView de las apps no existe Web Push, por eso no sirve el camino
 * de la web.
 *
 * Usa los mismos mensajes que la web (lib/avisos/mensajes → armarAvisos): Brote con los hábitos, Tic con la agenda y
 * los gastos fijos, Centavo con los aportes y el principal con la racha. Se programa lo de hoy (las horas que aún no
 * pasan) y lo de mañana; cada vez que cambian los datos o los ajustes se borra lo programado y se vuelve a armar,
 * así nunca llega un aviso de algo que ya cumpliste. Además, avisos para volver a los 2, 4, 7 y 14 días
 * (avisosDeRegreso), que se borran y reinician cada vez que se abre la app.
 */
import type { EstadoAvisos } from "@/lib/avisos/almacen";
import { armarAvisos, horasDeRecordatorios, type Aviso } from "@/lib/avisos/mensajes";
import { addDays } from "@/utils/dates";

export interface AvisoProgramado extends Aviso {
  id: number;
  /** Fecha y hora locales del teléfono */
  cuando: Date;
}

/** Los avisos de esta app usan ids de 7100 a 7199 (el de prueba es 7199) */
const ID_BASE = 7100;
export const ID_PRUEBA = 7199;

const fechaLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Avisos de hoy (solo horas futuras), de mañana y los de regreso. Función pura: `ahora` es la hora del teléfono. */
export function planAvisos(estado: EstadoAvisos | null, ahora: Date): AvisoProgramado[] {
  if (!estado?.recordatorios || estado.version !== 2) return [];
  const horas = horasDeRecordatorios(estado);
  const hoy = fechaLocal(ahora);
  const out: AvisoProgramado[] = [];
  for (const fecha of [hoy, addDays(hoy, 1)]) {
    for (const hora of horas) {
      const [a, m, d] = fecha.split("-").map(Number);
      const cuando = new Date(a, m - 1, d, hora, 0, 0, 0);
      if (cuando.getTime() <= ahora.getTime() + 30_000) continue;
      for (const aviso of armarAvisos(estado, fecha, hora)) {
        out.push({ ...aviso, id: ID_BASE + out.length, cuando });
      }
    }
  }
  for (const a of avisosDeRegreso(estado, hoy)) out.push({ ...a, id: ID_BASE + out.length });
  return out.slice(0, ID_PRUEBA - ID_BASE);
}

/* ───────── Avisos para volver ─────────
 * Si la persona no abre la app, a los 2, 4, 7 y 14 días le escribe un asistente, a la hora de ese asistente.
 * Como todo se vuelve a programar al abrir la app, la cuenta empieza de cero cada vez: nunca llega un «día 7» a
 * quien ya volvió. Sin montos ni nombres de registros. */
type Voz = "centavo" | "brote" | "tic";
const REGRESO: { dias: number; voz: Voz; body: string; url: string }[] = [
  { dias: 2, voz: "centavo", body: "¿Anotamos lo de esta semana? Son 2 minutos y quedas al día.", url: "/?captura=1" },
  { dias: 4, voz: "brote", body: "Tu racha te espera, sin presión. Con un gasto retomamos.", url: "/?captura=1" },
  { dias: 7, voz: "tic", body: "¿Les damos una mirada a tus pagos fijos de esta semana?", url: "/finanzas?tab=fijos" },
  { dias: 14, voz: "centavo", body: "Aquí sigo cuando quieras. Tus cuentas están guardadas.", url: "/" },
];

/** Hora de cada asistente: la de su recordatorio, o la de siempre si lo apagaron */
function horaDe(voz: Voz, r: NonNullable<EstadoAvisos["recordatorios"]>) {
  if (voz === "brote") return r.habitos ?? 19;
  if (voz === "tic") return r.agenda ?? 8;
  return r.gastos ?? 21;
}

export function avisosDeRegreso(estado: EstadoAvisos, hoy: string): Omit<AvisoProgramado, "id">[] {
  const r = estado.recordatorios;
  if (!r || r.regreso === false) return [];
  const activa = (id: string) => {
    const v = estado.voces?.[id as Voz];
    return !!v && v.modo !== "nunca";
  };
  const out: Omit<AvisoProgramado, "id">[] = [];
  for (const paso of REGRESO) {
    // Si ese asistente está en «Nunca», lo dice otro que sí avise (primero el principal)
    const voz = [paso.voz, estado.principal, "centavo", "brote", "tic"].find((v): v is Voz => (v === "centavo" || v === "brote" || v === "tic") && activa(v));
    if (!voz) continue;
    const [a, m, d] = addDays(hoy, paso.dias).split("-").map(Number);
    out.push({
      title: estado.voces?.[voz]?.nombre || "Poku Poku",
      body: paso.body,
      url: paso.url,
      tag: "lifeos-regreso",
      cuando: new Date(a, m - 1, d, horaDe(voz, r), 0, 0, 0),
    });
  }
  return out;
}

/* ───────── Plugin (solo en las apps de Capacitor) ───────── */

const plugin = () => import("@capacitor/local-notifications").then((m) => m.LocalNotifications);

export type PermisoAvisos = "concedido" | "denegado" | "preguntar";

export async function permisoAvisos(): Promise<PermisoAvisos> {
  const { display } = await (await plugin()).checkPermissions();
  return display === "granted" ? "concedido" : display === "denied" ? "denegado" : "preguntar";
}

export async function pedirPermisoAvisos(): Promise<PermisoAvisos> {
  const { display } = await (await plugin()).requestPermissions();
  return display === "granted" ? "concedido" : display === "denied" ? "denegado" : "preguntar";
}

/** Borra los avisos que esta app dejó programados (no toca el de prueba si está por llegar) */
export async function borrarAvisos() {
  const ln = await plugin();
  const { notifications } = await ln.getPending();
  const nuestros = notifications.filter((n) => n.id >= ID_BASE && n.id < ID_PRUEBA);
  if (nuestros.length) await ln.cancel({ notifications: nuestros.map((n) => ({ id: n.id })) });
}

/** Vuelve a programar todo a partir del resumen del día */
export async function programarAvisos(estado: EstadoAvisos | null) {
  const ln = await plugin();
  await borrarAvisos();
  const plan = planAvisos(estado, new Date());
  if (!plan.length) return 0;
  await ln.schedule({
    notifications: plan.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      schedule: { at: a.cuando },
      extra: { url: a.url },
      group: a.tag,
    })),
  });
  return plan.length;
}

export async function avisoDePrueba(nombre: string) {
  const ln = await plugin();
  await ln.schedule({
    notifications: [{ id: ID_PRUEBA, title: nombre, body: "Así te llegan mis avisos. Nunca uno si ya cumpliste.", schedule: { at: new Date(Date.now() + 5000) }, extra: { url: "/configuracion" } }],
  });
}

/** Al tocar un aviso, abre la pantalla que corresponde. Devuelve la función que deja de escuchar. */
export async function escucharToques(navegar: (ruta: string) => void): Promise<() => void> {
  const escucha = await (await plugin()).addListener("localNotificationActionPerformed", ({ notification }) => {
    const url = (notification.extra as { url?: unknown } | undefined)?.url;
    if (typeof url === "string" && url.startsWith("/")) navegar(url);
  });
  return () => void escucha.remove();
}
