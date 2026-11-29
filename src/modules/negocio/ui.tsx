/**
 * Piezas visuales del espacio Negocio, con el mismo lenguaje de Poku Poku (planos de color,
 * píldoras, Inter) y el acento Cobalto. Los colores van por variables (--char-cobalt-*, --status-*),
 * que solo existen con sentido dentro de [data-espacio="negocio"].
 */
import { CircleAlert, CircleCheck, Clock3 } from "lucide-react";
import { cn } from "@/utils/cn";

/** Señal de espacio: etiqueta «Negocio» (cobalt-soft + cobalt-ink) */
export function EtiquetaNegocio({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] font-medium", className)}
      style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}
    >
      Negocio
    </span>
  );
}

/** Píldora suave en cobalto (para roles y datos destacados) */
export function PildoraCobalto({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium", className)}
      style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}
    >
      {children}
    </span>
  );
}

export type EstadoSemaforo = "ok" | "warn" | "late";

const ICONO_ESTADO = { ok: CircleCheck, warn: Clock3, late: CircleAlert };

/** Estado con color + ícono + texto (nunca solo color). Solo para estados, nunca decoración. */
export function EtiquetaEstado({ estado, children, className }: { estado: EstadoSemaforo; children: React.ReactNode; className?: string }) {
  const Icono = ICONO_ESTADO[estado];
  return (
    <span
      className={cn("inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium", className)}
      style={{ background: `var(--status-${estado}-soft)`, color: `var(--status-${estado}-ink)` }}
    >
      <Icono size={13} strokeWidth={2} aria-hidden />
      {children}
    </span>
  );
}

/** Botón principal del espacio Negocio: cobalto con texto tinta (nunca blanco sobre cobalto) */
export const claseBotonCobalto =
  "focus-ring inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[14px] font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40";

export const estiloBotonCobalto: React.CSSProperties = { background: "var(--char-cobalt)", color: "var(--char-ink)" };
