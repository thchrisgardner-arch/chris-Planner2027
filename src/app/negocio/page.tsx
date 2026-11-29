import type { Metadata } from "next";
import { InicioNegocio } from "@/modules/negocio/InicioNegocio";

export const metadata: Metadata = { title: "Inicio · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <InicioNegocio />;
}
