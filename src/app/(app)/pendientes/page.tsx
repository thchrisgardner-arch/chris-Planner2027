import { Suspense } from "react";
import { PendientesPage } from "@/modules/pendientes/PendientesPage";

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PendientesPage />
    </Suspense>
  );
}
