"use client";

/**
 * D5 · Colaboradores por local: dónde vende cada persona. Sin asignaciones vende en todas las cajas;
 * con asignaciones solo abre, vende y cierra en las suyas (lo hace cumplir el servidor, 1012).
 */
import { useState } from "react";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { cajaPermitida, localesConCajas, textoAsignaciones } from "@/lib/negocio/ventas";
import type { Miembro, NuevaAsignacion } from "@/lib/negocio/tipos";
import { nombreVisible } from "../comun";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";

/** «Vende en: Local principal» y el botón para cambiarlo (solo dueño y admin, con Caja del día encendida) */
export function DondeVende({ miembro }: { miembro: Miembro }) {
  const { datos } = useNegocio();
  const [abierto, setAbierto] = useState(false);
  const v = datos?.ventas;
  // Solo con «Varios locales»: un negocio de un solo punto no asigna cajas
  if (!datos || !v || !datos.negocio.modulos_activos.caja_dia || !datos.negocio.modulos_activos.varios_locales) return null;
  const varias = v.cajas.filter((c) => c.activa).length > 1;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
      <Store size={15} aria-hidden className="shrink-0 text-muted" />
      <span>
        <span className="text-muted">Vende en:</span> {textoAsignaciones(v.asignaciones, miembro.id, v.locales, v.cajas)}
      </span>
      {varias ? (
        <button type="button" onClick={() => setAbierto(true)} className="focus-ring cursor-pointer rounded-full text-[12.5px] font-medium underline-offset-4 hover:underline">
          Cambiar
        </button>
      ) : null}
      {abierto ? <ModalAsignaciones miembro={miembro} onClose={() => setAbierto(false)} /> : null}
    </div>
  );
}

function ModalAsignaciones({ miembro, onClose }: { miembro: Miembro; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const v = datos!.ventas!;
  const grupos = localesConCajas(v.locales, v.cajas).filter((g) => g.local.activo && g.cajas.some((c) => c.activa));
  const suyas = v.asignaciones.filter((a) => a.miembro_id === miembro.id);
  const [modo, setModo] = useState<"todas" | "algunas">(suyas.length ? "algunas" : "todas");
  const [marcadas, setMarcadas] = useState<Set<string>>(
    () => new Set(suyas.length ? v.cajas.filter((c) => cajaPermitida(suyas, miembro.id, c)).map((c) => c.id) : []),
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const nombre = nombreVisible(miembro.nombre_visible);

  const alternar = (ids: string[], valor: boolean) => {
    const s = new Set(marcadas);
    for (const id of ids) {
      if (valor) s.add(id);
      else s.delete(id);
    }
    setMarcadas(s);
  };

  const guardar = async () => {
    if (!datos) return;
    let lista: NuevaAsignacion[] = [];
    if (modo === "algunas") {
      for (const g of grupos) {
        const activas = g.cajas.filter((c) => c.activa);
        const elegidas = activas.filter((c) => marcadas.has(c.id));
        // Si marcó todas las cajas del local, se guarda el local entero (así también le sirven las cajas nuevas)
        if (elegidas.length && elegidas.length === activas.length) lista.push({ local_id: g.local.id, caja_id: null });
        else lista = lista.concat(elegidas.map((c) => ({ local_id: g.local.id, caja_id: c.id })));
      }
      if (!lista.length) return setError(`Marca al menos una caja, o elige «En todas las cajas».`);
    }
    setGuardando(true);
    try {
      await adaptador.guardarAsignaciones(datos.negocio.id, miembro.id, lista);
      await recargar();
      toast(`Listo: ${nombre} ya sabe dónde vende.`);
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`¿Dónde vende ${nombre}?`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
            Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ChoiceGroup<"todas" | "algunas">
          value={modo}
          onChange={(m) => {
            setModo(m);
            setError(null);
          }}
          options={[
            { value: "todas", label: "En todas las cajas" },
            { value: "algunas", label: "Solo en algunas" },
          ]}
        />
        {modo === "todas" ? (
          <p className="text-[13.5px] text-muted">Puede abrir, vender y cerrar en cualquier caja del negocio.</p>
        ) : (
          <>
            <p className="text-[13.5px] text-muted">Solo verá estas cajas al vender. Si marcas todo un local, también le sirven las cajas que crees después ahí.</p>
            {grupos.map((g) => {
              const activas = g.cajas.filter((c) => c.activa);
              const todas = activas.every((c) => marcadas.has(c.id));
              return (
                <fieldset key={g.local.id} className="rounded-[16px] bg-elev p-4">
                  <legend className="sr-only">{g.local.nombre}</legend>
                  <label className="flex cursor-pointer items-center gap-3 text-[14.5px] font-bold">
                    <input type="checkbox" checked={todas} onChange={(e) => alternar(activas.map((c) => c.id), e.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-fg)]" />
                    {g.local.nombre}
                  </label>
                  {activas.length > 1 ? (
                    <div className="mt-2 flex flex-col gap-2 pl-8">
                      {activas.map((c) => (
                        <label key={c.id} className="flex cursor-pointer items-center gap-3 text-[14px]">
                          <input type="checkbox" checked={marcadas.has(c.id)} onChange={(e) => alternar([c.id], e.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-fg)]" />
                          {c.nombre}
                        </label>
                      ))}
                    </div>
                  ) : null}
                </fieldset>
              );
            })}
          </>
        )}
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
