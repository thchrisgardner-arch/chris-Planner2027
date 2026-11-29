"use client";

/**
 * 7 · Línea de tiempo por carriles (personas o agentes): bloques redondeados sobre una cuadrícula de
 * horas, una línea punteada en «ahora» y las celdas vacías con rayas grises.
 */
import { useId } from "react";
import { Grafica, RayasVacio, useAncho, type EspacioGrafica } from "./piezas";
import { fondoTono, type TonoParte } from "./BarraApilada";

export interface Carril {
  id: string;
  nombre: string;
  detalle?: string;
}

export interface BloqueCarril {
  carril: string;
  /** Horas decimales: 9.5 = 9:30 */
  inicio: number;
  fin: number;
  texto: string;
  tono?: TonoParte;
}

const hora = (h: number) => {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${hh}:${String(mm).padStart(2, "0")}`;
};

export function LineaTiempoCarriles({
  carriles,
  bloques,
  desde = 7,
  hasta = 19,
  ahora,
  espacio = "personal",
  titulo,
  resumen,
}: {
  carriles: Carril[];
  bloques: BloqueCarril[];
  desde?: number;
  hasta?: number;
  ahora?: number;
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
}) {
  const id = useId().replace(/:/g, "");
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const izq = Math.min(150, Math.max(96, ancho * 0.22));
  const fila = 52;
  const arriba = 26;
  const horas = Math.max(1, hasta - desde);
  const xH = (h: number) =>
    izq +
    ((Math.min(hasta, Math.max(desde, h)) - desde) / horas) *
      (ancho - izq - 18);
  const alto = arriba + carriles.length * fila + 4;
  const tabla = {
    columnas: ["Quién", "Desde", "Hasta", "Qué"],
    filas: bloques.map((b) => [
      carriles.find((c) => c.id === b.carril)?.nombre ?? b.carril,
      hora(b.inicio),
      hora(b.fin),
      b.texto,
    ]),
  };
  // Cada cuántas horas va una etiqueta: que entre una y otra haya al menos 44 px
  const pxHora = (ancho - izq - 18) / horas;
  const pasoHoras = [1, 2, 3, 4, 6, 12].find((p) => p * pxHora >= 44) ?? 12;
  const finCarril = ancho - 18;
  const ahoraX =
    ahora !== undefined && ahora >= desde && ahora <= hasta ? xH(ahora) : null;
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      <div ref={ref} className="w-full overflow-hidden">
        {carriles.length === 0 ? (
          <p
            className="grid place-items-center rounded-[16px] text-[13px]"
            style={{
              height: 120,
              background: "var(--g-pista)",
              color: "var(--g-texto-suave)",
            }}
          >
            Todavía no hay datos.
          </p>
        ) : (
          <svg width={ancho} height={alto} className="block">
            <defs>
              <RayasVacio id={`v-${id}`} />
            </defs>
            {Array.from(
              { length: Math.floor(horas / pasoHoras) + 1 },
              (_, k) => desde + k * pasoHoras,
            ).map((h) =>
              ahoraX !== null && Math.abs(xH(h) - ahoraX) < 46 ? null : (
                <g key={h}>
                  <text
                    x={xH(h)}
                    y={14}
                    textAnchor="middle"
                    style={{ fill: "var(--g-texto-suave)", fontSize: 11 }}
                  >
                    {hora(h)}
                  </text>
                </g>
              ),
            )}
            {carriles.map((c, i) => {
              const y = arriba + i * fila;
              const suyos = bloques
                .filter((b) => b.carril === c.id)
                .sort((p, q) => p.inicio - q.inicio);
              // Hasta dónde ya hay algo dibujado en el carril (bloques o textos de afuera), para que nada se monte
              let ocupadoHasta = izq;
              return (
                <g key={c.id}>
                  <text
                    x={0}
                    y={y + fila / 2 - (c.detalle ? 2 : -4)}
                    style={{
                      fill: "var(--g-texto)",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {c.nombre}
                  </text>
                  {c.detalle ? (
                    <text
                      x={0}
                      y={y + fila / 2 + 13}
                      style={{ fill: "var(--g-texto-suave)", fontSize: 11 }}
                    >
                      {c.detalle}
                    </text>
                  ) : null}
                  {/* Fondo del carril: vacío con rayas grises */}
                  <rect
                    x={izq}
                    y={y + 6}
                    width={ancho - izq - 18}
                    height={fila - 12}
                    rx={12}
                    style={{ fill: `url(#v-${id})`, opacity: 0.55 }}
                  />
                  {suyos.map((b, k) => {
                    const x1 = xH(b.inicio);
                    const x2 = xH(b.fin);
                    const w = Math.max(10, x2 - x1);
                    // El texto nunca se corta: adentro si cabe (hasta dos líneas); si no, al lado con más espacio libre
                    const largoTexto = b.texto.length * 6.6 + 16;
                    const adentro =
                      w >= largoTexto ||
                      (w >= largoTexto / 2 + 12 && b.texto.includes(" "));
                    const siguiente = suyos
                      .slice(k + 1)
                      .find((o) => xH(o.inicio) >= x2);
                    const libreDer =
                      (siguiente ? xH(siguiente.inicio) : finCarril) - x2 - 8;
                    const libreIzq = x1 - ocupadoHasta - 8;
                    const aLaDerecha =
                      libreDer >= largoTexto || libreDer >= libreIzq;
                    const anchoFuera = Math.max(
                      40,
                      Math.min(largoTexto, aLaDerecha ? libreDer : libreIzq),
                    );
                    ocupadoHasta = Math.max(
                      x2,
                      adentro || !aLaDerecha ? x2 : x2 + 6 + anchoFuera,
                    );
                    const color =
                      b.tono === "tinta"
                        ? "var(--g-fondo)"
                        : b.tono === "proyectado" ||
                            b.tono === "gris" ||
                            b.tono === "acento-suave"
                          ? "var(--g-texto)"
                          : "var(--g-texto-acento)";
                    return (
                      <g key={k}>
                        <foreignObject
                          x={x1}
                          y={y + 6}
                          width={w}
                          height={fila - 12}
                        >
                          <div
                            className="graf-barra-h flex h-full items-center overflow-hidden rounded-[12px] px-2 text-[11.5px] font-bold leading-[1.15]"
                            title={`${c.nombre}: ${b.texto} (${hora(b.inicio)}–${hora(b.fin)})`}
                            style={{
                              background: fondoTono(b.tono ?? "acento"),
                              color,
                            }}
                          >
                            {adentro ? b.texto : ""}
                          </div>
                        </foreignObject>
                        {adentro ? null : (
                          <foreignObject
                            x={aLaDerecha ? x2 + 6 : x1 - 6 - anchoFuera}
                            y={y + 2}
                            width={anchoFuera}
                            height={fila - 4}
                          >
                            <div
                              className={`flex h-full items-center text-[11.5px] font-bold leading-[1.15] ${aLaDerecha ? "justify-start" : "justify-end text-right"}`}
                              style={{ color: "var(--g-texto)" }}
                            >
                              {b.texto}
                            </div>
                          </foreignObject>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
            {ahoraX !== null && ahora !== undefined ? (
              <g>
                <line
                  x1={xH(ahora)}
                  x2={xH(ahora)}
                  y1={arriba - 4}
                  y2={alto}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  style={{ stroke: "var(--g-acento)" }}
                />
                <rect
                  x={xH(ahora) - 22}
                  y={2}
                  width={44}
                  height={16}
                  rx={8}
                  style={{ fill: "var(--g-acento)" }}
                />
                <text
                  x={xH(ahora)}
                  y={14}
                  textAnchor="middle"
                  style={{
                    fill: "var(--g-texto-acento)",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {hora(ahora)}
                </text>
              </g>
            ) : null}
          </svg>
        )}
      </div>
    </Grafica>
  );
}
