import type { Metadata } from "next";
import { Inventario } from "@/modules/negocio/inventario/Inventario";

export const metadata: Metadata = { title: "Inventario · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Inventario />;
}
