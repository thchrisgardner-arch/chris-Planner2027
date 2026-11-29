import type { Metadata } from "next";
import { AceptarInvitacion } from "@/modules/negocio/AceptarInvitacion";

export const metadata: Metadata = { title: "Invitación · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <AceptarInvitacion />;
}
