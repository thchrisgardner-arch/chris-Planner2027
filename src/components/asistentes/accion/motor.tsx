"use client";

/**
 * Motor de escenas animadas de Brote (ejercicios y hábitos).
 *
 * Una escena = el dibujo de Brote (su mismo rig: cuerpo, caparazón, hoja y panza, con los colores que
 * le diste) + implementos, animados en bucle entre 2 o más poses clave con animación SVG nativa
 * (SMIL): no corre JavaScript en cada cuadro. Con «reducir movimiento» se muestra la primera pose.
 *
 * Coordenadas de la escena: viewBox 0 0 240 180, piso en y = 168. Las poses ubican el centro del
 * cuerpo (`c`), su giro (`rot`, grados; −90 = acostado con la cabeza a la izquierda), las manos y los
 * pies en coordenadas de la escena; los brazos son trazos del hombro a la mano, así la mano siempre
 * sujeta la barra, la mancuerna o el cable.
 */
import "../asistentes.css";
import { Fragment, useEffect, useId, useState, type ReactNode } from "react";
import { RIGS, bloque } from "../figuras";
import { COLORES_POR_DEFECTO, charVar, type Colores } from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";

export type P = readonly [number, number];
/** Implemento animado: traslado (x, y), giro opcional (grados, alrededor de su origen) y escala horizontal (−1 = volteado) */
export type T = readonly [number, number, number?, number?];

export interface Pose {
  /** Centro del cuerpo de Brote en la escena */
  c: P;
  /** Giro del cuerpo en grados (horario). −90: acostado con la cabeza a la izquierda */
  rot?: number;
  /** Aplastar / estirar el cuerpo [ancho, alto] (sentadillas): 1 = normal */
  s?: readonly [number, number];
  /** Mano izquierda (de la pantalla) y derecha */
  mI: P;
  mD: P;
  /** Pies; si faltan, van bajo el cuerpo y se mueven con él */
  pI?: P;
  pD?: P;
  /** Posición de cada implemento animado */
  q?: Record<string, T>;
  /** Ojos de esta pose (si cambian durante el movimiento) */
  ojos?: Ojos;
}

export type Ojos = "abiertos" | "felices" | "esfuerzo" | "cerrados" | "abajo";
export type Boca = "sonrisa" | "o" | "aprieta" | "linea";

export interface Escena {
  /** Nombre para lectores de pantalla («Brote haciendo press de banca») */
  nombre: string;
  /** Duración de un ciclo, en segundos */
  dur: number;
  /** Escala de Brote (rig de 200 → escena) */
  k?: number;
  poses: Pose[];
  /** Fondo fijo: banco, piso, máquina… (se dibuja detrás de Brote) */
  fondo?: ReactNode;
  /** Implementos animados: id → dibujo con origen en (0, 0) */
  props?: Record<string, ReactNode>;
  /** Implementos que van detrás del cuerpo (por defecto, delante) */
  propsAtras?: string[];
  /** Brazo que queda detrás del cuerpo (acostado o de lado) */
  brazoAtras?: "I" | "D";
  /** Cables de polea: desde un punto fijo hasta la mano (o el punto medio entre las dos: «M») */
  cables?: { desde: P; mano: "I" | "D" | "M" }[];
  /** Algo fijo delante de Brote (barra de dominadas, mesa…) */
  frente?: ReactNode;
  ojos?: Ojos;
  boca?: Boca;
  /** Gota de sudor */
  sudor?: boolean;
  /** Sombra en el piso (por defecto sí) */
  sombra?: boolean;
  /** Encuadre [x, y, ancho, alto] (por defecto toda la escena, 0 0 240 180); más cerca = Brote más grande */
  vista?: readonly [number, number, number, number];
}

const RIG = RIGS.brote;
const C: P = [RIG.cuerpo.cx, RIG.cuerpo.top + RIG.cuerpo.h / 2];
const SPLINE = "0.45 0 0.55 1";

/** Punto del rig → escena, con el cuerpo en `c`, girado `rot` y a escala `k` */
function aEscena(p: P, c: P, rot: number, k: number, s: readonly [number, number] = [1, 1]): P {
  const a = (rot * Math.PI) / 180;
  const x = (p[0] - C[0]) * k * s[0];
  const y = (p[1] - C[1]) * k * s[1];
  return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
}

