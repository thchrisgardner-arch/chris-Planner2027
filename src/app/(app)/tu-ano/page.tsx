import { TuAnio } from "@/modules/resumen/TuAnio";

// Contenido que depende de datos del navegador: sin validación de navegación instantánea
export const instant = false;

/** «Tu año, poku a poku»: el resumen del año en historias */
export default function Page() {
  return <TuAnio />;
}
