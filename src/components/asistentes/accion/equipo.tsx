/**
 * Equipos para las escenas de Brote, al estilo de las máquinas de un gimnasio tipo Smart Fit:
 * estructura plateada, tapiz negro, torre de placas, Smith, poleas y mancuernas. Dibujos planos de dos
 * tonos, sin contorno, con los colores de los personajes (variables --char-*).
 * Los animados tienen su origen en (0, 0) = el agarre; los fijos van en coordenadas de la escena
 * (240 × 180, piso en y = 168).
 */
const ESTRUCTURA = "var(--char-gray-light-shade)";
const ESTRUCTURA_S = "var(--char-gray)";
const TAPIZ = "var(--char-charcoal)";
const HIERRO = "var(--char-charcoal)";
const PLACA = "var(--char-gray-shade)";

export const Piso = () => <rect x="6" y="168" width="228" height="3" rx="1.5" fill="var(--char-gray-light)" />;

/* ───── Animados (origen = agarre) ───── */

/** Agarre de máquina (manija) */
export const Manija = ({ vertical = false }: { vertical?: boolean }) =>
  vertical ? <rect x="-3.5" y="-8" width="7" height="16" rx="3.5" fill={HIERRO} /> : <rect x="-8" y="-3.5" width="16" height="7" rx="3.5" fill={HIERRO} />;

/** Rodillo acolchado (extensión, curl femoral, abductores) */
export const Rodillo = ({ largo = 14 }: { largo?: number }) => (
  <g>
    <circle r={largo / 2 + 1} fill={TAPIZ} />
    <circle r={largo / 5} fill={ESTRUCTURA_S} />
  </g>
);

/** Almohadilla vertical (peck deck) */
export const Almohadilla = ({ largo = 22 }: { largo?: number }) => <rect x="-5" y={-largo / 2} width="10" height={largo} rx="5" fill={TAPIZ} />;

/** Hombreras de la máquina de pantorrilla */
export const Hombreras = () => (
  <g>
    <rect x="-38" y="-6" width="76" height="12" rx="6" fill={TAPIZ} />
    <rect x="-3" y="-40" width="6" height="36" fill={ESTRUCTURA_S} />
  </g>
);

/** Barra recta vista de frente (Smith o polea), agarre en el centro */
export const Barra = ({ ancho = 96, discos = true }: { ancho?: number; discos?: boolean }) => (
  <g>
    <rect x={-ancho / 2} y="-2.2" width={ancho} height="4.4" rx="2.2" fill={HIERRO} />
    {discos
      ? [-1, 1].map((s) => <rect key={s} x={s > 0 ? ancho / 2 - 6 : -ancho / 2} y="-12" width="6" height="24" rx="2.5" fill={PLACA} />)
      : null}
  </g>
);

/** Barra vista de lado (el disco) */
export const DiscoLado = ({ r = 11 }: { r?: number }) => (
  <g>
    <circle r={r} fill={PLACA} />
    <circle r={r * 0.4} fill={HIERRO} />
  </g>
);

export const Mancuerna = ({ vertical = false }: { vertical?: boolean }) => (
  <g transform={vertical ? "rotate(90)" : undefined}>
    <rect x="-9" y="-1.8" width="18" height="3.6" rx="1.8" fill={ESTRUCTURA_S} />
    <rect x="-13" y="-6" width="6" height="12" rx="2" fill={HIERRO} />
    <rect x="7" y="-6" width="6" height="12" rx="2" fill={HIERRO} />
  </g>
);

export const Cuerda = () => (
  <g>
    <path d="M0 0 L-7 9 M0 0 L7 9" stroke={HIERRO} strokeWidth="3.4" strokeLinecap="round" fill="none" />
    <circle r="3" fill={ESTRUCTURA_S} />
  </g>
);

/** Plataforma de la prensa 45° (gira con el ángulo del riel) */
export const Plataforma = () => <rect x="-5" y="-17" width="10" height="34" rx="3" fill={HIERRO} />;

