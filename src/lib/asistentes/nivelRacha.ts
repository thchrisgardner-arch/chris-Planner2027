/**
 * Nivel visual de la racha: el personaje principal la muestra con sus animaciones
 * (public/asistentes/racha/video/<id>-<nivel>.mp4, generadas con scripts/racha).
 *
 *   normal        1 a 6 días (o sin racha)
 *   brillo        desde 7 días: le brillan los ojos
 *   ojos-candela  desde 30 días
 *   candela       desde 100 días: en candela
 *   congelado     la racha sigue viva gracias a los protectores, pero llevas días sin anotar nada
 *   bravo         tienes racha y hoy, desde las 6 p. m., todavía no has anotado nada
 */
import { addDays } from "@/utils/dates";
import type { Progreso } from "./progreso";

export type NivelRacha = "normal" | "brillo" | "ojos-candela" | "candela" | "congelado" | "bravo";

export const NIVELES_ANIMADOS: Exclude<NivelRacha, "normal">[] = ["brillo", "ojos-candela", "candela", "congelado", "bravo"];

/** Hora (local) desde la que el personaje se pone bravo si hoy no has anotado nada */
export const HORA_BRAVO = 18;

export function nivelPorDias(dias: number): NivelRacha {
  if (dias >= 100) return "candela";
  if (dias >= 30) return "ojos-candela";
  if (dias >= 7) return "brillo";
  return "normal";
}

export function nivelRacha(racha: Pick<Progreso["racha"], "actual" | "ultimoDia" | "diasActivos">, today: string, hora: number): NivelRacha {
  if (racha.actual <= 0) return "normal";
  const hoyHecho = racha.diasActivos.includes(today);
  // Ayer tampoco hubo actividad y la racha sigue: la salvó un protector → congelada
  if (!hoyHecho && racha.ultimoDia && racha.ultimoDia < addDays(today, -1)) return "congelado";
  if (!hoyHecho && hora >= HORA_BRAVO) return "bravo";
  return nivelPorDias(racha.actual);
}

/** Fondo de cada nivel (mismo color que el fondo de su animación) */
export const FONDO_RACHA: Record<NivelRacha, string> = {
  normal: "bg-card",
  brillo: "bg-[linear-gradient(160deg,#86f27a,#2fbf4f)]",
  "ojos-candela": "bg-[linear-gradient(180deg,#e2501f,#f4a62a_70%,#ffd84d)]",
  candela: "bg-[radial-gradient(circle_at_50%_55%,#ffcf4a,#ff9a1f_55%,#f2780f)]",
  congelado: "bg-[linear-gradient(180deg,#d6f1ff,#6fb6ec)]",
  bravo: "bg-[radial-gradient(circle_at_50%_55%,#1e1e1e,#050505)]",
};

/** El texto va oscuro solo sobre el hielo; en el resto, blanco */
export const TEXTO_OSCURO: Record<NivelRacha, boolean> = { normal: true, brillo: false, "ojos-candela": false, candela: false, congelado: true, bravo: false };
