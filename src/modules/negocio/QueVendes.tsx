"use client";

/** «¿Qué vendes?»: Productos, Servicios o Las dos. Se usa al crear el negocio y en Configuración. */
import { Check, Package, Briefcase, Layers } from "lucide-react";
import { TIPOS_VENTA } from "@/lib/negocio/modulos";
import type { TipoVenta } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";

const ICONO: Record<TipoVenta, typeof Package> = { productos: Package, servicios: Briefcase, ambos: Layers };

export function QueVendes({ valor, onCambio, disabled = false }: { valor: TipoVenta; onCambio: (t: TipoVenta) => void; disabled?: boolean }) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1.5 text-[13px] text-muted">¿Qué vendes?</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {TIPOS_VENTA.map((t) => {
          const activo = valor === t.id;
          const Icono = ICONO[t.id];
          return (
            <label
              key={t.id}
              className={cn(
                "focus-within:ring-2 relative flex cursor-pointer flex-col gap-1 rounded-[20px] p-4 transition-colors",
                activo ? "" : "bg-bg-2 hover:bg-elev",
                disabled && "cursor-not-allowed opacity-60",
              )}
              style={activo ? { background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" } : undefined}
            >
              <input type="radio" name="que-vendes" value={t.id} checked={activo} onChange={() => onCambio(t.id)} className="sr-only" />
              <span className="flex items-center gap-2">
                <Icono size={18} aria-hidden />
                <span className="text-[15px] font-bold">{t.nombre}</span>
                {activo ? <Check size={16} className="ml-auto" aria-hidden /> : null}
              </span>
              <span className={cn("text-[12.5px] leading-snug", activo ? "" : "text-muted")}>{t.ayuda}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
