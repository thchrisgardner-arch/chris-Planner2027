import type { Metadata } from "next";
import { ConfiguracionNegocio } from "@/modules/negocio/ConfiguracionNegocio";

export const metadata: Metadata = { title: "Configuración · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <ConfiguracionNegocio />;
}
