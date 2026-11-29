import type { Metadata } from "next";
import { Recargar } from "@/modules/negocio/pagos/Recargar";

export const metadata: Metadata = { title: "Recargar (demo) · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Recargar />;
}
