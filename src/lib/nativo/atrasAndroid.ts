/**
 * Botón «atrás» de Android (gesto o botón del sistema), en este orden:
 *  1. Si hay una ventana abierta (modal, selector de fecha, menú), la cierra, como Escape.
 *  2. Si se puede volver, vuelve a la pantalla anterior.
 *  3. Si no, minimiza la app (como en el resto de apps de Android); no la cierra, así los datos y la pantalla
 *     quedan donde estaban.
 */
export type AccionAtras = "cerrar" | "volver" | "minimizar";

export function accionAtras(hayVentana: boolean, puedeVolver: boolean): AccionAtras {
  if (hayVentana) return "cerrar";
  return puedeVolver ? "volver" : "minimizar";
}

/** Ventanas que se cierran con Escape: Modal (data-modal), selector de fecha (role="dialog") y menús (data-ventana) */
const VENTANAS = '[data-modal], [role="dialog"], [data-ventana]';

/**
 * ¿Se ve? Algunas ventanas viven siempre en el documento y se esconden de otras formas: el menú lateral queda
 * corrido fuera de la pantalla y con `inert`. La bienvenida no cuenta (el atrás ahí minimiza).
 */
function seVe(el: HTMLElement): boolean {
  if (el.closest(".bienvenida-ios, [inert], [aria-hidden='true']")) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== "hidden";
}

/** La ventana abierta de más arriba (la última en el documento: los portales van al final), o null */
function ventanaAbierta(): HTMLElement | null {
  const abiertas = [...document.querySelectorAll<HTMLElement>(VENTANAS)].filter(seVe);
  return abiertas[abiertas.length - 1] ?? null;
}

/** Escucha el botón atrás. Devuelve la función que deja de escuchar. */
export async function escucharAtras(): Promise<() => void> {
  const { App } = await import("@capacitor/app");
  const escucha = await App.addListener("backButton", ({ canGoBack }) => {
    const ventana = ventanaAbierta();
    switch (accionAtras(ventana !== null, canGoBack)) {
      case "cerrar":
        // Desde la ventana misma: llega a su onKeyDown (selector de fecha) y sube hasta document (Modal, menús)
        ventana?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        break;
      case "volver":
        history.back();
        break;
      case "minimizar":
        void App.minimizeApp();
        break;
    }
  });
  return () => void escucha.remove();
}
