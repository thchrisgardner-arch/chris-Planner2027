/**
 * Plataforma de la build. Se decide al compilar, así el código de una plataforma se elimina de las otras:
 *  - web:     la de siempre (Vercel).
 *  - ios:     app de iPhone/Mac con Capacitor (npm run build:nativo → NATIVO=1).
 *  - windows: app de escritorio con Tauri (npm run build:nativo:windows → NATIVO=1 y PLATAFORMA=windows).
 */
export type Plataforma = "web" | "ios" | "windows";

export function plataforma(): Plataforma {
  if (process.env.NEXT_PUBLIC_NATIVO !== "1") return "web";
  return process.env.NEXT_PUBLIC_PLATAFORMA === "windows" ? "windows" : "ios";
}

/** ¿Es una app instalada (iPhone/Mac o Windows)? No hay servidor propio: HTML estático y la API en Vercel. */
export function esNativo() {
  return process.env.NEXT_PUBLIC_NATIVO === "1";
}

/** App de iPhone/Mac (Capacitor): sus plugins (@capacitor/*) solo existen aquí */
export function esIOS() {
  return plataforma() === "ios";
}

/** App de Windows (Tauri) */
export function esWindows() {
  return plataforma() === "windows";
}
