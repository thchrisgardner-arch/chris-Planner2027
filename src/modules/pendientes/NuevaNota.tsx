"use client";

/**
 * «Nueva nota pendiente»: texto, 4 colores, etiqueta (opcional) y «Pegar nota».
 * Se abre desde cualquier parte con `abrirNuevaNota()`: la tecla N, el botón + y la pantalla Pendientes.
 * Enter pega la nota; Shift+Enter baja de línea, y cada línea extra queda como ítem de una mini lista.
 */
import "@/components/asistentes/asistentes.css";
import "./pendientes.css";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { almacenPendientes, COLORES_NOTA, etiquetas, type ColorNota } from "@/lib/pendientes/pendientes";
import { usePendientes } from "./usePendientes";
import { cn } from "@/utils/cn";

import { cerrarNuevaNota as cerrar, etiquetaDeNuevaNota, notaAbierta, suscribirNuevaNota as suscribir } from "./abrirNota";
export { abrirNuevaNota } from "./abrirNota";

/** Selector de los 4 colores (radio) */
export function SelectorColor({ valor, onCambio, className }: { valor: ColorNota; onCambio: (c: ColorNota) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Color de la nota" className={cn("flex items-center gap-2", className)}>
      {COLORES_NOTA.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={valor === c.id}
          aria-label={c.nombre}
          title={c.nombre}
          onClick={() => onCambio(c.id)}
          className={cn("nota muestra-nota focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full", valor === c.id && "ring-2 ring-fg ring-offset-2 ring-offset-bg")}
          data-color={c.id}
        >
          {valor === c.id ? <Check size={16} strokeWidth={2.6} /> : null}
        </button>
      ))}
    </div>
  );
}

function Formulario({ onListo }: { onListo: () => void }) {
  const { nueva } = usePendientes();
  const { toast } = useFeedback();
  const sugeridas = etiquetas(almacenPendientes.useValor().notas);
  const [texto, setTexto] = useState("");
  const [color, setColor] = useState<ColorNota>("verde-suave");
  const [etiqueta, setEtiqueta] = useState(etiquetaDeNuevaNota() ?? "");
  const [error, setError] = useState<string | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const listaId = useId();
  useEffect(() => campo.current?.focus(), []);

  const pegar = () => {
    const [primera, ...resto] = texto.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim());
    if (!primera) {
      setError("Escribe qué tienes pendiente.");
      campo.current?.focus();
      return;
    }
    nueva({ texto: primera, color, etiqueta: etiqueta.trim() || undefined, checklist: resto.filter(Boolean) });
    toast("Nota pegada.");
    onListo();
  };

  return (
    <form
      id="nueva-nota"
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        pegar();
      }}
    >
      <div>
        <label htmlFor={`${listaId}-t`} className="sr-only">
          Texto de la nota
        </label>
        <textarea
          id={`${listaId}-t`}
          ref={campo}
          value={texto}
          rows={3}
          placeholder="¿Qué tienes pendiente? Ej. Llamar al técnico de la nevera"
          aria-invalid={!!error || undefined}
          onChange={(e) => {
            setTexto(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              pegar();
            }
          }}
          className="nota block w-full resize-none rounded-[18px] px-4 py-3 text-[16px] font-semibold leading-snug outline-none placeholder:font-normal placeholder:text-[color:var(--nota-sub)] focus-visible:ring-2 focus-visible:ring-fg"
          data-color={color}
        />
        <p className={cn("mt-1.5 text-[12.5px]", error ? "text-danger" : "text-muted")} role={error ? "alert" : undefined}>
          {error ?? "Enter para pegar. Shift + Enter agrega una línea (queda como mini lista)."}
        </p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[13px] text-muted">Color</p>
          <SelectorColor valor={color} onCambio={setColor} />
        </div>
        <label className="min-w-[160px] flex-1">
          <span className="mb-2 block text-[13px] text-muted">Etiqueta (opcional)</span>
          <input
            value={etiqueta}
            list={`${listaId}-e`}
            maxLength={24}
            onChange={(e) => setEtiqueta(e.target.value)}
            placeholder="Casa, Compras, Moto…"
            className="focus-ring h-11 w-full rounded-full border border-line-strong bg-bg px-4 text-[14px]"
          />
          <datalist id={`${listaId}-e`}>
            {sugeridas.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
      </div>
    </form>
  );
}

export function NuevaNotaGlobal() {
  const open = useSyncExternalStore(suscribir, notaAbierta, () => false);
  const [vez, setVez] = useState(0);
  // Cada apertura empieza en blanco
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicia el formulario al abrir
    if (open) setVez((v) => v + 1);
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={cerrar}
      title="Nueva nota pendiente"
      description="Algo por hacer, sin fecha ni proyecto."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={cerrar}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="nueva-nota">
            Pegar nota
          </Button>
        </>
      }
    >
      {open ? <Formulario key={vez} onListo={cerrar} /> : null}
    </Modal>
  );
}
