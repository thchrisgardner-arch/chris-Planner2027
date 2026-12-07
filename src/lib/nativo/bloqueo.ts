/**
 * Bloqueo de las apps de iPhone y Android con Face ID, Touch ID, huella o la clave del teléfono.
 * Opcional (Configuración → Datos). No hay una clave propia de Poku Poku: se usa la del teléfono, así nunca se
 * olvida y nada se guarda. Es una cortina de privacidad: los datos siguen en el teléfono como siempre.
 *  - Al abrir la app, si está activo, pide desbloquear.
 *  - Al volver a la app, pide desbloquear si pasó el tiempo elegido (al salir, 1 minuto o 5 minutos).
 */
import { esCapacitor } from "./plataforma";

export type TrasSegundos = 0 | 60 | 300;
export interface ConfigBloqueo {
  activo: boolean;
  /** Segundos fuera de la app antes de volver a pedir desbloqueo */
  tras: TrasSegundos;
}

const CLAVE = "poku:bloqueo";
export const BLOQUEO_DEFECTO: ConfigBloqueo = { activo: false, tras: 60 };

export const OPCIONES_TRAS: { value: TrasSegundos; label: string }[] = [
  { value: 0, label: "Apenas salgas de la app" },
  { value: 60, label: "Después de 1 minuto" },
  { value: 300, label: "Después de 5 minutos" },
];

const oyentes = new Set<() => void>();
let cache: ConfigBloqueo | null = null;

export function leerBloqueo(): ConfigBloqueo {
  if (cache) return cache;
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as Partial<ConfigBloqueo> | null;
    cache = { activo: !!c?.activo, tras: c?.tras === 0 || c?.tras === 300 ? c.tras : 60 };
  } catch {
    cache = BLOQUEO_DEFECTO;
  }
  return cache;
}

export function guardarBloqueo(c: ConfigBloqueo) {
  cache = c;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(c));
  } catch {
    /* sin acceso al almacenamiento */
  }
  oyentes.forEach((f) => f());
}

export function suscribirBloqueo(f: () => void) {
  oyentes.add(f);
  return () => void oyentes.delete(f);
}

/** ¿Hay que pedir desbloqueo al volver? `salio` y `ahora` en milisegundos */
export function debeBloquear(c: ConfigBloqueo, salio: number | null, ahora: number): boolean {
  if (!c.activo || salio === null) return false;
  return ahora - salio >= c.tras * 1000;
}

/* ───────── Plugin (solo en las apps de Capacitor) ───────── */

export type Biometria = "face-id" | "touch-id" | "huella" | "rostro" | "clave";

export interface Disponible {
  disponible: boolean;
  biometria: Biometria;
}

const plugin = () => import("@capgo/capacitor-native-biometric");

/** ¿El teléfono tiene Face ID, huella o al menos una clave de pantalla? */
export async function disponibilidad(): Promise<Disponible> {
  if (!esCapacitor()) return { disponible: false, biometria: "clave" };
  const { NativeBiometric, BiometryType } = await plugin();
  const r = await NativeBiometric.isAvailable({ useFallback: true });
  const biometria: Biometria =
    r.biometryType === BiometryType.FACE_ID
      ? "face-id"
      : r.biometryType === BiometryType.TOUCH_ID
        ? "touch-id"
        : r.biometryType === BiometryType.FINGERPRINT || r.biometryType === BiometryType.MULTIPLE
          ? "huella"
          : r.biometryType === BiometryType.FACE_AUTHENTICATION
            ? "rostro"
            : "clave";
  return { disponible: r.isAvailable || r.deviceIsSecure, biometria };
}

export const NOMBRE_BIOMETRIA: Record<Biometria, string> = {
  "face-id": "Face ID",
  "touch-id": "Touch ID",
  huella: "tu huella",
  rostro: "tu rostro",
  clave: "la clave del teléfono",
};

/** Pide Face ID, huella o la clave del teléfono. true si la persona se identificó. */
export async function verificar(motivo = "Desbloquea Poku Poku"): Promise<boolean> {
  const { NativeBiometric, BiometryType } = await plugin();
  try {
    await NativeBiometric.verifyIdentity({
      reason: motivo,
      title: "Poku Poku",
      subtitle: motivo,
      useFallback: true,
      fallbackTitle: "Usar la clave",
      maxAttempts: 5,
      // Android: biometría o la clave del teléfono en el mismo cuadro
      allowedBiometryTypes: [BiometryType.FINGERPRINT, BiometryType.FACE_AUTHENTICATION, BiometryType.IRIS_AUTHENTICATION, BiometryType.DEVICE_CREDENTIAL],
    });
    return true;
  } catch {
    return false;
  }
}
