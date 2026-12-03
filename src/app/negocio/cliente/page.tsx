import { Suspense } from "react";
import type { Metadata } from "next";
import { ClienteDetalle } from "@/modules/negocio/cobros/Clientes";

export const metadata: Metadata = { title: "Cliente · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

// Detalle de cliente con el id en ?id= (la usa la app nativa, que no puede tener /negocio/clientes/<id>).
// useSearchParams va dentro de <Suspense> por Cache Components.
export default function Page() {
  return (
    <Suspense fallback={<div className="card h-[320px] animate-pulse" aria-busy="true" />}>
      <ClienteDetalle />
    </Suspense>
  );
}
