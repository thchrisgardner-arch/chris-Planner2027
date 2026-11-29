import type { Metadata } from "next";
import { CajaNegocio } from "@/modules/negocio/caja/Caja";

export const metadata: Metadata = { title: "Caja · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <CajaNegocio />;
}
