"use client";

/**
 * Cara animada de los personajes en vector limpio.
 *
 * Dos modos, siempre en las coordenadas del SVG aprobado de la pose:
 *  - «original»: las piezas de tinta del dibujo aprobado (ojos, boca y lengua), separadas para que los ojos de
 *    punto parpadeen y sigan el cursor sin redibujarlos.
 *  - «generada»: ojos y boca de la cara vieja (abierto, feliz, cerrado, guiño, estrella, corazón, sorprendido,
 *    llorando, pestañas; sonrisa, abierta, o, triste, lado, lengua, silbando, temblorosa, gritando…) dibujados
 *    en el estilo nuevo: tinta plana y trazo de 13, como el contorno.
 */
import type { CSSProperties } from "react";
import type { Boca, Ceja, OjoModo } from "@/components/asistentes/figuras";

export interface PiezaOriginal {
  attrs: string;
  d: string;
}
export interface DatosCara {
  vb: number[];
  ojos: [number[], number[]];
  boca: number[] | null;
  tinta: string;
  original: { ojoI: PiezaOriginal[]; ojoD: PiezaOriginal[]; boca: PiezaOriginal[]; lengua: PiezaOriginal[] };
}
export interface CaraGenerada {
  ojos: OjoModo;
  tapa?: number;
  ceja?: Ceja;
  grande?: boolean;
  mirada?: [number, number];
  boca: Boca;
}

const GROSOR = 13;
const LENGUA = "#f68d8a";
const LAGRIMA = "#5cc4ff";
const CORAZON = "#ff6b81";

const centro = (b: number[]): [number, number] => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Atributos de un <path> guardado como texto (fill, stroke, stroke-width…) → props de React */
function props(attrs: string) {
  const p: Record<string, string> = {};
  for (const m of attrs.matchAll(/([a-z-]+)="([^"]*)"/g)) p[m[1].replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = m[2];
  return p;
}

/** Un ojo es «de punto» (puede parpadear y mirar) si su pieza es casi redonda */
export const ojoDePunto = (b: number[]) => {
  const w = b[2] - b[0], h = b[3] - b[1];
  return h / w > 0.62 && w / h > 0.62;
};

