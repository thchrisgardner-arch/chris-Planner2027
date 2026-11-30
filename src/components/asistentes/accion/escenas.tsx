/**
 * Las escenas de Brote: una por cada ejercicio de la rutina (gimnasio y casa) y dos hábitos
 * (tomar agua y leer). Cada una define sus poses clave, sus implementos y su fondo.
 * Coordenadas: 240 × 180, piso en y = 168 (ver motor.tsx).
 */
import { BOCA, hombroEn, puntoEn, type Escena, type P, type Pose } from "./motor";
import {
  Agarre,
  Almohadilla,
  Asiento,
  Banco,
  Barra,
  BarraFija,
  BarraPolea,
  Botella,
  Colchoneta,
  Cuerda,
  DiscoLado,
  Escalon,
  Hoja,
  Libro,
  Mancuerna,
  Marco,
  Mesa,
  Mochila,
  Piso,
  PlacaPrensa,
  Respaldo,
  RuedaAbdominal,
  Silla,
  TorrePolea,
  Vaso,
} from "./equipo";

const K = 0.58;
/** De pie, en el centro */
const PIE: P = [120, 123];
/** Sentadilla: más bajo y aplastado (los pies siguen en el piso) */
const AGACHADO = { c: [120, 129.6] as P, s: [1.06, 0.86] as const };
const pies = (x0 = 108, x1 = 132, y = 166) => ({ pI: [x0, y] as P, pD: [x1, y] as P });
const mas = (p: P, dx: number, dy: number): P => [p[0] + dx, p[1] + dy];
const h = (c: P, rot = 0, i: 0 | 1 = 1) => hombroEn(c, rot, i, K);

/* ═════════ Gimnasio ═════════ */

const pressBanca: Escena = (() => {
  // Boca arriba sobre el caparazón (giro +90: cabeza a la derecha, caparazón abajo)
  const c: P = [126, 74];
  const sh = h(c, 90, 0);
  const a = mas(sh, 2, -14);
  const b = mas(sh, 2, -36);
  return {
    nombre: "Brote haciendo press de banca",
    dur: 2.4,
    brazoAtras: "D",
    sombra: false,
    fondo: <Banco y={128} />,
    props: { barra: <DiscoLado /> },
    boca: "aprieta",
    sudor: true,
    poses: [
      { c, rot: 90, mI: a, mD: a, q: { barra: a }, pI: [84, 72], pD: [80, 82] },
      { c, rot: 90, mI: b, mD: b, q: { barra: b }, pI: [84, 72], pD: [80, 82], ojos: "esfuerzo" },
    ],
  };
})();

const pressInclinado: Escena = (() => {
  // Recostado en el respaldo que sube a la derecha (caparazón contra el respaldo)
  const c: P = [140, 96];
  const sh = h(c, 38, 0);
  const a = mas(sh, -4, -12);
  const b = mas(sh, -8, -40);
  return {
    nombre: "Brote haciendo press inclinado con mancuernas",
    dur: 2.4,
    brazoAtras: "D",
    sombra: false,
    fondo: (
      <g>
        <rect x="106" y="138" width="6" height="30" fill="var(--char-gray-shade)" />
        <rect x="70" y="132" width="54" height="9" rx="4.5" fill="var(--char-gray-light-shade)" />
        <rect x="118" y="128" width="78" height="9" rx="4.5" fill="var(--char-gray-light-shade)" transform="rotate(-52 118 132)" />
        <rect x="150" y="120" width="6" height="48" fill="var(--char-gray-shade)" />
      </g>
    ),
    props: { m: <Mancuerna /> },
    boca: "aprieta",
    poses: [
      { c, rot: 38, mI: a, mD: a, q: { m: a }, pI: [84, 166], pD: [94, 166] },
      { c, rot: 38, mI: b, mD: b, q: { m: b }, pI: [84, 166], pD: [94, 166], ojos: "esfuerzo" },
    ],
  };
})();

