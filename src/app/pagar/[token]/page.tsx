import { Suspense } from "react";
import type { Metadata } from "next";
import { PaginaPago } from "@/modules/negocio/cobrar/PaginaPago";

export const metadata: Metadata = { title: "Pagar · Poku Poku", robots: { index: false, follow: false } };

// Lee el token de la URL en el navegador (useParams): dentro de <Suspense> por Cache Components
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" aria-busy="true" />}>
      <PaginaPago />
    </Suspense>
  );
}
