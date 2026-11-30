/**
 * Escenas de Brote: una por cada ejercicio de la rutina y dos hábitos (tomar agua y leer).
 * Gimnasio: máquinas y equipos de un gimnasio tipo Smart Fit. Casa: con lo que hay en casa.
 * Las máquinas se arman desde los puntos del cuerpo (cadera, espalda, hombros) para que el asiento
 * quede bajo la cadera y el respaldo detrás de la espalda. Coordenadas: 240 × 180, piso en y = 168.
 */
import { anclar, cadera, hombro, punto, RIG_BOCA, RIG_ESPALDA, type Escena, type P, type Pose } from "./motor";
import {
  Almohadilla,
  Asiento,
  Banco,
  BancoRomano,
  Barra,
  Bloque,
  Botella,
  Colchoneta,
  Cuerda,
  DiscoLado,
  Escalon,
  Hombreras,
  Hoja,
  Libro,
  Mancuerna,
  Manija,
  Marco,
  Mesa,
  Mochila,
  Piso,
  PlacasArriba,
  Plataforma,
  Polea,
  RespaldoFrente,
  Respaldo,
  Rodillo,
  Silla,
  Smith,
  Torre,
  Vaso,
} from "./equipo";

type S = readonly [number, number];
const CADERA: P = [90, 178];
const PISO = 166;
/** De pie, en el centro (pies en el piso con las piernas rectas) */
const DE_PIE: P = [120, 100];
/** Sentado con la cadera en (x, y) */
const sentado = (x: number, y: number, rot = 0): P => anclar(CADERA, [x, y], rot);
const mas = (p: P, dx: number, dy: number): P => [p[0] + dx, p[1] + dy];
const medio = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const cad = (c: P, rot = 0, s?: S): P => medio(cadera(c, rot, 0, s), cadera(c, rot, 1, s));
const pies = (x0 = 106, x1 = 134, y = PISO) => ({ pI: [x0, y] as P, pD: [x1, y] as P });

/* ═════════════ Gimnasio (Smart Fit) ═════════════ */

/** Press de pecho en máquina: sentado mirando a la derecha, empuja las manijas hacia adelante */
const pressPecho: Escena = (() => {
  const c = sentado(100, 136);
  const sh = hombro(c, 0, 1);
  const a = mas(sh, 10, 6);
  const b = mas(sh, 36, 2);
  return {
    nombre: "Brote haciendo press de pecho en máquina",
    dur: 2.4,
    brazoAtras: "I",
    piernaAtras: "I",
    rodillas: "der",
    codos: "abajo",
    fondo: (
      <g>
        <Torre x={212} />
        <Respaldo x={66} y0={62} y1={136} />
        <Asiento x={98} y={136} ancho={50} />
        <rect x="118" y="156" width="30" height="5" rx="2.5" fill="var(--char-gray)" />
      </g>
    ),
    palancas: [{ desde: [150, 26], mano: "D", tipo: "brazo" }],
    props: { m: <Manija vertical />, pl: <PlacasArriba /> },
    propsAtras: ["pl"],
    boca: "aprieta",
    poses: [
      { c, mI: a, mD: a, pI: [124, 154], pD: [130, 154], q: { m: a, pl: [212, 128] } },
      { c, mI: b, mD: b, pI: [124, 154], pD: [130, 154], q: { m: b, pl: [212, 112] }, ojos: "esfuerzo" },
    ],
  };
})();

/** Press inclinado en máquina Smith: recostado, la barra sube y baja por los rieles */
const pressSmith: Escena = (() => {
  const rot = 40;
  const c: P = [130, 106];
  const sh = hombro(c, rot, 0);
  const h = cad(c, rot);
  const esp = punto(RIG_ESPALDA, c, rot);
  const a = mas(sh, 0, -8);
  const b = mas(sh, 0, -34);
  return {
    nombre: "Brote haciendo press inclinado en máquina Smith",
    dur: 2.6,
    brazoAtras: "D",
    piernaAtras: "D",
    rodillas: "izq",
    sombra: false,
    fondo: (
      <g>
        <rect x={a[0] - 2.5} y="14" width="5" height="154" rx="2" fill="var(--char-gray-light-shade)" />
        <rect x={esp[0] - 6} y={esp[1] - 4} width="84" height="11" rx="5.5" fill="var(--char-charcoal)" transform={`rotate(-50 ${esp[0] - 6} ${esp[1]})`} />
        <rect x={h[0] - 26} y={h[1] + 4} width="44" height="9" rx="4.5" fill="var(--char-charcoal)" />
        <rect x={h[0] - 3} y={h[1] + 12} width="6" height={168 - h[1] - 12} fill="var(--char-gray-light-shade)" />
        <Piso />
      </g>
    ),
    props: { b: <DiscoLado /> },
    boca: "aprieta",
    poses: [
      { c, rot, mI: a, mD: a, ...pies(h[0] - 26, h[0] - 20), q: { b: a } },
      { c, rot, mI: b, mD: b, ...pies(h[0] - 26, h[0] - 20), q: { b: b }, ojos: "esfuerzo" },
    ],
  };
})();

