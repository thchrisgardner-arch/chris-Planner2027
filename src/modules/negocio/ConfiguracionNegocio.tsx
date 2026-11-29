"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { puede } from "@/lib/negocio/permisos";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { TIPO_NEGOCIO, type TipoNegocio } from "@/lib/negocio/tipos";
import { SoloPara, fechaCorta } from "./comun";
import { QrCobro } from "./cobros/QrCobro";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";

export function ConfiguracionNegocio() {
  return (
    <SoloPara permiso="ver_configuracion">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  const n = datos?.negocio;
  const [nombre, setNombre] = useState(n?.nombre ?? "");
  const [tipo, setTipo] = useState<TipoNegocio>(n?.tipo ?? "otro");
  const [llave, setLlave] = useState(n?.llave_breb ?? "");
  const [guardando, setGuardando] = useState(false);
  if (!datos || !n) return null;
  const rol = datos.yo.rol;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return toast("El negocio necesita un nombre.", "error");
    setGuardando(true);
    try {
      await adaptador.actualizarNegocio(n.id, { nombre: nombre.trim(), tipo, llave_breb: llave.trim() || null });
      await recargar();
      toast("Cambios guardados.");
    } catch (err) {
      toast(mensajeDeError(err), "error");
    } finally {
      setGuardando(false);
    }
  };

  const ocultarSueldo = async (v: boolean) => {
    try {
      await adaptador.actualizarNegocio(n.id, { ocultar_sueldo_admins: v });
      await recargar();
      toast(v ? "Tu sueldo queda oculto para los administradores." : "Los administradores ya pueden ver tu sueldo.");
    } catch (err) {
      toast(mensajeDeError(err), "error");
    }
  };

  const borrar = async () => {
    const ok = await confirm({
      title: `¿Borrar ${n.nombre}?`,
      description: "Se borran para siempre sus clientes, cobros, movimientos, proyectos y el acceso de todo el equipo. No se puede deshacer. Tus datos personales no se tocan.",
      confirmLabel: "Borrar el negocio",
      destructive: true,
    });
    if (!ok) return;
    try {
      await adaptador.borrarNegocio(n.id);
      await recargar();
      toast("Negocio borrado.");
      router.replace("/negocio");
    } catch (err) {
      toast(mensajeDeError(err), "error");
    }
  };

  return (
    <>
      <PageHeader title="Mi negocio" subtitle="Datos del negocio y opciones del dueño." />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <form onSubmit={guardar} className="card animate-in flex flex-col gap-5 p-5 sm:p-6 xl:col-span-7">
          <h2 className="text-[16px] font-bold">Datos</h2>
          <Field label="Nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />}</Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">Tipo de negocio</span>
            <ChoiceGroup value={tipo} onChange={setTipo} options={TIPO_NEGOCIO.map((t) => ({ value: t.id, label: t.nombre }))} />
          </div>
          <Field label="Llave Bre-B" hint="Va en los mensajes de cobro. Poku Poku no mueve dinero: solo la muestra.">
            {(id) => <Input id={id} value={llave} onChange={(e) => setLlave(e.target.value)} maxLength={120} placeholder="Ej.: @minegocio o tu número" />}
          </Field>
          <QrCobro />
          <p className="text-[13px] text-muted">
            Moneda base: <span className="font-medium text-fg">{n.moneda_base}</span>
          </p>
          <button type="submit" disabled={guardando} className={`${claseBotonCobalto} self-start`} style={estiloBotonCobalto}>
            {guardando ? "Guardando…" : "Guardar cambios"}
          </button>
        </form>

        <div className="flex flex-col gap-3 xl:col-span-5">
          {puede(rol, "ocultar_sueldo") ? (
            <section className="card animate-in p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-bold">Ocultar mi sueldo a los administradores</h2>
                  <p className="mt-1 text-[13.5px] text-muted">Los gastos «Sueldo del dueño» solo los ven tú y tu contador. Viene encendido.</p>
                </div>
                <Switch checked={n.ocultar_sueldo_admins} onChange={ocultarSueldo} label="Ocultar mi sueldo a los administradores" />
              </div>
            </section>
          ) : null}

          <section className="card animate-in p-5 sm:p-6">
            <h2 className="text-[16px] font-bold">Datos de tus clientes</h2>
            <p className="mt-1 text-[13.5px] text-muted">
              El dueño del negocio es el responsable de los datos de sus clientes y Poku Poku es el encargado. Aceptado el {fechaCorta(n.tratamiento_aceptado_en)} (versión {n.tratamiento_version}).
            </p>
          </section>

          {puede(rol, "borrar_negocio") ? (
            <section className="card animate-in p-5 sm:p-6">
              <h2 className="text-[16px] font-bold">Borrar el negocio</h2>
              <p className="mt-1 text-[13.5px] text-muted">Borra todo lo del negocio para todo el equipo. No se puede deshacer.</p>
              <Button variant="danger" className="mt-4" onClick={borrar}>
                Borrar el negocio
              </Button>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