/** Placas que suben en la torre (se animan con el esfuerzo) */
export const PlacasArriba = () => (
  <g>
    <rect x="-11" y="-10" width="22" height="5" rx="1.5" fill={PLACA} />
    <rect x="-11" y="-4" width="22" height="5" rx="1.5" fill={PLACA} />
    <rect x="-1.5" y="-40" width="3" height="32" fill={ESTRUCTURA_S} />
  </g>
);

export const Mochila = () => (
  <g>
    <path d="M-6 -10 Q0 -16 6 -10" stroke="var(--char-lime-shade)" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <rect x="-11" y="-10" width="22" height="26" rx="7" fill="var(--char-lime)" />
    <rect x="-8" y="3" width="16" height="9" rx="3.5" fill="var(--char-lime-shade)" />
  </g>
);

export const Botella = () => (
  <g>
    <rect x="-4.5" y="-6" width="9" height="20" rx="3.5" fill="#bcdcff" />
    <rect x="-2.5" y="-10" width="5" height="5" rx="1.5" fill="var(--char-gray-shade)" />
  </g>
);

export const Vaso = () => (
  <g>
    <path d="M-8 -12 L8 -12 L6 12 L-6 12 Z" fill="var(--char-white)" opacity="0.95" />
    <path d="M-7 -3 L7 -3 L6 12 L-6 12 Z" fill="#bcdcff" />
    <path d="M-8 -12 L8 -12 L6 12 L-6 12 Z" fill="none" stroke="var(--char-gray-light-shade)" strokeWidth="1.4" />
  </g>
);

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

export const Hoja = () => <path d="M0 -2 Q12 -8 22 -4 L22 15 Q12 12 0 17 Z" fill="var(--char-white)" stroke="var(--char-gray-light-shade)" strokeWidth="0.8" />;

/* ───── Fijos (coordenadas de la escena) ───── */

/** Torre de placas: columna con la pila de pesas abajo y la polea arriba */
export const Torre = ({ x = 206, alto = 20 }: { x?: number; alto?: number }) => (
  <g>
    <rect x={x - 14} y={alto} width="4" height={168 - alto} fill={ESTRUCTURA} />
    <rect x={x + 10} y={alto} width="4" height={168 - alto} fill={ESTRUCTURA} />
    <rect x={x - 16} y={alto - 4} width="32" height="7" rx="3" fill={ESTRUCTURA_S} />
    <rect x={x - 16} y="163" width="32" height="6" rx="2" fill={ESTRUCTURA_S} />
    {Array.from({ length: 6 }, (_, i) => (
      <rect key={i} x={x - 11} y={160 - i * 6} width="22" height="5" rx="1.5" fill={PLACA} />
    ))}
  </g>
);

/** Asiento con su poste */
export const Asiento = ({ x = 110, y = 136, ancho = 48 }: { x?: number; y?: number; ancho?: number }) => (
  <g>
    <rect x={x - 3} y={y + 6} width="6" height={168 - y - 6} fill={ESTRUCTURA} />
    <rect x={x - 18} y="164" width="36" height="5" rx="2.5" fill={ESTRUCTURA_S} />
    <rect x={x - ancho / 2} y={y} width={ancho} height="9" rx="4.5" fill={TAPIZ} />
  </g>
);

/** Respaldo: barra de tapiz (vertical si no se gira) */
export const Respaldo = ({ x = 70, y0 = 70, y1 = 136, giro = 0, cx, cy }: { x?: number; y0?: number; y1?: number; giro?: number; cx?: number; cy?: number }) => (
  <rect x={x - 5} y={y0} width="10" height={y1 - y0} rx="5" fill={TAPIZ} transform={giro ? `rotate(${giro} ${cx ?? x} ${cy ?? y1})` : undefined} />
);

/** Respaldo ancho visto de frente (peck deck, press de hombro, jalón) */
export const RespaldoFrente = ({ x = 120, y0 = 64, y1 = 136 }: { x?: number; y0?: number; y1?: number }) => <rect x={x - 30} y={y0} width="60" height={y1 - y0} rx="14" fill={TAPIZ} />;

