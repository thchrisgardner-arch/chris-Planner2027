"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Scale } from "lucide-react";
import Link from "@/components/Enlace";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { puede } from "@/lib/negocio/permisos";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { MODULOS, modulosAlCambiarTipo } from "@/lib/negocio/modulos";
import { TIPO_NEGOCIO, type Modulo, type TipoNegocio, type TipoVenta } from "@/lib/negocio/tipos";
import { SoloPara, fechaCorta } from "./comun";
import { QrCobro } from "./cobros/QrCobro";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";
import { QueVendes } from "./QueVendes";
import { ComoTePagan } from "./cobrar/ComoTePagan";

export function ConfiguracionNegocio() {
  const { datos } = useNegocio();
  // La clave reinicia el formulario al cambiar de negocio (si no, quedaba el nombre del anterior)
  return (
    <SoloPara permiso="ver_configuracion">
      <Contenido key={datos?.negocio.id} />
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
  const [adminPlataforma, setAdminPlataforma] = useState(false);
  useEffect(() => {
    let vivo = true;
    adaptador.soyAdminPlataforma().then((v) => vivo && setAdminPlataforma(v), () => undefined);
    return () => {
      vivo = false;
    };
  }, [adaptador, datos?.yo.rol]);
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

  const cambiarTipoVenta = async (t: TipoVenta) => {
    if (t === n.tipo_venta) return;
    try {
      await adaptador.actualizarNegocio(n.id, { tipo_venta: t, modulos_activos: modulosAlCambiarTipo(n.modulos_activos, n.tipo_venta, t) });
      await recargar();
      toast("Listo. Ajustamos los módulos a lo que vendes.");
    } catch (err) {
      toast(mensajeDeError(err), "error");
    }
  };

  const cambiarModulo = async (m: Modulo, v: boolean) => {
    try {
      await adaptador.actualizarNegocio(n.id, { modulos_activos: { ...n.modulos_activos, [m]: v } });
      await recargar();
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
        <div className="flex flex-col gap-3 xl:col-span-7">
        <form onSubmit={guardar} className="card animate-in flex flex-col gap-5 p-5 sm:p-6">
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

        <section className="card animate-in flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="modulos">
          <div>
            <h2 id="modulos" className="text-[16px] font-bold">Lo que vendes y módulos</h2>
            <p className="mt-1 text-[13.5px] text-muted">Enciende solo lo que usas. Apagar un módulo lo esconde, pero no borra nada: si lo vuelves a encender, todo sigue ahí.</p>
          </div>
          <QueVendes valor={n.tipo_venta} onCambio={cambiarTipoVenta} disabled={!puede(rol, "editar_negocio")} />
          <ul className="flex flex-col divide-y divide-line">
            {MODULOS.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium">{m.nombre}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{m.ayuda}</p>
                </div>
                <Switch checked={n.modulos_activos[m.id]} onChange={(v) => cambiarModulo(m.id, v)} label={m.nombre} disabled={!puede(rol, "editar_negocio")} />
              </li>
            ))}
          </ul>
          <p className="text-[12.5px] text-muted">Inicio, Clientes, Cobros, Caja, Impuestos, Equipo y Mi negocio siempre están encendidos.</p>
        </section>
        </div>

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

          <ComoTePagan />

          {adminPlataforma ? (
            <Link href="/negocio/admin/parametros" className="card animate-in focus-ring flex items-center gap-4 p-5 transition-colors hover:bg-elev sm:p-6">
              <Scale size={22} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-bold">Parámetros legales</span>
                <span className="mt-0.5 block text-[13.5px] text-muted">Salario mínimo, UVT, recargos y usura, con su fuente. Solo para el equipo de Poku Poku.</span>
              </span>
              <ChevronRight size={18} aria-hidden />
            </Link>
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
