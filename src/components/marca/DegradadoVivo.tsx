"use client";

/**
 * <DegradadoVivo paleta="marca" intensidad="media" />
 *
 * Degradado animado de la marca, estilo Spotify: manchas grandes y desenfocadas que se mueven, se
 * mezclan y respiran despacio. Va detrás del contenido de un padre `relative` (absolute inset-0).
 * USO: solo en el resumen del año («Tu año, poku a poku»). Decisión del 2026-12-03: los degradados del
 * día a día (tarjeta protagonista, subir de nivel, portadas) se quedan como estaban.
 * - El CSS funciona sin JavaScript; el JS solo lo pausa fuera de pantalla o con la pestaña oculta.
 * - Con movimiento reducido queda quieto en una composición fija.
 * - Solo tokens (ver degradado-vivo.css). Los personajes nunca llevan degradado: esto es solo fondo.
 */
import { useEffect, useRef } from "react";
import { cn } from "@/utils/cn";
import "@/components/asistentes/asistentes.css";
import "./degradado-vivo.css";

export type PaletaDegradado = "marca" | "celebracion" | "business" | "personaje";
export type PersonajeDegradado = "centavo" | "brote" | "tuerca" | "tic" | "cima" | "antojo";
export type IntensidadDegradado = "suave" | "media" | "fuerte";

export function DegradadoVivo({
  paleta = "marca",
  personaje,
  intensidad = "media",
  grano = true,
  className,
  style,
}: {
  paleta?: PaletaDegradado;
  /** Solo con paleta="personaje" */
  personaje?: PersonajeDegradado;
  /** suave: detrás de texto · media · fuerte: pantallas de celebración */
  intensidad?: IntensidadDegradado;
  grano?: boolean;
  className?: string;
  /** Para pasar variables propias (p. ej. --dv-base o --dv-1 con el color de un proyecto) */
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = true;
    const aplicar = () => {
      const pausa = !visible || document.visibilityState === "hidden";
      if (pausa) el.setAttribute("data-pausa", "");
      else el.removeAttribute("data-pausa");
    };
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([e]) => ((visible = e.isIntersecting), aplicar())) : null;
    io?.observe(el);
    document.addEventListener("visibilitychange", aplicar);
    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", aplicar);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn("dv", className)}
      data-paleta={paleta}
      data-personaje={paleta === "personaje" ? personaje : undefined}
      data-intensidad={intensidad}
      style={style}
    >
      <span className="dv-mancha dv-m1" />
      <span className="dv-mancha dv-m2" />
      <span className="dv-mancha dv-m3" />
      <span className="dv-mancha dv-m4" />
      {grano ? (
        <svg className="dv-grano" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <filter id="dv-ruido">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#dv-ruido)" />
        </svg>
      ) : null}
    </div>
  );
}
