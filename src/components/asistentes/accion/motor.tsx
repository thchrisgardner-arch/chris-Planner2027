"use client";

/**
 * Motor de escenas animadas de Brote (ejercicios y hábitos).
 *
 * Una escena = el dibujo de Brote (su mismo rig: cuerpo, caparazón, hoja y panza, con los colores que
 * le diste) + piernas y brazos articulados + implementos, animados en bucle entre 2 o más poses clave
 * con animación SVG nativa (SMIL): no corre JavaScript en cada cuadro. Con «reducir movimiento» se
 * muestra la primera pose.
 *
 * Coordenadas: viewBox 0 0 240 180, piso en y = 168 (los pies apoyan en y ≈ 166).
 *  - Cuerpo: centro `c`, giro `rot` (grados, horario; +90 = boca arriba con la cabeza a la derecha y el
 *    caparazón abajo; −90 = boca abajo con la cabeza a la izquierda y el caparazón arriba) y `s`
 *    (aplastar/estirar). Para ubicarlo por otro punto (la cadera, la espalda) está `anclar`.
 *  - Piernas: de la cadera al pie, con rodilla (dos tramos de PIERNA); brazos: del hombro a la mano,
 *    con codo (dos tramos de BRAZO). La rodilla y el codo se calculan solos (cinemática inversa) y se
 *    doblan hacia donde diga la escena (`rodillas`, `codos`). Si la mano o el pie quedan más lejos que
 *    el largo del miembro, el miembro se estira recto hasta ahí.
 */
import "../asistentes.css";
import { useEffect, useId, useState, type ReactNode } from "react";
import { RIGS, bloque } from "../figuras";
import { COLORES_POR_DEFECTO, charVar, type Colores } from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";

export type P = readonly [number, number];
type S = readonly [number, number];
/** Implemento animado: traslado (x, y), giro opcional (grados, alrededor de su origen) y escala horizontal (−1 = volteado) */
export type T = readonly [number, number, number?, number?];

export interface Pose {
  c: P;
  rot?: number;
  s?: S;
  /** Manos (izquierda y derecha de la pantalla) */
  mI: P;
  mD: P;
  /** Pies; si faltan, bajo cada cadera con la pierna recta hacia el piso */
  pI?: P;
  pD?: P;
  /** Posición de cada implemento animado */
  q?: Record<string, T>;
  ojos?: Ojos;
}

export type Ojos = "abiertos" | "felices" | "esfuerzo" | "cerrados" | "abajo";
export type Boca = "sonrisa" | "o" | "aprieta" | "linea";
/** Hacia dónde se dobla una articulación: afuera (cada lado a su lado), o todas a un lado */
export type Doblez = "afuera" | "izq" | "der" | "arriba" | "abajo" | "atras";

export interface Palanca {
  desde: P;
  mano: "I" | "D" | "M" | "pI" | "pD" | "pM";
  /** «cable» fino (polea) o «brazo» grueso (palanca de máquina) */
  tipo?: "cable" | "brazo";
}

export interface Escena {
  nombre: string;
  dur: number;
  poses: Pose[];
  fondo?: ReactNode;
  props?: Record<string, ReactNode>;
  propsAtras?: string[];
  brazoAtras?: "I" | "D";
  piernaAtras?: "I" | "D";
  /** Piernas delante del cuerpo (recostado: si no, el cuerpo las tapa) */
  piernasDelante?: boolean;
  /** Cables de polea y palancas de máquina: de un punto fijo a las manos o los pies */
  palancas?: Palanca[];
  frente?: ReactNode;
  rodillas?: Doblez;
  codos?: Doblez;
  ojos?: Ojos;
  boca?: Boca;
  sudor?: boolean;
  sombra?: boolean;
  vista?: readonly [number, number, number, number];
}

const RIG = RIGS.brote;
const C: P = [RIG.cuerpo.cx, RIG.cuerpo.top + RIG.cuerpo.h / 2];
/** Escala de Brote en las escenas (rig de 200 → escena) */
export const K = 0.52;
/** Largo de cada tramo de pierna (muslo, pantorrilla) y de brazo (brazo, antebrazo) */
export const PIERNA = 16;
export const BRAZO = 19;
const CADERAS: [P, P] = [
  [72, 178],
  [108, 178],
];
const SPLINE = "0.45 0 0.55 1";

