import type { Metadata } from "next";
import { VentasPantalla } from "@/modules/negocio/ventas/Ventas";

export const metadata: Metadata = { title: "Ventas · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <VentasPantalla />;
}
