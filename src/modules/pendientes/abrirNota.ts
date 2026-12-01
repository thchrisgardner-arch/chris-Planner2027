/**
 * Abrir «Nueva nota pendiente» desde cualquier parte (tecla N, botón +, captura rápida).
 * Archivo liviano: no carga el diálogo, solo avisa que debe abrirse.
 */
let abierta = false;
let etiquetaInicial: string | undefined;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export function abrirNuevaNota(o: { etiqueta?: string } = {}) {
  etiquetaInicial = o.etiqueta;
  abierta = true;
  avisar();
}
export function cerrarNuevaNota() {
  abierta = false;
  avisar();
}
export const notaAbierta = () => abierta;
export const etiquetaDeNuevaNota = () => etiquetaInicial;
export function suscribirNuevaNota(f: () => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}
