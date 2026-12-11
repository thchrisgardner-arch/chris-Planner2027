"use client";

/**
 * El personaje en su nivel de racha, animado (video de Higgsfield en bucle). El cuadro mide 1,6 veces
 * el personaje: arriba queda espacio para las llamas, que se salen por encima de `size`.
 * Con «reducir movimiento» se muestra la imagen fija. Va sobre el fondo del nivel (FONDO_RACHA).
 */
import { useSyncExternalStore } from "react";
import type { AsistenteId } from "@/lib/asistentes/tipos";
import type { NivelRacha } from "@/lib/asistentes/nivelRacha";

const consulta = "(prefers-reduced-motion: reduce)";
const suscribir = (cb: () => void) => {
  const m = window.matchMedia(consulta);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useSinMovimiento = () =>
  useSyncExternalStore(
    suscribir,
    () => window.matchMedia(consulta).matches,
    () => false,
  );

export function PersonajeRacha({ id, nivel, size = 200, etiqueta }: { id: AsistenteId; nivel: Exclude<NivelRacha, "normal">; size?: number; etiqueta?: string }) {
  const sinMovimiento = useSinMovimiento();
  const F = size * 1.6;
  const estilo = { left: -0.3 * size, top: -0.5625 * size, width: F, height: F };
  return (
    <span className="relative block" style={{ width: size, height: size }} role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true}>
      {sinMovimiento ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/asistentes/racha/${id}-${nivel}.png`} alt="" className="pointer-events-none absolute max-w-none" style={estilo} />
      ) : (
        <video
          key={`${id}-${nivel}`}
          src={`/asistentes/racha/video/${id}-${nivel}.mp4?v=2`}
          poster={`/asistentes/racha/${id}-${nivel}-fondo.png`}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          className="pointer-events-none absolute max-w-none"
          style={{ ...estilo, maskImage: "radial-gradient(closest-side, #000 78%, transparent)", WebkitMaskImage: "radial-gradient(closest-side, #000 78%, transparent)" }}
        />
      )}
    </span>
  );
}
