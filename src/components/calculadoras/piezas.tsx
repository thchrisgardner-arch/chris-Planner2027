"use client";

/**
 * Piezas de las calculadoras de la Caja de herramientas. INDEPENDIENTES del espacio Negocio:
 * solo usan @/components/ui, @/components/asistentes, @/utils y @/lib/calculadoras, para poder
 * llevarlas a la página web (pokupokuweb) sin login. Una regla de ESLint lo vigila.
 * El acento sale de las variables de color del espacio donde se muestren.
 */
import { useId, useState } from "react";
import { Info } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import type { AsistenteId } from "@/lib/asistentes/tipos";
import { ErrorCalculo } from "@/lib/calculadoras/comun";
import { cn } from "@/utils/cn";

export const AVISO_CONTADOR = "Es una guía para decidir. Confírmalo con tu contador.";

/* ───────── Formato es-CO ───────── */

/** «$1.750.905» (con signo «−» si es negativo) */
export function fmtPesos(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? "−" : ""}$${Math.abs(r).toLocaleString("es-CO")}`;
}

/** «33,3 %» */
export function fmtPct(n: number, decimales = 1): string {
  return `${n.toLocaleString("es-CO", { maximumFractionDigits: decimales })} %`;
}

export function fmtNumero(n: number, decimales = 0): string {
  return n.toLocaleString("es-CO", { maximumFractionDigits: decimales });
}

/** Lo que escribe la persona («1.250.000», «8,5») → número; vacío → NaN */
export function leerNumero(texto: string): number {
  const limpio = texto.replace(/\$|\s/g, "").replace(/\./g, "").replace(",", ".");
  return limpio === "" || limpio === "-" ? Number.NaN : Number(limpio);
}

/* ───────── Ejecutar un cálculo sin romper la pantalla ───────── */

/**
 * Corre el cálculo en cada render (son cuentas de microsegundos) y convierte un ErrorCalculo en un
 * mensaje para la persona. `deps` documenta de qué depende; no hace falta memorizar.
 */
export function useCalculo<T>(fn: () => T, deps: unknown[]): { resultado: T | null; error: string | null } {
  void deps;
  try {
    return { resultado: fn(), error: null };
  } catch (e) {
    if (e instanceof ErrorCalculo) return { resultado: null, error: e.message };
    throw e;
  }
}

/* ───────── Marco ───────── */

export function MarcoCalculadora({
  personaje,
  titulo,
  explicacion,
  children,
  resultado,
  avisos,
  acciones,
  pie,
}: {
  personaje: AsistenteId;
  titulo: string;
  explicacion: string;
  children: React.ReactNode;
  resultado: React.ReactNode;
  /** Avisos extra además del de «confírmalo con tu contador» */
  avisos?: React.ReactNode;
  /** «Guardar en mi negocio» y similares */
  acciones?: React.ReactNode;
  /** Fuente de los valores legales, fecha… */
  pie?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <section className="card animate-in flex flex-col gap-5 p-5 sm:p-6 xl:col-span-7" aria-label={`Datos de ${titulo}`}>
        <div className="flex items-start gap-4">
          <Asistente id={personaje} size={64} decorativo animado={false} crecimiento="inicial" pose="feliz" />
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold leading-tight">{titulo}</h2>
            <p className="mt-1 text-[14px] text-muted">{explicacion}</p>
          </div>
        </div>
        <div className="flex flex-col gap-4">{children}</div>
      </section>
      <div className="flex flex-col gap-3 xl:col-span-5">
        <section className="card animate-in flex flex-col gap-4 p-5 sm:p-6" aria-live="polite" aria-label="Resultado">
          {resultado}
          {acciones ? <div className="flex flex-wrap gap-2">{acciones}</div> : null}
        </section>
        <section className="flex gap-3 rounded-[20px] bg-bg-2 p-4 text-[13px]" aria-label="Aviso">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
          <div className="flex flex-col gap-1.5">
            <p className="font-medium">{AVISO_CONTADOR}</p>
            {avisos}
            {pie ? <div className="text-muted">{pie}</div> : null}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ───────── Resultado ───────── */

/** Cifra grande, en negrita (regla de la app: títulos y cifras grandes siempre en bold) */
export function Cifra({ etiqueta, valor, ayuda, tono }: { etiqueta: string; valor: string; ayuda?: string; tono?: "alerta" }) {
  return (
    <div>
      <p className="text-[13px] text-muted">{etiqueta}</p>
      <p className="figure mt-1 text-[36px] font-bold leading-none sm:text-[40px]" style={tono === "alerta" ? { color: "var(--color-danger)" } : undefined}>
        {valor}
      </p>
      {ayuda ? <p className="mt-2 text-[13.5px]">{ayuda}</p> : null}
    </div>
  );
}

export function Detalle({ filas }: { filas: { etiqueta: string; valor: string; fuerte?: boolean }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-line">
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <dt className={cn("min-w-0 text-[13.5px]", f.fuerte ? "font-bold" : "text-muted")}>{f.etiqueta}</dt>
          <dd className={cn("num shrink-0 text-[14.5px]", f.fuerte ? "font-bold" : "font-medium")}>{f.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ErrorEntrada({ mensaje }: { mensaje: string }) {
  return (
    <p className="rounded-[16px] bg-bg-2 p-4 text-[14px]" role="alert">
      {mensaje}
    </p>
  );
}

/* ───────── Campos ───────── */

function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-muted">
        {etiqueta}
      </label>
      {children(id)}
      {ayuda ? <p className="text-[12px] text-dim">{ayuda}</p> : null}
    </div>
  );
}

const claseInput = "focus-ring h-11 w-full rounded-[14px] bg-bg-2 px-4 text-[15px] text-fg placeholder:text-dim";

/** Pesos con separador de miles mientras se escribe */
export function CampoPesos({ etiqueta, ayuda, valor, onCambio, placeholder }: { etiqueta: string; ayuda?: string; valor: number; onCambio: (v: number) => void; placeholder?: string }) {
  const [texto, setTexto] = useState(Number.isFinite(valor) ? valor.toLocaleString("es-CO") : "");
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda}>
      {(id) => (
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-muted">$</span>
          <input
            id={id}
            inputMode="numeric"
            className={cn(claseInput, "num pl-8")}
            value={texto}
            placeholder={placeholder}
            onChange={(e) => {
              const digitos = e.target.value.replace(/\D/g, "");
              setTexto(digitos ? Number(digitos).toLocaleString("es-CO") : "");
              onCambio(digitos ? Number(digitos) : Number.NaN);
            }}
          />
        </div>
      )}
    </Campo>
  );
}

/** Número con decimales (coma) y unidad al final («%», «días», «horas») */
export function CampoNumero({ etiqueta, ayuda, valor, onCambio, unidad, decimales = true }: { etiqueta: string; ayuda?: string; valor: number; onCambio: (v: number) => void; unidad?: string; decimales?: boolean }) {
  const [texto, setTexto] = useState(Number.isFinite(valor) ? String(valor).replace(".", ",") : "");
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            inputMode={decimales ? "decimal" : "numeric"}
            className={cn(claseInput, "num", unidad && "pr-16")}
            value={texto}
            onChange={(e) => {
              const t = decimales ? e.target.value.replace(/[^\d,]/g, "") : e.target.value.replace(/\D/g, "");
              setTexto(t);
              onCambio(leerNumero(t));
            }}
          />
          {unidad ? <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-muted">{unidad}</span> : null}
        </div>
      )}
    </Campo>
  );
}

export function CampoFecha({ etiqueta, ayuda, valor, onCambio }: { etiqueta: string; ayuda?: string; valor: string; onCambio: (v: string) => void }) {
  return <Campo etiqueta={etiqueta} ayuda={ayuda}>{(id) => <input id={id} type="date" className={claseInput} value={valor} onChange={(e) => onCambio(e.target.value)} />}</Campo>;
}

/** Opciones en píldoras (una sola) */
export function Opciones<T extends string>({ etiqueta, valor, onCambio, opciones }: { etiqueta: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; nombre: string }[] }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] text-muted">{etiqueta}</legend>
      <div className="flex flex-wrap gap-1.5" role="radiogroup">
        {opciones.map((o) => {
          const activo = o.valor === valor;
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => onCambio(o.valor)}
              className={cn("focus-ring min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-left text-[13.5px] transition-colors", activo ? "bg-fg font-medium text-on-fg" : "bg-elev text-fg hover:bg-line-strong")}
            >
              {o.nombre}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CampoSelect<T extends string>({ etiqueta, valor, onCambio, opciones }: { etiqueta: string; valor: T; onCambio: (v: T) => void; opciones: { valor: T; nombre: string }[] }) {
  return (
    <Campo etiqueta={etiqueta}>
      {(id) => (
        <select id={id} className={cn(claseInput, "cursor-pointer")} value={valor} onChange={(e) => onCambio(e.target.value as T)}>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.nombre}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

/** Interruptor con texto (sin depender de otro componente) */
export function CampoSiNo({ etiqueta, ayuda, valor, onCambio }: { etiqueta: string; ayuda?: string; valor: boolean; onCambio: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={valor} onChange={(e) => onCambio(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-[var(--color-fg)]" />
      <span className="text-[14px]">
        {etiqueta}
        {ayuda ? <span className="block text-[12.5px] text-muted">{ayuda}</span> : null}
      </span>
    </label>
  );
}

export const claseBotonAccion =
  "focus-ring inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[14px] font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40";
/** Botón principal: el acento del espacio con texto tinta */
export const estiloBotonAccion: React.CSSProperties = { background: "var(--color-brand)", color: "var(--char-ink, #0a0a0a)" };
