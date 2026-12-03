"use client";

/**
 * Personajes de entrenamiento: la figura, el selector de los 6 y la evolución de 5 niveles.
 * Mientras no haya SVG aprobado para un nivel, se ve un placeholder marcado «Arte pendiente»
 * (nunca un dibujo improvisado).
 */
import { Check } from "lucide-react";
import {
  NIVELES_CORPORALES,
  NOMBRE_ENTRENO,
  NOMBRE_NIVEL,
  PERSONAJES_ENTRENO,
  rutaArte,
  tieneArte,
  type NivelCorporal,
  type PersonajeEntreno as IdPersonaje,
  type VarianteEntreno,
} from "@/lib/entrenamiento/personajes";
import { cn } from "@/utils/cn";

export function PersonajeEntreno({
  id,
  nivel,
  variante = "base",
  size = 120,
  fluido = false,
  className,
}: {
  id: IdPersonaje;
  nivel: NivelCorporal;
  variante?: VarianteEntreno;
  /** Lado en px (con fluido: el máximo; ocupa el ancho disponible y queda cuadrado) */
  size?: number;
  fluido?: boolean;
  className?: string;
}) {
  const medida: React.CSSProperties = fluido ? { width: "100%", maxWidth: size, aspectRatio: "1" } : { width: size, height: size };
  const etiqueta = `${NOMBRE_ENTRENO[id]}, nivel ${nivel}: ${NOMBRE_NIVEL[nivel]}`;
  if (tieneArte(id, nivel, variante)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={rutaArte(id, nivel, variante)} alt={etiqueta} width={size} height={size} style={medida} className={cn("shrink-0 object-contain", className)} draggable={false} />
    );
  }
  return (
    <span
      role="img"
      aria-label={`${etiqueta} (arte pendiente)`}
      data-placeholder="personaje-entreno"
      className={cn("grid shrink-0 place-items-center overflow-hidden break-words rounded-[22%] border-2 border-dashed border-line-strong bg-card text-center text-muted", className)}
      style={medida}
    >
      <span className="px-1 leading-tight">
        {/* El nombre cabe entero en el cuadro: los largos («Rinoceronte») bajan de tamaño en vez de cortarse */}
        <span className="block font-bold text-fg" style={{ fontSize: Math.max(8, Math.min(size * 0.13, (size - 12) / (NOMBRE_ENTRENO[id].length * 0.6))) }}>
          {NOMBRE_ENTRENO[id]}
        </span>
        <span className="block" style={{ fontSize: Math.max(9, size * 0.1) }}>
          Nivel {nivel}
        </span>
        {size >= 90 ? (
          <span className="mt-1 block font-medium uppercase tracking-[0.04em]" style={{ fontSize: Math.max(8, size * 0.075) }}>
            Arte pendiente
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** Los 6 personajes para elegir */
export function SelectorPersonaje({ actual, nivel, onElegir }: { actual: IdPersonaje; nivel: NivelCorporal; onElegir: (id: IdPersonaje) => void }) {
  return (
    <div role="radiogroup" aria-label="Elige tu personaje de entrenamiento" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {PERSONAJES_ENTRENO.map((id) => {
        const activo = id === actual;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onElegir(id)}
            className={cn(
              "focus-ring relative flex cursor-pointer flex-col items-center gap-1.5 rounded-[18px] p-2 transition-colors",
              activo ? "bg-bg shadow-[0_0_0_2px_var(--color-fg)]" : "hover:bg-bg",
            )}
          >
            <PersonajeEntreno id={id} nivel={nivel} size={64} />
            <span className="text-[13px] font-medium">{NOMBRE_ENTRENO[id]}</span>
            {activo ? (
              <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-fg text-bg" aria-hidden>
                <Check size={12} strokeWidth={3} />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Los 5 niveles corporales en fila, con el actual resaltado y los que faltan atenuados */
export function EvolucionCorporal({ id, nivel }: { id: IdPersonaje; nivel: NivelCorporal }) {
  return (
    <ol className="grid grid-cols-5 gap-1 sm:gap-2" aria-label={`Evolución de ${NOMBRE_ENTRENO[id]}`}>
      {NIVELES_CORPORALES.map((n) => {
        const actual = n === nivel;
        const futuro = n > nivel;
        return (
          <li key={n} aria-current={actual ? "step" : undefined} className={cn("flex min-w-0 flex-col items-center gap-1.5 rounded-[16px] p-1 sm:p-2", actual && "bg-bg shadow-[0_0_0_2px_var(--color-brand)]")}>
            <span className={cn("flex w-full justify-center", futuro && "opacity-40")}>
              <PersonajeEntreno id={id} nivel={n} size={88} fluido />
            </span>
            <span className="w-full text-center text-[12px] font-bold leading-tight sm:text-[11.5px]">
              <span className="sm:hidden">{String(n).padStart(2, "0")}</span>
              <span className="hidden sm:inline">
                {String(n).padStart(2, "0")}. {NOMBRE_NIVEL[n]}
              </span>
            </span>
            {actual ? <span className="whitespace-nowrap rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-[var(--char-ink)]">Tu nivel</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
