import { notFound } from "next/navigation";
import { BocetoPlus } from "./BocetoPlus";

// Boceto de Poku Poku Plus con el simulador de pago (pantallas estáticas, sin datos del usuario).
// Solo existe en desarrollo.
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <BocetoPlus />;
}