const aperturas: Escena = {
  nombre: "Brote haciendo aperturas en máquina",
  dur: 2.6,
  fondo: (
    <g>
      <Marco x0={34} x1={206} y={40} />
      <Respaldo x={120} y0={70} y1={150} />
      <Asiento x={120} y={148} ancho={60} />
    </g>
  ),
  props: { aI: <Almohadilla />, aD: <Almohadilla /> },
  boca: "aprieta",
  poses: [
    { c: [120, 121], mI: [58, 110], mD: [182, 110], q: { aI: [58, 110], aD: [182, 110] }, ...pies() },
    { c: [120, 121], mI: [110, 108], mD: [130, 108], q: { aI: [110, 108], aD: [130, 108] }, ...pies(), ojos: "esfuerzo" },
  ],
};

const jalon: Escena = {
  nombre: "Brote haciendo jalón al pecho",
  dur: 2.6,
  fondo: (
    <g>
      <Marco x0={34} x1={206} y={8} />
      <Asiento x={120} y={150} ancho={56} />
    </g>
  ),
  cables: [{ desde: [120, 8], mano: "M" }],
  props: { b: <BarraPolea ancho={92} /> },
  poses: [
    { c: [120, 121], mI: [88, 36], mD: [152, 36], q: { b: [120, 36] }, ...pies() },
    { c: [120, 121], mI: [94, 100], mD: [146, 100], q: { b: [120, 100] }, ...pies(), ojos: "esfuerzo" },
  ],
};

const remoBarra: Escena = {
  nombre: "Brote haciendo remo con barra",
  dur: 2.4,
  fondo: <Piso />,
  props: { b: <Barra ancho={104} /> },
  boca: "aprieta",
  poses: [
    { c: [120, 128], s: [1.04, 0.92], mI: [98, 160], mD: [142, 160], q: { b: [120, 160] }, ...pies(102, 138) },
    { c: [120, 128], s: [1.04, 0.92], mI: [100, 138], mD: [140, 138], q: { b: [120, 138] }, ...pies(102, 138), ojos: "esfuerzo" },
  ],
};

const remoPolea: Escena = {
  nombre: "Brote haciendo remo en polea baja",
  dur: 2.6,
  fondo: (
    <g>
      <TorrePolea x={22} arriba={false} />
      <Asiento x={150} y={150} ancho={54} />
    </g>
  ),
  cables: [{ desde: [22, 150], mano: "M" }],
  props: { g: <Agarre /> },
  poses: [
    { c: [146, 122], rot: -12, mI: [94, 140], mD: [100, 144], q: { g: [97, 142] }, pI: [110, 166], pD: [120, 166] },
    { c: [148, 121], rot: 4, mI: [124, 140], mD: [130, 144], q: { g: [127, 142] }, pI: [110, 166], pD: [120, 166], ojos: "esfuerzo" },
  ],
};

const pressMilitar: Escena = {
  nombre: "Brote haciendo press militar con mancuernas",
  dur: 2.4,
  fondo: <Piso />,
  props: { mI: <Mancuerna />, mD: <Mancuerna /> },
  poses: [
    { c: PIE, mI: [84, 102], mD: [156, 102], q: { mI: [84, 102], mD: [156, 102] } },
    { c: PIE, mI: [98, 50], mD: [142, 50], q: { mI: [98, 50], mD: [142, 50] }, ojos: "esfuerzo" },
  ],
};

const laterales = (nombre: string, objeto: "mancuerna" | "botella"): Escena => ({
  nombre,
  dur: 2.4,
  fondo: <Piso />,
  props: objeto === "mancuerna" ? { mI: <Mancuerna vertical />, mD: <Mancuerna vertical /> } : { mI: <Botella />, mD: <Botella /> },
  poses: [
    { c: PIE, mI: [84, 152], mD: [156, 152], q: { mI: [84, 152], mD: [156, 152] } },
    { c: PIE, mI: [50, 120], mD: [190, 120], q: { mI: [50, 120, objeto === "botella" ? -60 : 0], mD: [190, 120, objeto === "botella" ? 60 : 0] }, ojos: "esfuerzo" },
  ],
});

