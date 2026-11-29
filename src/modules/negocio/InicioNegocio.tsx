"use client";

import { ArrowUpRight, Contact, KeyRound, UserPlus } from "lucide-react";
import { useMemo } from "react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { puede } from "@/lib/negocio/permisos";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { ROL_NOMBRE } from "@/lib/negocio/tipos";
import { filasCartera } from "@/lib/negocio/cartera";
import { Recordatorios, ResumenCartera, fiadosDeCartera } from "./cobros/Cobros";
import { hoyNegocio } from "./cobros/piezas";
import { AlertasCaja, useCaja } from "./caja/Caja";
import { AccesosRapidos, ActividadReciente, AlertaInventarioPanel, PanelCifras } from "./panel/Panel";
import { AvisosTic } from "./caja/Impuestos";
import { fechaCorta, nombreVisible } from "./comun";
import { EtiquetaEstado, PildoraCobalto } from "./ui";

/** Panel de negocio (D3): cifras del día, accesos rápidos, cartera, caja, actividad, equipo y primeros pasos. */
export function InicioNegocio() {
  const { datos } = useNegocio();
  const cartera = datos?.cartera ?? null;
  const filas = useMemo(() => (cartera ? filasCartera(cartera, hoyNegocio()) : []), [cartera]);
  const caja = useCaja(datos);
  if (!datos) return null;
  const { negocio, yo, miembros, invitaciones } = datos;
  const rol = yo.rol;
  const pendientes = invitaciones.filter((i) => !i.aceptada_en && !i.revocada_en && new Date(i.vence_en) > new Date());
  const equipo = miembros.filter((m) => m.rol !== "contador");
  const contadores = miembros.length - equipo.length;
  const saludo = yo.nombre_visible?.trim() ? `Hola, ${yo.nombre_visible.trim()}` : "Hola";

  return (
    <>
      <PageHeader
        eyebrow={<PildoraCobalto>{ROL_NOMBRE[rol]}</PildoraCobalto>}
        title={negocio.nombre}
        subtitle={`${saludo}. ${textoDeRol(rol)}`}
      />

      <PanelCifras />
      <AccesosRapidos />
      <AlertaInventarioPanel className="mb-3" />

      {cartera ? (
        <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
          <div className="relative xl:col-span-5">
            <ResumenCartera filas={filas} fiados={fiadosDeCartera(datos)} compacto className="h-full" />
            <Link href="/negocio/cobros" aria-label="Ver los cobros" className="focus-ring absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-bg-2 hover:bg-elev sm:right-6 sm:top-6">
              <ArrowUpRight size={18} />
            </Link>
          </div>
          {puede(rol, "editar_dinero") ? <Recordatorios filas={filas} max={3} className="xl:col-span-7" /> : null}
        </div>
      ) : null}
      {caja ? (
        <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
          <AlertasCaja alertas={caja.alertas} className="xl:col-span-7" />
          <AvisosTic fechas={caja.f.fechas} compacto className="xl:col-span-5" />
        </div>
      ) : null}
      {puede(rol, "ver_dinero") ? <ActividadReciente className="mb-3" /> : null}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
        {/* Tuerca, el asistente del negocio */}
        <section className="card animate-in flex items-center gap-4 p-5 sm:p-6 xl:col-span-4" style={{ background: "var(--char-cobalt-soft)" }}>
          <Asistente id="tuerca" size={104} decorativo animado pose="feliz" />
          <div className="min-w-0" style={{ color: "var(--char-cobalt-ink)" }}>
            <p className="text-[16px] font-bold">Tuerca te acompaña aquí</p>
            <p className="mt-1 text-[14px] leading-snug">
              {puede(rol, "gestionar_equipo")
                ? "Arma tu equipo, agrega a tus clientes y cobra por WhatsApp sin perseguir a nadie."
                : rol === "contador"
                  ? "Tienes acceso de solo lectura a lo contable del negocio."
                  : "Aquí vas a ver tus tareas, tus proyectos y tus horas."}
            </p>
          </div>
        </section>

        {puede(rol, "ver_equipo") ? (
          <section className="card animate-in p-5 sm:p-6 xl:col-span-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[16px] font-bold">Tu equipo</h2>
              <Link href="/negocio/equipo" aria-label="Ver el equipo" className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bg-2 hover:bg-elev">
                <ArrowUpRight size={18} />
              </Link>
            </div>
            <p className="figure mt-5 text-[32px] sm:text-[48px]">{equipo.length}</p>
            <p className="mt-1 text-[13.5px] text-muted">
              {equipo.length === 1 ? "persona" : "personas"} en el equipo
              {contadores ? ` · ${contadores} ${contadores === 1 ? "contador" : "contadores"} con acceso` : ""}
            </p>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {miembros.map((m) => (
                <li key={m.id} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-bg-2 px-3 text-[13px]">
                  <span className="font-medium">{nombreVisible(m.nombre_visible)}</span>
                  <span className="text-muted">· {ROL_NOMBRE[m.rol]}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {puede(rol, "gestionar_equipo") ? (
          <section className="card animate-in p-5 sm:p-6 xl:col-span-4">
            <h2 className="text-[16px] font-bold">Primeros pasos</h2>
            <ul className="mt-4 flex flex-col gap-2">
              <Paso
                href="/negocio/equipo"
                icono={<UserPlus size={18} />}
                titulo="Invita a tu equipo"
                estado={miembros.length > 1 ? "listo" : pendientes.length ? "espera" : "pendiente"}
                detalle={pendientes.length ? `${pendientes.length} invitación${pendientes.length === 1 ? "" : "es"} sin aceptar` : undefined}
              />
              <Paso
                href="/negocio/clientes"
                icono={<Contact size={18} />}
                titulo="Agrega tus clientes"
                estado={cartera?.clientes.length ? "listo" : "pendiente"}
                detalle="Para cobrarles por WhatsApp"
              />
              <Paso
                href="/negocio/configuracion"
                icono={<KeyRound size={18} />}
                titulo="Agrega tu llave Bre-B"
                estado={negocio.llave_breb ? "listo" : "pendiente"}
                detalle="Para los mensajes de cobro"
              />
            </ul>
          </section>
        ) : null}
      </div>

      <p className="mt-6 text-[12.5px] text-dim">Negocio creado el {fechaCorta(negocio.created_at)}. Poku Poku te ayuda a organizarte; no reemplaza a tu contador.</p>
    </>
  );
}

function textoDeRol(rol: keyof typeof ROL_NOMBRE): string {
  switch (rol) {
    case "dueno":
      return "Este es el espacio de tu negocio.";
    case "admin":
      return "Ayudas a manejar este negocio.";
    case "miembro":
      return "Eres parte del equipo.";
    case "contador":
      return "Tienes acceso de solo lectura.";
  }
}

function Paso({
  href,
  icono,
  titulo,
  detalle,
  estado,
}: {
  href: string;
  icono: React.ReactNode;
  titulo: string;
  detalle?: string;
  estado: "listo" | "espera" | "pendiente";
}) {
  return (
    <li>
      <Link href={href} className="focus-ring flex items-center gap-3 rounded-[18px] bg-bg-2 p-3 transition-colors hover:bg-elev">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card">{icono}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium">{titulo}</span>
          {detalle ? <span className="block text-[12.5px] text-muted">{detalle}</span> : null}
        </span>
        {estado === "listo" ? <EtiquetaEstado estado="ok">Listo</EtiquetaEstado> : estado === "espera" ? <EtiquetaEstado estado="warn">En espera</EtiquetaEstado> : null}
      </Link>
    </li>
  );
}
