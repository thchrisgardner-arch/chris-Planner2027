import type { Metadata } from "next";
import { DondeTrabajas } from "@/components/espacio/DondeTrabajas";

export const metadata: Metadata = { title: "¿Dónde trabajas hoy? · Poku Poku" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

/** Pantalla de inicio entre espacios. No monta datos de ninguno de los dos. */
export default function EspacioPage() {
  return <DondeTrabajas />;
}
