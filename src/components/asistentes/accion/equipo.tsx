/**
 * Implementos para las escenas de Brote: dibujos planos de dos tonos, sin contorno, con los mismos
 * colores de los personajes (variables --char-*). Los animados tienen su origen en (0, 0): el agarre
 * de la mano. Los fijos se dibujan en coordenadas de la escena (0–240 × 0–180, piso en y = 168).
 */
const HIERRO = "var(--char-charcoal)";
const HIERRO_S = "var(--char-charcoal-shade)";
const MARCO = "var(--char-gray)";
const MARCO_S = "var(--char-gray-shade)";
const TAPIZ = "var(--char-gray-light)";
const TAPIZ_S = "var(--char-gray-light-shade)";

/** Piso: una línea suave */
export const Piso = () => <rect x="10" y="168" width="220" height="3" rx="1.5" fill="var(--char-gray-light)" />;

/* ───── Animados (origen = agarre) ───── */

/** Barra vista de frente (horizontal), agarre en el centro */
export const Barra = ({ ancho = 96 }: { ancho?: number }) => (
  <g>
    <rect x={-ancho / 2} y="-2" width={ancho} height="4" rx="2" fill={MARCO_S} />
    {[-1, 1].map((s) => (
      <g key={s}>
        <rect x={s * (ancho / 2) - (s > 0 ? 6 : 0)} y="-13" width="6" height="26" rx="2.5" fill={HIERRO} />
        <rect x={s * (ancho / 2 - 8) - (s > 0 ? 4 : 0)} y="-10" width="4" height="20" rx="2" fill={HIERRO_S} />
      </g>
    ))}
  </g>
);

/** Barra vista de lado: el disco */
export const DiscoLado = ({ r = 13 }: { r?: number }) => (
  <g>
    <circle r={r} fill={HIERRO} />
    <circle r={r * 0.62} fill={HIERRO_S} />
    <circle r={r * 0.22} fill={MARCO} />
  </g>
);

export const Mancuerna = ({ vertical = false }: { vertical?: boolean }) => (
  <g transform={vertical ? "rotate(90)" : undefined}>
    <rect x="-9" y="-1.8" width="18" height="3.6" rx="1.8" fill={MARCO_S} />
    <rect x="-13" y="-6" width="6" height="12" rx="2" fill={HIERRO} />
    <rect x="7" y="-6" width="6" height="12" rx="2" fill={HIERRO} />
  </g>
);

/** Barra corta de polea (jalón, tríceps) */
export const BarraPolea = ({ ancho = 70 }: { ancho?: number }) => (
  <g>
    <rect x={-ancho / 2} y="-2.2" width={ancho} height="4.4" rx="2.2" fill={HIERRO} />
    <rect x={-ancho / 2 - 3} y="-3.5" width="7" height="7" rx="3" fill={HIERRO_S} />
    <rect x={ancho / 2 - 4} y="-3.5" width="7" height="7" rx="3" fill={HIERRO_S} />
  </g>
);

/** Cuerda de polea (face pull, tríceps) */
export const Cuerda = () => (
  <g>
    <path d="M0 0 L-8 9 M0 0 L8 9" stroke={HIERRO} strokeWidth="3.4" strokeLinecap="round" fill="none" />
    <circle r="3" fill={HIERRO_S} />
  </g>
);

/** Agarre de cable o de máquina */
export const Agarre = () => <rect x="-5" y="-3" width="10" height="6" rx="3" fill={HIERRO} />;

/** Almohadilla de máquina (aperturas, cuádriceps, femoral) */
export const Almohadilla = ({ largo = 18, vertical = true }: { largo?: number; vertical?: boolean }) =>
  vertical ? <rect x="-4.5" y={-largo / 2} width="9" height={largo} rx="4.5" fill={TAPIZ_S} /> : <rect x={-largo / 2} y="-4.5" width={largo} height="9" rx="4.5" fill={TAPIZ_S} />;

/** Plataforma de la prensa (empujada por los pies) */
export const PlacaPrensa = () => (
  <g>
    <rect x="-4" y="-22" width="8" height="44" rx="3" fill={HIERRO} />
    <rect x="4" y="-4" width="26" height="8" rx="3" fill={MARCO_S} transform="rotate(-30 4 0)" />
  </g>
);

