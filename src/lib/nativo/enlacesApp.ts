/**
 * Apps de iPhone y Android: reciben los enlaces pokupoku://… (regreso del correo o de Google), guardan la sesión
 * de Supabase, cierran el navegador del sistema (en Android la pestaña de Chrome se cierra sola al volver a la
 * app) y llevan a la ruta. También atiende el enlace con el que se abrió la app.
 * Los errores llegan a la pantalla como ?error_sesion=… (los muestra Entrar).
 */
import { leerRegreso } from "./regreso";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

const conError = (ruta: string, error: string) => `${ruta}${ruta.includes("?") ? "&" : "?"}error_sesion=${encodeURIComponent(error)}`;

export async function escucharEnlaces(navegar: (ruta: string) => void) {
  const { App } = await import("@capacitor/app");

  const atender = async (url: string) => {
    const r = leerRegreso(url);
    if (!r) return;
    void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
    let ruta = r.ruta;
    if (r.error) ruta = conError(ruta, r.error);
    else if ((r.accessToken && r.refreshToken) || r.code) {
      if (!isSupabaseConfigured) ruta = conError(ruta, "sin_nube");
      else {
        const auth = (await getSupabase()).auth;
        const { error } = r.code ? await auth.exchangeCodeForSession(r.code) : await auth.setSession({ access_token: r.accessToken!, refresh_token: r.refreshToken! });
        if (error) ruta = conError(ruta, error.message);
      }
    }
    navegar(ruta);
  };

  await App.addListener("appUrlOpen", ({ url }) => void atender(url));
  const inicial = await App.getLaunchUrl();
  if (inicial?.url) void atender(inicial.url);
}
