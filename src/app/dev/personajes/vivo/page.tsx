import { notFound } from "next/navigation";
import { PruebaVivo } from "./PruebaVivo";

// Prueba de los personajes vivos (cara animada + movimientos del rig anterior). Solo desarrollo.
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PruebaVivo />;
}