/** Banco plano (tapiz negro) */
export const Banco = ({ x0 = 60, x1 = 180, y = 128 }: { x0?: number; x1?: number; y?: number }) => (
  <g>
    <rect x={x0 + 12} y={y + 6} width="6" height={168 - y - 6} fill={ESTRUCTURA} />
    <rect x={x1 - 18} y={y + 6} width="6" height={168 - y - 6} fill={ESTRUCTURA} />
    <rect x={x0} y={y} width={x1 - x0} height="9" rx="4.5" fill={TAPIZ} />
  </g>
);

/** Marco de máquina (dos postes y travesaño) */
export const Marco = ({ x0 = 36, x1 = 204, y = 24 }: { x0?: number; x1?: number; y?: number }) => (
  <g fill={ESTRUCTURA}>
    <rect x={x0} y={y} width="5" height={168 - y} rx="2" />
    <rect x={x1 - 5} y={y} width="5" height={168 - y} rx="2" />
    <rect x={x0} y={y} width={x1 - x0} height="5" rx="2.5" />
  </g>
);

/** Rieles de la máquina Smith */
export const Smith = ({ x0 = 52, x1 = 188 }: { x0?: number; x1?: number }) => (
  <g fill={ESTRUCTURA}>
    <rect x={x0} y="14" width="5" height="154" rx="2" />
    <rect x={x1 - 5} y="14" width="5" height="154" rx="2" />
    <rect x={x0 - 4} y="10" width={x1 - x0 + 8} height="6" rx="3" fill={ESTRUCTURA_S} />
  </g>
);

/** Poste de polea con la roldana arriba (y = 14) o abajo */
export const Polea = ({ x = 120, arriba = true }: { x?: number; arriba?: boolean }) => (
  <g>
    <rect x={x - 2.5} y="8" width="5" height="160" rx="2" fill={ESTRUCTURA} />
    <circle cx={x} cy={arriba ? 12 : 160} r="5" fill={HIERRO} />
  </g>
);

/** Riel inclinado de la prensa 45° (de abajo a la derecha hacia arriba a la izquierda) */
export const RielPrensa = () => (
  <g>
    <rect x="20" y="58" width="150" height="6" rx="3" fill={ESTRUCTURA} transform="rotate(38 95 61)" />
    <rect x="150" y="150" width="60" height="6" rx="3" fill={ESTRUCTURA_S} />
  </g>
);

/** Banco romano (hiperextensiones): apoyo de cadera y de tobillos a 45° */
export const BancoRomano = () => (
  <g>
    <rect x="120" y="60" width="6" height="108" rx="2" fill={ESTRUCTURA} transform="rotate(42 123 168)" />
    <rect x="118" y="104" width="22" height="12" rx="6" fill={TAPIZ} transform="rotate(42 129 110)" />
    <rect x="168" y="142" width="16" height="9" rx="4.5" fill={TAPIZ} />
    <rect x="150" y="164" width="60" height="5" rx="2.5" fill={ESTRUCTURA_S} />
  </g>
);

/** Plataforma para la pantorrilla */
export const Bloque = ({ x = 120 }: { x?: number }) => <rect x={x - 32} y="160" width="64" height="9" rx="3" fill={TAPIZ} />;

export const Colchoneta = ({ x0 = 26, x1 = 214 }: { x0?: number; x1?: number }) => <rect x={x0} y="165" width={x1 - x0} height="5" rx="2.5" fill="var(--char-lime-soft)" />;

/** Silla vista de lado */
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

export const Mesa = ({ x0 = 50, x1 = 190, y = 92 }: { x0?: number; x1?: number; y?: number }) => (
  <g>
    <rect x={x0 + 8} y={y + 6} width="6" height={168 - y - 6} fill="var(--char-sand-shade)" />
    <rect x={x1 - 14} y={y + 6} width="6" height={168 - y - 6} fill="var(--char-sand-shade)" />
    <rect x={x0} y={y} width={x1 - x0} height="9" rx="3" fill="var(--char-sand)" />
  </g>
);

export const Escalon = ({ x = 120 }: { x?: number }) => <rect x={x - 34} y="160" width="68" height="9" rx="3" fill="var(--char-sand)" />;
