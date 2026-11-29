import type { Metadata } from "next";
import { Impuestos } from "@/modules/negocio/caja/Impuestos";

export const metadata: Metadata = { title: "Impuestos · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Impuestos />;
}
