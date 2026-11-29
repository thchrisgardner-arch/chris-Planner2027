import type { Metadata } from "next";
import { Mas } from "@/modules/negocio/Mas";

export const metadata: Metadata = { title: "Más · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Mas />;
}