const facePull: Escena = {
  nombre: "Brote haciendo face pull",
  dur: 2.4,
  fondo: <TorrePolea x={120} arriba />,
  cables: [{ desde: [120, 14], mano: "M" }],
  props: { r: <Cuerda /> },
  poses: [
    { c: PIE, mI: [112, 70], mD: [128, 70], q: { r: [120, 64] } },
    { c: PIE, mI: [86, 96], mD: [154, 96], q: { r: [120, 92] }, ojos: "esfuerzo" },
  ],
};

const curlBarra: Escena = {
  nombre: "Brote haciendo curl con barra",
  dur: 2.2,
  fondo: <Piso />,
  props: { b: <Barra ancho={100} /> },
  poses: [
    { c: PIE, mI: [98, 154], mD: [142, 154], q: { b: [120, 154] } },
    { c: PIE, mI: [102, 122], mD: [138, 122], q: { b: [120, 122] }, ojos: "esfuerzo" },
  ],
};

const triceps: Escena = {
  nombre: "Brote haciendo extensión de tríceps en polea",
  dur: 2.2,
  fondo: <TorrePolea x={120} arriba />,
  cables: [{ desde: [120, 14], mano: "M" }],
  props: { r: <BarraPolea ancho={34} /> },
  poses: [
    { c: PIE, mI: [108, 118], mD: [132, 118], q: { r: [120, 118] } },
    { c: PIE, mI: [110, 154], mD: [130, 154], q: { r: [120, 154] }, ojos: "esfuerzo" },
  ],
};

const sentadillaBarra: Escena = {
  nombre: "Brote haciendo sentadilla con barra",
  dur: 2.6,
  fondo: <Piso />,
  props: { b: <Barra ancho={116} /> },
  boca: "aprieta",
  sudor: true,
  poses: [
    { c: PIE, mI: [92, 86], mD: [148, 86], q: { b: [120, 84] }, ...pies(100, 140) },
    { ...AGACHADO, mI: [90, 98], mD: [150, 98], q: { b: [120, 96] }, ...pies(96, 144), ojos: "esfuerzo" },
  ],
};

const prensa: Escena = (() => {
  // Recostado en el respaldo (sube a la derecha) y empujando la plataforma hacia arriba a la izquierda
  const c: P = [150, 108];
  return {
    nombre: "Brote haciendo prensa de piernas",
    dur: 2.6,
    sombra: false,
    brazoAtras: "D",
    fondo: (
      <g>
        <rect x="130" y="132" width="86" height="12" rx="6" fill="var(--char-gray-light-shade)" transform="rotate(-50 130 138)" />
        <rect x="112" y="140" width="56" height="8" rx="4" fill="var(--char-gray-light-shade)" />
        <rect x="138" y="148" width="6" height="20" fill="var(--char-gray-shade)" />
        <rect x="30" y="60" width="5" height="108" rx="2" fill="var(--char-gray)" />
        <rect x="30" y="60" width="60" height="5" rx="2" fill="var(--char-gray)" />
        <Piso />
      </g>
    ),
    props: { pl: <g transform="scale(-1 1)"><PlacaPrensa /></g> },
    boca: "aprieta",
    sudor: true,
    poses: [
      { c, rot: 50, mI: [126, 146], mD: [134, 148], pI: [102, 112], pD: [96, 104], q: { pl: [88, 106] } },
      { c, rot: 50, mI: [126, 146], mD: [134, 148], pI: [74, 86], pD: [68, 78], q: { pl: [60, 80] }, ojos: "esfuerzo" },
    ],
  };
})();

const pesoMuertoRumano: Escena = {
  nombre: "Brote haciendo peso muerto rumano",
  dur: 2.8,
  fondo: <Piso />,
  props: { b: <Barra ancho={104} /> },
  boca: "aprieta",
  poses: [
    { c: PIE, mI: [100, 152], mD: [140, 152], q: { b: [120, 152] }, ...pies(110, 130) },
    { c: [120, 130], s: [1.03, 0.9], mI: [102, 164], mD: [138, 164], q: { b: [120, 162] }, ...pies(110, 130), ojos: "esfuerzo" },
  ],
};

