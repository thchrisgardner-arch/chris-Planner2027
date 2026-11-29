"use client";

/**
 * 6 · Barras de rango: de mínimo a máximo por período, en dos tonos (tinta abajo, acento arriba,
 * partidos en el promedio), como la de presión arterial de la referencia. Sirve para rangos de ventas
 * por día o de gasto, o días de gym por semana.
 */
import { useState } from "react";
import {
  anchoEje,
  escalaLineal,
  finito,
  marcasEje,
  pesosCortos,
  pesosLargos,
} from "./calculos";
import { Globo, Grafica, useAncho, type EspacioGrafica } from "./piezas";

export interface DatoRango {
  etiqueta: string;
  min: number;
  max: number;
  /** Dónde se parten los dos tonos (por defecto, la mitad) */
  medio?: number;
  detalle?: string;
}

export function BarrasRango({
  datos,
  espacio = "personal",
  titulo,
  resumen,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
  alto = 200,
}: {
  datos: DatoRango[];
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
  alto?: number;
}) {
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const limpios = datos.map((d) => {
    const a = finito(d.min);
    const b = finito(d.max);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return {
      ...d,
      min: lo,
      max: hi,
      medio: Math.min(hi, Math.max(lo, finito(d.medio ?? (lo + hi) / 2))),
    };
  });
  const { marcas, dominio } = marcasEje(
    Math.min(0, ...limpios.map((d) => d.min)),
    Math.max(0, ...limpios.map((d) => d.max)),
    4,
  );
  const izq = anchoEje(marcas.map(formato), 44);
  const abajo = 24;
  const paso = datos.length ? (ancho - izq) / datos.length : 1;
  const grosor = Math.max(8, Math.min(28, paso * 0.5));
  const y = escalaLineal(dominio, [alto - abajo, 8]);
  const tabla = {
    columnas: ["Período", "Mínimo", "Máximo"],
    filas: limpios.map((d) => [
      d.detalle ?? d.etiqueta,
      formatoLargo(d.min),
      formatoLargo(d.max),
    ]),
  };
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      <div
        ref={ref}
        className="relative w-full"
        onMouseLeave={() => setFoco(null)}
      >
        {limpios.length === 0 ? (
          <p
            className="grid place-items-center rounded-[16px] text-[13px]"
            style={{
              height: alto,
              background: "var(--g-pista)",
              color: "var(--g-texto-suave)",
            }}
          >
            Todavía no hay datos.
          </p>
        ) : (
          <svg width={ancho} height={alto} className="block">
            {marcas.map((m) => (
              <g key={m}>
                <line
                  x1={izq}
                  x2={ancho}
                  y1={y(m)}
                  y2={y(m)}
                  strokeDasharray="2 4"
                  style={{ stroke: "var(--g-pista)" }}
                />
                <text
                  x={izq - 8}
                  y={y(m) + 4}
                  textAnchor="end"
                  style={{ fill: "var(--g-texto-suave)", fontSize: 11 }}
                >
                  {formato(m)}
                </text>
              </g>
            ))}
            {limpios.map((d, i) => {
              const cx = izq + paso * i + paso / 2;
              const yMax = y(d.max);
              const yMed = y(d.medio);
              const yMin = y(d.min);
              // Cada tramo con al menos su grosor, para que siempre se vea redondo
              const alto1 = Math.max(grosor, yMed - yMax - 1);
              const alto2 = Math.max(grosor, yMin - yMed - 1);
              return (
                <g
                  key={`${d.etiqueta}-${i}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${d.detalle ?? d.etiqueta}: de ${formatoLargo(d.min)} a ${formatoLargo(d.max)}`}
                  onMouseEnter={() => setFoco(i)}
                  onFocus={() => setFoco(i)}
                  onBlur={() => setFoco(null)}
                  className="cursor-pointer outline-none"
                >
                  <rect
                    x={cx - paso / 2}
                    y={0}
                    width={paso}
                    height={alto}
                    fill="transparent"
                  />
                  <rect
                    className="graf-barra"
                    x={cx - grosor / 2}
                    y={yMax}
                    width={grosor}
                    height={alto1}
                    rx={grosor / 2}
                    style={{
                      fill: "var(--g-acento)",
                      animationDelay: `${i * 40}ms`,
                    }}
                  />
                  <rect
                    className="graf-barra"
                    x={cx - grosor / 2}
                    y={yMax + alto1 + 2}
                    width={grosor}
                    height={alto2}
                    rx={grosor / 2}
                    style={{
                      fill: "var(--g-tinta)",
                      animationDelay: `${i * 40}ms`,
                    }}
                  />
                  <text
                    x={cx}
                    y={alto - 6}
                    textAnchor="middle"
                    style={{ fill: "var(--g-texto-suave)", fontSize: 11.5 }}
                  >
                    {d.etiqueta}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        {foco !== null && limpios[foco] ? (
          <Globo
            x={izq + paso * foco + paso / 2}
            y={y(limpios[foco].max)}
            ancho={ancho}
          >
            {formatoLargo(limpios[foco].min)} –{" "}
            {formatoLargo(limpios[foco].max)}
          </Globo>
        ) : null}
      </div>
    </Grafica>
  );
}
