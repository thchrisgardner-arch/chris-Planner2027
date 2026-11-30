"use client";

/**
 * Brote haciendo algo (un ejercicio, tomar agua, leer) con los colores que le diste. Si apagaste a
 * Brote en Configuración → Tus asistentes, no se muestra.
 */
import { useAsistentes } from "@/lib/asistentes/estado";
import { EscenaBrote, type Escena } from "./motor";

export function BroteEnAccion({ escena, size = 72, className }: { escena: Escena | null | undefined; size?: number; className?: string }) {
  const brote = useAsistentes().estado.ajustes.brote;
  if (!escena || !brote.activo) return null;
  return <EscenaBrote escena={escena} size={size} colores={brote.colores} className={className} />;
}
