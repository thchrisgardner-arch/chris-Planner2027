"use client";

/** 9 · Mini línea para tarjetas pequeñas. Sin ejes: solo la forma y el último punto. */
import { useId } from "react";
import { caminoLinea, escalaLineal, finito } from "./calculos";

export function Sparkline({
  valores,
  ancho = 120,
  alto = 36,
  /** Sobre la tarjeta protagonista va en tinta; en tarjetas normales, en acento */
  tono = "acento",
  relleno = true,
  etiqueta,
}: {
  valores: number[];
  ancho?: number;
  alto?: number;
  tono?: "acento" | "tinta" | "texto-acento";
  relleno?: boolean;
  /** Si va sola, su conclusión; si va dentro de otra gráfica, se omite (decorativa) */
  etiqueta?: string;
}) {
  const id = useId().replace(/:/g, "");
  const vals = valores.map(finito);
  if (vals.length < 2) return null;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const x = escalaLineal([0, vals.length - 1], [2, ancho - 4]);
  const y = escalaLineal([min, max === min ? min + 1 : max], [alto - 3, 3]);
  const pts = vals.map((v, i) => ({ x: x(i), y: y(v) }));
  const color = tono === "acento" ? "var(--g-acento)" : tono === "tinta" ? "var(--g-tinta)" : "var(--g-texto-acento)";
  const ultimo = pts[pts.length - 1];
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true} className="block overflow-visible">
      {relleno ? (
        <>
          <defs>
            <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: color, stopOpacity: 0.25 }} />
              <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <path d={`${caminoLinea(pts)} L${ultimo.x} ${alto} L${pts[0].x} ${alto} Z`} style={{ fill: `url(#sp-${id})` }} />
        </>
      ) : null}
      <path d={caminoLinea(pts)} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: color }} />
      <circle cx={ultimo.x} cy={ultimo.y} r={3} style={{ fill: color }} />
    </svg>
  );
}
