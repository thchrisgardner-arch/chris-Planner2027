/**
 * Isotipo de Poku Poku: el ícono estático nuevo de Centavo (primer cuadro de centavo-07-icono, recortado):
 * public/marca/centavo-icono.png en la app y, embebido, en las rutas que generan los íconos PNG (next/og).
 */
import { ICONO_CENTAVO_DATA_URI } from "./isotipoCentavo";

export const ISOTIPO_SRC = "/marca/centavo-icono.png";

/** Imagen del isotipo para next/og (el ícono nuevo de Centavo, cuadrado) */
export const ROSTRO_DATA_URI = ICONO_CENTAVO_DATA_URI;
/** Proporción alto/ancho del dibujo */
export const ROSTRO_PROPORCION = 1;

/** Isotipo suelto (sin fondo) */
export function Isotipo({ size = 34, className, titulo }: { size?: number; className?: string; titulo?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- ícono fijo y pequeño: no necesita next/image
    <img src={ISOTIPO_SRC} width={size} height={size} className={className} alt={titulo ?? ""} aria-hidden={titulo ? undefined : true} decoding="async" draggable={false} />
  );
}