/** Hombro (0 = izquierdo de la pantalla, 1 = derecho) con el cuerpo en `c`, girado `rot` */
export const hombroEn = (c: P, rot = 0, i: 0 | 1, k = 0.58, s?: readonly [number, number]): P => aEscena([RIG.hombros[i].x, RIG.hombros[i].y], c, rot, k, s);
/** Pie (0 / 1) bajo el cuerpo en `c`, girado `rot` */
export const pieEn = (c: P, rot = 0, i: 0 | 1, k = 0.58, s?: readonly [number, number]): P => aEscena([RIG.pies[i].x, RIG.pies[i].y], c, rot, k, s);
/** Punto del rig de Brote (p. ej. la boca) en la escena */
export const puntoEn = (p: P, c: P, rot = 0, k = 0.58): P => aEscena(p, c, rot, k);
export const BOCA: P = [RIG.boca.x, RIG.boca.y];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Atributos de una animación SMIL que recorre los valores y vuelve al primero */
function anim(valores: string[], dur: number) {
  const vals = [...valores, valores[0]];
  const n = vals.length - 1;
  return {
    values: vals.join(";"),
    keyTimes: vals.map((_, i) => r1(i / n)).join(";"),
    keySplines: Array.from({ length: n }, () => SPLINE).join(";"),
    calcMode: "spline" as const,
    dur: `${dur}s`,
    repeatCount: "indefinite",
  };
}

function useReducirMovimiento() {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setReducir(mq.matches);
    f();
    mq.addEventListener?.("change", f);
    return () => mq.removeEventListener?.("change", f);
  }, []);
  return reducir;
}

/* ───── Cara de Brote ───── */
function OjosSvg({ modo }: { modo: Ojos }) {
  const [a, b] = RIG.ojos;
  const r = RIG.rOjo;
  const tinta = "var(--char-ink)";
  const trazo = (d: string, key: number) => <path key={key} d={d} style={{ fill: "none", stroke: tinta, strokeWidth: r * 0.34, strokeLinecap: "round", strokeLinejoin: "round" }} />;
  if (modo === "felices") return <>{[a, b].map((p, i) => trazo(`M${p.x - r * 0.7} ${p.y + 3} Q${p.x} ${p.y - r * 0.8} ${p.x + r * 0.7} ${p.y + 3}`, i))}</>;
  if (modo === "cerrados") return <>{[a, b].map((p, i) => trazo(`M${p.x - r * 0.7} ${p.y} Q${p.x} ${p.y + r * 0.6} ${p.x + r * 0.7} ${p.y}`, i))}</>;
  if (modo === "esfuerzo")
    return (
      <>
        {trazo(`M${a.x - r * 0.6} ${a.y - r * 0.55} L${a.x + r * 0.45} ${a.y} L${a.x - r * 0.6} ${a.y + r * 0.55}`, 0)}
        {trazo(`M${b.x + r * 0.6} ${b.y - r * 0.55} L${b.x - r * 0.45} ${b.y} L${b.x + r * 0.6} ${b.y + r * 0.55}`, 1)}
      </>
    );
  const dy = modo === "abajo" ? r * 0.35 : 0;
  return (
    <>
      {[a, b].map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={r} fill="var(--char-white)" />
          <circle cx={p.x + 1} cy={p.y + 1 + dy} r={r * 0.55} fill={tinta} />
          <circle cx={p.x + 4} cy={p.y - 3 + dy} r={r * 0.2} fill="var(--char-white)" />
        </g>
      ))}
    </>
  );
}

function BocaSvg({ modo }: { modo: Boca }) {
  const { x, y } = RIG.boca;
  const st = { fill: "none", stroke: "var(--char-ink)", strokeWidth: 4, strokeLinecap: "round" as const };
  if (modo === "o") return <ellipse cx={x} cy={y + 2} rx={5} ry={6} fill="var(--char-ink)" />;
  if (modo === "aprieta") return <path d={`M${x - 9} ${y + 2} H${x + 9}`} style={st} />;
  if (modo === "linea") return <path d={`M${x - 6} ${y + 2} H${x + 6}`} style={st} />;
  return <path d={`M${x - 9} ${y} Q${x} ${y + 9} ${x + 9} ${y}`} style={st} />;
}

