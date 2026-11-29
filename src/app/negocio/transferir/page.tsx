import type { Metadata } from "next";
import { Transferir } from "@/modules/negocio/pagos/Transferir";

export const metadata: Metadata = { title: "Transferir (demo) · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <Transferir />;
}
