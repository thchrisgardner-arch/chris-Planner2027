"use client";

/** «Cómo te pagan»: llave Bre-B, Nequi, Daviplata y tus links de Mercado Pago, Wompi o Bold. */
import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { TIPOS_MEDIO_COBRO, infoMedio, validarMedio } from "@/lib/negocio/cobrar";
import type { MedioCobro, TipoMedioCobro } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";

export function ComoTePagan({ className }: { className?: string }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const [editar, setEditar] = useState<MedioCobro | true | null>(null);
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const medios = datos?.cobrar?.medios ?? [];
  if (!datos?.cobrar) return null;

  return (
    <section className={cn("card animate-in flex flex-col gap-4 p-5 sm:p-6", className)} aria-labelledby="como-te-pagan">
      <div>
        <h2 id="como-te-pagan" className="text-[16px] font-bold">
          Cómo te pagan
        </h2>
        <p className="mt-1 text-[13.5px] text-muted">Aparecen en tus links de cobro. La plata va directo a ti: Poku Poku solo muestra estos datos.</p>
      </div>
      {medios.length ? (
        <ul className="flex flex-col gap-2">
          {medios.map((m) => {
            const info = infoMedio(m.tipo);
            return (
              <li key={m.id} className={cn("flex items-center gap-3 rounded-[18px] bg-bg-2 p-3", !m.activo && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] text-muted">
                    {info.nombre}
                    {m.etiqueta ? ` · ${m.etiqueta}` : ""}
                    {!m.activo ? " · oculto" : ""}
                  </p>
                  <p className="num break-all text-[14.5px] font-medium">
                    {info.esLink ? (
                      <a href={m.valor} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                        {m.valor} <ExternalLink size={12} aria-hidden />
                      </a>
                    ) : (
                      m.valor
                    )}
                  </p>
                </div>
                {edita ? (
                  <>
                    <Button size="icon-sm" variant="ghost" aria-label={`Editar ${info.nombre}`} onClick={() => setEditar(m)}>
                      <Pencil size={15} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Quitar ${info.nombre}`}
                      onClick={async () => {
                        if (!(await confirm({ title: `¿Quitar ${info.nombre}?`, description: "Deja de aparecer en tus links de cobro.", confirmLabel: "Quitar", destructive: true }))) return;
                        try {
                          await adaptador.borrarMedioCobro(m.id);
                          await recargar();
                        } catch (e) {
                          toast(mensajeDeError(e), "error");
                        }
                      }}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[16px] bg-bg-2 p-4 text-[14px]">
          Todavía no has puesto cómo te pagan.{datos.negocio.llave_breb ? ` Por ahora tus links muestran tu llave Bre-B (${datos.negocio.llave_breb}).` : ""}
        </p>
      )}
      {edita ? (
        <Button variant="secondary" className="self-start" onClick={() => setEditar(true)}>
          <Plus size={16} /> Agregar medio de pago
        </Button>
      ) : null}
      {editar ? (
        <ModalMedio
          medio={editar === true ? null : editar}
          onClose={() => setEditar(null)}
          onGuardar={async (d) => {
            await adaptador.guardarMedioCobro(datos.negocio.id, editar === true ? null : editar.id, d);
            await recargar();
            setEditar(null);
            toast("Listo: así te pueden pagar.");
          }}
        />
      ) : null}
    </section>
  );
}

function ModalMedio({ medio, onClose, onGuardar }: { medio: MedioCobro | null; onClose: () => void; onGuardar: (d: { tipo: TipoMedioCobro; valor: string; etiqueta: string | null; activo: boolean }) => Promise<void> }) {
  const [tipo, setTipo] = useState<TipoMedioCobro>(medio?.tipo ?? "breb");
  const [valor, setValor] = useState(medio?.valor ?? "");
  const [etiqueta, setEtiqueta] = useState(medio?.etiqueta ?? "");
  const [activo, setActivo] = useState(medio?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const info = infoMedio(tipo);
  return (
    <Modal
      open
      onClose={onClose}
      title={medio ? `Editar ${infoMedio(medio.tipo).nombre}` : "Agregar medio de pago"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button
            type="button"
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
            onClick={async () => {
              const v = validarMedio(tipo, valor);
              if (!v.ok) return setError(v.error);
              try {
                await onGuardar({ tipo, valor: v.valor, etiqueta: etiqueta.trim() || null, activo });
              } catch (e) {
                setError(mensajeDeError(e));
              }
            }}
          >
            Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!medio ? (
          <Field label="Medio">
            {(id) => (
              <select id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoMedioCobro)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                {TIPOS_MEDIO_COBRO.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        <Field label={info.esLink ? "Tu link de pago" : tipo === "breb" ? "Tu llave" : tipo === "otro" ? "Datos para pagarte" : "Número de celular"} hint={info.ayuda}>
          {(id) => <Input id={id} value={valor} onChange={(e) => setValor(e.target.value)} placeholder={info.placeholder} autoFocus inputMode={tipo === "nequi" || tipo === "daviplata" ? "tel" : undefined} />}
        </Field>
        <Field label="Nombre que ve el cliente (opcional)">{(id) => <Input id={id} value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} maxLength={60} placeholder="Ej.: Tarjeta o PSE" />}</Field>
        <div className="flex items-center gap-3">
          <Switch checked={activo} onChange={setActivo} label="Mostrar en los links de cobro" />
          <span className="text-[14px]">Mostrar en los links de cobro</span>
        </div>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
