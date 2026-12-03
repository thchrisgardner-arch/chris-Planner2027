/**
 * ¿Es la build nativa (app de iPhone con Capacitor)? Se decide al compilar (NATIVO=1 → NEXT_PUBLIC_NATIVO),
 * así el código que solo sirve en una plataforma se elimina de la otra.
 */
export function esNativo() {
  return process.env.NEXT_PUBLIC_NATIVO === "1";
}
