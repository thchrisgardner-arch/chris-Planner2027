import type { Metadata } from "next";
import { Suspense } from "react";
import { Entrar } from "@/modules/negocio/Entrar";

export const metadata: Metadata = { title: "Entrar · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  // useSearchParams necesita un límite de Suspense
  return (
    <Suspense fallback={<div className="card h-[280px]" aria-busy="true" />}>
      <Entrar />
    </Suspense>
  );
}