/* ───── Escena ───── */
export function EscenaBrote({ escena, size = 96, colores, className }: { escena: Escena; size?: number; colores?: Colores; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reducir = useReducirMovimiento();
  const col = colores ?? COLORES_POR_DEFECTO.brote;
  const k = escena.k ?? 0.58;
  const poses = reducir ? escena.poses.slice(0, 1) : escena.poses;
  const quieto = poses.length < 2;
  const dur = escena.dur;
  const hombro = (i: 0 | 1, p: Pose) => aEscena([RIG.hombros[i].x, RIG.hombros[i].y], p.c, p.rot ?? 0, k, p.s);
  const pie = (i: 0 | 1, p: Pose): P => (i === 0 ? p.pI : p.pD) ?? aEscena([RIG.pies[i].x, RIG.pies[i].y], p.c, p.rot ?? 0, k, p.s);
  const mano = (i: 0 | 1, p: Pose): P => (i === 0 ? p.mI : p.mD);
  const manoCable = (m: "I" | "D" | "M", p: Pose): P => (m === "I" ? p.mI : m === "D" ? p.mD : [(p.mI[0] + p.mD[0]) / 2, (p.mI[1] + p.mD[1]) / 2]);
  const p0 = poses[0];

  /** Atributo animado (o fijo si no hay movimiento) */
  const A = (attr: string, f: (p: Pose) => number | string) => {
    const vals = poses.map((p) => String(typeof f(p) === "number" ? r1(f(p) as number) : f(p)));
    if (quieto || vals.every((v) => v === vals[0])) return null;
    return <animate attributeName={attr} {...anim(vals, dur)} />;
  };
  const AT = (type: "translate" | "rotate" | "scale", f: (p: Pose) => string) => {
    const vals = poses.map(f);
    if (quieto || vals.every((v) => v === vals[0])) return null;
    return <animateTransform attributeName="transform" type={type} {...anim(vals, dur)} />;
  };

  const brazo = (i: 0 | 1) => {
    const h0 = hombro(i, p0);
    const m0 = mano(i, p0);
    return (
      <line
        key={`b${i}`}
        x1={r1(h0[0])}
        y1={r1(h0[1])}
        x2={r1(m0[0])}
        y2={r1(m0[1])}
        className="t"
        style={{ "--tc": "var(--a-primary-shade)", strokeWidth: RIG.brazo.rx * 2 * k } as React.CSSProperties}
      >
        {A("x1", (p) => hombro(i, p)[0])}
        {A("y1", (p) => hombro(i, p)[1])}
        {A("x2", (p) => mano(i, p)[0])}
        {A("y2", (p) => mano(i, p)[1])}
      </line>
    );
  };
  const atras = escena.brazoAtras === "I" ? 0 : escena.brazoAtras === "D" ? 1 : null;

  const prop = (id: string) => {
    const q0 = p0.q?.[id] ?? [0, 0, 0];
    return (
      <g key={id} transform={`translate(${q0[0]} ${q0[1]})`}>
        {AT("translate", (p) => {
          const q = p.q?.[id] ?? q0;
          return `${r1(q[0])} ${r1(q[1])}`;
        })}
        <g transform={q0[2] ? `rotate(${q0[2]})` : undefined}>
          {AT("rotate", (p) => String(p.q?.[id]?.[2] ?? q0[2] ?? 0))}
          <g transform={q0[3] !== undefined && q0[3] !== 1 ? `scale(${q0[3]} 1)` : undefined}>
            {AT("scale", (p) => `${p.q?.[id]?.[3] ?? q0[3] ?? 1} 1`)}
            {escena.props![id]}
          </g>
        </g>
      </g>
    );
  };
  const ids = Object.keys(escena.props ?? {});
  const idsAtras = ids.filter((id) => escena.propsAtras?.includes(id));
  const idsFrente = ids.filter((id) => !escena.propsAtras?.includes(id));
  // Ojos que cambian entre poses: se alternan con opacidad
  const ojosPorPose = poses.map((p) => p.ojos ?? escena.ojos ?? "felices");
  const ojosDistintos = [...new Set(ojosPorPose)];

  return (
    <span
      className={cn("asis-svg-wrap inline-block shrink-0", className)}
      role="img"
      aria-label={escena.nombre}
      style={
        {
          width: size,
          height: (size * (escena.vista?.[3] ?? 180)) / (escena.vista?.[2] ?? 240),
          "--a-primary": charVar(col.primario),
          "--a-primary-shade": `var(--char-${col.primario}-shade)`,
          "--a-secondary": charVar(col.secundario),
          "--a-secondary-shade": `var(--char-${col.secundario}-shade)`,
          "--a-detail": charVar(col.detalle),
          "--a-detail-shade": `var(--char-${col.detalle}-shade)`,
        } as React.CSSProperties
      }
    >
      <svg viewBox={(escena.vista ?? [0, 0, 240, 180]).join(" ")} width="100%" height="100%" className="asis-svg block overflow-hidden" aria-hidden>
        <defs>
          <clipPath id={`${uid}-cuerpo`}>
            <path d={bloque(RIG.cuerpo)} />
          </clipPath>
        </defs>
        {escena.sombra === false ? null : <ellipse className="f-floor" cx={r1(p0.c[0])} cy="170" rx={RIG.cuerpo.w * k * 0.55} ry="4" />}
        {escena.fondo}
        {idsAtras.map(prop)}
        {/* Cables de polea, detrás de Brote (no le tapan la cara) */}
        {escena.cables?.map((cb, i) => {
          const m0 = manoCable(cb.mano, p0);
          return (
            <line key={`c${i}`} x1={cb.desde[0]} y1={cb.desde[1]} x2={r1(m0[0])} y2={r1(m0[1])} stroke="var(--char-gray-shade)" strokeWidth="1.8" strokeLinecap="round">
              {A("x2", (p) => manoCable(cb.mano, p)[0])}
              {A("y2", (p) => manoCable(cb.mano, p)[1])}
            </line>
          );
        })}
        {/* Pies (detrás del cuerpo) */}
        {([0, 1] as const).map((i) => {
          const p = pie(i, p0);
          return (
            <ellipse key={`p${i}`} className={RIG.pie} cx={r1(p[0])} cy={r1(p[1])} rx={15 * k} ry={7 * k}>
              {A("cx", (x) => pie(i, x)[0])}
              {A("cy", (x) => pie(i, x)[1])}
            </ellipse>
          );
        })}
        {atras !== null ? brazo(atras) : null}
        {/* Cuerpo */}
        <g transform={`translate(${r1(p0.c[0])} ${r1(p0.c[1])})`}>
          {AT("translate", (p) => `${r1(p.c[0])} ${r1(p.c[1])}`)}
          <g transform={`rotate(${p0.rot ?? 0})`}>
            {AT("rotate", (p) => String(p.rot ?? 0))}
            <g transform={p0.s ? `scale(${p0.s[0]} ${p0.s[1]})` : undefined}>
            {AT("scale", (p) => `${p.s?.[0] ?? 1} ${p.s?.[1] ?? 1}`)}
            <g transform={`scale(${k}) translate(${-C[0]} ${-C[1]})`}>
              {RIG.atras({ fino: size > 72, mostrarProp: true, uid })}
              <path className="f-p" d={bloque(RIG.cuerpo)} />
              <g clipPath={`url(#${uid}-cuerpo)`}>
                <ellipse className="f-ps" cx={RIG.cuerpo.cx + RIG.cuerpo.w * 0.2} cy={RIG.cuerpo.top + RIG.cuerpo.h + 8} rx={RIG.cuerpo.w * 0.78} ry={RIG.cuerpo.h * 0.36} />
              </g>
              {RIG.frente({ fino: size > 72, mostrarProp: true, uid })}
              {ojosDistintos.map((o) => (
                <g key={o} opacity={ojosPorPose[0] === o ? 1 : 0}>
                  {ojosDistintos.length > 1 && !quieto ? <animate attributeName="opacity" {...anim(ojosPorPose.map((x) => (x === o ? "1" : "0")), dur)} calcMode="discrete" keySplines={undefined} /> : null}
                  <OjosSvg modo={o} />
                </g>
              ))}
              <BocaSvg modo={escena.boca ?? "sonrisa"} />
              {escena.sudor ? (
                <path d="M132 58 Q138 68 132 72 Q126 68 132 58 Z" fill="var(--char-tear, #8fd3ff)" opacity="0.9">
                  {reducir ? null : <animate attributeName="opacity" values="0;0.9;0" dur={`${dur * 2}s`} repeatCount="indefinite" />}
                </path>
              ) : null}
            </g>
            </g>
          </g>
        </g>
        {([0, 1] as const).filter((i) => i !== atras).map((i) => (
          <Fragment key={i}>{brazo(i)}</Fragment>
        ))}
        {idsFrente.map(prop)}
        {escena.frente}
      </svg>
    </span>
  );
}
