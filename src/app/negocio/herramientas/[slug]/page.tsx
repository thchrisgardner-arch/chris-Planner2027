import { Suspense } from "react";
import type { Metadata } from "next";
import { Herramienta } from "@/modules/negocio/herramientas/Herramientas";

export const metadata: Metadata = { title: "Herramienta · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

// Lee el segmento de la URL en el navegador (useParams): con Cache Components eso debe ir dentro de
// <Suspense>, o la compilación de producción falla («client rendering was requested outside a Suspense boundary»).
export default function Page() {
  return (
    <Suspense fallback={<div className="card h-[320px] animate-pulse" aria-busy="true" />}>
      <Herramienta />
    </Suspense>
  );
}
