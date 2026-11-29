"use client";

/**
 * 4 · Línea con área: relleno del acento al 25 % hacia transparente, línea punteada vertical en «hoy»,
 * la zona futura con rayas («todavía no ha pasado») y una franja en el tono de «vencido» donde el valor
 * cae por debajo de cero. Marcadores opcionales (nómina, pagos, anticipos) como puntos en la línea.
 */
import { useId, useState } from "react";
import {
  anchoEje,
  caminoLinea,
  escalaLineal,
  finito,
  marcasEje,
  pesosCortos,
  pesosLargos,
  zonasNegativas,
} from "./calculos";
import { Globo, Grafica, Rayas, useAncho, type EspacioGrafica } from "./piezas";

export interface PuntoLinea {
  /** Etiqueta del eje (corta: «lun», «5 dic») */
  etiqueta: string;
  valor: number;
  detalle?: string;
}

export interface MarcadorLinea {
  indice: number;
  texto: string;
}

export function LineaArea({
  puntos,
  indiceHoy,
  marcadores = [],
  espacio = "personal",
  titulo,
  resumen,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
  alto = 220,
  etiquetasCada,
  accion,
  textoNegativo,
}: {
  puntos: PuntoLinea[];
  /** Desde aquí la línea es proyección (rayas debajo) */
  indiceHoy?: number;
  marcadores?: MarcadorLinea[];
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
  alto?: number;
  /** Cada cuántos puntos se escribe una etiqueta del eje (por defecto, las que quepan) */
  etiquetasCada?: number;
  /** Algo a la derecha del título (p. ej. el horizonte 30 · 60 · 90 días) */
  accion?: React.ReactNode;
  /** Texto en la franja bajo cero («Te faltaría»): el estado nunca va solo por color */
  textoNegativo?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const vals = puntos.map((p) => finito(p.valor));
  const { marcas, dominio } = marcasEje(
    Math.min(0, ...vals),
    Math.max(0, ...vals),
    4,
  );
  const izq = anchoEje(marcas.map(formato), 48);
  const abajo = 24;
  const x = escalaLineal(
    [0, Math.max(1, puntos.length - 1)],
    [izq + 6, ancho - 8],
  );
  const y = escalaLineal(dominio, [alto - abajo, 10]);
  const pts = vals.map((v, i) => ({ x: x(i), y: y(v) }));
  const cada =
    etiquetasCada ??
    Math.max(
      1,
      Math.ceil(puntos.length / Math.max(2, Math.floor((ancho - izq) / 64))),
    );
  const hoyX =
    indiceHoy !== undefined && indiceHoy >= 0 && indiceHoy < puntos.length
      ? x(indiceHoy)
      : null;
  // El área va de la línea al cero (debajo de cero, «lo que faltaría»)
  const base = y(Math.min(Math.max(0, dominio[0]), dominio[1]));
  const area = (p: { x: number; y: number }[]) =>
    p.length > 1
      ? `${caminoLinea(p)} L${p[p.length - 1].x} ${base} L${p[0].x} ${base} Z`
      : "";
  const iHoy = hoyX !== null ? (indiceHoy as number) : pts.length - 1;
  const pasado = pts.slice(0, iHoy + 1);
  const futuro = pts.slice(iHoy);
  const negativas = zonasNegativas(vals).length > 0;
  // Dónde escribir «te faltaría»: en el punto más bajo, justo encima de la línea (dentro de la franja)
  const iMin = vals.length ? vals.indexOf(Math.min(...vals)) : null;
  const anclaX = (px: number) =>
    px > ancho - 28 ? "end" : px < izq + 14 ? "start" : "middle";
  const tabla = {
    columnas: ["Fecha", "Valor"],
    filas: puntos.map((p, i) => [
      p.detalle ?? p.etiqueta,
      formatoLargo(vals[i]),
    ]),
  };

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let mejor = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - px) < Math.abs(pts[mejor].x - px)) mejor = i;
    });
    setFoco(mejor);
  };

  return (
    <Grafica
      espacio={espacio}
      titulo={titulo}
      resumen={resumen}
      tabla={tabla}
      accion={accion}
    >
      <div ref={ref} className="relative w-full">
        {puntos.length >= 2 ? (
          <svg
            width={ancho}
            height={alto}
            className="block touch-none"
            onPointerMove={mover}
            onPointerLeave={() => setFoco(null)}
          >
            <defs>
              <linearGradient id={`a-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0"
                  style={{ stopColor: "var(--g-acento)", stopOpacity: 0.25 }}
                />
                <stop
                  offset="1"
                  style={{ stopColor: "var(--g-acento)", stopOpacity: 0 }}
                />
              </linearGradient>
              <Rayas id={`f-${id}`} />
              <clipPath id={`s-${id}`}>
                <rect x={0} y={0} width={ancho} height={Math.max(0, y(0))} />
              </clipPath>
              <clipPath id={`b-${id}`}>
                <rect
                  x={0}
                  y={y(0)}
                  width={ancho}
                  height={Math.max(0, alto - y(0))}
                />
              </clipPath>
            </defs>
            {/* Franja «te faltaría»: entre el cero y la línea, solo donde cae bajo cero */}
            {negativas ? (
              <path
                d={area(pts)}
                clipPath={`url(#b-${id})`}
                style={{ fill: "var(--g-late-suave)" }}
              />
            ) : null}
            {/* Zona futura con rayas (por encima de cero) */}
            {hoyX !== null && futuro.length > 1 ? (
              <path
                d={area(futuro)}
                clipPath={`url(#s-${id})`}
                style={{ fill: `url(#f-${id})`, opacity: 0.7 }}
              />
            ) : null}
            {marcas.map((m) => (
              <g key={m}>
                <line
                  x1={izq}
                  x2={ancho - 8}
                  y1={y(m)}
                  y2={y(m)}
                  strokeDasharray={m === 0 ? undefined : "2 4"}
                  style={{
                    stroke: m === 0 ? "var(--g-gris)" : "var(--g-pista)",
                  }}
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
            {textoNegativo && negativas && iMin !== null ? (
              <text
                x={pts[iMin].x}
                y={Math.max(y(0) + 14, pts[iMin].y - 10)}
                textAnchor={anclaX(pts[iMin].x)}
                style={{
                  fill: "var(--g-late-texto)",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {textoNegativo}
              </text>
            ) : null}
            {pasado.length > 1 ? (
              <path
                className="graf-aparece"
                clipPath={`url(#s-${id})`}
                d={area(pasado)}
                style={{ fill: `url(#a-${id})` }}
              />
            ) : null}
            {pasado.length > 1 ? (
              <path
                className="graf-aparece"
                d={caminoLinea(pasado)}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                style={{ stroke: "var(--g-acento)" }}
              />
            ) : null}
            {hoyX !== null && futuro.length > 1 ? (
              <path
                className="graf-aparece"
                d={caminoLinea(futuro)}
                fill="none"
                strokeWidth={2}
                strokeDasharray="5 5"
                strokeLinejoin="round"
                strokeLinecap="round"
                style={{ stroke: "var(--g-acento)" }}
              />
            ) : null}
            {hoyX !== null ? (
              <g>
                <line
                  x1={hoyX}
                  x2={hoyX}
                  y1={10}
                  y2={alto - abajo}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  style={{ stroke: "var(--g-tinta)" }}
                />
                <text
                  x={hoyX + 4}
                  y={20}
                  style={{
                    fill: "var(--g-texto)",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  Hoy
                </text>
              </g>
            ) : null}
            {marcadores.map((m) =>
              pts[m.indice] ? (
                <circle
                  key={`${m.indice}-${m.texto}`}
                  cx={pts[m.indice].x}
                  cy={pts[m.indice].y}
                  r={5}
                  strokeWidth={2}
                  style={{ fill: "var(--g-fondo)", stroke: "var(--g-tinta)" }}
                >
                  <title>{m.texto}</title>
                </circle>
              ) : null,
            )}
            {puntos.map((p, i) =>
              i % cada === 0 ? (
                <text
                  key={`e-${i}`}
                  x={pts[i].x}
                  y={alto - 6}
                  textAnchor={anclaX(pts[i].x)}
                  style={{ fill: "var(--g-texto-suave)", fontSize: 11 }}
                >
                  {p.etiqueta}
                </text>
              ) : null,
            )}
            {foco !== null ? (
              <circle
                cx={pts[foco].x}
                cy={pts[foco].y}
                r={5}
                style={{
                  fill: "var(--g-acento)",
                  stroke: "var(--g-fondo)",
                  strokeWidth: 2,
                }}
              />
            ) : null}
          </svg>
        ) : (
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
        )}
        {foco !== null && puntos[foco] ? (
          <Globo x={pts[foco].x} y={pts[foco].y} ancho={ancho}>
            {puntos[foco].detalle ?? puntos[foco].etiqueta}:{" "}
            {formatoLargo(vals[foco])}
            {marcadores
              .filter((m) => m.indice === foco)
              .map((m) => ` · ${m.texto}`)}
          </Globo>
        ) : null}
      </div>
    </Grafica>
  );
}
