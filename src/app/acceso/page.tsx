import type { Metadata } from "next";
import { PrototipoAcceso } from "@/modules/acceso/PrototipoAcceso";

export const metadata: Metadata = { title: "Entrar · Poku Poku", robots: { index: false } };

// Sin validación de navegación instantánea, igual que /espacio
export const instant = false;

/** Prototipo del inicio de sesión: no crea cuentas ni guarda nada. */
export default function AccesoPage() {
  return <PrototipoAcceso />;
}
