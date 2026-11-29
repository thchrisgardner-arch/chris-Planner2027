import type { Metadata } from "next";
import { Cobros } from "@/modules/negocio/cobros/Cobros";

export const metadata: Metadata = { title: "Cobros · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Cobros />;
}
