import type { Metadata } from "next";
import { Costos } from "@/modules/negocio/cobrar/Costos";

export const metadata: Metadata = { title: "Costos · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Costos />;
}
