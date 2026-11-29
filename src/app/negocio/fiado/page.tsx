import type { Metadata } from "next";
import { FiadoPantalla } from "@/modules/negocio/fiado/Fiado";

export const metadata: Metadata = { title: "Fiado · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <FiadoPantalla />;
}
