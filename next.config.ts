import type { NextConfig } from "next";

// NATIVO=1: build de una app instalada: iPhone/Mac (Capacitor), con PLATAFORMA=android Android (Capacitor) o,
// con PLATAFORMA=windows, Windows (Tauri).
// Exporta HTML estático a out/ para empaquetarlo en el binario.
// Los archivos *.web.ts(x) (rutas de API con llaves secretas y páginas que solo existen en la web, como
// /pagar/[token]) no entran en esa build: en la app, la API se llama en Vercel (src/lib/nativo/api.ts).
const NATIVO = process.env.NATIVO === "1";
const PLATAFORMA = NATIVO ? (process.env.PLATAFORMA === "windows" ? "windows" : process.env.PLATAFORMA === "android" ? "android" : "ios") : "web";

// Orígenes de las apps instaladas. `patron` es la expresión con la que Next compara la cabecera Origin.
const ORIGENES_APPS = [
  { origen: "capacitor://localhost", patron: "capacitor://localhost" },
  { origen: "http://tauri.localhost", patron: "http://tauri\\.localhost" },
];

async function cabecerasWeb() {
  return [
    // Protecciones básicas en todas las páginas: nadie puede meter la App dentro de otra página, el navegador
    // no adivina el tipo de los archivos y a otros sitios solo se les comparte el dominio, no la ruta
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    // El service worker de avisos nunca se cachea, para que los cambios lleguen de inmediato
    {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ],
    },
    // Las apps instaladas llaman a estas dos rutas en Vercel; solo a ellas. Se responde con el origen que
    // pidió, si es una de las apps: iPhone (capacitor://localhost) o Windows (http://tauri.localhost).
    ...["/api/centavo", "/api/producto"].flatMap((source) =>
      ORIGENES_APPS.map(({ origen, patron }) => ({
        source,
        has: [{ type: "header" as const, key: "origin", value: patron }],
        headers: [
          { key: "Access-Control-Allow-Origin", value: origen },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "content-type" },
          { key: "Vary", value: "Origin" },
        ],
      })),
    ),
  ];
}

const nextConfig: NextConfig = {
  ...(NATIVO ? { output: "export" as const, trailingSlash: true } : {}),
  pageExtensions: NATIVO ? ["tsx", "ts"] : ["web.tsx", "web.ts", "tsx", "ts"],
  env: { NEXT_PUBLIC_NATIVO: NATIVO ? "1" : "", NEXT_PUBLIC_PLATAFORMA: PLATAFORMA },
  // Carpeta de compilación configurable: permite medir una build de producción (Lighthouse) sin
  // tocar la de un servidor de desarrollo que esté corriendo. Por defecto, .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // ANALIZAR=1: mapas de código en producción para ver el peso de cada módulo (Lighthouse → Treemap)
  productionBrowserSourceMaps: process.env.ANALIZAR === "1",
  // La exportación estática no admite el prerenderizado parcial (PPR) que activan Cache Components:
  // en la build nativa se apagan (la app no usa "use cache"; todo su contenido se arma en el navegador)
  cacheComponents: !NATIVO,
  // En este equipo «localhost:5209» lo ocupa otro proyecto: se abre por 127.0.0.1, y en desarrollo
  // Next bloquea la conexión en vivo (HMR) de orígenes no autorizados; sin ella la app no arranca.
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: !NATIVO,
  // En la build nativa no hay servidor: las cabeceras solo existen en la web
  ...(NATIVO ? {} : { headers: cabecerasWeb }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
