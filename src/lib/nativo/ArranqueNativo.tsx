"use client";

/**
 * Solo en las apps instaladas (el layout no lo monta en la web).
 * iPhone/Mac (Capacitor):
 *  - Espejo de los datos en un archivo de la app (espejoNativo).
 *  - Enlaces pokupoku:// de regreso del inicio de sesión (enlacesApp).
 *  - Barra de estado: texto oscuro en el tema claro y claro en el oscuro (sigue a data-theme).
 *  - Enlaces externos: se abren con @capacitor/browser. mailto:, tel: y similares los maneja iOS.
 * Windows (Tauri):
 *  - Enlaces externos (http, https, mailto, tel): se abren en el navegador / programa del sistema, no en la ventana
 *    de la app.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { esIOS, esWindows } from "./plataforma";

// Una sola vez por carga (el efecto puede montarse dos veces)
let enlacesIniciados = false;

/** Esquemas que salen de la app en cada plataforma */
const EXTERNOS_IOS = new Set(["http:", "https:"]);
const EXTERNOS_WINDOWS = new Set(["http:", "https:", "mailto:", "tel:"]);

/** Intercepta los clics en enlaces externos y los entrega a `abrir`. Devuelve la función que lo quita. */
function interceptarEnlaces(esquemas: Set<string>, abrir: (url: string) => void) {
  const alClic = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    let url: URL;
    try {
      url = new URL(a.href, location.href);
    } catch {
      return;
    }
    if (!esquemas.has(url.protocol) || url.origin === location.origin) return;
    e.preventDefault();
    abrir(url.href);
  };
  document.addEventListener("click", alClic);
  return () => document.removeEventListener("click", alClic);
}

export function ArranqueNativo() {
  const router = useRouter();

  useEffect(() => {
    if (!esIOS() || enlacesIniciados) return;
    enlacesIniciados = true;
    // Regreso del correo o de Google (pokupoku://…): guarda la sesión y lleva a la pantalla
    void import("./enlacesApp").then((m) => m.escucharEnlaces((ruta) => router.replace(ruta))).catch(() => {});
  }, [router]);

  useEffect(() => {
    if (esWindows()) {
      return interceptarEnlaces(EXTERNOS_WINDOWS, (url) => {
        void import("@tauri-apps/plugin-opener").then(({ openUrl }) => openUrl(url)).catch(() => {});
      });
    }
    if (!esIOS()) return;

    // Copia de los datos en un archivo de la app (se restaura sola si iOS vacía el almacenamiento del WebView)
    void import("./espejoNativo").then((m) => m.iniciarEspejo()).catch(() => {});
    let vivo = true;
    let observador: MutationObserver | null = null;

    void import("@capacitor/status-bar").then(({ StatusBar, Style }) => {
      if (!vivo) return;
      const aplicar = () => {
        const oscuro = document.documentElement.dataset.theme === "dark";
        void StatusBar.setStyle({ style: oscuro ? Style.Dark : Style.Light }).catch(() => {});
      };
      aplicar();
      observador = new MutationObserver(aplicar);
      observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    });

    const quitar = interceptarEnlaces(EXTERNOS_IOS, (url) => {
      void import("@capacitor/browser").then(({ Browser }) => Browser.open({ url }));
    });

    return () => {
      vivo = false;
      observador?.disconnect();
      quitar();
    };
  }, []);

  return null;
}