/** Peck deck y deltoide posterior: sentado de frente, las almohadillas se cierran o se abren */
const peckDeck = (nombre: string, abrir: boolean): Escena => {
  const c = sentado(120, 136);
  const shI = hombro(c, 0, 0);
  const shD = hombro(c, 0, 1);
  const abiertas = { mI: mas(shI, -34, 2), mD: mas(shD, 34, 2) };
  const cerradas = { mI: mas(shI, 18, -4), mD: mas(shD, -18, -4) };
  const pose = (m: { mI: P; mD: P }, esfuerzo: boolean): Pose => ({ c, ...m, ...pies(106, 134), q: { aI: m.mI, aD: m.mD }, ojos: esfuerzo ? "esfuerzo" : undefined });
  return {
    nombre,
    dur: 2.6,
    fondo: (
      <g>
        <Marco x0={30} x1={210} y={26} />
        <RespaldoFrente x={120} y0={60} y1={136} />
        <Asiento x={120} y={136} ancho={58} />
      </g>
    ),
    palancas: [
      { desde: [60, 30], mano: "I", tipo: "brazo" },
      { desde: [180, 30], mano: "D", tipo: "brazo" },
    ],
    props: { aI: <Almohadilla />, aD: <Almohadilla /> },
    poses: abrir ? [pose(cerradas, false), pose(abiertas, true)] : [pose(abiertas, false), pose(cerradas, true)],
  };
};

