"use client";

/**
 * Motor de escenas animadas de Brote (ejercicios y hábitos).
 *
 * Una escena = la máquina o los implementos + el Brote nuevo en vector limpio (un solo SVG, aprobado el
 * 2026-12-01), animados en bucle entre 2 o más poses clave con animación SVG nativa (SMIL): no corre
 * JavaScript en cada cuadro. El cuerpo se mueve entero (sube, baja, se inclina, se aplasta) y los brazos y
 * las piernas se recrean solo para estas escenas, con los colores del Brote nuevo, para que agarre las
 * manijas y empuje los pedales (codo y rodilla por cinemática inversa). Con «reducir movimiento» se muestra
 * la primera pose.
 *
 * Coordenadas: viewBox 0 0 240 180, piso en y = 168.
 *  - Cuerpo: centro `c`, giro `rot` (grados, horario) y `s` (aplastar/estirar).
 *  - Manos y pies de cada pose (`mI`, `mD`, `pI`, `pD`): ahí llegan los brazos y las piernas, los implementos y los
 *    cables. `codos` y `rodillas` dicen hacia dónde se doblan.
 */
import "../asistentes.css";
import { useEffect, useId, useState, type ReactNode } from "react";
import { RIGS, bloque } from "../figuras";
import { COLORES_POR_DEFECTO, charVar, type Colores } from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";
import { urlPersonaje, type PosePersonaje } from "@/components/personajes/Personaje";

/** Caja del Brote nuevo en la escena (unidades del viewBox 240×180) */
const CAJA: P = [128, 146];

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
  /** Implementos que van delante de Brote (por defecto todos van detrás) */
  propsFrente?: string[];
  /** Pose del Brote nuevo en la escena (por defecto «feliz»; leer usa «trabajando») */
  poseBrote?: PosePersonaje;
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

