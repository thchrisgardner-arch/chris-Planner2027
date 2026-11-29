import type { Metadata } from "next";
import { MeDeben } from "@/modules/negocio/MeDeben";

export const metadata: Metadata = { title: "Me deben · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <MeDeben />;
}
