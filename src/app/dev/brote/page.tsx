import { notFound } from "next/navigation";
import { CatalogoBrote } from "./CatalogoBrote";

// Catálogo de las animaciones de Brote (ejercicios y hábitos). Solo existe en desarrollo.
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CatalogoBrote />;
}