/** Jalón al pecho en polea: sentado de frente, baja la barra hasta el pecho */
const jalon: Escena = (() => {
  const c = sentado(120, 136);
  const shI = hombro(c, 0, 0);
  const shD = hombro(c, 0, 1);
  const arriba = { mI: mas(shI, -6, -36), mD: mas(shD, 6, -36) };
  const abajo = { mI: mas(shI, 4, 2), mD: mas(shD, -4, 2) };
  return {
    nombre: "Brote haciendo jalón al pecho en polea",
    dur: 2.6,
    codos: "abajo",
    fondo: (
      <g>
        <Marco x0={30} x1={210} y={6} />
        <Asiento x={120} y={136} ancho={56} />
        <rect x="96" y="128" width="48" height="8" rx="4" fill="var(--char-charcoal)" />
      </g>
    ),
    palancas: [{ desde: [120, 8], mano: "M" }],
    props: { b: <Barra ancho={96} discos={false} /> },
    poses: [
      { c, ...arriba, ...pies(108, 132), q: { b: medio(arriba.mI, arriba.mD) } },
      { c, ...abajo, ...pies(108, 132), q: { b: medio(abajo.mI, abajo.mD) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Remo sentado en máquina: pecho contra el apoyo, tira de las manijas hacia el cuerpo */
const remoMaquina: Escena = (() => {
  const c = sentado(96, 136);
  const sh = hombro(c, 0, 1);
  const a = mas(sh, 36, 4);
  const b = mas(sh, 6, 8);
  return {
    nombre: "Brote haciendo remo sentado en máquina",
    dur: 2.6,
    brazoAtras: "I",
    piernaAtras: "I",
    rodillas: "der",
    codos: "izq",
    fondo: (
      <g>
        <Torre x={214} />
        <Asiento x={94} y={136} ancho={48} />
        <rect x="126" y="86" width="10" height="44" rx="5" fill="var(--char-charcoal)" />
        <rect x="129" y="128" width="5" height="40" fill="var(--char-gray-light-shade)" />
      </g>
    ),
    palancas: [{ desde: [178, 150], mano: "D", tipo: "brazo" }],
    props: { m: <Manija vertical />, pl: <PlacasArriba /> },
    propsAtras: ["pl"],
    poses: [
      { c, mI: a, mD: a, pI: [114, 160], pD: [120, 160], q: { m: a, pl: [214, 128] } },
      { c, mI: b, mD: b, pI: [114, 160], pD: [120, 160], q: { m: b, pl: [214, 112] }, ojos: "esfuerzo" },
    ],
  };
})();

/** Remo en polea baja: sentado con las piernas al frente, tira del cable hacia el abdomen */
const remoPolea: Escena = (() => {
  const h: P = [84, 150];
  const cA = sentado(h[0], h[1], 14);
  const cB = sentado(h[0], h[1], -4);
  const ma = mas(hombro(cA, 14, 1), 26, 6);
  const mb = mas(hombro(cB, -4, 1), 6, 12);
  return {
    nombre: "Brote haciendo remo en polea baja",
    dur: 2.6,
    brazoAtras: "I",
    piernaAtras: "I",
    rodillas: "arriba",
    codos: "izq",
    fondo: (
      <g>
        <Polea x={218} arriba={false} />
        <rect x="40" y="150" width="70" height="8" rx="4" fill="var(--char-charcoal)" />
        <rect x="70" y="158" width="6" height="10" fill="var(--char-gray-light-shade)" />
        <rect x="140" y="134" width="8" height="34" rx="3" fill="var(--char-gray)" transform="rotate(-20 144 168)" />
      </g>
    ),
    palancas: [{ desde: [218, 160], mano: "M" }],
    props: { m: <Manija /> },
    poses: [
      { c: cA, rot: 14, mI: ma, mD: ma, pI: [138, 150], pD: [144, 146], q: { m: ma } },
      { c: cB, rot: -4, mI: mb, mD: mb, pI: [138, 150], pD: [144, 146], q: { m: mb }, ojos: "esfuerzo" },
    ],
  };
})();

/** Press de hombro en máquina: sentado de frente, sube las manijas por encima de la cabeza */
const pressHombro: Escena = (() => {
  const c = sentado(120, 136);
  const shI = hombro(c, 0, 0);
  const shD = hombro(c, 0, 1);
  const a = { mI: mas(shI, -8, -10), mD: mas(shD, 8, -10) };
  const b = { mI: mas(shI, 4, -38), mD: mas(shD, -4, -38) };
  return {
    nombre: "Brote haciendo press de hombro en máquina",
    dur: 2.4,
    codos: "abajo",
    fondo: (
      <g>
        <Marco x0={34} x1={206} y={20} />
        <RespaldoFrente x={120} y0={58} y1={136} />
        <Asiento x={120} y={136} ancho={58} />
      </g>
    ),
    props: { hI: <Manija vertical />, hD: <Manija vertical /> },
    palancas: [
      { desde: [52, 120], mano: "I", tipo: "brazo" },
      { desde: [188, 120], mano: "D", tipo: "brazo" },
    ],
    poses: [
      { c, ...a, ...pies(108, 132), q: { hI: a.mI, hD: a.mD } },
      { c, ...b, ...pies(108, 132), q: { hI: b.mI, hD: b.mD }, ojos: "esfuerzo" },
    ],
  };
})();

/** Elevaciones laterales (mancuernas o botellas): de pie, sube los brazos a los lados */
const laterales = (nombre: string, objeto: "mancuerna" | "botella"): Escena => {
  const shI = hombro(DE_PIE, 0, 0);
  const shD = hombro(DE_PIE, 0, 1);
  const abajo = { mI: mas(shI, -4, 36), mD: mas(shD, 4, 36) };
  const arriba = { mI: mas(shI, -37, 0), mD: mas(shD, 37, 0) };
  const giro = objeto === "botella" ? 60 : 0;
  return {
    nombre,
    dur: 2.4,
    fondo: <Piso />,
    codos: "afuera",
    props: objeto === "mancuerna" ? { mI: <Mancuerna vertical />, mD: <Mancuerna vertical /> } : { mI: <Botella />, mD: <Botella /> },
    poses: [
      { c: DE_PIE, ...abajo, ...pies(), q: { mI: abajo.mI, mD: abajo.mD } },
      { c: DE_PIE, ...arriba, ...pies(), q: { mI: [arriba.mI[0], arriba.mI[1], -giro], mD: [arriba.mD[0], arriba.mD[1], giro] }, ojos: "esfuerzo" },
    ],
  };
};

/** Curl de bíceps en polea: de pie frente a la polea baja, sube la barra doblando los codos */
const curlPolea: Escena = (() => {
  const shI = hombro(DE_PIE, 0, 0);
  const shD = hombro(DE_PIE, 0, 1);
  const abajo = { mI: mas(shI, 10, 34), mD: mas(shD, -10, 34) };
  const arriba = { mI: mas(shI, 12, 4), mD: mas(shD, -12, 4) };
  return {
    nombre: "Brote haciendo curl de bíceps en polea",
    dur: 2.2,
    codos: "abajo",
    fondo: <Polea x={120} arriba={false} />,
    palancas: [{ desde: [120, 160], mano: "M" }],
    props: { b: <Barra ancho={50} discos={false} /> },
    poses: [
      { c: DE_PIE, ...abajo, ...pies(), q: { b: medio(abajo.mI, abajo.mD) } },
      { c: DE_PIE, ...arriba, ...pies(), q: { b: medio(arriba.mI, arriba.mD) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Extensión de tríceps en polea alta: los codos quietos, la cuerda baja */
const triceps: Escena = (() => {
  const shI = hombro(DE_PIE, 0, 0);
  const shD = hombro(DE_PIE, 0, 1);
  const arriba = { mI: mas(shI, 18, 4), mD: mas(shD, -18, 4) };
  const abajo = { mI: mas(shI, 16, 36), mD: mas(shD, -16, 36) };
  return {
    nombre: "Brote haciendo extensión de tríceps en polea",
    dur: 2.2,
    codos: "abajo",
    fondo: <Polea x={120} arriba />,
    palancas: [{ desde: [120, 12], mano: "M" }],
    props: { r: <Cuerda /> },
    poses: [
      { c: DE_PIE, ...arriba, ...pies(), q: { r: medio(arriba.mI, arriba.mD) } },
      { c: DE_PIE, ...abajo, ...pies(), q: { r: medio(abajo.mI, abajo.mD) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Sentadilla en máquina Smith: barra sobre la espalda, baja doblando las rodillas */
const sentadillaSmith: Escena = (() => {
  const arriba = DE_PIE;
  const abajo: P = [120, 114];
  const s: S = [1.04, 0.94];
  const barra = (c: P, ss?: S) => punto([90, 66], c, 0, ss);
  const manos = (c: P, ss?: S) => ({ mI: mas(barra(c, ss), -38, 0), mD: mas(barra(c, ss), 38, 0) });
  return {
    nombre: "Brote haciendo sentadilla en máquina Smith",
    dur: 2.6,
    codos: "abajo",
    rodillas: "afuera",
    fondo: <Smith />,
    props: { b: <Barra ancho={124} /> },
    propsAtras: ["b"],
    boca: "aprieta",
    sudor: true,
    poses: [
      { c: arriba, ...manos(arriba), ...pies(100, 140), q: { b: barra(arriba) } },
      { c: abajo, s, ...manos(abajo, s), ...pies(100, 140), q: { b: barra(abajo, s) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Prensa 45°: recostado, empuja la plataforma por el riel inclinado */
const prensa: Escena = (() => {
  // Recostado (caparazón abajo, sobre el respaldo); las piernas empujan la plataforma por el riel,
  // que sube un poco hacia la izquierda, así las piernas se ven completas fuera del cuerpo
  const rot = 22;
  const c = anclar(CADERA, [142, 130], rot);
  const h = cad(c, rot);
  const ang = -14; // inclinación del riel (grados; sube a la izquierda)
  const a = (ang * Math.PI) / 180;
  const dir: P = [-Math.cos(a), Math.sin(a)];
  const fA = mas(h, dir[0] * 18, dir[1] * 18);
  const fB = mas(h, dir[0] * 31, dir[1] * 31);
  const placa = (f: P): readonly [number, number, number] => [f[0] - 5, f[1] - 1, -ang];
  // La mano en la manija del costado (no cruza el cuerpo)
  const mano = mas(h, -8, -16);
  return {
    nombre: "Brote haciendo prensa 45°",
    dur: 2.8,
    sombra: false,
    brazoAtras: "D",
    piernaAtras: "D",
    piernasDelante: true,
    rodillas: "arriba",
    fondo: (
      <g>
        {/* Riel de la plataforma */}
        <rect x="18" y={h[1] - 3} width={h[0] - 18} height="6" rx="3" fill="var(--char-gray-light-shade)" transform={`rotate(${-ang} ${h[0]} ${h[1]})`} />
        {/* Respaldo bajo el caparazón y su base */}
        <rect x={c[0] - 46} y={c[1] + 30} width="96" height="12" rx="6" fill="var(--char-charcoal)" transform={`rotate(${rot - 90} ${c[0]} ${c[1]})`} />
        <rect x={c[0] - 3} y={c[1] + 36} width="6" height={168 - c[1] - 36} fill="var(--char-gray-light-shade)" />
        <rect x={c[0] - 40} y="164" width="80" height="5" rx="2.5" fill="var(--char-gray)" />
        <Piso />
      </g>
    ),
    props: { p: <Plataforma />, m: <Manija vertical /> },
    boca: "aprieta",
    sudor: true,
    poses: [
      { c, rot, mI: mano, mD: mano, pI: fA, pD: mas(fA, 2, 5), q: { p: placa(fA), m: mano } },
      { c, rot, mI: mano, mD: mano, pI: fB, pD: mas(fB, 2, 5), q: { p: placa(fB), m: mano }, ojos: "esfuerzo" },
    ],
  };
})();

/** Curl femoral acostado: boca abajo en el banco, dobla las rodillas llevando el rodillo arriba */
const curlFemoral: Escena = (() => {
  const rot = -90;
  const c: P = [96, 98];
  const h = cad(c, rot);
  return {
    nombre: "Brote haciendo curl femoral acostado",
    dur: 2.4,
    brazoAtras: "D",
    piernaAtras: "D",
    rodillas: "abajo",
    fondo: (
      <g>
        <Banco x0={40} x1={180} y={126} />
        <Torre x={214} />
      </g>
    ),
    palancas: [{ desde: [206, 18], mano: "pM" }],
    props: { r: <Rodillo />, m: <Manija /> },
    poses: [
      { c, rot, mI: [52, 130], mD: [58, 130], pI: mas(h, 32, 0), pD: mas(h, 32, -2), q: { r: mas(h, 33, -6), m: [55, 132] } },
      { c, rot, mI: [52, 130], mD: [58, 130], pI: mas(h, 14, -28), pD: mas(h, 14, -30), q: { r: mas(h, 18, -34), m: [55, 132] }, ojos: "esfuerzo" },
    ],
  };
})();

/** Extensión de cuádriceps: sentado de lado, estira las piernas levantando el rodillo */
const extension: Escena = (() => {
  const c = sentado(100, 136);
  const h = cad(c);
  const abajo = mas(h, 18, 26);
  const arriba = mas(h, 32, -2);
  return {
    nombre: "Brote haciendo extensión de cuádriceps",
    dur: 2.4,
    brazoAtras: "I",
    piernaAtras: "I",
    rodillas: "arriba",
    codos: "abajo",
    fondo: (
      <g>
        <Torre x={214} />
        <Respaldo x={66} y0={62} y1={136} />
        <Asiento x={100} y={136} ancho={52} />
      </g>
    ),
    props: { r: <Rodillo /> },
    poses: [
      { c, mI: mas(h, -6, 6), mD: mas(h, 2, 8), pI: abajo, pD: mas(abajo, 4, 0), q: { r: mas(abajo, 4, -7) } },
      { c, mI: mas(h, -6, 6), mD: mas(h, 2, 8), pI: arriba, pD: mas(arriba, 4, 0), q: { r: mas(arriba, 4, -7) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Abductores en máquina: sentado de frente, abre las rodillas contra las almohadillas */
const abductores: Escena = (() => {
  const c = sentado(120, 134);
  const shI = hombro(c, 0, 0);
  const shD = hombro(c, 0, 1);
  const juntas = { pI: [112, 150] as P, pD: [128, 150] as P };
  const abiertas = { pI: [86, 148] as P, pD: [154, 148] as P };
  return {
    nombre: "Brote haciendo abductores en máquina",
    dur: 2.4,
    rodillas: "afuera",
    fondo: (
      <g>
        <RespaldoFrente x={120} y0={60} y1={134} />
        <Asiento x={120} y={134} ancho={64} />
        <rect x="70" y="156" width="100" height="5" rx="2.5" fill="var(--char-gray)" />
      </g>
    ),
    props: { aI: <Almohadilla largo={18} />, aD: <Almohadilla largo={18} /> },
    poses: [
      { c, mI: mas(shI, -6, 30), mD: mas(shD, 6, 30), ...juntas, q: { aI: mas(juntas.pI, -6, -8), aD: mas(juntas.pD, 6, -8) } },
      { c, mI: mas(shI, -6, 30), mD: mas(shD, 6, 30), ...abiertas, q: { aI: mas(abiertas.pI, -6, -8), aD: mas(abiertas.pD, 6, -8) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Pantorrilla en máquina: hombros bajo las hombreras, sube en puntas de pie */
const pantorrilla: Escena = (() => {
  const abajo: P = [120, 94];
  const arriba: P = [120, 87];
  const hom = (c: P) => punto([90, 104], c);
  const pose = (c: P, dy: number, esfuerzo: boolean): Pose => ({
    c,
    mI: mas(hombro(c, 0, 0), 6, -12),
    mD: mas(hombro(c, 0, 1), -6, -12),
    pI: [106, 158 - dy],
    pD: [134, 158 - dy],
    q: { h: mas(hom(c), 0, -12) },
    ojos: esfuerzo ? "esfuerzo" : undefined,
  });
  return {
    nombre: "Brote haciendo pantorrilla en máquina",
    dur: 1.8,
    codos: "afuera",
    fondo: (
      <g>
        <Marco x0={56} x1={184} y={10} />
        <Bloque />
      </g>
    ),
    props: { h: <Hombreras /> },
    propsAtras: ["h"],
    poses: [pose(abajo, 0, false), pose(arriba, 6, true)],
  };
})();

/** Abdominales en máquina: sentado, encoge el tronco hacia adelante con las manijas en los hombros */
const abdominalesMaquina: Escena = (() => {
  const h: P = [100, 136];
  const pose = (rot: number, esfuerzo: boolean): Pose => {
    const c = sentado(h[0], h[1], rot);
    const sh = hombro(c, rot, 1);
    return { c, rot, mI: mas(sh, 4, -10), mD: mas(sh, 4, -10), pI: [126, 158], pD: [132, 158], q: { m: mas(sh, 6, -12) }, ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return {
    nombre: "Brote haciendo abdominales en máquina",
    dur: 2.4,
    brazoAtras: "I",
    piernaAtras: "I",
    rodillas: "der",
    codos: "abajo",
    fondo: (
      <g>
        <Torre x={214} />
        <Asiento x={100} y={136} ancho={50} />
        <rect x="120" y="150" width="20" height="9" rx="4.5" fill="var(--char-charcoal)" />
      </g>
    ),
    palancas: [{ desde: [104, 30], mano: "D", tipo: "brazo" }],
    props: { m: <Manija /> },
    boca: "aprieta",
    poses: [pose(0, false), pose(24, true)],
  };
})();

/** Plancha: boca abajo apoyado en los antebrazos, el cuerpo recto */
const plancha: Escena = (() => {
  const rot = -84;
  const c: P = [104, 128];
  const sh = hombro(c, rot, 0);
  const pose = (dy: number): Pose => ({ c: mas(c, 0, dy), rot, mI: [sh[0] - 14, 164], mD: [sh[0] - 8, 164], pI: [182, 164], pD: [188, 164] });
  return {
    nombre: "Brote haciendo plancha",
    dur: 1.6,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    piernaAtras: "D",
    codos: "abajo",
    rodillas: "abajo",
    ojos: "esfuerzo",
    boca: "aprieta",
    sudor: true,
    poses: [pose(0), pose(-1.2)],
  };
})();

/** Hiperextensiones en banco romano: la cadera en el apoyo, baja el tronco y sube hasta quedar recto */
const hiperextensiones: Escena = (() => {
  const h: P = [130, 110];
  const pose = (rot: number, esfuerzo: boolean): Pose => {
    const c = anclar(CADERA, h, rot);
    const shI = hombro(c, rot, 0);
    return { c, rot, mI: mas(shI, 6, 4), mD: mas(shI, 10, 6), pI: [172, 146], pD: [176, 148], ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return {
    nombre: "Brote haciendo hiperextensiones en banco romano",
    dur: 2.6,
    sombra: false,
    brazoAtras: "D",
    piernaAtras: "D",
    rodillas: "abajo",
    fondo: <BancoRomano />,
    poses: [pose(-140, false), pose(-50, true)],
  };
})();

/* ═════════════ Casa ═════════════ */

/** Flexiones: manos en el piso, cuerpo recto, baja y sube */
const flexionesPoses = (): Pose[] => {
  const pose = (c: P, rot: number, esfuerzo: boolean): Pose => {
    const sh = hombro(c, rot, 0);
    return { c, rot, mI: [sh[0] - 4, 164], mD: [sh[0] + 2, 164], pI: [184, 164], pD: [190, 164], ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return [pose([104, 116], -76, false), pose([104, 128], -82, true)];
};
const flexiones: Escena = { nombre: "Brote haciendo flexiones", dur: 2, fondo: <Colchoneta />, brazoAtras: "D", piernaAtras: "D", codos: "der", rodillas: "abajo", boca: "aprieta", poses: flexionesPoses() };
const flexionesPausa: Escena = {
  nombre: "Brote haciendo flexiones con pausa abajo",
  dur: 3.2,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  piernaAtras: "D",
  codos: "der",
  rodillas: "abajo",
  boca: "aprieta",
  sudor: true,
  poses: [flexionesPoses()[0], flexionesPoses()[1], { ...flexionesPoses()[1], c: [104, 128.6] }],
};

const flexionesSilla: Escena = (() => {
  const pose = (c: P, rot: number, esfuerzo: boolean): Pose => ({ c, rot, mI: [58, 122], mD: [64, 122], pI: [184, 166], pD: [190, 166], ojos: esfuerzo ? "esfuerzo" : undefined });
  return {
    nombre: "Brote haciendo flexiones inclinadas en una silla",
    dur: 2.2,
    fondo: <Silla x={54} y={124} respaldo="izq" />,
    brazoAtras: "D",
    piernaAtras: "D",
    codos: "der",
    rodillas: "abajo",
    poses: [pose([110, 104], -62, false), pose([100, 110], -66, true)],
  };
})();

const remoMochila: Escena = (() => {
  const rot = -40;
  const c: P = [126, 104];
  const sh = hombro(c, rot, 1);
  return {
    nombre: "Brote haciendo remo con mochila",
    dur: 2.4,
    fondo: <Silla x={58} y={128} respaldo="izq" />,
    props: { m: <Mochila /> },
    brazoAtras: "I",
    codos: "der",
    rodillas: "izq",
    poses: [
      { c, rot, mI: [66, 126], mD: mas(sh, 4, 36), pI: [112, 166], pD: [150, 166], q: { m: mas(sh, 4, 40) } },
      { c, rot, mI: [66, 126], mD: mas(sh, 12, 8), pI: [112, 166], pD: [150, 166], q: { m: mas(sh, 12, 12) }, ojos: "esfuerzo" },
    ],
  };
})();

const superman: Escena = (() => {
  const rot = -90;
  const c: P = [116, 136];
  const sh = hombro(c, rot, 0);
  const h = cad(c, rot);
  return {
    nombre: "Brote haciendo superman",
    dur: 2.4,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    piernaAtras: "D",
    codos: "arriba",
    rodillas: "abajo",
    poses: [
      { c, rot, mI: mas(sh, -36, 2), mD: mas(sh, -34, 0), pI: mas(h, 32, 4), pD: mas(h, 32, 2) },
      { c: mas(c, 0, -2), rot, mI: mas(sh, -34, -16), mD: mas(sh, -32, -18), pI: mas(h, 30, -14), pD: mas(h, 30, -16), ojos: "esfuerzo" },
    ],
  };
})();

const remoMesa: Escena = (() => {
  const mano: P = [140, 66];
  return {
    nombre: "Brote haciendo remo invertido bajo una mesa",
    dur: 2.6,
    sombra: false,
    brazoAtras: "D",
    piernaAtras: "D",
    rodillas: "arriba",
    fondo: (
      <g>
        <Mesa x0={96} x1={214} y={56} />
        <Piso />
      </g>
    ),
    boca: "aprieta",
    poses: [
      { c: [122, 120], rot: 64, mI: mano, mD: mas(mano, 6, 0), pI: [34, 165], pD: [42, 165] },
      { c: [128, 98], rot: 58, mI: mano, mD: mas(mano, 6, 0), pI: [34, 165], pD: [42, 165], ojos: "esfuerzo" },
    ],
  };
})();

const pica: Escena = (() => {
  const pose = (c: P, rot: number, esfuerzo: boolean): Pose => ({ c, rot, mI: [62, 164], mD: [68, 164], pI: [176, 164], pD: [182, 164], ojos: esfuerzo ? "esfuerzo" : undefined });
  return {
    nombre: "Brote haciendo flexiones pica",
    dur: 2.4,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    piernaAtras: "D",
    codos: "der",
    rodillas: "abajo",
    poses: [pose([112, 98], -130, false), pose([104, 110], -140, true)],
  };
})();

const ytw: Escena = (() => {
  const rot = -90;
  const c: P = [116, 136];
  const sh = hombro(c, rot, 1);
  const h = cad(c, rot);
  const base = { c, rot, pI: mas(h, 32, 4), pD: mas(h, 32, 2) };
  return {
    nombre: "Brote haciendo Y-T-W en el piso",
    dur: 3.6,
    fondo: <Colchoneta />,
    brazoAtras: "I",
    piernaAtras: "D",
    codos: "arriba",
    rodillas: "abajo",
    poses: [
      { ...base, mI: mas(sh, -34, -14), mD: mas(sh, -34, -14) },
      { ...base, mI: mas(sh, -2, -37), mD: mas(sh, -2, -37) },
      { ...base, mI: mas(sh, -22, -10), mD: mas(sh, -22, -10), ojos: "esfuerzo" },
    ],
  };
})();

const curlMochila: Escena = (() => {
  const shI = hombro(DE_PIE, 0, 0);
  const shD = hombro(DE_PIE, 0, 1);
  const abajo = { mI: mas(shI, 16, 34), mD: mas(shD, -16, 34) };
  const arriba = { mI: mas(shI, 16, 4), mD: mas(shD, -16, 4) };
  return {
    nombre: "Brote haciendo curl con mochila",
    dur: 2.2,
    codos: "abajo",
    fondo: <Piso />,
    props: { m: <Mochila /> },
    poses: [
      { c: DE_PIE, ...abajo, ...pies(), q: { m: mas(medio(abajo.mI, abajo.mD), 0, 8) } },
      { c: DE_PIE, ...arriba, ...pies(), q: { m: mas(medio(arriba.mI, arriba.mD), 0, 8) }, ojos: "esfuerzo" },
    ],
  };
})();

/** Fondos en silla: manos atrás en el borde, piernas al frente, baja y sube la cadera */
const fondosSilla: Escena = (() => {
  const pose = (dy: number, esfuerzo: boolean): Pose => ({
    c: [96, 92 + dy],
    mI: [72, 124],
    mD: [76, 124],
    pI: [168, 166],
    pD: [174, 166],
    ojos: esfuerzo ? "esfuerzo" : undefined,
  });
  return {
    nombre: "Brote haciendo fondos en una silla",
    dur: 2.4,
    sombra: false,
    fondo: <Silla x={64} y={124} respaldo="izq" />,
    brazoAtras: "D",
    piernaAtras: "I",
    codos: "izq",
    rodillas: "arriba",
    poses: [pose(0, false), pose(18, true)],
  };
})();

/** Sentadilla: brazos al frente, baja doblando las rodillas */
const sentadilla: Escena = (() => {
  const abajo: P = [120, 116];
  const s: S = [1.04, 0.94];
  return {
    nombre: "Brote haciendo sentadillas",
    dur: 2.4,
    fondo: <Piso />,
    codos: "afuera",
    rodillas: "afuera",
    poses: [
      { c: DE_PIE, mI: mas(hombro(DE_PIE, 0, 0), -4, 34), mD: mas(hombro(DE_PIE, 0, 1), 4, 34), ...pies(100, 140) },
      { c: abajo, s, mI: mas(hombro(abajo, 0, 0, s), 14, 6), mD: mas(hombro(abajo, 0, 1, s), -14, 6), ...pies(100, 140), ojos: "esfuerzo" },
    ],
  };
})();

/** Zancadas: un pie adelante y otro atrás, baja doblando las dos rodillas */
const zancadas: Escena = (() => {
  const arriba: P = [118, 100];
  const abajo: P = [118, 114];
  const manos = (c: P) => ({ mI: mas(hombro(c, 0, 0), 4, 26), mD: mas(hombro(c, 0, 1), -4, 26) });
  return {
    nombre: "Brote haciendo zancadas",
    dur: 2.6,
    fondo: <Piso />,
    codos: "afuera",
    rodillas: "der",
    piernaAtras: "I",
    poses: [
      { c: arriba, ...manos(arriba), pI: [92, 166], pD: [146, 166] },
      { c: abajo, ...manos(abajo), pI: [86, 166], pD: [150, 166], ojos: "esfuerzo" },
    ],
  };
})();

/** Puente de glúteo: boca arriba, rodillas dobladas, sube la cadera */
const puenteGluteo: Escena = (() => {
  // Los hombros quedan en el piso (a la derecha) y la cadera sube
  const shPiso: P = [150, 150];
  const pose = (rot: number, esfuerzo: boolean): Pose => {
    const c = anclar([140, 104], shPiso, rot);
    return { c, rot, mI: mas(shPiso, -8, 14), mD: mas(shPiso, -2, 14), pI: [72, 164], pD: [80, 164], ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return {
    nombre: "Brote haciendo puente de glúteo",
    dur: 2.4,
    sombra: false,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    piernaAtras: "D",
    rodillas: "arriba",
    boca: "aprieta",
    poses: [pose(90, false), pose(118, true)],
  };
})();

/** Sentadilla búlgara: pie de atrás sobre la silla, baja con la pierna de adelante */
const bulgara: Escena = (() => {
  const arriba: P = [118, 100];
  const abajo: P = [116, 114];
  const manos = (c: P) => ({ mI: mas(hombro(c, 0, 0), 4, 26), mD: mas(hombro(c, 0, 1), -4, 26) });
  return {
    nombre: "Brote haciendo sentadilla búlgara en una silla",
    dur: 2.6,
    fondo: <Silla x={194} y={126} respaldo="der" />,
    codos: "afuera",
    rodillas: "izq",
    piernaAtras: "D",
    poses: [
      { c: arriba, ...manos(arriba), pI: [92, 166], pD: [176, 124] },
      { c: abajo, ...manos(abajo), pI: [90, 166], pD: [174, 124], ojos: "esfuerzo" },
    ],
  };
})();

/** Elevación de talones (casa): sobre un escalón, sube y baja */
const talones: Escena = {
  nombre: "Brote haciendo elevación de talones",
  dur: 1.8,
  fondo: <Escalon />,
  codos: "afuera",
  poses: [
    { c: [120, 94], mI: mas(hombro([120, 94], 0, 0), 2, 30), mD: mas(hombro([120, 94], 0, 1), -2, 30), pI: [106, 158], pD: [134, 158] },
    { c: [120, 87], mI: mas(hombro([120, 87], 0, 0), 2, 30), mD: mas(hombro([120, 87], 0, 1), -2, 30), pI: [106, 152], pD: [134, 152], ojos: "esfuerzo" },
  ],
};

/** Peso muerto a una pierna: se inclina hacia adelante y la otra pierna sube atrás */
const pesoMuertoUna: Escena = (() => {
  const h: P = [118, 134];
  const pose = (rot: number, piernaAtras: P, esfuerzo: boolean): Pose => {
    const c = anclar(CADERA, h, rot);
    const sh = hombro(c, rot, 0);
    const m = mas(sh, -2, 34);
    return { c, rot, mI: m, mD: mas(m, 4, 0), pI: [112, 166], pD: piernaAtras, q: { m: mas(m, 2, 6) }, ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return {
    nombre: "Brote haciendo peso muerto a una pierna",
    dur: 2.8,
    fondo: <Piso />,
    props: { m: <Mancuerna vertical /> },
    brazoAtras: "D",
    rodillas: "izq",
    poses: [pose(0, [126, 166], false), pose(-62, [160, 120], true)],
  };
})();

/** Crunch bicicleta: boca arriba, piernas pedaleando y el tronco gira */
const crunchBici: Escena = (() => {
  const c: P = [128, 112];
  const h = cad(c, 90);
  const pose = (rot: number, adelante: 0 | 1, esfuerzo: boolean): Pose => {
    const doblada = mas(h, -14, -20);
    const estirada = mas(h, -32, 6);
    const sh = hombro(c, rot, 0);
    return { c, rot, mI: mas(sh, 10, -8), mD: mas(sh, 14, -4), pI: adelante === 0 ? doblada : estirada, pD: adelante === 0 ? estirada : doblada, ojos: esfuerzo ? "esfuerzo" : undefined };
  };
  return {
    nombre: "Brote haciendo crunch bicicleta",
    dur: 1.8,
    sombra: false,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    rodillas: "arriba",
    codos: "arriba",
    boca: "aprieta",
    sudor: true,
    poses: [pose(84, 0, false), pose(96, 1, true)],
  };
})();

/** Dead bug: boca arriba, brazos y piernas arriba; estira el brazo y la pierna contrarios */
const deadBug: Escena = (() => {
  const c: P = [126, 112];
  const rot = 90;
  const sh = hombro(c, rot, 0);
  const h = cad(c, rot);
  const brazoArriba = mas(sh, 0, -36);
  const piernaArriba = mas(h, -10, -26);
  const base = { c, rot, mI: brazoArriba, mD: mas(brazoArriba, 6, 0), pI: piernaArriba, pD: mas(piernaArriba, 6, 2) };
  return {
    nombre: "Brote haciendo dead bug",
    dur: 2.6,
    sombra: false,
    fondo: <Colchoneta />,
    rodillas: "arriba",
    codos: "der",
    poses: [
      base,
      { ...base, mI: mas(sh, 36, -6), pD: mas(h, -32, 6), ojos: "esfuerzo" },
      base,
      { ...base, mD: mas(sh, 36, -2), pI: mas(h, -32, 4), ojos: "esfuerzo" },
    ],
  };
})();

/* ═════════════ Hábitos ═════════════ */

const tomarAgua: Escena = (() => {
  const boca = punto(RIG_BOCA, DE_PIE);
  const shD = hombro(DE_PIE, 0, 1);
  const mI = mas(hombro(DE_PIE, 0, 0), -2, 34);
  return {
    nombre: "Brote tomando agua",
    dur: 3,
    vista: [56, 52, 136, 106],
    fondo: <Piso />,
    codos: "abajo",
    props: { v: <Vaso /> },
    poses: [
      { c: DE_PIE, mI, mD: mas(shD, 10, 26), ...pies(), q: { v: mas(shD, 12, 22) }, ojos: "felices" },
      { c: DE_PIE, mI, mD: [boca[0] + 18, boca[1] + 2], ...pies(), q: { v: [boca[0] + 12, boca[1] - 4, -55] }, ojos: "cerrados" },
      { c: DE_PIE, mI, mD: [boca[0] + 18, boca[1] + 2], ...pies(), q: { v: [boca[0] + 12, boca[1] - 4, -62] }, ojos: "cerrados" },
    ],
  };
})();

const leer: Escena = (() => {
  const shI = hombro(DE_PIE, 0, 0);
  const shD = hombro(DE_PIE, 0, 1);
  const mI = mas(shI, 16, 22);
  const mD = mas(shD, -16, 22);
  const libro = mas(medio(mI, mD), 0, -2);
  return {
    nombre: "Brote leyendo un libro",
    dur: 3.4,
    vista: [56, 52, 136, 106],
    fondo: <Piso />,
    codos: "abajo",
    props: { l: <Libro />, hoja: <Hoja /> },
    ojos: "abajo",
    poses: [
      { c: DE_PIE, mI, mD, ...pies(), q: { l: libro, hoja: [libro[0], libro[1], 0, 1] } },
      { c: DE_PIE, mI, mD, ...pies(), q: { l: libro, hoja: [libro[0], libro[1], 0, 1] } },
      { c: DE_PIE, mI, mD, ...pies(), q: { l: libro, hoja: [libro[0], libro[1], 0, -1] }, ojos: "felices" },
    ],
  };
})();

/* ═════════════ Catálogo ═════════════ */

/** Nombre del ejercicio (como sale en la rutina) → escena */
export const ESCENAS_EJERCICIO: Record<string, Escena> = {
  // Gimnasio (Smart Fit)
  "Press de pecho en máquina": pressPecho,
  "Press inclinado en máquina Smith": pressSmith,
  "Peck deck (aperturas)": peckDeck("Brote haciendo aperturas en peck deck", false),
  "Jalón al pecho en polea": jalon,
  "Remo sentado en máquina": remoMaquina,
  "Remo en polea baja": remoPolea,
  "Press de hombro en máquina": pressHombro,
  "Elevaciones laterales con mancuernas": laterales("Brote haciendo elevaciones laterales con mancuernas", "mancuerna"),
  "Deltoide posterior en peck deck": peckDeck("Brote haciendo deltoide posterior en peck deck", true),
  "Curl de bíceps en polea": curlPolea,
  "Extensión de tríceps en polea": triceps,
  "Sentadilla en máquina Smith": sentadillaSmith,
  "Prensa 45°": prensa,
  "Curl femoral acostado": curlFemoral,
  "Extensión de cuádriceps": extension,
  "Abductores en máquina": abductores,
  "Pantorrilla en máquina": pantorrilla,
  "Abdominales en máquina": abdominalesMaquina,
  Plancha: plancha,
  "Hiperextensiones en banco romano": hiperextensiones,
  // Casa
  Flexiones: flexiones,
  "Flexiones inclinadas en silla": flexionesSilla,
  "Flexiones con pausa": flexionesPausa,
  "Remo con mochila": remoMochila,
  Superman: superman,
  "Remo invertido bajo una mesa": remoMesa,
  "Flexiones pica (pike)": pica,
  "Elevaciones laterales con botellas": laterales("Brote haciendo elevaciones laterales con botellas", "botella"),
  "Y-T-W en el piso": ytw,
  "Curl con mochila": curlMochila,
  "Fondos en silla": fondosSilla,
  Sentadilla: sentadilla,
  Zancadas: zancadas,
  "Puente de glúteo": puenteGluteo,
  "Sentadilla búlgara en silla": bulgara,
  "Elevación de talones": talones,
  "Peso muerto a una pierna": pesoMuertoUna,
  "Crunch bicicleta": crunchBici,
  "Dead bug": deadBug,
};

export const ESCENAS_HABITO = { agua: tomarAgua, leer } as const;
export type HabitoAnimado = keyof typeof ESCENAS_HABITO;

/** Hábitos que tienen animación, por el nombre del hábito */
export function escenaDeHabito(nombre: string): Escena | null {
  if (/agua|hidrat|beber/i.test(nombre)) return ESCENAS_HABITO.agua;
  if (/le(e|er)|lectura|libro/i.test(nombre)) return ESCENAS_HABITO.leer;
  return null;
}