const extensionCuadriceps: Escena = {
  nombre: "Brote haciendo extensión de cuádriceps",
  dur: 2.4,
  fondo: (
    <g>
      <Respaldo x={112} y0={74} y1={146} />
      <Asiento x={116} y={146} ancho={64} />
    </g>
  ),
  props: { a: <Almohadilla vertical={false} largo={22} /> },
  poses: [
    { c: [114, 119], mI: [88, 150], mD: [144, 150], pI: [130, 166], pD: [140, 166], q: { a: [140, 158] } },
    { c: [114, 119], mI: [88, 150], mD: [144, 150], pI: [168, 140], pD: [176, 134], q: { a: [176, 128] }, ojos: "esfuerzo" },
  ],
};

const curlFemoral: Escena = (() => {
  // Boca abajo en el banco (giro −90: cabeza a la izquierda, caparazón arriba)
  const c: P = [108, 97];
  return {
    nombre: "Brote haciendo curl femoral",
    dur: 2.4,
    fondo: <Banco x0={44} x1={184} y={128} />,
    props: { a: <Almohadilla vertical={false} largo={20} /> },
    brazoAtras: "D",
    poses: [
      { c, rot: -90, mI: [62, 132], mD: [68, 132], pI: [160, 122], pD: [168, 116], q: { a: [168, 112] } },
      { c, rot: -90, mI: [62, 132], mD: [68, 132], pI: [150, 86], pD: [144, 80], q: { a: [146, 76] }, ojos: "esfuerzo" },
    ],
  };
})();

const talones: Escena = {
  nombre: "Brote haciendo elevación de talones",
  dur: 1.8,
  fondo: <Escalon />,
  poses: [
    { c: [120, 117], mI: [88, 141], mD: [152, 141], pI: [108, 159], pD: [132, 159] },
    { c: [120, 108], mI: [88, 132], mD: [152, 132], pI: [108, 153], pD: [132, 153], ojos: "esfuerzo" },
  ],
};

const plancha: Escena = (() => {
  const c: P = [116, 132];
  const sh = h(c, -90, 0);
  return {
    nombre: "Brote haciendo plancha",
    dur: 1.6,
    fondo: <Colchoneta />,
    brazoAtras: "D",
    ojos: "esfuerzo",
    boca: "aprieta",
    sudor: true,
    poses: [
      { c, rot: -90, mI: mas(sh, -8, 4), mD: mas(sh, -2, 4), pI: [170, 164], pD: [178, 164] },
      { c: mas(c, 0, -1.2), rot: -91, mI: mas(sh, -8, 4), mD: mas(sh, -2, 4), pI: [170, 164], pD: [178, 164] },
    ],
  };
})();

const piernasColgado: Escena = {
  nombre: "Brote haciendo elevación de piernas colgado",
  dur: 2.6,
  sombra: false,
  fondo: <BarraFija y={30} />,
  boca: "aprieta",
  poses: [
    { c: [120, 92], mI: [96, 30], mD: [144, 30], pI: [108, 136], pD: [132, 136] },
    { c: [120, 90], s: [1.03, 0.93], mI: [96, 30], mD: [144, 30], pI: [108, 112], pD: [132, 112], ojos: "esfuerzo" },
  ],
};

const rueda: Escena = {
  nombre: "Brote haciendo rueda abdominal",
  dur: 3,
  fondo: <Colchoneta />,
  props: { r: <RuedaAbdominal /> },
  brazoAtras: "I",
  boca: "aprieta",
  poses: [
    { c: [150, 124], rot: -18, mI: [126, 157], mD: [130, 157], pI: [172, 164], pD: [180, 164], q: { r: [128, 157] } },
    { c: [128, 136], rot: -72, mI: [66, 157], mD: [70, 157], pI: [172, 164], pD: [180, 164], q: { r: [68, 157] }, ojos: "esfuerzo" },
  ],
};

/* ═════════ Casa ═════════ */

const flexionesPoses = (): Pose[] => {
  const a: P = [118, 126];
  const b: P = [118, 133];
  return [
    { c: a, rot: -82, mI: [114, 165], mD: [122, 165], pI: [172, 165], pD: [180, 165] },
    { c: b, rot: -86, mI: [114, 165], mD: [122, 165], pI: [172, 165], pD: [180, 165], ojos: "esfuerzo" },
  ];
};
const flexiones: Escena = { nombre: "Brote haciendo flexiones", dur: 2, fondo: <Colchoneta />, brazoAtras: "D", boca: "aprieta", poses: flexionesPoses() };
const flexionesPausa: Escena = {
  nombre: "Brote haciendo flexiones con pausa abajo",
  dur: 3.2,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  boca: "aprieta",
  sudor: true,
  poses: [flexionesPoses()[0], flexionesPoses()[1], { ...flexionesPoses()[1], c: [118, 133.5] }],
};

