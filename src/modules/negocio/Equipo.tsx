"use client";

import { useState } from "react";
import {
  Copy,
  Link2,
  Mail,
  MessageCircle,
  Pencil,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { puede, rolesAsignables } from "@/lib/negocio/permisos";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import {
  ROL_DESCRIPCION,
  ROL_NOMBRE,
  type Invitacion,
  type Miembro,
  type RolInvitable,
} from "@/lib/negocio/tipos";
import { todayISO, addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta, nombreVisible } from "./comun";
import { Avatar, DetallePerfil, ModalPerfil } from "./PerfilMiembro";
import { DondeVende } from "./ventas/Asignaciones";
import { Diferido, LineaTiempoCarriles } from "@/components/graficas";
import { carrilesHoy, horaDecimal } from "@/lib/negocio/graficas";
import { hoyNegocio } from "./cobros/piezas";
import {
  EtiquetaEstado,
  PildoraCobalto,
  claseBotonCobalto,
  estiloBotonCobalto,
} from "./ui";

/** El envío por correo queda listo para activarse cuando haya dominio propio (decisión P4) */
const CORREO_ACTIVO = process.env.NEXT_PUBLIC_NEGOCIO_INVITACION_CORREO === "1";

export function Equipo() {
  return (
    <SoloPara permiso="ver_equipo">
      <EquipoContenido />
    </SoloPara>
  );
}

function EquipoContenido() {
  const { datos } = useNegocio();
  const [invitar, setInvitar] = useState(false);
  if (!datos) return null;
  const { yo, miembros, invitaciones, negocio } = datos;
  const gestiona = puede(yo.rol, "gestionar_equipo");
  const pendientes = invitaciones.filter(
    (i) => !i.aceptada_en && !i.revocada_en,
  );

  return (
    <>
      <PageHeader
        title="Equipo"
        subtitle={`${miembros.length} ${miembros.length === 1 ? "persona" : "personas"} en ${negocio.nombre}`}
      >
        {gestiona ? (
          <button
            type="button"
            onClick={() => setInvitar(true)}
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
          >
            <UserPlus size={18} /> Invitar
          </button>
        ) : null}
      </PageHeader>

      <section
        className="card animate-in p-2 sm:p-3"
        aria-label="Personas del equipo"
      >
        <ul className="flex flex-col">
          {miembros.map((m) => (
            <FilaMiembro
              key={m.id}
              miembro={m}
              esYo={m.id === yo.id}
              gestiona={gestiona}
            />
          ))}
        </ul>
      </section>

      {negocio.modulos_activos.servicios && puede(yo.rol, "ver_equipo") && datos.proyectos ? <QuienEstaEnQue /> : null}

      {gestiona ? (
        <section className="mt-6" aria-labelledby="pendientes">
          <h2 id="pendientes" className="mb-3 text-[16px] font-bold">
            Invitaciones
          </h2>
          {invitaciones.length ? (
            <ul className="card flex flex-col p-2 sm:p-3">
              {invitaciones.slice(0, 12).map((i) => (
                <FilaInvitacion key={i.id} invitacion={i} />
              ))}
            </ul>
          ) : (
            <p className="rounded-[16px] bg-bg-2 px-4 py-3 text-[13.5px] text-muted">
              Todavía no has invitado a nadie.
            </p>
          )}
          {pendientes.length ? (
            <p className="mt-2 text-[12.5px] text-dim">
              Cada enlace sirve una sola vez y vence a los 7 días.
            </p>
          ) : null}
        </section>
      ) : null}

      {invitar ? <ModalInvitar onClose={() => setInvitar(false)} /> : null}
    </>
  );
}

/** ¿Quién está en qué hoy? Las horas registradas con cronómetro, por persona */
function QuienEstaEnQue() {
  const { datos } = useNegocio();
  const hoy = hoyNegocio();
  const [ahora] = useState(() => horaDecimal(new Date().toISOString()));
  if (!datos?.proyectos) return null;
  const { carriles, bloques, desde, hasta } = carrilesHoy(datos.miembros, datos.proyectos.horas, datos.proyectos.proyectos, hoy, ahora);
  const corriendo = bloques.filter((b) => b.tono === "proyectado");
  const nombre = (id: string) => carriles.find((c) => c.id === id)?.nombre ?? "Alguien";
  return (
    <Diferido alto={260} className="mt-3">
      <section className="card animate-in p-5 sm:p-6" aria-label="Quién está en qué hoy">
        <LineaTiempoCarriles
          espacio="negocio"
          titulo="¿Quién está en qué hoy?"
          resumen={
            bloques.length
              ? `Hoy hay ${bloques.length} ${bloques.length === 1 ? "registro" : "registros"} de horas${corriendo.length ? `; ahora mismo: ${corriendo.map((b) => `${nombre(b.carril)} en ${b.texto}`).join(", ")}` : ""}`
              : "Hoy nadie ha registrado horas todavía"
          }
          carriles={carriles}
          bloques={bloques}
          desde={desde}
          hasta={hasta}
          ahora={ahora}
        />
        <p className="mt-2 text-[12px] text-muted">{bloques.length ? "Con rayas, el cronómetro que sigue corriendo. Las horas sin hora de inicio no salen aquí." : "Cuando alguien prenda el cronómetro en «Horas», sale aquí."}</p>
      </section>
    </Diferido>
  );
}

function FilaMiembro({
  miembro,
  esYo,
  gestiona,
}: {
  miembro: Miembro;
  esYo: boolean;
  gestiona: boolean;
}) {
  const { datos, adaptador, recargar } = useNegocio();
  const { confirm, toast } = useFeedback();
  const [editandoNombre, setEditandoNombre] = useState(false);
  const [nombre, setNombre] = useState(miembro.nombre_visible ?? "");
  const [perfil, setPerfil] = useState(false);
  const editableRol = gestiona && !esYo && miembro.rol !== "dueno";
  // El perfil lo editan dueño y admin (no el del dueño) y cada quien el suyo
  const editaPerfil = esYo || (gestiona && miembro.rol !== "dueno");

  const cambiarRol = async (rol: RolInvitable) => {
    try {
      await adaptador.cambiarRol(miembro.id, rol);
      await recargar();
      toast(
        `${nombreVisible(miembro.nombre_visible)} ahora es ${ROL_NOMBRE[rol].toLowerCase()}.`,
      );
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const quitar = async () => {
    if (
      !(await confirm({
        title: `¿Quitar a ${nombreVisible(miembro.nombre_visible)} del negocio?`,
        description:
          "Deja de ver el negocio en cuanto se actualice su app. Puedes invitarle de nuevo después.",
        confirmLabel: "Quitar",
        destructive: true,
      }))
    )
      return;
    try {
      await adaptador.quitarMiembro(miembro.id);
      await recargar();
      toast("Listo, ya no está en el equipo.");
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const cambiarVender = async (v: boolean) => {
    try {
      await adaptador.cambiarPuedeVender(miembro.id, v);
      await recargar();
      toast(
        v
          ? `${nombreVisible(miembro.nombre_visible)} ya puede registrar ventas. Solo verá las suyas de hoy.`
          : `${nombreVisible(miembro.nombre_visible)} ya no registra ventas.`,
      );
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const guardarNombre = async () => {
    try {
      await adaptador.cambiarMiNombre(miembro.id, nombre);
      await recargar();
      setEditandoNombre(false);
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[18px] p-3 hover:bg-bg-2">
      {editaPerfil ? (
        <button type="button" onClick={() => setPerfil(true)} className="focus-ring shrink-0 cursor-pointer rounded-full" aria-label={esYo ? "Editar tu perfil y tu foto" : `Editar el perfil de ${nombreVisible(miembro.nombre_visible)}`}>
          <Avatar miembro={miembro} size={48} />
        </button>
      ) : (
        <Avatar miembro={miembro} size={48} />
      )}
      <div className="min-w-0 flex-1 basis-[calc(100%-60px)] sm:basis-auto">
        {editandoNombre ? (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void guardarNombre();
            }}
          >
            <Input
              aria-label="Tu nombre en el equipo"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={60}
              className="h-9 max-w-[240px]"
              autoFocus
            />
            <Button size="sm" type="submit" variant="primary">
              Guardar
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => setEditandoNombre(false)}
            >
              Cancelar
            </Button>
          </form>
        ) : (
          <p className="text-[15px] font-medium">
            {nombreVisible(miembro.nombre_visible)}
            {esYo ? (
              <span className="font-normal text-muted"> (tú)</span>
            ) : null}
            {esYo ? (
              <button
                type="button"
                onClick={() => setEditandoNombre(true)}
                aria-label="Cambiar tu nombre"
                className="focus-ring ml-1.5 inline-grid h-7 w-7 cursor-pointer place-items-center rounded-full align-middle text-muted hover:bg-elev"
              >
                <Pencil size={14} />
              </button>
            ) : null}
          </p>
        )}
        <DetallePerfil miembro={miembro} />
        {editaPerfil ? (
          <button type="button" onClick={() => setPerfil(true)} className="focus-ring mt-0.5 cursor-pointer rounded-full text-[12.5px] font-medium underline-offset-4 hover:underline">
            {esYo ? "Editar mi perfil" : "Editar perfil"}
          </button>
        ) : null}
        {perfil ? <ModalPerfil miembro={miembro} onClose={() => setPerfil(false)} /> : null}
        {miembro.rol === "miembro" && gestiona ? (
          <div className="mt-2 flex items-center gap-2.5">
            <Switch
              checked={miembro.puede_vender}
              onChange={(v) => void cambiarVender(v)}
              label={`${nombreVisible(miembro.nombre_visible)} puede registrar ventas`}
            />
            <span className="text-[13px]">
              Puede registrar ventas
              <span className="block text-[12px] text-muted">
                Crea ventas y abonos. Solo ve las suyas de hoy, sin totales ni costos.
              </span>
            </span>
          </div>
        ) : null}
        {miembro.rol === "miembro" && gestiona && miembro.puede_vender ? <DondeVende miembro={miembro} /> : null}
        {miembro.rol === "miembro" && !gestiona && miembro.puede_vender ? <p className="mt-1 text-[12.5px] font-medium">Registra ventas</p> : null}
      </div>
      {/* En celular los controles bajan a su propia línea para no apretar el nombre */}
      <div className="flex w-full items-center justify-end gap-1 pl-[60px] sm:w-auto sm:pl-0">
        {editableRol ? (
          <label className="flex items-center gap-2">
            <span className="sr-only">
              Rol de {nombreVisible(miembro.nombre_visible)}
            </span>
            <select
              value={miembro.rol}
              onChange={(e) => void cambiarRol(e.target.value as RolInvitable)}
              className="focus-ring h-9 cursor-pointer rounded-full bg-elev px-3 text-[13px] font-medium text-fg"
            >
              {rolesAsignables(datos?.yo.rol).map((r) => (
                <option key={r} value={r}>
                  {ROL_NOMBRE[r]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <PildoraCobalto>{ROL_NOMBRE[miembro.rol]}</PildoraCobalto>
        )}
        {editableRol ? (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Quitar a ${nombreVisible(miembro.nombre_visible)}`}
            title="Quitar del negocio"
            onClick={quitar}
          >
            <Trash2 size={16} />
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function estadoInvitacion(i: Invitacion): {
  texto: string;
  estado: "ok" | "warn" | "late" | null;
} {
  if (i.aceptada_en) return { texto: "Aceptada", estado: "ok" };
  if (i.revocada_en) return { texto: "Cancelada", estado: null };
  if (new Date(i.vence_en) <= new Date())
    return { texto: "Vencida", estado: "late" };
  return { texto: `Vence el ${fechaCorta(i.vence_en)}`, estado: "warn" };
}

function FilaInvitacion({ invitacion }: { invitacion: Invitacion }) {
  const { adaptador, recargar } = useNegocio();
  const { confirm, toast } = useFeedback();
  const e = estadoInvitacion(invitacion);
  const abierta =
    !invitacion.aceptada_en &&
    !invitacion.revocada_en &&
    new Date(invitacion.vence_en) > new Date();
  const revocar = async () => {
    if (
      !(await confirm({
        title: "¿Cancelar esta invitación?",
        description: "El enlace deja de servir.",
        confirmLabel: "Cancelar invitación",
        destructive: true,
      }))
    )
      return;
    try {
      await adaptador.revocarInvitacion(invitacion.id);
      await recargar();
    } catch (err) {
      toast(mensajeDeError(err), "error");
    }
  };
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[18px] p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bg-2">
        <Link2 size={18} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-medium">
          {ROL_NOMBRE[invitacion.rol]}
          {invitacion.correo ? (
            <span className="font-normal text-muted">
              {" "}
              · {invitacion.correo}
            </span>
          ) : null}
        </p>
        <p className="text-[12.5px] text-muted">
          Creada el {fechaCorta(invitacion.created_at)}
          {invitacion.rol === "contador" && invitacion.contador_vence_en
            ? ` · acceso hasta el ${fechaCorta(invitacion.contador_vence_en)}`
            : ""}
        </p>
      </div>
      {e.estado ? (
        <EtiquetaEstado estado={e.estado}>{e.texto}</EtiquetaEstado>
      ) : (
        <span className="text-[12.5px] text-muted">{e.texto}</span>
      )}
      {abierta ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Cancelar invitación"
          title="Cancelar invitación"
          onClick={revocar}
        >
          <X size={16} />
        </Button>
      ) : null}
    </li>
  );
}

function ModalInvitar({ onClose }: { onClose: () => void }) {
  const { datos, adaptador, recargar, modo } = useNegocio();
  const { toast } = useFeedback();
  const [rol, setRol] = useState<RolInvitable>("miembro");
  const [correo, setCorreo] = useState("");
  const [vence, setVence] = useState(addDays(todayISO(), 90));
  const [enlace, setEnlace] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!datos) return null;

  const crear = async () => {
    setCargando(true);
    setError(null);
    try {
      const token = await adaptador.crearInvitacion(datos.negocio.id, rol, {
        correo: correo.trim() || null,
        contadorVence: rol === "contador" ? `${vence}T23:59:59-05:00` : null,
      });
      setEnlace(
        `${window.location.origin}/negocio/invitacion/${token}${modo === "demo" ? "?demo=1" : ""}`,
      );
      await recargar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  const mensaje = enlace
    ? `Hola. Te invito a ${datos.negocio.nombre} en Poku Poku como ${ROL_NOMBRE[rol].toLowerCase()}. Entra con este enlace (sirve una vez y vence en 7 días): ${enlace}`
    : "";

  return (
    <Modal
      open
      onClose={onClose}
      title={enlace ? "Invitación lista" : "Invitar al equipo"}
      description={
        enlace
          ? "Compártela tú: Poku Poku no envía mensajes por su cuenta."
          : undefined
      }
    >
      {enlace ? (
        <div className="flex flex-col gap-3">
          <p className="break-all rounded-[16px] bg-bg-2 p-3 text-[13px]">
            {enlace}
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={claseBotonCobalto}
              style={estiloBotonCobalto}
            >
              <MessageCircle size={18} /> Enviar por WhatsApp
            </a>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(enlace);
                  toast("Enlace copiado.");
                } catch {
                  toast(
                    "No se pudo copiar. Selecciónalo y cópialo a mano.",
                    "error",
                  );
                }
              }}
            >
              <Copy size={18} /> Copiar enlace
            </Button>
            {CORREO_ACTIVO && correo.trim() ? (
              <Button disabled title="Se activa cuando haya dominio propio">
                <Mail size={18} /> Enviar por correo
              </Button>
            ) : null}
          </div>
          <p className="text-[12.5px] text-dim">
            Por seguridad, este enlace solo se muestra ahora. Si lo pierdes,
            crea otro.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">Rol</span>
            <ChoiceGroup
              value={rol}
              onChange={setRol}
              options={rolesAsignables(datos.yo.rol).map((r) => ({
                value: r,
                label: ROL_NOMBRE[r],
              }))}
            />
            <p className="text-[12.5px] text-dim">{ROL_DESCRIPCION[rol]}</p>
          </div>
          {rol === "contador" ? (
            <Field
              label="Acceso hasta"
              hint="Después de esta fecha deja de ver el negocio. Lo puedes cancelar antes."
            >
              {(id) => (
                <Input
                  id={id}
                  type="date"
                  value={vence}
                  min={addDays(todayISO(), 1)}
                  onChange={(e) => setVence(e.target.value)}
                />
              )}
            </Field>
          ) : null}
          <Field
            label="Correo (opcional)"
            hint="Si lo pones, solo esa persona podrá aceptar la invitación."
          >
            {(id) => (
              <Input
                id={id}
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="nombre@correo.com"
              />
            )}
          </Field>
          {error ? (
            <p className="text-[13px] text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={crear}
            disabled={cargando}
            className={cn(claseBotonCobalto, "self-start")}
            style={estiloBotonCobalto}
          >
            <Link2 size={18} />{" "}
            {cargando ? "Creando…" : "Crear enlace de invitación"}
          </button>
        </div>
      )}
    </Modal>
  );
}
