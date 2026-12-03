import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/* ── Fronteras entre espacios (Personal / Negocio) ──────────────────────────────
   Cero mezcla de información: el código de Negocio no puede importar los datos, almacenes ni
   módulos de Personal, y Personal no puede importar nada de Negocio. Lo compartido es solo
   presentación y utilidades puras: @/components/ui, @/components/asistentes, @/components/layout
   (Logo, RielItem, PageHeader, nav), @/utils, @/lib/supabase, @/lib/espacio. */
// /pagar/<token> es la página pública de un link de cobro del negocio (D2): cuenta como Negocio
const ARCHIVOS_NEGOCIO = ["src/modules/negocio/**", "src/lib/negocio/**", "src/app/negocio/**", "src/app/pagar/**"];

const PERSONAL_PROHIBIDO_EN_NEGOCIO = [
  {
    group: ["@/modules/*", "!@/modules/negocio", "!@/modules/negocio/*"],
    message: "Negocio no puede usar módulos de Personal (cero mezcla de espacios).",
  },
  {
    group: [
      "@/lib/store/*",
      "@/lib/almacenLocal",
      "@/lib/sync/*",
      "@/services/*",
      "@/lib/finanzas/*",
      "@/lib/proyectos/*",
      "@/lib/objetivos/*",
      "@/lib/salud/*",
      "@/lib/captura/*",
      "@/lib/avisos/*",
      "@/lib/onboarding",
      "@/lib/animoUsuario",
      "@/lib/asistentes/estado",
      "@/lib/asistentes/animo",
      "@/types/db",
      "@/components/providers/ProveedoresPersonal",
      "@/components/providers/FormsProvider",
      "@/components/layout/AppShell",
      "@/components/layout/Sidebar",
      "@/components/layout/MobileNav",
      "@/components/layout/HeaderActions",
      "@/components/layout/GlobalSearch",
      "@/components/layout/WelcomeModal",
    ],
    message: "Negocio no puede leer datos ni almacenes de Personal (cero mezcla de espacios).",
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ARCHIVOS_NEGOCIO,
    rules: { "no-restricted-imports": ["error", { patterns: PERSONAL_PROHIBIDO_EN_NEGOCIO }] },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ARCHIVOS_NEGOCIO,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/modules/negocio", "@/modules/negocio/*", "@/lib/negocio", "@/lib/negocio/*"],
              message: "Personal no puede usar nada de Negocio (cero mezcla de espacios).",
            },
          ],
        },
      ],
    },
  },
  // Calculadoras de la Caja de herramientas (C2): se llevan a la página web sin login, así que no
  // pueden depender de ningún espacio (ni datos, ni sesión, ni proveedores). Solo ui, asistentes,
  // utils y las funciones puras de @/lib/calculadoras.
  {
    files: ["src/components/calculadoras/**", "src/lib/calculadoras/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/modules/*", "@/lib/negocio", "@/lib/negocio/*", "@/lib/supabase", "@/lib/store/*", "@/lib/sync/*", "@/services/*", "@/components/providers/*", "@/components/layout/*"],
              message: "Las calculadoras van también a la web: no pueden usar datos, sesión ni proveedores de ningún espacio.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-crec/**",
    "out/**",
    // Proyecto de Xcode: lleva una copia de out/ en ios/App/App/public
    "ios/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