export function Cara({ datos, ajustes, generada, mirada, parpadeo }: { datos: DatosCara; ajustes: { sinBoca: boolean; bocaFija: boolean }; generada: CaraGenerada | null; mirada: [number, number]; parpadeo: boolean }) {
  const [bI, bD] = datos.ojos;
  const cI = centro(bI), cD = centro(bD);
  const dist = Math.hypot(cD[0] - cI[0], cD[1] - cI[1]);
  const ang = (Math.atan2(cD[1] - cI[1], cD[0] - cI[0]) * 180) / Math.PI;
  const tinta = datos.tinta;
  // Radio del ojo: el del punto original si lo hay; si no, proporcional a la distancia entre ojos
  const rPunto = ojoDePunto(bI) ? ((bI[2] - bI[0]) + (bI[3] - bI[1])) / 4 : dist * 0.11;
  /** Mirada: los ojos de punto se corren un poco hacia donde mira (en unidades del dibujo) */
  const anim = (punto: boolean): CSSProperties => ({
    transform: punto ? `translate(${r1(mirada[0] * rPunto * 0.35)}px, ${r1(mirada[1] * rPunto * 0.3)}px)` : undefined,
    transition: "transform 180ms ease-out",
  });

  if (!generada) {
    // Cara aprobada: sus mismas piezas, con parpadeo y mirada en los ojos de punto
    const ojo = (piezas: PiezaOriginal[], b: number[], k: string) => {
      const punto = ojoDePunto(b);
      return (
        <g key={k} style={anim(punto)}>
          <g className={punto && parpadeo ? "pj-parpadea" : undefined}>
            {piezas.map((p, i) => (
              <path key={i} {...props(p.attrs)} d={p.d} />
            ))}
          </g>
        </g>
      );
    };
    return (
      <g className="pj-cara">
        {ojo(datos.original.ojoI, bI, "i")}
        {ojo(datos.original.ojoD, bD, "d")}
        {[...datos.original.lengua, ...datos.original.boca].map((p, i) => (
          <path key={`b${i}`} {...props(p.attrs)} d={p.d} />
        ))}
      </g>
    );
  }

  /* ── Cara generada en el estilo nuevo ── */
  const g = generada;
  const r = rPunto * (g.grande ? 1.22 : 1);
  const trazo = { fill: "none", stroke: tinta, strokeWidth: GROSOR, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const ojoGen = (c: [number, number], lado: 0 | 1) => {
    const modo: OjoModo = g.ojos === "guino" ? (lado === 1 ? "feliz" : "abierto") : g.ojos;
    const [x, y] = c;
    const s = lado === 0 ? 1 : -1; // espejo para los ojos que apuntan al centro
    switch (modo) {
      case "feliz":
        return <path d={`M${r1(x - r * 1.1)} ${r1(y + r * 0.35)} Q${r1(x)} ${r1(y - r * 1.15)} ${r1(x + r * 1.1)} ${r1(y + r * 0.35)}`} {...trazo} />;
      case "cerrado":
        return <path d={`M${r1(x - r * 1.1)} ${r1(y - r * 0.1)} Q${r1(x)} ${r1(y + r * 0.95)} ${r1(x + r * 1.1)} ${r1(y - r * 0.1)}`} {...trazo} />;
      case "estrella":
        return <path d={`M${r1(x - s * r)} ${r1(y - r * 0.85)} L${r1(x + s * r * 0.75)} ${r1(y)} L${r1(x - s * r)} ${r1(y + r * 0.85)}`} {...trazo} />;
      case "corazon": {
        const r = rPunto * 1.5; // los corazones van más grandes que un punto
        return (
          <path
            d={`M${r1(x)} ${r1(y + r * 1.05)} C${r1(x - r * 1.6)} ${r1(y - r * 0.1)} ${r1(x - r * 0.9)} ${r1(y - r * 1.35)} ${r1(x)} ${r1(y - r * 0.45)} C${r1(x + r * 0.9)} ${r1(y - r * 1.35)} ${r1(x + r * 1.6)} ${r1(y - r * 0.1)} ${r1(x)} ${r1(y + r * 1.05)} Z`}
            fill={CORAZON}
          />
        );
      }
      case "llorando":
        return (
          <>
            <path d={`M${r1(x - r * 1.1)} ${r1(y - r * 0.1)} Q${r1(x)} ${r1(y + r * 0.95)} ${r1(x + r * 1.1)} ${r1(y - r * 0.1)}`} {...trazo} />
            <path className="pj-lagrima" d={`M${r1(x - s * r * 0.9)} ${r1(y + r * 0.8)} Q${r1(x - s * r * 1.45)} ${r1(y + r * 1.9)} ${r1(x - s * r * 0.9)} ${r1(y + r * 2.1)} Q${r1(x - s * r * 0.35)} ${r1(y + r * 1.9)} ${r1(x - s * r * 0.9)} ${r1(y + r * 0.8)} Z`} fill={LAGRIMA} />
          </>
        );
      default: {
        // abierto, sorprendido, pestañas: punto sólido (el párpado baja con `tapa`)
        const tapa = g.tapa ?? 0;
        const rr = modo === "sorprendido" ? r * 1.25 : r;
        const ry = rr * 1.06 * (1 - tapa * 0.55);
        return (
          <g style={anim(true)}>
            <g className={parpadeo ? "pj-parpadea" : undefined}>
              <ellipse cx={r1(x + (g.mirada?.[0] ?? 0) * rr * 0.35)} cy={r1(y + rr * tapa * 0.35)} rx={r1(rr)} ry={r1(ry)} fill={tinta} />
              {modo === "pestanas" ? <path d={`M${r1(x - s * rr * 0.7)} ${r1(y - rr * 0.8)} L${r1(x - s * rr * 1.35)} ${r1(y - rr * 1.4)}`} {...trazo} strokeWidth={GROSOR * 0.7} /> : null}
            </g>
          </g>
        );
      }
    }
  };
  const ceja = (c: [number, number], lado: 0 | 1) => {
    const tipo = g.ceja ?? "ninguna";
    if (tipo === "ninguna") return null;
    const [x, y] = c;
    const s = lado === 0 ? 1 : -1;
    const yb = y - r * 2.1;
    if (tipo === "enojo") return <path d={`M${r1(x - s * r * 1.1)} ${r1(yb - r * 0.25)} L${r1(x + s * r * 0.9)} ${r1(yb + r * 0.45)}`} {...trazo} />;
    if (tipo === "esceptico" && lado === 0) return <path d={`M${r1(x - r)} ${r1(yb + r * 0.3)} L${r1(x + r)} ${r1(yb + r * 0.3)}`} {...trazo} />;
    return <path d={`M${r1(x - r)} ${r1(yb + r * 0.2)} Q${r1(x)} ${r1(yb - r * 0.55)} ${r1(x + r)} ${r1(yb + r * 0.2)}`} {...trazo} />;
  };
  // Boca: donde estaba la original; si la pose no tenía boca, bajo el centro de los ojos
  const mc: [number, number] = datos.boca ? centro(datos.boca) : [(cI[0] + cD[0]) / 2 + Math.sin((ang * Math.PI) / 180) * -dist * 0.32, (cI[1] + cD[1]) / 2 + Math.cos((ang * Math.PI) / 180) * dist * 0.32];
  const w = dist * 0.36;
  const [mx, my] = mc;
  // Boca generada solo si la pose tenía una boca separada; la de Tuerca (con nariz y dientes) va siempre la original
  const bocaOriginal = ajustes.bocaFija ? [...datos.original.lengua, ...datos.original.boca].map((p, i) => <path key={`b${i}`} {...props(p.attrs)} d={p.d} />) : null;
  const boca = bocaOriginal ?? (ajustes.sinBoca || !datos.boca ? null : (() => {
    switch (g.boca) {
      case "cerrada":
        return <path d={`M${r1(mx - w * 0.22)} ${r1(my - w * 0.03)} Q${r1(mx)} ${r1(my + w * 0.22)} ${r1(mx + w * 0.22)} ${r1(my - w * 0.03)}`} {...trazo} />;
      case "sonrisa":
        return <path d={`M${r1(mx - w * 0.36)} ${r1(my - w * 0.08)} Q${r1(mx)} ${r1(my + w * 0.34)} ${r1(mx + w * 0.36)} ${r1(my - w * 0.08)}`} {...trazo} />;
      case "triste":
        return <path d={`M${r1(mx - w * 0.3)} ${r1(my + w * 0.14)} Q${r1(mx)} ${r1(my - w * 0.18)} ${r1(mx + w * 0.3)} ${r1(my + w * 0.14)}`} {...trazo} />;
      case "lado":
        return <path d={`M${r1(mx - w * 0.12)} ${r1(my + w * 0.06)} Q${r1(mx + w * 0.1)} ${r1(my + w * 0.14)} ${r1(mx + w * 0.3)} ${r1(my - w * 0.02)}`} {...trazo} />;
      case "temblorosa":
        return <path d={`M${r1(mx - w * 0.34)} ${r1(my)} L${r1(mx - w * 0.17)} ${r1(my - w * 0.08)} L${r1(mx)} ${r1(my)} L${r1(mx + w * 0.17)} ${r1(my - w * 0.08)} L${r1(mx + w * 0.34)} ${r1(my)}`} {...trazo} />;
      case "o":
        return <ellipse cx={r1(mx)} cy={r1(my + w * 0.04)} rx={r1(w * 0.13)} ry={r1(w * 0.16)} fill={tinta} />;
      case "silbando":
        return <ellipse cx={r1(mx + w * 0.12)} cy={r1(my + w * 0.04)} rx={r1(w * 0.1)} ry={r1(w * 0.12)} fill={tinta} />;
      case "o-grande":
        return <ellipse cx={r1(mx)} cy={r1(my + w * 0.08)} rx={r1(w * 0.2)} ry={r1(w * 0.26)} fill={tinta} />;
      case "lengua":
        return (
          <>
            <ellipse cx={r1(mx + w * 0.06)} cy={r1(my + w * 0.2)} rx={r1(w * 0.12)} ry={r1(w * 0.14)} fill={LENGUA} />
            <path d={`M${r1(mx - w * 0.32)} ${r1(my - w * 0.06)} Q${r1(mx)} ${r1(my + w * 0.26)} ${r1(mx + w * 0.32)} ${r1(my - w * 0.06)}`} {...trazo} />
          </>
        );
      case "abierta":
      case "gritando": {
        const k = g.boca === "gritando" ? 1.3 : 1;
        const d = `M${r1(mx - w * 0.32 * k)} ${r1(my - w * 0.1)} Q${r1(mx)} ${r1(my - w * 0.18)} ${r1(mx + w * 0.32 * k)} ${r1(my - w * 0.1)} Q${r1(mx + w * 0.3 * k)} ${r1(my + w * 0.5 * k)} ${r1(mx)} ${r1(my + w * 0.5 * k)} Q${r1(mx - w * 0.3 * k)} ${r1(my + w * 0.5 * k)} ${r1(mx - w * 0.32 * k)} ${r1(my - w * 0.1)} Z`;
        return (
          <>
            <path d={d} fill={tinta} stroke={tinta} strokeWidth={GROSOR * 0.6} strokeLinejoin="round" />
            <ellipse cx={r1(mx)} cy={r1(my + w * 0.34 * k)} rx={r1(w * 0.18 * k)} ry={r1(w * 0.12 * k)} fill={LENGUA} />
          </>
        );
      }
      default:
        return <path d={`M${r1(mx - w * 0.22)} ${r1(my)} Q${r1(mx)} ${r1(my + w * 0.2)} ${r1(mx + w * 0.22)} ${r1(my)}`} {...trazo} />;
    }
  })());
  return (
    <g className="pj-cara">
      {ceja(cI, 0)}
      {ceja(cD, 1)}
      <g>{ojoGen(cI, 0)}</g>
      <g>{ojoGen(cD, 1)}</g>
      {boca}
    </g>
  );
}
