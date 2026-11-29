import type { Metadata } from "next";
import { Herramientas } from "@/modules/negocio/herramientas/Herramientas";

export const metadata: Metadata = { title: "Caja de herramientas · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Herramientas />;
}
