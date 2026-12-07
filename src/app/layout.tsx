import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { THEME_INIT_SCRIPT } from "@/lib/themeScript";
import "@/lib/nativo/nativo.css";
import { ArranqueNativo } from "@/lib/nativo/ArranqueNativo";
import { BienvenidaIOS } from "@/lib/nativo/BienvenidaIOS";
import { BloqueoApp } from "@/lib/nativo/BloqueoApp";

// Apps instaladas (npm run build:nativo / build:nativo:windows). En la web no cambia nada.
const NATIVO = process.env.NEXT_PUBLIC_NATIVO === "1";
const PLATAFORMA = process.env.NEXT_PUBLIC_PLATAFORMA;
// iPhone/Mac y Android (Capacitor): pantalla completa con áreas seguras y sin zoom. Windows es una ventana
// normal: nada de eso.
const CAPACITOR = NATIVO && PLATAFORMA !== "windows";

// Inter en todo el proyecto: 300 cifras, 400 texto, 500 controles, 700 títulos, 900 titulares grandes
// en mayúsculas (como la web: «¿Dónde trabajas hoy?»)
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["300", "400", "500", "700", "900"], display: "swap" });

export const metadata: Metadata = {
  title: "Poku Poku",
  description: "Sistema personal para administrar finanzas, proyectos, hábitos, objetivos y calendario.",
  // Instalable en iPhone (Compartir → Agregar a inicio): se abre a pantalla completa
  appleWebApp: { capable: true, title: "Poku Poku", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f2" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  // App de iPhone: sin zoom. iOS acerca la pantalla al tocar un campo con letra de menos de 16 px y no la
  // vuelve a alejar: la app quedaba más ancha que el iPhone (cortada a la derecha y la barra de abajo).
  ...(CAPACITOR ? { viewportFit: "cover" as const, maximumScale: 1, userScalable: false } : {}),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme lo corrige el script antes de pintar; por eso se suprime el aviso de hidratación
    <html lang="es-CO" data-theme="light" suppressHydrationWarning className={`${inter.variable} h-full antialiased${NATIVO ? ` nativo ${PLATAFORMA}` : ""}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {/* iPhone/Mac y Android: bienvenida animada al abrir la app (en Windows la hace Tauri) */}
        {CAPACITOR ? <BienvenidaIOS /> : null}
        {/* iPhone y Android: bloqueo opcional con Face ID, huella o la clave del teléfono */}
        {CAPACITOR ? <BloqueoApp /> : null}
        <Providers>{children}</Providers>
        {NATIVO ? <ArranqueNativo /> : null}
      </body>
    </html>
  );
}
