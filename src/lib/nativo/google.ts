/**
 * «Continuar con Google» en todas las plataformas.
 *  - Android: hoja nativa de cuentas de Google (plugin @capgo/capacitor-social-login, Credential Manager), sin
 *    navegador. Google entrega un idToken y Supabase lo canjea con signInWithIdToken.
 *  - Web, iPhone/Mac y Windows: OAuth de Supabase (en la app, en el navegador del sistema, y vuelve con pokupoku://).
 *
 * El Client ID web de Google no es secreto (va en el HTML de cualquier botón de Google); el secreto vive en Supabase.
 * Proyecto «Poku Poku» de Google Cloud: cliente web (Supabase) + cliente Android (com.pokupoku.app + SHA-1 de la
 * llave de subida).
 */
import { getSupabase } from "@/lib/supabase";
import { esAndroid, esNativo } from "./plataforma";

export const GOOGLE_WEB_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID || "734179263848-jeg452afoq8j090na60crcch5vqiq336.apps.googleusercontent.com";

/** Qué pasó: ya hay sesión (Android), se abrió el navegador (app) o la página se va a Google (web) */
export type ResultadoGoogle = "sesion" | "navegador" | "redirige" | "cancelado";

let iniciado = false;

/** Nonce: Google firma el hash SHA-256 y Supabase recibe el original y lo compara */
async function nonces() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const crudo = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(crudo));
  const conHash = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  return { crudo, conHash };
}

/** La persona cerró la hoja de cuentas: no es un error que haya que mostrar */
export function esCancelacion(e: unknown) {
  const m = e instanceof Error ? e.message : String(e ?? "");
  return /cancel|USER_CANCELED|16:|dismiss/i.test(m);
}

async function googleAndroid(): Promise<ResultadoGoogle> {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  if (!iniciado) {
    await SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_CLIENT_ID } });
    iniciado = true;
  }
  const { crudo, conHash } = await nonces();
  let respuesta;
  try {
    respuesta = await SocialLogin.login({ provider: "google", options: { nonce: conHash } });
  } catch (e) {
    if (esCancelacion(e)) return "cancelado";
    throw e;
  }
  const r = respuesta.result as { idToken?: string | null };
  if (!r?.idToken) throw new Error("Google no devolvió la cuenta. Intenta de nuevo.");
  const { error } = await (await getSupabase()).auth.signInWithIdToken({ provider: "google", token: r.idToken, nonce: crudo });
  if (error) throw error;
  return "sesion";
}

/**
 * Inicia sesión con Google. `volverA` es la dirección a la que vuelve el OAuth (web o pokupoku://);
 * en Android no se usa porque la sesión queda lista aquí mismo.
 */
export async function entrarConGoogle(volverA: string): Promise<ResultadoGoogle> {
  if (esAndroid()) return googleAndroid();
  const nativo = esNativo();
  const { data, error } = await (await getSupabase()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: volverA, skipBrowserRedirect: nativo },
  });
  if (error) throw error;
  if (nativo && data.url) {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: data.url });
    return "navegador";
  }
  return "redirige";
}
