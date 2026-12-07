/**
 * Grupo «Poku Poku» del menú: compartir la app, dejar una reseña y hacer una donación.
 * Reglas puras (sin navegador) para poder probarlas:
 *  - Reseña: en iPhone y Android, la ficha de la tienda (cuando la app ya esté publicada y su enlace configurado);
 *    en el resto, o mientras no haya ficha, el WhatsApp de soporte. Sin ninguno de los dos, no sale.
 *  - Donación (Wompi): solo en la web y en Windows. Apple y Google no permiten pagos por fuera de su tienda dentro
 *    de las apps, así que en iPhone y Android no sale.
 * Los enlaces salen de variables (NEXT_PUBLIC_*), nunca fijos en el código.
 */
import type { Plataforma } from "@/lib/nativo/plataforma";

export interface EnlacesMenu {
  appStore?: string;
  playStore?: string;
  whatsapp?: string;
  donar?: string;
}

export const ENLACES_MENU: EnlacesMenu = {
  appStore: process.env.NEXT_PUBLIC_APP_STORE_URL,
  playStore: process.env.NEXT_PUBLIC_PLAY_STORE_URL,
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE,
  donar: process.env.NEXT_PUBLIC_DONAR_URL,
};

/** Dirección que se comparte: el sitio de Poku Poku (o, sin configurar, la app web) */
export const URL_COMPARTIR = process.env.NEXT_PUBLIC_SITIO_URL || "https://chris-planner2027.vercel.app";

export const TEXTO_COMPARTIR = "Estoy ordenando mi plata, mis hábitos y mis proyectos con Poku Poku, poco a poco. Pruébala:";

/** Enlace para dejar la reseña, o null si no hay dónde */
export function enlaceResena(p: Plataforma, e: EnlacesMenu): string | null {
  if (p === "ios" && e.appStore) return `${e.appStore}${e.appStore.includes("?") ? "&" : "?"}action=write-review`;
  if (p === "android" && e.playStore) return e.playStore;
  const numero = (e.whatsapp ?? "").replace(/\D/g, "");
  if (numero) return `https://wa.me/${numero}?text=${encodeURIComponent("Hola, Poku Poku. Esta es mi reseña de la App: ")}`;
  return null;
}

/** Enlace de donación (Wompi), o null donde no se puede mostrar */
export function enlaceDonar(p: Plataforma, e: EnlacesMenu): string | null {
  if (p === "ios" || p === "android") return null;
  return e.donar?.startsWith("https://") ? e.donar : null;
}
