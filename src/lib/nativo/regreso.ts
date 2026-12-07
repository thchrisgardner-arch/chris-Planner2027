/**
 * Regreso a la app después de iniciar sesión (Supabase: enlace del correo o Google).
 * En la web se vuelve a la misma página (https://…). En la app nativa el origen es capacitor://localhost, que
 * Supabase no puede abrir: se vuelve con el esquema propio pokupoku:// (registrado en ios/App/App/Info.plist, en
 * android/app/src/main/AndroidManifest.xml y permitido en Supabase → Authentication → URL Configuration → Redirect URLs: «pokupoku://**»).
 */
import { esNativo } from "./plataforma";

export const ESQUEMA = "pokupoku";

/** URL a la que Supabase debe devolver a la persona. `ruta` es interna: «/negocio/entrar?siguiente=…» */
export function urlDeRegreso(ruta: string, nativo = esNativo(), origen = typeof window !== "undefined" ? window.location.origin : ""): string {
  const limpia = ruta.startsWith("/") ? ruta : `/${ruta}`;
  return nativo ? `${ESQUEMA}://${limpia.slice(1)}` : `${origen}${limpia}`;
}

export interface Regreso {
  /** Ruta interna a la que se vuelve («/negocio/entrar?siguiente=%2Fnegocio») */
  ruta: string;
  accessToken?: string;
  refreshToken?: string;
  /** Flujo PKCE (por si se activa algún día) */
  code?: string;
  /** Supabase devolvió un error (enlace vencido, permiso negado…) */
  error?: string;
}

/** Lee un enlace pokupoku://… (null si no es nuestro). Nunca devuelve rutas externas. */
export function leerRegreso(url: string): Regreso | null {
  const prefijo = `${ESQUEMA}://`;
  if (!url.toLowerCase().startsWith(prefijo)) return null;
  let resto = url.slice(prefijo.length);
  let hash = "";
  const h = resto.indexOf("#");
  if (h >= 0) {
    hash = resto.slice(h + 1);
    resto = resto.slice(0, h);
  }
  let consulta = "";
  const q = resto.indexOf("?");
  if (q >= 0) {
    consulta = resto.slice(q + 1);
    resto = resto.slice(0, q);
  }
  const ruta = `/${resto.replace(/^\/+/, "")}`;
  // Solo rutas internas sencillas: nada de «//otro-sitio» ni esquemas
  if (!/^\/[a-z0-9\-/]*$/i.test(ruta)) return { ruta: "/" };

  const params = new URLSearchParams(consulta);
  const fragmento = new URLSearchParams(hash);
  const toma = (k: string) => fragmento.get(k) ?? params.get(k) ?? undefined;
  const accessToken = toma("access_token");
  const refreshToken = toma("refresh_token");
  const code = toma("code");
  const error = toma("error_description") ?? toma("error");

  // Lo que es de la sesión no se queda en la ruta (no debe verse ni guardarse en el historial)
  for (const k of ["access_token", "refresh_token", "code", "error", "error_code", "error_description", "expires_in", "expires_at", "token_type", "type", "provider_token", "provider_refresh_token"]) params.delete(k);
  const qs = params.toString();

  const r: Regreso = { ruta: qs ? `${ruta}?${qs}` : ruta };
  if (accessToken && refreshToken) {
    r.accessToken = accessToken;
    r.refreshToken = refreshToken;
  }
  if (code) r.code = code;
  if (error) r.error = error.replace(/\+/g, " ");
  return r;
}
