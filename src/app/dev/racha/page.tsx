import { notFound } from "next/navigation";
import { BocetoRacha } from "./BocetoRacha";

// Boceto: la racha como una planta que crece (en vez del fuego). Solo existe en desarrollo.
export const instant = false;

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <BocetoRacha />;
}
