"use client";

import { createContext, useContext } from "react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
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

/**
 * Accesos rápidos del Panel: «/negocio/fiado?nuevo=1» abre el formulario al llegar. Lee el parámetro
 * una vez y lo quita de la URL (para que no se vuelva a abrir al recargar).
 */
export function abrirPorUrl(param: string): boolean {
  if (typeof window === "undefined") return false;
  const u = new URL(window.location.href);
  if (u.searchParams.get(param) !== "1") return false;
  u.searchParams.delete(param);
  window.history.replaceState(null, "", u.pathname + u.search);
  return true;
}

/** Dentro de «Me deben», Cobros y Fiado se muestran sin su título (la página ya lo tiene) */
export const EmbebidoCtx = createContext(false);

/** Título de una pantalla; embebida, solo deja sus botones */
export function EncabezadoSeccion({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  const embebido = useContext(EmbebidoCtx);
  if (embebido) return children ? <div className="mb-3 flex flex-wrap justify-end gap-2">{children}</div> : null;
  return (
    <PageHeader title={title} subtitle={subtitle}>
      {children}
    </PageHeader>
  );
}
