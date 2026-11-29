import type { Metadata } from "next";
import { Proveedores } from "@/modules/negocio/inventario/Proveedores";

export const metadata: Metadata = { title: "Proveedores · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Proveedores />;
}
