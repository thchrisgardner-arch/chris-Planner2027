"use client";

/**
 * Solo en la app nativa (el layout no lo monta en la web):
 *  - Espejo de los datos en un archivo de la app (espejoNativo).
 *  - Enlaces pokupoku:// de regreso del inicio de sesión (enlacesApp).
 *  - Barra de estado: texto oscuro en el tema claro y claro en el oscuro (sigue a data-theme).
 *  - Enlaces externos (http/https de otro origen): se abren con @capacitor/browser en lugar de sacar
 *    a la persona de la app. mailto:, tel: y similares los maneja iOS.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Una sola vez por carga (el efecto puede montarse dos veces)
let enlacesIniciados = false;

export function ArranqueNativo() {
  const router = useRouter();

  useEffect(() => {
    if (enlacesIniciados) return;
    enlacesIniciados = true;
    // Regreso del correo o de Google (pokupoku://…): guarda la sesión y lleva a la pantalla
    void import("./enlacesApp").then((m) => m.escucharEnlaces((ruta) => router.replace(ruta))).catch(() => {});
  }, [router]);

  useEffect(() => {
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
      if ((url.protocol !== "http:" && url.protocol !== "https:") || url.origin === location.origin) return;
      e.preventDefault();
      void import("@capacitor/browser").then(({ Browser }) => Browser.open({ url: url.href }));
    };
    document.addEventListener("click", alClic);

    return () => {
      vivo = false;
      observador?.disconnect();
      document.removeEventListener("click", alClic);
    };
  }, []);

  return null;
}