const flexionesSilla: Escena = {
  nombre: "Brote haciendo flexiones inclinadas en una silla",
  dur: 2.2,
  fondo: <Silla x={68} y={124} respaldo="izq" />,
  brazoAtras: "D",
  poses: [
    { c: [126, 110], rot: -55, mI: [74, 122], mD: [82, 122], pI: [176, 166], pD: [184, 166] },
    { c: [118, 117], rot: -60, mI: [74, 122], mD: [82, 122], pI: [176, 166], pD: [184, 166], ojos: "esfuerzo" },
  ],
};

const remoMochila: Escena = {
  nombre: "Brote haciendo remo con mochila",
  dur: 2.4,
  fondo: <Silla x={70} y={132} respaldo="izq" />,
  props: { m: <Mochila /> },
  poses: [
    { c: [126, 124], rot: -24, mI: [76, 130], mD: [150, 160], q: { m: [150, 160] }, pI: [118, 166], pD: [146, 166] },
    { c: [126, 124], rot: -24, mI: [76, 130], mD: [146, 132], q: { m: [146, 134] }, pI: [118, 166], pD: [146, 166], ojos: "esfuerzo" },
  ],
};

const superman: Escena = {
  nombre: "Brote haciendo superman",
  dur: 2.4,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  poses: [
    { c: [122, 135], rot: -90, mI: [58, 158], mD: [52, 154], pI: [184, 162], pD: [190, 160] },
    { c: [122, 133], rot: -90, mI: [56, 130], mD: [50, 126], pI: [180, 144], pD: [186, 140], ojos: "esfuerzo" },
  ],
};

const remoMesa: Escena = (() => {
  // Boca arriba bajo la mesa, en diagonal (cabeza arriba a la derecha, caparazón abajo)
  const mano: P = [140, 66];
  return {
    nombre: "Brote haciendo remo invertido bajo una mesa",
    dur: 2.6,
    sombra: false,
    brazoAtras: "D",
    fondo: (
      <g>
        <Mesa x0={96} x1={214} y={56} />
        <Piso />
      </g>
    ),
    boca: "aprieta",
    poses: [
      { c: [108, 124], rot: 62, mI: mano, mD: mas(mano, 6, 0), pI: [36, 165], pD: [44, 165] },
      { c: [118, 102], rot: 56, mI: mano, mD: mas(mano, 6, 0), pI: [36, 165], pD: [44, 165], ojos: "esfuerzo" },
    ],
  };
})();

const pica: Escena = {
  nombre: "Brote haciendo flexiones pica",
  dur: 2.4,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  poses: [
    { c: [118, 112], rot: -140, mI: [76, 165], mD: [84, 165], pI: [168, 165], pD: [176, 165] },
    { c: [112, 124], rot: -150, mI: [76, 165], mD: [84, 165], pI: [168, 165], pD: [176, 165], ojos: "esfuerzo" },
  ],
};

const ytw: Escena = (() => {
  // Boca abajo: los brazos (desde el hombro de arriba) pasan por Y, T y W
  const c: P = [120, 135];
  const sh = h(c, -90, 1);
  return {
    nombre: "Brote haciendo Y-T-W en el piso",
    dur: 3.6,
    fondo: <Colchoneta />,
    brazoAtras: "I",
    poses: [
      { c, rot: -90, mI: mas(sh, -50, -12), mD: mas(sh, -50, -12), pI: [182, 162], pD: [188, 160] },
      { c, rot: -90, mI: mas(sh, -2, -36), mD: mas(sh, -2, -36), pI: [182, 162], pD: [188, 160] },
      { c, rot: -90, mI: mas(sh, -24, -20), mD: mas(sh, -24, -20), pI: [182, 162], pD: [188, 160], ojos: "esfuerzo" },
    ],
  };
})();

