import type { NextConfig } from "next";

// NATIVO=1: build de la app de iPhone (Capacitor). Exporta HTML estático a out/ para empaquetarlo en el binario.
// Los archivos *.web.ts(x) (rutas de API con llaves secretas y páginas que solo existen en la web, como
// /pagar/[token]) no entran en esa build: en la app, la API se llama en Vercel (src/lib/nativo/api.ts).
const NATIVO = process.env.NATIVO === "1";

async function cabecerasWeb() {
  return [
    // El service worker de avisos nunca se cachea, para que los cambios lleguen de inmediato
    {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ],
    },
    // La app de iPhone (origen capacitor://localhost) llama a estas dos rutas en Vercel; solo a ellas
    ...["/api/centavo", "/api/producto"].map((source) => ({
      source,
      headers: [
        { key: "Access-Control-Allow-Origin", value: "capacitor://localhost" },
        { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
        { key: "Access-Control-Allow-Headers", value: "content-type" },
        { key: "Vary", value: "Origin" },
      ],
    })),
  ];
}

const nextConfig: NextConfig = {
  ...(NATIVO ? { output: "export" as const, trailingSlash: true } : {}),
  pageExtensions: NATIVO ? ["tsx", "ts"] : ["web.tsx", "web.ts", "tsx", "ts"],
  env: { NEXT_PUBLIC_NATIVO: NATIVO ? "1" : "" },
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
