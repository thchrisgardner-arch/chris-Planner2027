import { notFound } from "next/navigation";
import { Catalogo } from "./Catalogo";

// Catálogo del sistema de gráficas (Parte 3), con datos de ejemplo. Solo existe en desarrollo.
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Catalogo />;
}
