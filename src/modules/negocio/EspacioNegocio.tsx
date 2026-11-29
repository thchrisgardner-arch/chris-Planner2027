"use client";

// Tokens --char-* (incluido el cobalto): se cargan aquí aunque la pantalla no tenga personajes
import "@/components/asistentes/asistentes.css";
import { useEffect } from "react";
import { NegocioDataProvider } from "@/lib/negocio/NegocioDataProvider";
import { NegocioShell } from "./NegocioShell";

/**
 * Raíz del espacio Negocio: marca <html data-espacio="negocio"> (para que modales y menús, que se
 * pintan fuera del árbol, también tomen el cobalto) y monta los datos del negocio.
 */
export function EspacioNegocio({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.espacio = "negocio";
    return () => {
      delete html.dataset.espacio;
    };
  }, []);

  return (
    <div data-espacio="negocio" className="contents">
      <NegocioDataProvider>
        <NegocioShell>{children}</NegocioShell>
      </NegocioDataProvider>
    </div>
  );
}