const curlMochila: Escena = {
  nombre: "Brote haciendo curl con mochila",
  dur: 2.2,
  fondo: <Piso />,
  props: { m: <Mochila /> },
  poses: [
    { c: PIE, mI: [112, 150], mD: [128, 150], q: { m: [120, 160] } },
    { c: PIE, mI: [112, 120], mD: [128, 120], q: { m: [120, 130] }, ojos: "esfuerzo" },
  ],
};

const fondosSilla: Escena = {
  nombre: "Brote haciendo fondos en una silla",
  dur: 2.4,
  sombra: false,
  fondo: <Silla x={120} y={124} respaldo="der" />,
  poses: [
    { c: [120, 104], mI: [94, 124], mD: [146, 124], pI: [86, 166], pD: [154, 166] },
    { c: [120, 120], s: [1.04, 0.94], mI: [94, 124], mD: [146, 124], pI: [86, 166], pD: [154, 166], ojos: "esfuerzo" },
  ],
};

const sentadilla: Escena = {
  nombre: "Brote haciendo sentadillas",
  dur: 2.4,
  fondo: <Piso />,
  poses: [
    { c: PIE, mI: [88, 150], mD: [152, 150], ...pies(102, 138) },
    { ...AGACHADO, mI: [96, 116], mD: [144, 116], ...pies(98, 142), ojos: "esfuerzo" },
  ],
};

const zancadas: Escena = {
  nombre: "Brote haciendo zancadas",
  dur: 2.6,
  fondo: <Piso />,
  poses: [
    { c: PIE, mI: [92, 134], mD: [148, 134], pI: [84, 166], pD: [158, 166] },
    { c: [120, 131], s: [1.04, 0.88], mI: [92, 140], mD: [148, 140], pI: [80, 166], pD: [162, 166], ojos: "esfuerzo" },
  ],
};

const puenteGluteo: Escena = {
  // Boca arriba (cabeza a la derecha); la cadera (a la izquierda) sube
  nombre: "Brote haciendo puente de glúteo",
  dur: 2.4,
  sombra: false,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  boca: "aprieta",
  poses: [
    // Los brazos quedan apoyados a lo largo del cuerpo (el de adelante, sobre la panza)
    { c: [128, 110], rot: 90, mI: mas(h([128, 110], 90, 0), 20, 6), mD: [142, 165], pI: [70, 164], pD: [78, 164] },
    { c: [120, 98], rot: 112, mI: mas(h([120, 98], 112, 0), 20, 8), mD: [142, 165], pI: [70, 164], pD: [78, 164], ojos: "esfuerzo" },
  ],
};

const bulgara: Escena = {
  nombre: "Brote haciendo sentadilla búlgara en una silla",
  dur: 2.6,
  fondo: <Silla x={196} y={126} respaldo="der" />,
  poses: [
    { c: [128, 120], mI: [100, 134], mD: [156, 134], pI: [96, 166], pD: [182, 124] },
    { c: [124, 132], s: [1.04, 0.88], mI: [98, 144], mD: [152, 144], pI: [96, 166], pD: [180, 124], ojos: "esfuerzo" },
  ],
};

const pesoMuertoUna: Escena = {
  nombre: "Brote haciendo peso muerto a una pierna",
  dur: 2.8,
  fondo: <Piso />,
  props: { m: <Mancuerna vertical /> },
  poses: [
    { c: PIE, mI: [88, 150], mD: [152, 150], pI: [112, 166], pD: [130, 166], q: { m: [88, 154] } },
    { c: [110, 126], rot: -58, mI: [86, 162], mD: [100, 158], pI: [112, 166], pD: [176, 128], q: { m: [86, 160] }, ojos: "esfuerzo" },
  ],
};

const crunchBici: Escena = {
  nombre: "Brote haciendo crunch bicicleta",
  dur: 1.8,
  sombra: false,
  fondo: <Colchoneta />,
  brazoAtras: "D",
  boca: "aprieta",
  sudor: true,
  poses: [
    { c: [126, 110], rot: 84, mI: [164, 96], mD: [170, 90], pI: [88, 80], pD: [44, 128] },
    { c: [126, 110], rot: 96, mI: [164, 104], mD: [170, 98], pI: [44, 128], pD: [88, 80], ojos: "esfuerzo" },
  ],
};

