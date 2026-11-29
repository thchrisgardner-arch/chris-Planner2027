import type { Metadata } from "next";
import { ClienteDetalle } from "@/modules/negocio/cobros/Clientes";

export const metadata: Metadata = { title: "Cliente · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <ClienteDetalle />;
}
