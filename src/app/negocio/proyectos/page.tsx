import type { Metadata } from "next";
import { Proyectos } from "@/modules/negocio/proyectos/Proyectos";

export const metadata: Metadata = { title: "Proyectos · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Proyectos />;
}