export const RuedaAbdominal = () => (
  <g>
    <circle r="9" fill={HIERRO} />
    <circle r="4" fill={MARCO} />
    <rect x="-14" y="-2" width="28" height="4" rx="2" fill={MARCO_S} />
  </g>
);

export const Mochila = () => (
  <g>
    <path d="M-6 -10 Q0 -16 6 -10" stroke="var(--char-lime-shade)" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <rect x="-11" y="-10" width="22" height="26" rx="7" fill="var(--char-lime)" />
    <rect x="-8" y="3" width="16" height="9" rx="3.5" fill="var(--char-lime-shade)" />
  </g>
);

/** Botella de agua (elevaciones con botellas) */
export const Botella = () => (
  <g>
    <rect x="-4.5" y="-6" width="9" height="20" rx="3.5" fill="var(--char-sky, #bcdcff)" />
    <rect x="-2.5" y="-10" width="5" height="5" rx="1.5" fill="var(--char-gray-shade)" />
  </g>
);

/** Vaso con agua; el agua baja con `nivel` (0–1) */
export const Vaso = () => (
  <g>
    <path d="M-8 -12 L8 -12 L6 12 L-6 12 Z" fill="var(--char-white)" opacity="0.95" />
    <path d="M-7 -3 L7 -3 L6 12 L-6 12 Z" fill="var(--char-sky, #bcdcff)" />
    <path d="M-8 -12 L8 -12 L6 12 L-6 12 Z" fill="none" stroke="var(--char-gray-light-shade)" strokeWidth="1.4" />
  </g>
);

/** Libro abierto (las hojas se animan aparte) */
export const Libro = () => (
  <g>
    <path d="M0 -2 Q-12 -8 -24 -4 L-24 16 Q-12 12 0 18 Z" fill="var(--char-white)" />
    <path d="M0 -2 Q12 -8 24 -4 L24 16 Q12 12 0 18 Z" fill="var(--char-cream)" />
    <path d="M-24 16 Q-12 12 0 18 Q12 12 24 16 L24 19 Q12 15 0 21 Q-12 15 -24 19 Z" fill="var(--char-lime-shade)" />
    {[-1, 1].map((s) => (
      <g key={s} stroke="var(--char-gray-light-shade)" strokeWidth="1.3" strokeLinecap="round">
        <path d={`M${s * 5} 2 L${s * 19} 0`} />
        <path d={`M${s * 5} 6 L${s * 19} 4`} />
        <path d={`M${s * 5} 10 L${s * 16} 8`} />
      </g>
    ))}
  </g>
);

/** Hoja que pasa (gira sobre el lomo del libro) */
export const Hoja = () => <path d="M0 -2 Q12 -8 22 -4 L22 15 Q12 12 0 17 Z" fill="var(--char-white)" stroke="var(--char-gray-light-shade)" strokeWidth="0.8" />;

/* ───── Fijos (coordenadas de la escena) ───── */

/** Banco plano: tapiz de x0 a x1 a la altura y */
export const Banco = ({ x0 = 62, x1 = 178, y = 128 }: { x0?: number; x1?: number; y?: number }) => (
  <g>
    <rect x={x0 + 10} y={y + 6} width="6" height={168 - y - 6} fill={MARCO_S} />
    <rect x={x1 - 16} y={y + 6} width="6" height={168 - y - 6} fill={MARCO_S} />
    <rect x={x0} y={y} width={x1 - x0} height="9" rx="4.5" fill={TAPIZ_S} />
  </g>
);

/** Banco inclinado: respaldo con ángulo y asiento */
export const BancoInclinado = () => (
  <g>
    <rect x="128" y="138" width="6" height="30" fill={MARCO_S} />
    <rect x="78" y="150" width="6" height="18" fill={MARCO_S} />
    <rect x="112" y="130" width="46" height="9" rx="4.5" fill={TAPIZ_S} />
    <rect x="62" y="96" width="66" height="9" rx="4.5" fill={TAPIZ_S} transform="rotate(35 128 134)" />
  </g>
);

