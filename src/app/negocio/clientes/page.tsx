import type { Metadata } from "next";
import { Clientes } from "@/modules/negocio/cobros/Clientes";

export const metadata: Metadata = { title: "Clientes · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Clientes />;
}
