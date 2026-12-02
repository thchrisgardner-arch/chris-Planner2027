/**
 * Escenas de Brote para dos hábitos (tomar agua y leer). Los ejercicios del gimnasio ya no van aquí: usan los GIF
 * de entrenamiento de Brote (public/asistentes/brote/entrenamiento, lib/asistentes/catalogo.ts → ejercicioDeTexto).
 * Coordenadas: 240 × 180, piso en y = 168.
 */
import type { Escena, P } from "./motor";
import { Piso, Vaso } from "./equipo";

const PISO = 166;
/** De pie, en el centro (pies en el piso con las piernas rectas) */
const DE_PIE: P = [120, 100];
const mas = (p: P, dx: number, dy: number): P => [p[0] + dx, p[1] + dy];
const pies = (x0 = 106, x1 = 134, y = PISO) => ({ pI: [x0, y] as P, pD: [x1, y] as P });

/* ═════════════ Hábitos ═════════════ */

// Brote nuevo es una sola pieza: el vaso va a su lado y sube como si tomara; para leer se usa su pose «trabajando»
// (ya trae libro y lápiz). El encuadre es más amplio para que no se corte.
const tomarAgua: Escena = (() => {
  const abajo = mas(DE_PIE, 52, 18);
  const arriba = mas(DE_PIE, 44, -14);
  return {
    nombre: "Brote tomando agua",
    dur: 3,
    vista: [36, 30, 176, 140],
    fondo: <Piso />,
    poseBrote: "feliz",
    props: { v: <Vaso /> },
    propsFrente: ["v"],
    poses: [
      { c: DE_PIE, mI: DE_PIE, mD: DE_PIE, ...pies(), q: { v: abajo } },
      { c: mas(DE_PIE, 0, -2), mI: DE_PIE, mD: DE_PIE, ...pies(), q: { v: [arriba[0], arriba[1], -40] } },
      { c: mas(DE_PIE, 0, -2), mI: DE_PIE, mD: DE_PIE, ...pies(), q: { v: [arriba[0], arriba[1], -50] } },
    ],
  };
})();

const leer: Escena = (() => ({
  nombre: "Brote leyendo un libro",
  dur: 3.4,
  vista: [36, 30, 176, 140],
  fondo: <Piso />,
  poseBrote: "trabajando",
  poses: [
    { c: DE_PIE, mI: DE_PIE, mD: DE_PIE, ...pies() },
    { c: DE_PIE, rot: -3, mI: DE_PIE, mD: DE_PIE, ...pies() },
    { c: DE_PIE, rot: 2, mI: DE_PIE, mD: DE_PIE, ...pies() },
  ],
}))();

/* ═════════════ Catálogo ═════════════ */

export const ESCENAS_HABITO = { agua: tomarAgua, leer } as const;
export type HabitoAnimado = keyof typeof ESCENAS_HABITO;

/** Hábitos que tienen animación, por el nombre del hábito */
export function escenaDeHabito(nombre: string): Escena | null {
  if (/agua|hidrat|beber/i.test(nombre)) return ESCENAS_HABITO.agua;
  if (/le(e|er)|lectura|libro/i.test(nombre)) return ESCENAS_HABITO.leer;
  return null;
}
