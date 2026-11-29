import type { Metadata } from "next";
import { CobrarLink } from "@/modules/negocio/cobrar/CobrarLink";

export const metadata: Metadata = { title: "Cobrar por link · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <CobrarLink />;
}
