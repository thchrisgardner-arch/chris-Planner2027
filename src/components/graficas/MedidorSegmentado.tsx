"use client";

/**
 * 3 · Medidor segmentado: medio círculo de 20–24 segmentos redondeados. Los llenos van en acento con
 * degradado de intensidad; los vacíos en gris (o con rayas si son «lo que falta» de una meta).
 * Número grande al centro e insignia debajo.
 */
import { useId } from "react";
import { cn } from "@/utils/cn";
import { finito, porcentaje, segmentosMedidor } from "./calculos";
import { Grafica, Insignia, Rayas, type EspacioGrafica } from "./piezas";

export function MedidorSegmentado({
  valor,
  maximo,
  segmentos = 22,
  centro,
  etiqueta,
  variacion = null,
  contra = "el mes pasado",
  faltaRayado = false,
  espacio = "personal",
  titulo,
  resumen,
  ancho = 260,
  className,
}: {
  valor: number;
  maximo: number;
  segmentos?: number;
  /** Lo que va grande al centro (por defecto, el %) */
  centro?: string;
  etiqueta?: string;
  variacion?: number | null;
  contra?: string;
  /** Lo que falta para la meta va con rayas («todavía no ha pasado») en vez de gris */
  faltaRayado?: boolean;
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen?: string;
  ancho?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const n = Math.min(24, Math.max(20, Math.round(segmentos)));
  const { llenos, angulos, fraccion } = segmentosMedidor(valor, maximo, n);
  const r = ancho / 2 - 14;
  const cx = ancho / 2;
  const cy = ancho / 2;
  const largo = Math.max(16, r * 0.24);
  const grueso = Math.max(7, ((Math.PI * r) / n) * 0.62);
  const texto = centro ?? porcentaje(fraccion * 100);
  const alto = cy + 8;
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen ?? `${etiqueta ?? "Avance"}: ${texto}`} tabla={{ columnas: ["Dato", "Valor"], filas: [[etiqueta ?? "Avance", texto], ["Lleva", String(finito(valor).toLocaleString("es-CO"))], ["Meta", String(finito(maximo).toLocaleString("es-CO"))]] }} className={className}>
      <div className="relative mx-auto" style={{ width: ancho, maxWidth: "100%" }}>
        <svg viewBox={`0 0 ${ancho} ${alto}`} width="100%" className="block">
          <defs>
            <Rayas id={`m-${id}`} />
          </defs>
          {angulos.map((a, i) => {
            const rad = (a * Math.PI) / 180;
            const x = cx + Math.cos(rad) * (r - largo / 2);
            const y = cy - Math.sin(rad) * (r - largo / 2);
            const lleno = i < llenos;
            // Intensidad: de 55 % a 100 % del acento a medida que avanza (la misma tinta, sin colores nuevos)
            const opacidad = lleno ? 0.55 + 0.45 * (llenos > 1 ? i / (llenos - 1) : 1) : 1;
            return (
              <rect
                key={i}
                className="graf-aparece"
                x={x - grueso / 2}
                y={y - largo / 2}
                width={grueso}
                height={largo}
                rx={grueso / 2}
                transform={`rotate(${90 - a} ${x} ${y})`}
                style={{ fill: lleno ? "var(--g-acento)" : faltaRayado ? `url(#m-${id})` : "var(--g-pista)", fillOpacity: opacidad, animationDelay: `${i * 25}ms` }}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center">
          <p className={cn("figure font-bold leading-none tracking-[-0.02em] text-fg")} style={{ fontSize: Math.max(26, ancho * 0.16) }}>
            {texto}
          </p>
        </div>
      </div>
      {etiqueta ? <p className="mt-1 text-center text-[12.5px] text-muted">{etiqueta}</p> : null}
      {variacion !== null && Number.isFinite(variacion) ? (
        <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[12.5px] text-muted">
          <Insignia pct={variacion} /> vs. {contra}
        </p>
      ) : null}
    </Grafica>
  );
}
