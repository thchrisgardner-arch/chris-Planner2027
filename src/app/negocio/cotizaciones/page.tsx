import type { Metadata } from "next";
import { Cotizaciones } from "@/modules/negocio/proyectos/Cotizaciones";

export const metadata: Metadata = { title: "Cotizaciones · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Cotizaciones />;
}