/** Redondeo a centésimas: el servidor y el navegador calculan senos con distinto último decimal */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Punto del rig → escena, con el cuerpo en `c`, girado `rot` y aplastado `s` */
function aEscena(p: P, c: P, rot: number, s: S = [1, 1]): P {
  const a = (rot * Math.PI) / 180;
  const x = (p[0] - C[0]) * K * s[0];
  const y = (p[1] - C[1]) * K * s[1];
  return [r2(c[0] + x * Math.cos(a) - y * Math.sin(a)), r2(c[1] + x * Math.sin(a) + y * Math.cos(a))];
}

/** Hombros para las escenas: más arriba que en el dibujo quieto, para alcanzar por encima de la cabeza */
export const RIG_HOMBROS: [P, P] = [
  [40, 104],
  [140, 104],
];
export const RIG_CADERAS = CADERAS;
export const RIG_BOCA: P = [RIG.boca.x, RIG.boca.y];
/** Centro de la espalda (el caparazón) en el rig */
export const RIG_ESPALDA: P = [150, 120];

/** Dónde queda un punto del rig con el cuerpo en `c`, `rot`, `s` */
export const punto = (p: P, c: P, rot = 0, s?: S): P => aEscena(p, c, rot, s);
export const hombro = (c: P, rot = 0, i: 0 | 1 = 1, s?: S): P => aEscena(RIG_HOMBROS[i], c, rot, s);
export const cadera = (c: P, rot = 0, i: 0 | 1 = 1, s?: S): P => aEscena(CADERAS[i], c, rot, s);
/** Centro del cuerpo para que el punto del rig `p` quede en `en` (p. ej. la cadera sobre el asiento) */
export function anclar(p: P, en: P, rot = 0, s?: S): P {
  const r = aEscena(p, [0, 0], rot, s);
  return [r2(en[0] - r[0]), r2(en[1] - r[1])];
}

/** Articulación intermedia (rodilla o codo) entre `a` y `b` con tramos de largo `l` */
function articulacion(a: P, b: P, l: number, pref: P): P {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 0.001;
  const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (d >= 2 * l) return [r2(m[0]), r2(m[1])];
  const h = Math.sqrt(l * l - (d / 2) * (d / 2));
  const px = -dy / d;
  const py = dx / d;
  const sgn = px * pref[0] + py * pref[1] >= 0 ? 1 : -1;
  return [r2(m[0] + px * h * sgn), r2(m[1] + py * h * sgn)];
}

