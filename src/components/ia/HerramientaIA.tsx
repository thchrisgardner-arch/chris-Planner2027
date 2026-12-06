"use client";

/**
 * Herramienta guiada con IA (fase 5 de docs/finanzas/plan-herramientas.md): una tarjeta que abre un formulario
 * corto; al enviarlo, /api/centavo (modo «salario» o «idea») responde con Claude. Solo se envía lo que la
 * persona escribe en el formulario, nunca sus movimientos. Si la IA no está configurada, se dice con calma.
 */
import { useState } from "react";
import { ArrowUpRight, Copy, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Field";
import { AmountInput } from "@/components/ui/FormModal";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useAsistentes } from "@/lib/asistentes/estado";
import { rutaApi } from "@/lib/nativo/api";
import { parseCOP } from "@/utils/money";
import { cn } from "@/utils/cn";

export type ModoIA = "salario" | "idea";

export interface CampoIA {
  id: string;
  label: string;
  tipo: "texto" | "largo" | "monto";
  placeholder?: string;
  requerido?: boolean;
}

export function TarjetaHerramientaIA({
  modo,
  titulo,
  resumen,
  descripcion,
  campos,
  className,
}: {
  modo: ModoIA;
  titulo: string;
  /** Una línea en la tarjeta */
  resumen: string;
  /** Debajo del título de la ventana */
  descripcion: string;
  campos: CampoIA[];
  className?: string;
}) {
  const centavo = useAsistentes().estado.ajustes.centavo;
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={cn("focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[24px] bg-card p-4 text-left transition-colors hover:bg-elev sm:p-5", className)}
      >
        {centavo.activo ? <Asistente id="centavo" size={52} pose="orgulloso" colores={centavo.colores} accesorio={centavo.accesorio} decorativo animado={false} /> : null}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] font-bold">{titulo}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-black">
              <Sparkles size={11} /> IA
            </span>
          </span>
          <span className="mt-0.5 block text-[13px] text-muted">{resumen}</span>
        </span>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
          <ArrowUpRight size={18} />
        </span>
      </button>
      <Modal open={abierto} onClose={() => setAbierto(false)} title={titulo} description={descripcion} size="lg">
        {abierto ? <FormularioIA modo={modo} campos={campos} /> : null}
      </Modal>
    </>
  );
}

function FormularioIA({ modo, campos }: { modo: ModoIA; campos: CampoIA[] }) {
  const { toast } = useFeedback();
  const [valores, setValores] = useState<Record<string, string>>({});
  const [pensando, setPensando] = useState(false);
  const [respuesta, setRespuesta] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const faltan = campos.filter((c) => c.requerido && !(valores[c.id] ?? "").trim());

  const enviar = async () => {
    if (faltan.length || pensando) return;
    setPensando(true);
    setError(null);
    const datos: Record<string, string | number> = {};
    for (const c of campos) {
      const v = (valores[c.id] ?? "").trim();
      if (!v) continue;
      datos[c.label] = c.tipo === "monto" ? (parseCOP(v) ?? 0) : v;
    }
    try {
      const res = await fetch(rutaApi("/api/centavo"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo, datos }) });
      const j = (await res.json().catch(() => ({}))) as { frase?: string; error?: string };
      if (!res.ok || !j.frase) throw new Error(res.status === 503 ? "La IA no está disponible en esta versión todavía." : (j.error ?? "La IA no respondió."));
      setRespuesta(j.frase);
    } catch (e) {
      setError(e instanceof Error ? e.message : "La IA no respondió.");
    } finally {
      setPensando(false);
    }
  };

  if (respuesta)
    return (
      <div className="flex flex-col gap-4">
        <Respuesta texto={respuesta} />
        <p className="text-[12px] text-dim">Escrito con IA a partir de lo que contaste. Revísalo y ajústalo a tu caso.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setRespuesta(null)}>
            <RotateCcw size={16} /> Cambiar datos
          </Button>
          <Button
            onClick={() => {
              void navigator.clipboard?.writeText(respuesta).then(() => toast("Copiado."));
            }}
          >
            <Copy size={16} /> Copiar
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      {campos.map((c) => {
        const id = `ia-${modo}-${c.id}`;
        return (
          <div key={c.id}>
            <label htmlFor={id} className="text-[14px] font-bold">
              {c.label}
              {c.requerido ? null : <span className="font-normal text-muted"> (opcional)</span>}
            </label>
            <div className="mt-1.5">
              {c.tipo === "monto" ? (
                <div className="max-w-[260px]">
                  <AmountInput id={id} value={valores[c.id] ?? ""} onChange={(v) => setValores((x) => ({ ...x, [c.id]: v }))} />
                </div>
              ) : c.tipo === "largo" ? (
                <textarea
                  id={id}
                  rows={3}
                  maxLength={1200}
                  placeholder={c.placeholder}
                  value={valores[c.id] ?? ""}
                  onChange={(e) => setValores((x) => ({ ...x, [c.id]: e.target.value }))}
                  className="focus-ring w-full resize-y rounded-[16px] bg-bg-2 px-4 py-3 text-[15px] placeholder:text-dim"
                />
              ) : (
                <Input id={id} maxLength={200} placeholder={c.placeholder} value={valores[c.id] ?? ""} onChange={(e) => setValores((x) => ({ ...x, [c.id]: e.target.value }))} />
              )}
            </div>
          </div>
        );
      })}
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-[200px] flex-1 text-[12px] text-dim">Solo se envía lo que escribes aquí a Claude, de Anthropic. Tus movimientos no salen del dispositivo.</p>
        <Button type="submit" variant="primary" className="ml-auto" disabled={faltan.length > 0} loading={pensando}>
          <Sparkles size={16} /> {pensando ? "Pensando…" : "Pedir a Centavo"}
        </Button>
      </div>
    </form>
  );
}

/** Títulos de sección (líneas que terminan en «:») en negrita; el resto, tal cual */
function Respuesta({ texto }: { texto: string }) {
  const lineas = texto.replace(/\*\*/g, "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-1.5 rounded-[20px] bg-card p-4 text-[14px] leading-relaxed">
      {lineas.map((l, i) =>
        /:$/.test(l) && l.length <= 60 ? (
          <p key={i} className={cn("font-bold", i > 0 && "mt-3")}>
            {l.replace(/:$/, "")}
          </p>
        ) : (
          <p key={i} className={l.startsWith("•") ? "pl-1" : undefined}>
            {l}
          </p>
        ),
      )}
    </div>
  );
}
