import type { Metadata } from "next";
import { Equipo } from "@/modules/negocio/Equipo";

export const metadata: Metadata = { title: "Equipo · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Equipo />;
}
