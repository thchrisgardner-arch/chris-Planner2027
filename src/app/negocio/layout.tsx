import type { Metadata } from "next";
import { EspacioNegocio } from "@/modules/negocio/EspacioNegocio";

export const metadata: Metadata = { title: "Mi negocio · Poku Poku" };

// Datos del negocio: se cargan en el navegador con la sesión (o el demo)
export const instant = false;

/**
 * Espacio Negocio. Totalmente aparte de Personal: su propio proveedor de datos (Supabase, esquema
 * `negocio`), su navegación y el acento Cobalto. Nada de Personal se monta aquí.
 */
export default function NegocioLayout({ children }: { children: React.ReactNode }) {
  return <EspacioNegocio>{children}</EspacioNegocio>;
}
