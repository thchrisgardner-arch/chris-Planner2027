"use client";

/**
 * 1 · Tarjeta protagonista: el número que responde «¿cómo voy?». Lleva el ÚNICO degradado permitido
 * por pantalla (degradado vivo de la marca; paleta «business» en Negocio), texto en tinta, insignia de variación
 * y una mini línea opcional.
 */
import { DegradadoVivo } from "@/components/marca/DegradadoVivo";
import { cn } from "@/utils/cn";
import { pesosCortos, pesosLargos, textoVariacion } from "./calculos";
import { Insignia, type EspacioGrafica } from "./piezas";
import { Sparkline } from "./Sparkline";
// Los --char-* (los acentos de cada espacio y la tinta) se definen ahí: las gráficas no dependen de que haya un personaje en pantalla
import "@/components/asistentes/asistentes.css";
import "./graficas.css";

export function TarjetaProtagonista({
  titulo,
  valor,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
  variacion = null,
  contra = "la semana pasada",
  sparkline,
  ayuda,
  espacio = "personal",
  invertir = false,
  className,
  children,
  pie,
}: {
  titulo: string;
  /** Pesos (o la unidad que diga `formato`) */
  valor: number;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
  /** Variación en % frente al período anterior (null: no hay con qué comparar) */
  variacion?: number | null;
  contra?: string;
  sparkline?: number[];
  ayuda?: string;
  espacio?: EspacioGrafica;
  /** Para gastos: subir es malo */
  invertir?: boolean;
  className?: string;
  /** Botones u otra cifra a la derecha */
  children?: React.ReactNode;
  /** Algo debajo, a todo el ancho (otra cifra, botones) */
  pie?: React.ReactNode;
}) {
  const v = textoVariacion(variacion);
  const resumen = `${titulo}: ${formatoLargo(valor)}${v ? `, ${v.replace("↗", "sube").replace("↘", "baja")} frente a ${contra}` : ""}.`;
  return (
    <section className={cn("graf graf-protagonista graf-aparece relative overflow-hidden rounded-[28px] p-5 sm:p-6", className)} data-graf={espacio} aria-label={resumen}>
      <DegradadoVivo paleta={espacio === "negocio" ? "business" : "marca"} />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14px] font-bold">{titulo}</p>
          <p className="figure mt-2 whitespace-nowrap text-[42px] font-bold leading-none tracking-[-0.02em] sm:text-[52px]" title={formatoLargo(valor)}>
            {formato(valor)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
            <Insignia pct={variacion} sobreAcento invertir={invertir} />
            {variacion !== null && Number.isFinite(variacion) ? <span>vs. {contra}</span> : null}
            {ayuda ? <span>{ayuda}</span> : null}
          </div>
        </div>
        {sparkline && sparkline.length > 1 ? <Sparkline valores={sparkline} ancho={140} alto={48} tono="texto-acento" /> : null}
        {children}
      </div>
      {pie ? <div className="relative">{pie}</div> : null}
    </section>
  );
}