/** Torre de polea: poste a la altura de x con la polea arriba (y = 14) o abajo */
export const TorrePolea = ({ x = 120, arriba = true }: { x?: number; arriba?: boolean }) => (
  <g>
    <rect x={x - 3} y="10" width="6" height="158" rx="2" fill={MARCO} />
    <rect x={x - 14} y="164" width="28" height="5" rx="2.5" fill={MARCO_S} />
    <circle cx={x} cy={arriba ? 14 : 150} r="5" fill={HIERRO} />
  </g>
);

/** Asiento bajo (máquinas, remo en polea) */
export const Asiento = ({ x = 120, y = 150, ancho = 46 }: { x?: number; y?: number; ancho?: number }) => (
  <g>
    <rect x={x - 3} y={y + 6} width="6" height={168 - y - 6} fill={MARCO_S} />
    <rect x={x - ancho / 2} y={y} width={ancho} height="8" rx="4" fill={TAPIZ_S} />
  </g>
);

/** Respaldo vertical (máquina de aperturas, extensión de cuádriceps) */
export const Respaldo = ({ x = 120, y0 = 70, y1 = 150 }: { x?: number; y0?: number; y1?: number }) => <rect x={x - 32} y={y0} width="64" height={y1 - y0} rx="16" fill={TAPIZ} />;

/** Marco de máquina detrás de Brote */
export const Marco = ({ x0 = 40, x1 = 200, y = 30 }: { x0?: number; x1?: number; y?: number }) => (
  <g fill={MARCO}>
    <rect x={x0} y={y} width="6" height={168 - y} rx="2" />
    <rect x={x1 - 6} y={y} width="6" height={168 - y} rx="2" />
    <rect x={x0} y={y} width={x1 - x0} height="6" rx="3" />
  </g>
);

/** Silla vista de lado (respaldo a la derecha) */
export const Silla = ({ x = 150, y = 128, respaldo = "der" }: { x?: number; y?: number; respaldo?: "der" | "izq" }) => {
  const rx = respaldo === "der" ? x + 22 : x - 26;
  return (
    <g>
      <rect x={x - 22} y={y + 6} width="5" height={168 - y - 6} fill="var(--char-sand-shade)" />
      <rect x={x + 17} y={y + 6} width="5" height={168 - y - 6} fill="var(--char-sand-shade)" />
      <rect x={rx} y={y - 34} width="5" height="40" rx="2" fill="var(--char-sand-shade)" />
      <rect x={x - 26} y={y} width="52" height="8" rx="3" fill="var(--char-sand)" />
    </g>
  );
};

/** Mesa (remo invertido): tablero a la altura y */
export const Mesa = ({ x0 = 50, x1 = 190, y = 92 }: { x0?: number; x1?: number; y?: number }) => (
  <g>
    <rect x={x0 + 8} y={y + 6} width="6" height={168 - y - 6} fill="var(--char-sand-shade)" />
    <rect x={x1 - 14} y={y + 6} width="6" height={168 - y - 6} fill="var(--char-sand-shade)" />
    <rect x={x0} y={y} width={x1 - x0} height="9" rx="3" fill="var(--char-sand)" />
  </g>
);

/** Barra fija para colgarse */
export const BarraFija = ({ y = 30 }: { y?: number }) => (
  <g>
    <rect x="44" y={y - 2.5} width="152" height="5" rx="2.5" fill={HIERRO} />
    <rect x="40" y={y - 6} width="6" height={168 - y + 6} rx="2" fill={MARCO} />
    <rect x="194" y={y - 6} width="6" height={168 - y + 6} rx="2" fill={MARCO} />
  </g>
);

/** Escalón (elevación de talones) */
export const Escalon = ({ x = 120 }: { x?: number }) => <rect x={x - 40} y="160" width="80" height="9" rx="3" fill={TAPIZ_S} />;

/** Colchoneta */
export const Colchoneta = ({ x0 = 34, x1 = 206 }: { x0?: number; x1?: number }) => <rect x={x0} y="164" width={x1 - x0} height="6" rx="3" fill="var(--char-lime-soft)" />;
