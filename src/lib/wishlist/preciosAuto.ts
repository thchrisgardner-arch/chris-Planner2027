/**
 * Precios de la Wishlist al día: al abrir la Wishlist, la app vuelve a leer el enlace de cada deseo pendiente
 * (una vez al día como máximo) y, si la tienda cambió el precio, lo actualiza y recuerda el anterior para
 * mostrar «Bajó» o «Subió». El registro vive en el dispositivo (localStorage; en el demo, solo en memoria).
 */
import { crearAlmacen } from "@/lib/almacenLocal";
import { monedaDe } from "@/lib/monedas";
import type { WishlistItem } from "@/types/db";

export interface RegistroPrecio {
  /** Última vez que se leyó el enlace (ISO) */
  revisado: string;
  /** Precio que tenía antes del último cambio */
  anterior?: number;
  /** Cuándo cambió por última vez (ISO) */
  cambio?: string;
}

export const almacenPreciosWishlist = crearAlmacen<{ version: 1; items: Record<string, RegistroPrecio> }>(
  "lifeos:wishlist-precios",
  () => ({ version: 1, items: {} }),
  (c) => ({ version: 1, items: typeof c.items === "object" && c.items ? (c.items as Record<string, RegistroPrecio>) : {} }),
);

const UN_DIA = 24 * 60 * 60 * 1000;
/** Deseos que se revisan por visita, para no llenar de peticiones a las tiendas */
export const MAX_POR_VISITA = 8;

/** ¿Toca revisar este deseo? Solo pendientes con enlace y sin revisar en las últimas 24 horas */
export function debeRevisar(w: Pick<WishlistItem, "link" | "status">, registro: RegistroPrecio | undefined, ahora: Date) {
  if (!w.link || !/^https?:\/\//i.test(w.link)) return false;
  if (w.status === "comprado" || w.status === "descartado") return false;
  if (!registro) return true;
  const t = Date.parse(registro.revisado);
  return Number.isNaN(t) || ahora.getTime() - t >= UN_DIA;
}

/** Precio nuevo a guardar, o null si no cambia (o si la tienda lo da en otra moneda) */
export function precioNuevo(w: Pick<WishlistItem, "price" | "currency">, leido: { price: number | null; currency: string | null }): number | null {
  if (leido.price === null || !Number.isFinite(leido.price) || leido.price <= 0) return null;
  const monedaLeida = leido.currency === "USD" || leido.currency === "EUR" || leido.currency === "COP" ? leido.currency : null;
  if (monedaLeida && monedaLeida !== monedaDe(w)) return null;
  const nuevo = monedaDe(w) === "COP" ? Math.round(leido.price) : Math.round(leido.price * 100) / 100;
  return nuevo === w.price ? null : nuevo;
}

/** Cambio que se muestra en la tarjeta: positivo si bajó, negativo si subió */
export function cambioPrecio(w: Pick<WishlistItem, "price">, registro: RegistroPrecio | undefined) {
  if (!registro?.anterior || registro.anterior === w.price) return null;
  return { bajo: w.price < registro.anterior, diferencia: Math.abs(registro.anterior - w.price), anterior: registro.anterior };
}
