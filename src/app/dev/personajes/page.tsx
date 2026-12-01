import { notFound } from "next/navigation";
import { HojaPersonajes } from "./HojaPersonajes";

// Hoja de los 6 personajes × todas las poses × 3 fondos (solo desarrollo).
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <HojaPersonajes />;
}
