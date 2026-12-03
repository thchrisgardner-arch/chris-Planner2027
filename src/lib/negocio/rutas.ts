/**
 * Rutas de Negocio que cambian entre la web y la app nativa (Capacitor).
 * La build nativa es HTML estático: no puede generar una página por cada cliente, así que allí el detalle
 * vive en /negocio/cliente/?id=… En la web se mantiene /negocio/clientes/<id>.
 */
import { esNativo } from "@/lib/nativo/plataforma";

export function rutaCliente(id: string) {
  return esNativo() ? `/negocio/cliente/?id=${encodeURIComponent(id)}` : `/negocio/clientes/${id}`;
}
