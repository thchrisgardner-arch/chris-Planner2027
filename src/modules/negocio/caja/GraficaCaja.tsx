"use client";

/**
 * Caja proyectada día a día (una sola serie: sin leyenda, el título la nombra).
 * Línea de 2 px en el acento del espacio, línea de cero y zona bajo cero marcada como estado
 * («te faltaría»), con texto además del color. Al pasar el cursor: fecha, saldo y qué pasa ese día.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import type { Punto } from "@/lib/negocio/caja";
import { fechaCorta } from "../comun";

const ALTO = 220;
const M = { arriba: 12, abajo: 26, izq: 8, der: 8 };

export function GraficaCaja({ puntos }: { puntos: Punto[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(640);
  const [cursor, setCursor] = useState<number | null>(null);
  const idClip = useId().replace(/:/g, "");

  // Ancho real del contenedor (la gráfica se dibuja a su medida, sin estirar el texto)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const medida = useMemo(() => {
    const valores = puntos.map((p) => p.saldo);
    const max = Math.max(0, ...valores);
    const min = Math.min(0, ...valores);
    const rango = max - min || 1;
    const x = (i: number) => M.izq + (i / Math.max(1, puntos.length - 1)) * (ancho - M.izq - M.der);
    const y = (v: number) => M.arriba + ((max - v) / rango) * (ALTO - M.arriba - M.abajo);
    return { max, min, x, y };
  }, [puntos, ancho]);

  const { x, y, min } = medida;
  const linea = puntos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.saldo).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(puntos.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const p = cursor !== null ? puntos[cursor] : null;
  const marcas = [0, 30, 60, 90].filter((d) => d < puntos.length);

  const mover = (clientX: number) => {
    const caja = ref.current?.getBoundingClientRect();
    if (!caja) return;
    const rel = (clientX - caja.left - M.izq) / (caja.width - M.izq - M.der);
    setCursor(Math.max(0, Math.min(puntos.length - 1, Math.round(rel * (puntos.length - 1)))));
  };

  return (
    <div
      ref={ref}
      className="relative w-full select-none"
      onPointerMove={(e) => mover(e.clientX)}
      onPointerLeave={() => setCursor(null)}
    >
      <svg width="100%" height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label="Caja proyectada para los próximos 90 días">
        <defs>
          <clipPath id={`${idClip}-bajo`}>
            <rect x="0" y={y(0)} width={ancho} height={Math.max(0, ALTO - y(0))} />
          </clipPath>
          <clipPath id={`${idClip}-sobre`}>
            <rect x="0" y="0" width={ancho} height={y(0)} />
          </clipPath>
        </defs>
        {/* Zona bajo cero: estado «te faltaría» */}
        {min < 0 ? <rect x={M.izq} y={y(0)} width={ancho - M.izq - M.der} height={y(min) - y(0)} fill="var(--status-late-soft)" opacity="0.7" /> : null}
        <path d={area} fill="var(--char-cobalt)" opacity="0.12" clipPath={`url(#${idClip}-sobre)`} />
        <line x1={M.izq} x2={ancho - M.der} y1={y(0)} y2={y(0)} stroke="var(--color-line-strong)" strokeWidth="1" />
        <path d={linea} fill="none" stroke="var(--char-cobalt)" strokeWidth="2" strokeLinejoin="round" clipPath={`url(#${idClip}-sobre)`} />
        <path d={linea} fill="none" stroke="var(--status-late)" strokeWidth="2" strokeLinejoin="round" clipPath={`url(#${idClip}-bajo)`} />
        {marcas.map((d) => (
          <text key={d} x={x(d)} y={ALTO - 6} fontSize="11" fill="var(--color-muted)" textAnchor={d === 0 ? "start" : d === 90 ? "end" : "middle"}>
            {d === 0 ? "Hoy" : `${d} días`}
          </text>
        ))}
        {min < 0 ? (
          <text x={ancho - M.der - 4} y={Math.min(ALTO - M.abajo - 4, y(0) + 16)} fontSize="11" fontWeight="700" fill="var(--status-late-ink)" textAnchor="end">
            Te faltaría
          </text>
        ) : null}
        {p ? (
          <g>
            <line x1={x(cursor!)} x2={x(cursor!)} y1={M.arriba} y2={ALTO - M.abajo} stroke="var(--color-fg)" strokeOpacity="0.25" strokeWidth="1" />
            <circle cx={x(cursor!)} cy={y(p.saldo)} r="5" fill={p.saldo < 0 ? "var(--status-late)" : "var(--char-cobalt)"} stroke="var(--color-bg)" strokeWidth="2" />
          </g>
        ) : null}
      </svg>
      {p ? (
        <div
          className="pointer-events-none absolute top-0 z-10 w-[220px] rounded-[16px] bg-fg p-3 text-[12.5px] text-on-fg shadow-lg"
          style={{ left: Math.min(Math.max(0, x(cursor!) - 110), ancho - 220) }}
          role="status"
        >
          <p className="text-on-fg/70">{cursor === 0 ? "Hoy" : fechaCorta(p.fecha)}</p>
          <p className="num text-[16px] font-bold">{formatoMonto(p.saldo)}</p>
          {p.eventos.slice(0, 3).map((e, i) => (
            <p key={i} className="mt-0.5 flex justify-between gap-2">
              <span className="min-w-0 flex-1">{e.texto}</span>
              <span className="num shrink-0">{e.monto > 0 ? "+" : "−"}{formatoKpi(Math.abs(e.monto))}</span>
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