/** Brazos y piernas recreados para las escenas, con los colores del Brote nuevo */
const EXTREMIDAD = { borde: "#1b6504", brazo: "#cdf380", pierna: "#7bcd40", caparazon: "#7bcd40", placa: "#3da10b", panza: "#faf0af", lineaPanza: "#f2c84b", grosor: 1.75 };
/** Cabeza (ícono aprobado, 496×532) en las escenas de ejercicio */
const CABEZA: P = [66, 71];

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
  /** Tramo animado con borde (dos líneas: el borde verde oscuro y el relleno encima) */
  const tramo = (key: string, a: (p: Pose) => P, b: (p: Pose) => P, ancho: number, color: string) => {
    const a0 = a(p0);
    const b0 = b(p0);
    const linea = (k: string, w: number, c: string) => (
      <line key={k} x1={r1(a0[0])} y1={r1(a0[1])} x2={r1(b0[0])} y2={r1(b0[1])} stroke={c} strokeWidth={w} strokeLinecap="round">
        {A("x1", (p) => a(p)[0])}
        {A("y1", (p) => a(p)[1])}
        {A("x2", (p) => b(p)[0])}
        {A("y2", (p) => b(p)[1])}
      </line>
    );
    return (
      <g key={key}>
        {linea("b", ancho + EXTREMIDAD.grosor * 2, EXTREMIDAD.borde)}
        {linea("r", ancho, color)}
      </g>
    );
  };
  /** Mano o pie: óvalo con borde que sigue al extremo del miembro */
  const punta = (key: string, f: (p: Pose) => P, rx: number, ry: number, color: string) => {
    const f0 = f(p0);
    return (
      <ellipse key={key} cx={r1(f0[0])} cy={r1(f0[1])} rx={rx} ry={ry} fill={color} stroke={EXTREMIDAD.borde} strokeWidth={EXTREMIDAD.grosor}>
        {A("cx", (p) => f(p)[0])}
        {A("cy", (p) => f(p)[1])}
      </ellipse>
    );
  };
  const brazo = (i: 0 | 1) => (
    <g key={`b${i}`}>
      {tramo(`b${i}a`, (p) => hom(i, p), (p) => codo(i, p), 9, EXTREMIDAD.brazo)}
      {tramo(`b${i}b`, (p) => codo(i, p), (p) => mano(i, p), 8, EXTREMIDAD.brazo)}
    </g>
  );
  const pierna = (i: 0 | 1) => (
    <g key={`p${i}`}>
      {tramo(`p${i}a`, (p) => cad(i, p), (p) => rodilla(i, p), 10, EXTREMIDAD.pierna)}
      {tramo(`p${i}b`, (p) => rodilla(i, p), (p) => pie(i, p), 9, EXTREMIDAD.pierna)}
    </g>
  );

  /** Lo que se mueve con el cuerpo: centro, giro y aplastado de cada pose */
  const cuerpoAnimado = (hijos: ReactNode) => (
    <g transform={`translate(${r1(p0.c[0])} ${r1(p0.c[1])})`}>
      {AT("translate", (p) => `${r1(p.c[0])} ${r1(p.c[1])}`)}
      <g transform={`rotate(${p0.rot ?? 0})`}>
        {AT("rotate", (p) => String(p.rot ?? 0))}
        <g transform={p0.s ? `scale(${p0.s[0]} ${p0.s[1]})` : undefined}>
          {AT("scale", (p) => `${p.s?.[0] ?? 1} ${p.s?.[1] ?? 1}`)}
          {hijos}
        </g>
      </g>
    </g>
  );
  // En los ejercicios Brote se arma (cabeza + torso + brazos y piernas); en los hábitos va el dibujo completo
  const armado = !escena.poseBrote;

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
  // De pie o sentado, la base del dibujo va donde iban los pies (si no, flota sobre el piso); acostado, centrado
  const pieY0 = (pie(0, p0)[1] + pie(1, p0)[1]) / 2;
  const bajo = Math.abs(p0.rot ?? 0) < 30 ? Math.min(Math.max(pieY0 - p0.c[1] + 3, CAJA[1] * 0.3), CAJA[1] * 0.7) : CAJA[1] * 0.42;
  const ids = Object.keys(escena.props ?? {});
  // Las máquinas e implementos quedan como estaban: detrás solo los marcados en propsAtras
  const idsAtras = ids.filter((id) => escena.propsAtras?.includes(id) && !escena.propsFrente?.includes(id));
  const idsFrente = ids.filter((id) => !idsAtras.includes(id));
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
        {armado ? (
          <>
            {/* Piernas detrás del cuerpo */}
            {([0, 1] as const).map(pierna)}
            {/* Brote de ejercicio: cabeza aprobada (ícono) + torso y caparazón con el mismo estilo */}
            {cuerpoAnimado(
              <>
                <ellipse cx={7} cy={13} rx={29} ry={25} fill={EXTREMIDAD.caparazon} stroke={EXTREMIDAD.borde} strokeWidth={EXTREMIDAD.grosor} />
                <path d="M7 -10 V36 M-14 6 Q7 0 30 6 M-12 24 Q7 18 28 24" fill="none" stroke={EXTREMIDAD.placa} strokeWidth={EXTREMIDAD.grosor} strokeLinecap="round" />
                <rect x={-24} y={-8} width={48} height={44} rx={20} fill={EXTREMIDAD.brazo} stroke={EXTREMIDAD.borde} strokeWidth={EXTREMIDAD.grosor} />
                <ellipse cx={0} cy={15} rx={13} ry={15} fill={EXTREMIDAD.panza} />
                <path d="M-8 10 H8 M-9 17 H9 M-7 24 H7" fill="none" stroke={EXTREMIDAD.lineaPanza} strokeWidth={1.2} strokeLinecap="round" />
              </>,
            )}
            {/* Brazos delante del torso */}
            {([0, 1] as const).map(brazo)}
            {cuerpoAnimado(<image href={urlPersonaje("brote", "icono")} x={-CABEZA[0] / 2} y={-CABEZA[1] + 4} width={CABEZA[0]} height={CABEZA[1]} preserveAspectRatio="xMidYMid meet" />)}
            {([0, 1] as const).map((i) => punta(`pie${i}`, (p) => pie(i, p), 8, 4.5, EXTREMIDAD.pierna))}
            {([0, 1] as const).map((i) => punta(`mano${i}`, (p) => mano(i, p), 5.5, 5.5, EXTREMIDAD.brazo))}
          </>
        ) : (
          // Hábitos (agua, leer): el dibujo completo aprobado, sin extremidades extra
          cuerpoAnimado(<image href={urlPersonaje("brote", escena.poseBrote ?? "feliz")} x={-CAJA[0] / 2} y={r1(bajo - CAJA[1])} width={CAJA[0]} height={CAJA[1]} preserveAspectRatio="xMidYMid meet" />)
        )}
        {idsFrente.map(prop)}
        {escena.frente}
      </svg>
    </span>
  );
}
