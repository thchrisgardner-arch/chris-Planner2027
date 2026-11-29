"use client";

import Link from "@/components/Enlace";
import { puede, type Accion } from "@/lib/negocio/permisos";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";

/** Fecha corta es-CO: «28 nov 2026» */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" })
    .format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso))
    .replace(".", "");
}

export function nombreVisible(n: string | null | undefined, respaldo = "Sin nombre"): string {
  return n?.trim() || respaldo;
}

/** Muestra el contenido solo si el rol tiene el permiso (la RLS protege de todas formas) */
export function SoloPara({ permiso, children }: { permiso: Accion; children: React.ReactNode }) {
  const { datos } = useNegocio();
  if (puede(datos?.yo.rol, permiso)) return <>{children}</>;
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-[17px] font-medium">Esta sección no es para tu rol</p>
      <p className="mt-2 text-[13.5px] text-muted">Si crees que deberías verla, pídeselo al dueño del negocio.</p>
      <Link href="/negocio" className="focus-ring mt-5 inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
        Ir al inicio
      </Link>
    </div>
  );
}
