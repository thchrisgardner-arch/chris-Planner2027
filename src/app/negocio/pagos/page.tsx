import type { Metadata } from "next";
import { Pagos } from "@/modules/negocio/pagos/Pagos";

export const metadata: Metadata = { title: "Pagos · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Pagos />;
}