const deadBug: Escena = (() => {
  // Boca arriba: brazos y piernas arriba; se estiran el brazo y la pierna contrarios
  const c: P = [124, 110];
  const sh = h(c, 90, 0);
  const brazoArriba = mas(sh, 0, -34);
  return {
    nombre: "Brote haciendo dead bug",
    dur: 2.6,
    sombra: false,
    fondo: <Colchoneta />,
    poses: [
      { c, rot: 90, mI: brazoArriba, mD: mas(brazoArriba, 8, 2), pI: [86, 70], pD: [94, 76] },
      { c, rot: 90, mI: [172, 70], mD: mas(brazoArriba, 8, 2), pI: [86, 70], pD: [40, 124], ojos: "esfuerzo" },
      { c, rot: 90, mI: brazoArriba, mD: mas(brazoArriba, 8, 2), pI: [86, 70], pD: [94, 76] },
      { c, rot: 90, mI: brazoArriba, mD: [176, 76], pI: [40, 120], pD: [94, 76], ojos: "esfuerzo" },
    ],
  };
})();

/* ═════════ Hábitos ═════════ */

const tomarAgua: Escena = (() => {
  const boca = puntoEn(BOCA, PIE, 0, K);
  return {
    nombre: "Brote tomando agua",
    dur: 3,
    vista: [62, 72, 128, 100],
    fondo: <Piso />,
    props: { v: <Vaso /> },
    poses: [
      { c: PIE, mI: [88, 150], mD: [158, 140], q: { v: [160, 136, 0] }, ojos: "felices" },
      { c: PIE, mI: [88, 150], mD: [boca[0] + 18, boca[1] + 2], q: { v: [boca[0] + 12, boca[1] - 4, -55] }, ojos: "cerrados" },
      { c: PIE, mI: [88, 150], mD: [boca[0] + 18, boca[1] + 2], q: { v: [boca[0] + 12, boca[1] - 4, -62] }, ojos: "cerrados" },
    ],
  };
})();

const leer: Escena = (() => {
  const libro: P = [120, 140];
  return {
    nombre: "Brote leyendo un libro",
    dur: 3.4,
    vista: [62, 72, 128, 100],
    fondo: <Piso />,
    props: { l: <Libro />, hoja: <Hoja /> },
    ojos: "abajo",
    poses: [
      { c: PIE, mI: [98, 150], mD: [142, 150], q: { l: libro, hoja: [libro[0], libro[1], 0, 1] } },
      { c: PIE, mI: [98, 150], mD: [142, 150], q: { l: libro, hoja: [libro[0], libro[1], 0, 1] } },
      { c: PIE, mI: [98, 150], mD: [142, 150], q: { l: libro, hoja: [libro[0], libro[1], 0, -1] }, ojos: "felices" },
    ],
  };
})();

/* ═════════ Catálogo ═════════ */

/** Nombre del ejercicio (como sale en la rutina) → escena */
export const ESCENAS_EJERCICIO: Record<string, Escena> = {
  // Gimnasio
  "Press de banca": pressBanca,
  "Press inclinado con mancuernas": pressInclinado,
  "Aperturas en máquina": aperturas,
  "Jalón al pecho": jalon,
  "Remo con barra": remoBarra,
  "Remo en polea baja": remoPolea,
  "Press militar con mancuernas": pressMilitar,
  "Elevaciones laterales": laterales("Brote haciendo elevaciones laterales", "mancuerna"),
  "Face pull": facePull,
  "Curl con barra": curlBarra,
  "Extensión de tríceps en polea": triceps,
  "Sentadilla con barra": sentadillaBarra,
  "Prensa de piernas": prensa,
  "Peso muerto rumano": pesoMuertoRumano,
  "Extensión de cuádriceps": extensionCuadriceps,
  "Curl femoral": curlFemoral,
  "Elevación de talones": talones,
  Plancha: plancha,
  "Elevación de piernas colgado": piernasColgado,
  "Rueda abdominal": rueda,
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
