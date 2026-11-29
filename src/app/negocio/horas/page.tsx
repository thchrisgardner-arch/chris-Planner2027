import type { Metadata } from "next";
import { Horas } from "@/modules/negocio/proyectos/Horas";

export const metadata: Metadata = { title: "Horas · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Horas />;
}
