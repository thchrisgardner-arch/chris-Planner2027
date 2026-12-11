"use client";

/**
 * Filtros en celular: un solo botón «Filtros» (con cuántos hay activos) que abre una hoja desde abajo con los
 * selectores, y debajo las píldoras de lo que está filtrado (se quitan con la X). En pantallas anchas cada
 * página sigue mostrando sus selectores en fila; este componente se oculta con la clase que le pase la página.
 */
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/utils/cn";

export interface FiltroActivo {
  /** Texto de la píldora, p. ej. «Gastos» o «Noviembre 2026» */
  label: string;
  quitar: () => void;
}

export function BotonFiltros({
  activos,
  resultados,
  children,
  className,
  conTexto = true,
}: {
  activos: FiltroActivo[];
  /** «24 movimientos»: va en el botón que cierra la hoja */
  resultados?: string;
  /** Los selectores, uno debajo del otro (usa CampoFiltro para el rótulo) */
  children: React.ReactNode;
  className?: string;
  /** false: solo el ícono (cuando la fila es angosta) */
  conTexto?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const n = activos.length;
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={n ? `Filtros, ${n} activos` : "Filtros"}
        className={cn(
          "focus-ring relative inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[14px] text-[14px] font-medium transition-colors",
          n ? "bg-fg text-on-fg" : "bg-elev text-fg hover:bg-line-strong/50",
          conTexto ? "px-4" : "w-11",
          className,
        )}
      >
        <SlidersHorizontal size={17} />
        {conTexto ? "Filtros" : null}
        {n ? (
          <span className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-[var(--char-yellow)] px-1 text-[11.5px] font-bold text-[#0a0a0a]", !conTexto && "absolute -right-1 -top-1")}>
            {n}
          </span>
        ) : null}
      </button>
      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title="Filtros"
        size="sm"
        footer={
          <div className="flex w-full gap-2">
            <button
              type="button"
              disabled={!n}
              onClick={() => activos.forEach((a) => a.quitar())}
              className="focus-ring inline-flex h-12 flex-1 cursor-pointer items-center justify-center rounded-full bg-card text-[14px] font-medium text-fg hover:bg-elev disabled:cursor-default disabled:opacity-40"
            >
              Limpiar
            </button>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="focus-ring inline-flex h-12 flex-[2] cursor-pointer items-center justify-center rounded-full bg-fg text-[14px] font-medium text-on-fg"
            >
              {resultados ? `Ver ${resultados}` : "Listo"}
            </button>
          </div>
        }
      >
        <div className="grid gap-4">{children}</div>
      </Modal>
    </>
  );
}

/** Rótulo + selector dentro de la hoja de filtros */
export function CampoFiltro({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 [&_select]:w-full">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      {children}
    </div>
  );
}

/** Píldoras de lo filtrado, con X para quitar cada una */
export function PildorasFiltro({ activos, className }: { activos: FiltroActivo[]; className?: string }) {
  if (!activos.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Filtros activos">
      {activos.map((a) => (
        <li key={a.label}>
          <button
            type="button"
            onClick={a.quitar}
            aria-label={`Quitar filtro ${a.label}`}
            className="focus-ring inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-elev pl-3 pr-2 text-[13px] font-medium text-fg hover:bg-line-strong/50"
          >
            {a.label}
            <X size={14} className="text-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
}
