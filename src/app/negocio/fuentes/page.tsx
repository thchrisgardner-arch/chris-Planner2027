import type { Metadata } from "next";
import { Fuentes } from "@/modules/negocio/fuentes/Fuentes";

export const metadata: Metadata = { title: "Nuevas fuentes de ingreso · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Fuentes />;
}
