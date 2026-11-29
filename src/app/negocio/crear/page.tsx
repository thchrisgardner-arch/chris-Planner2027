import type { Metadata } from "next";
import { CrearNegocio } from "@/modules/negocio/CrearNegocio";

export const metadata: Metadata = { title: "Crear negocio · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <CrearNegocio />;
}
