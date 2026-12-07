/**
 * Avisos de las apps de iPhone y Android: el teléfono los programa él mismo (notificaciones locales), sin servidor
 * y sin que nada salga del dispositivo. En el WebView de las apps no existe Web Push, por eso no sirve el camino
 * de la web.
 *
 * Usa los mismos mensajes que la web (lib/avisos/mensajes → armarAvisos): Brote con los hábitos, Tic con la agenda y
 * los gastos fijos, Centavo con los aportes y el principal con la racha. Se programa lo de hoy (las horas que aún no
 * pasan) y lo de mañana; cada vez que cambian los datos o los ajustes se borra lo programado y se vuelve a armar,
 * así nunca llega un aviso de algo que ya cumpliste.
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

/** Avisos de hoy (solo horas futuras) y de mañana. Función pura: `ahora` es la hora del teléfono. */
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
  return out.slice(0, ID_PRUEBA - ID_BASE);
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
