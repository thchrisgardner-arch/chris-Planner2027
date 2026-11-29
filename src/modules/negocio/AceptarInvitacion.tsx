"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Field, Input } from "@/components/ui/Field";
import { alAceptarInvitacion, guardarEspacio, tieneDatosPersonales } from "@/lib/espacio";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { ROL_DESCRIPCION, ROL_NOMBRE, type VistaInvitacion } from "@/lib/negocio/tipos";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";

const MOTIVO: Record<NonNullable<VistaInvitacion["motivo"]>, string> = {
  revocada: "Esta invitación fue cancelada. Pídele una nueva a quien te invitó.",
  usada: "Esta invitación ya se usó. Pídele una nueva a quien te invitó.",
  vencida: "Esta invitación venció. Pídele una nueva a quien te invitó.",
};

/** Aceptar la invitación de un negocio (por enlace o WhatsApp). Exige iniciar sesión. */
export function AceptarInvitacion() {
  const { estado, adaptador, recargar, elegirNegocio, modo } = useNegocio();
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [vista, setVista] = useState<VistaInvitacion | null | undefined>(undefined);
  const [nombre, setNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (estado === "sin_sesion") {
      router.replace(`/negocio/entrar?siguiente=${encodeURIComponent(`/negocio/invitacion/${token}`)}`);
      return;
    }
    if (estado !== "listo" && estado !== "sin_negocio") return;
    let vivo = true;
    adaptador
      .verInvitacion(token)
      .then((v) => vivo && setVista(v))
      .catch((e) => vivo && (setError(mensajeDeError(e)), setVista(null)));
    return () => {
      vivo = false;
    };
  }, [estado, adaptador, token, router]);

  const aceptar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const id = await adaptador.aceptarInvitacion(token, nombre);
      // P1 = a: sin datos personales en este dispositivo, queda solo para el negocio
      if (modo === "nube") guardarEspacio(alAceptarInvitacion(tieneDatosPersonales()));
      elegirNegocio(id);
      await recargar();
      router.replace("/negocio");
    } catch (e) {
      setError(mensajeDeError(e));
      setGuardando(false);
    }
  };

  if (vista === undefined) return <div className="card h-[260px] animate-pulse" aria-busy="true" />;

  if (!vista || !vista.vigente)
    return (
      <div className="card p-6 sm:p-8">
        <h1 className="text-[24px] font-bold">No pudimos abrir la invitación</h1>
        <p className="mt-2 text-[14px] text-muted">{vista?.motivo ? MOTIVO[vista.motivo] : (error ?? "El enlace no es válido. Revisa que esté completo.")}</p>
      </div>
    );

  return (
    <div className="card flex flex-col gap-5 p-6 sm:p-8">
      <div>
        <p className="text-[14px] text-muted">Te invitaron a</p>
        <h1 className="text-[28px] font-bold leading-tight">{vista.negocio_nombre}</h1>
        <p className="mt-3 inline-flex rounded-full px-3 py-1 text-[13px] font-medium" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
          {ROL_NOMBRE[vista.rol]}
        </p>
        <p className="mt-2 text-[14px] text-muted">{ROL_DESCRIPCION[vista.rol]}</p>
      </div>
      <Field label="¿Cómo te llamamos en el equipo?" hint="Opcional. Lo ve el resto del equipo.">
        {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Tu nombre" />}
      </Field>
      {error ? (
        <p className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={aceptar} disabled={guardando} className={claseBotonCobalto} style={estiloBotonCobalto}>
        {guardando ? "Entrando…" : "Aceptar y entrar"}
      </button>
    </div>
  );
}