function preferencia(d: Doblez, lado: 0 | 1): P {
  switch (d) {
    case "afuera":
      return lado === 0 ? [-1, 0.25] : [1, 0.25];
    case "izq":
      return [-1, 0];
    case "der":
      return [1, 0];
    case "arriba":
      return [0, -1];
    case "abajo":
      return lado === 0 ? [-0.35, 1] : [0.35, 1];
    case "atras":
      return [0, 1];
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function anim(valores: string[], dur: number) {
  const vals = [...valores, valores[0]];
  const n = vals.length - 1;
  return {
    values: vals.join(";"),
    keyTimes: vals.map((_, i) => (i === n ? 1 : Math.round((i / n) * 1000) / 1000)).join(";"),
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

/* ───── Cara ───── */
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
  const poses = reducir ? escena.poses.slice(0, 1) : escena.poses;
  const quieto = poses.length < 2;
  const dur = escena.dur;
  const p0 = poses[0];
  const codos = escena.codos ?? "abajo";
  const rodillas = escena.rodillas ?? "afuera";

  const hom = (i: 0 | 1, p: Pose) => aEscena(RIG_HOMBROS[i], p.c, p.rot ?? 0, p.s);
  const cad = (i: 0 | 1, p: Pose) => aEscena(CADERAS[i], p.c, p.rot ?? 0, p.s);
  const mano = (i: 0 | 1, p: Pose): P => (i === 0 ? p.mI : p.mD);
  const pie = (i: 0 | 1, p: Pose): P => (i === 0 ? p.pI : p.pD) ?? [cad(i, p)[0], cad(i, p)[1] + 2 * PIERNA];
  const codo = (i: 0 | 1, p: Pose) => articulacion(hom(i, p), mano(i, p), BRAZO, preferencia(codos, i));
  const rodilla = (i: 0 | 1, p: Pose) => articulacion(cad(i, p), pie(i, p), PIERNA, preferencia(rodillas, i));
  const extremo = (m: Palanca["mano"], p: Pose): P => {
    if (m === "I") return p.mI;
    if (m === "D") return p.mD;
    if (m === "M") return [(p.mI[0] + p.mD[0]) / 2, (p.mI[1] + p.mD[1]) / 2];
    if (m === "pI") return pie(0, p);
    if (m === "pD") return pie(1, p);
    const a = pie(0, p);
    const b = pie(1, p);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };

  /** Atributo animado (o nada si no cambia) */
  const A = (attr: string, f: (p: Pose) => number) => {
    const vals = poses.map((p) => String(r1(f(p))));
    if (quieto || vals.every((v) => v === vals[0])) return null;
    return <animate attributeName={attr} {...anim(vals, dur)} />;
  };
  const AT = (type: "translate" | "rotate" | "scale", f: (p: Pose) => string) => {
    const vals = poses.map(f);
    if (quieto || vals.every((v) => v === vals[0])) return null;
    return <animateTransform attributeName="transform" type={type} {...anim(vals, dur)} />;
  };
  /** Segmento animado entre dos puntos que cambian con la pose */
  const segmento = (key: string, a: (p: Pose) => P, b: (p: Pose) => P, ancho: number, clase = "var(--a-primary-shade)") => {
    const a0 = a(p0);
    const b0 = b(p0);
    return (
      <line key={key} x1={r1(a0[0])} y1={r1(a0[1])} x2={r1(b0[0])} y2={r1(b0[1])} className="t" style={{ "--tc": clase, strokeWidth: ancho } as React.CSSProperties}>
        {A("x1", (p) => a(p)[0])}
        {A("y1", (p) => a(p)[1])}
        {A("x2", (p) => b(p)[0])}
        {A("y2", (p) => b(p)[1])}
      </line>
    );
  };
  const brazo = (i: 0 | 1) => (
    <g key={`b${i}`}>
      {segmento(`b${i}a`, (p) => hom(i, p), (p) => codo(i, p), RIG.brazo.rx * 2 * K)}
      {segmento(`b${i}b`, (p) => codo(i, p), (p) => mano(i, p), RIG.brazo.rx * 1.8 * K)}
    </g>
  );
  const pierna = (i: 0 | 1) => {
    const f0 = pie(i, p0);
    return (
      <g key={`p${i}`}>
        {/* Piernas en el verde oscuro del caparazón: se distinguen del cuerpo claro */}
        {segmento(`p${i}a`, (p) => cad(i, p), (p) => rodilla(i, p), 13 * K * 1.6, "var(--a-detail-shade)")}
        {segmento(`p${i}b`, (p) => rodilla(i, p), (p) => pie(i, p), 11 * K * 1.6, "var(--a-detail-shade)")}
        <ellipse className={RIG.pie} cx={r1(f0[0])} cy={r1(f0[1])} rx={15 * K} ry={7 * K}>
          {A("cx", (p) => pie(i, p)[0])}
          {A("cy", (p) => pie(i, p)[1])}
        </ellipse>
      </g>
    );
  };
  const brazoAtras = escena.brazoAtras === "I" ? 0 : escena.brazoAtras === "D" ? 1 : null;
  const piernaAtras = escena.piernaAtras === "I" ? 0 : escena.piernaAtras === "D" ? 1 : null;

  const prop = (id: string) => {
    const q0 = p0.q?.[id] ?? [0, 0, 0];
    return (
      <g key={id} transform={`translate(${r1(q0[0])} ${r1(q0[1])})`}>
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
  const ojosPorPose = poses.map((p) => p.ojos ?? escena.ojos ?? "felices");
  const ojosDistintos = [...new Set(ojosPorPose)];
  const vista = escena.vista ?? [0, 0, 240, 180];

  return (
    <span
      className={cn("inline-block shrink-0", className)}
      role="img"
      aria-label={escena.nombre}
      style={
        {
          width: size,
          height: (size * vista[3]) / vista[2],
          "--a-primary": charVar(col.primario),
          "--a-primary-shade": `var(--char-${col.primario}-shade)`,
          "--a-secondary": charVar(col.secundario),
          "--a-secondary-shade": `var(--char-${col.secundario}-shade)`,
          "--a-detail": charVar(col.detalle),
          "--a-detail-shade": `var(--char-${col.detalle}-shade)`,
        } as React.CSSProperties
      }
    >
      <svg viewBox={vista.join(" ")} width="100%" height="100%" className="asis-svg block overflow-hidden" aria-hidden>
        <defs>
          <clipPath id={`${uid}-cuerpo`}>
            <path d={bloque(RIG.cuerpo)} />
          </clipPath>
        </defs>
        {escena.sombra === false ? null : <ellipse className="f-floor" cx={r1((pie(0, p0)[0] + pie(1, p0)[0]) / 2)} cy="169" rx="30" ry="3.5" />}
        {escena.fondo}
        {idsAtras.map(prop)}
        {escena.palancas?.map((pl, i) => {
          const fino = (pl.tipo ?? "cable") === "cable";
          const e0 = extremo(pl.mano, p0);
          return (
            <line
              key={`pl${i}`}
              x1={pl.desde[0]}
              y1={pl.desde[1]}
              x2={r1(e0[0])}
              y2={r1(e0[1])}
              stroke={fino ? "var(--char-gray-shade)" : "var(--char-charcoal)"}
              strokeWidth={fino ? 1.8 : 6}
              strokeLinecap="round"
            >
              {A("x2", (p) => extremo(pl.mano, p)[0])}
              {A("y2", (p) => extremo(pl.mano, p)[1])}
            </line>
          );
        })}
        {piernaAtras !== null ? pierna(piernaAtras) : null}
        {brazoAtras !== null ? brazo(brazoAtras) : null}
        {escena.piernasDelante ? null : ([0, 1] as const).filter((i) => i !== piernaAtras).map(pierna)}
        {/* Cuerpo */}
        <g transform={`translate(${r1(p0.c[0])} ${r1(p0.c[1])})`}>
          {AT("translate", (p) => `${r1(p.c[0])} ${r1(p.c[1])}`)}
          <g transform={`rotate(${p0.rot ?? 0})`}>
            {AT("rotate", (p) => String(p.rot ?? 0))}
            <g transform={p0.s ? `scale(${p0.s[0]} ${p0.s[1]})` : undefined}>
              {AT("scale", (p) => `${p.s?.[0] ?? 1} ${p.s?.[1] ?? 1}`)}
              <g transform={`scale(${K}) translate(${-C[0]} ${-C[1]})`}>
                {RIG.atras({ fino: size > 72, mostrarProp: true, uid })}
                <path className="f-p" d={bloque(RIG.cuerpo)} />
                <g clipPath={`url(#${uid}-cuerpo)`}>
                  <ellipse className="f-ps" cx={RIG.cuerpo.cx + RIG.cuerpo.w * 0.2} cy={RIG.cuerpo.top + RIG.cuerpo.h + 8} rx={RIG.cuerpo.w * 0.78} ry={RIG.cuerpo.h * 0.36} />
                </g>
                {RIG.frente({ fino: size > 72, mostrarProp: true, uid })}
                {ojosDistintos.map((o) => (
                  <g key={o} opacity={ojosPorPose[0] === o ? 1 : 0}>
                    {ojosDistintos.length > 1 && !quieto ? (
                      <animate attributeName="opacity" values={[...ojosPorPose, ojosPorPose[0]].map((x) => (x === o ? "1" : "0")).join(";")} dur={`${dur}s`} repeatCount="indefinite" calcMode="discrete" />
                    ) : null}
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
        {escena.piernasDelante ? ([0, 1] as const).filter((i) => i !== piernaAtras).map(pierna) : null}
        {([0, 1] as const).filter((i) => i !== brazoAtras).map(brazo)}
        {idsFrente.map(prop)}
        {escena.frente}
      </svg>
    </span>
  );
}
