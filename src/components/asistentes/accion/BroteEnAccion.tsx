"use client";

/**
 * Brote haciendo algo (un ejercicio, tomar agua, leer) con los colores que le diste. Si apagaste a
 * Brote en Configuración → Tus asistentes, no se muestra.
 *
 * Ejercicios: si el nombre corresponde a uno de los 35 GIF de entrenamiento de Brote (o a un extra), se ve ese GIF
 * (lib/asistentes/catalogo.ts → ejercicioDeTexto). Si no, la escena SVG anterior (agua, leer) o, con `respaldo`,
 * su expresión normal.
 */
import { Asistente } from "@/components/asistentes/Asistente";
import { ejercicioDeTexto, type EstadoAsistente } from "@/lib/asistentes/catalogo";
import { useAsistentes } from "@/lib/asistentes/estado";
import { EscenaBrote, type Escena } from "./motor";

export function BroteEnAccion({
  escena,
  nombre,
  respaldo,
  size = 72,
  className,
}: {
  escena?: Escena | null;
  /** Nombre del ejercicio o del hábito, para buscar su GIF */
  nombre?: string;
  /** Estado si no hay GIF ni escena (p. ej. «expresion:vamos») */
  respaldo?: EstadoAsistente;
  size?: number;
  className?: string;
}) {
  const brote = useAsistentes().estado.ajustes.brote;
  if (!brote.activo) return null;
  const gif = nombre ? ejercicioDeTexto(nombre) : null;
  if (gif || (!escena && respaldo)) return <Asistente personaje="brote" estado={gif ?? respaldo} tamano={size} nombre={brote.nombre} className={className} />;
  if (!escena) return null;
  return <EscenaBrote escena={escena} size={size} colores={brote.colores} className={className} />;
}
