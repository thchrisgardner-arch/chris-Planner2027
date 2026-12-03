/**
 * Dirección de la API. En la web es relativa (/api/...). En la app nativa no hay servidor: las rutas de API
 * (con sus llaves secretas) siguen en Vercel y se llaman por su dirección completa. Las llaves nunca entran a la app.
 * NEXT_PUBLIC_API_BASE permite apuntar a otro despliegue (p. ej. una vista previa).
 */
import { esNativo } from "./plataforma";

const BASE_PRODUCCION = "https://chris-planner2027.vercel.app";

export function rutaApi(ruta: string) {
  if (!esNativo()) return ruta;
  return (process.env.NEXT_PUBLIC_API_BASE || BASE_PRODUCCION).replace(/\/$/, "") + ruta;
}
