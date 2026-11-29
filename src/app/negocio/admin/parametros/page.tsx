import type { Metadata } from "next";
import { ParametrosLegales } from "@/modules/negocio/admin/ParametrosLegales";

export const metadata: Metadata = { title: "Parámetros legales · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <ParametrosLegales />;
}
