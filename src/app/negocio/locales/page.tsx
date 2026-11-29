import type { Metadata } from "next";
import { LocalesCajas } from "@/modules/negocio/ventas/LocalesCajas";

export const metadata: Metadata = { title: "Locales y cajas · Mi negocio" };

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

export default function Page() {
  return <LocalesCajas />;
}
