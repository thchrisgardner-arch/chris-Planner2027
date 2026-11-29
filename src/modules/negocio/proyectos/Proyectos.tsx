"use client";

/**
 * Proyectos (N4): tareas con responsable, horas del equipo y, para dueño y admin, la rentabilidad
 * (presupuesto contra lo que cuesta el tiempo) y los cobros del proyecto. El Miembro ve solo los
 * proyectos donde tiene tareas u horas, sin plata.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CircleAlert, FolderKanban, Pencil, Plus, Timer, Trash2 } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { ESTADO_PROYECTO, ESTADO_TAREA, formatoHoras, minutosDe, numeroCotizacion, rentabilidadProyecto } from "@/lib/negocio/proyectos";
import type { EstadoProyecto, EstadoTarea, Proyecto, Tarea } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta, nombreVisible } from "../comun";
import { EtiquetaEstado, PildoraCobalto, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { Avatar } from "../PerfilMiembro";
import { hoyNegocio } from "../cobros/piezas";
import { ModuloServiciosApagado } from "./Cotizaciones";
import { ModalHorasManual } from "./Horas";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

export function Proyectos() {
  return (
    <SoloPara permiso="ver_equipo">
      <Contenido />
    </SoloPara>
  );
}

type Filtro = EstadoProyecto | "todos";

function Contenido() {
  const { datos } = useNegocio();
  const gestor = puede(datos?.yo.rol, "editar_dinero");
  const [filtro, setFiltro] = useState<Filtro>("activo");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [editar, setEditar] = useState<Proyecto | true | null>(null);
  useEffect(() => {
    // Desde una cotización aprobada: /negocio/proyectos?p=<id>
    const p = new URL(window.location.href).searchParams.get("p");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p) setAbierto(p);
  }, []);
  const d = datos?.proyectos;
  const proyectos = useMemo(() => d?.proyectos ?? [], [d]);
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.servicios) return <ModuloServiciosApagado />;
  if (!d) return null;
  const lista = proyectos.filter((p) => filtro === "todos" || p.estado === filtro);
  const proyecto = proyectos.find((p) => p.id === abierto) ?? null;

  return (
    <>
      <PageHeader title="Proyectos" subtitle={gestor ? "Tareas, horas y cuánto te está dejando cada proyecto." : "Tus proyectos y tus tareas."}>
        {gestor ? (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setEditar(true)}>
            <Plus size={18} /> Nuevo proyecto
          </button>
        ) : null}
      </PageHeader>

      <div className="mb-3">
        <ChoiceGroup<Filtro>
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "activo", label: "Activos" },
            { value: "pausado", label: "En pausa" },
            { value: "terminado", label: "Terminados" },
            { value: "todos", label: "Todos" },
          ]}
        />
      </div>

      {lista.length ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {lista.map((p) => (
            <TarjetaProyecto key={p.id} p={p} gestor={gestor} onAbrir={() => setAbierto(p.id)} />
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <FolderKanban size={28} aria-hidden />
          <p className="text-[16px] font-bold">{proyectos.length ? "No hay proyectos en este estado" : gestor ? "Todavía no hay proyectos" : "Todavía no tienes proyectos"}</p>
          <p className="max-w-md text-[14px] text-muted">
            {gestor ? "Aprueba una cotización y el proyecto nace solo, con su presupuesto. También puedes crear uno aquí." : "Cuando te asignen una tarea, el proyecto aparece aquí."}
          </p>
        </div>
      )}

      {proyecto ? <ModalProyecto proyecto={proyecto} gestor={gestor} onClose={() => setAbierto(null)} onEditar={() => setEditar(proyecto)} /> : null}
      {editar ? <ModalEditarProyecto proyecto={editar === true ? null : editar} onClose={() => setEditar(null)} /> : null}
    </>
  );
}

function useResumen(p: Proyecto) {
  const { datos } = useNegocio();
  const d = datos!.proyectos!;
  const tareas = d.tareas.filter((t) => t.proyecto_id === p.id);
  const horas = d.horas.filter((h) => h.proyecto_id === p.id);
  const fin = d.finanzas.find((f) => f.proyecto_id === p.id) ?? null;
  return { tareas, horas, fin, r: rentabilidadProyecto(fin, horas, d.costos) };
}

function TarjetaProyecto({ p, gestor, onAbrir }: { p: Proyecto; gestor: boolean; onAbrir: () => void }) {
  const { datos } = useNegocio();
  const { tareas, horas, r } = useResumen(p);
  const hechas = tareas.filter((t) => t.estado === "hecha").length;
  const cliente = datos?.cartera?.clientes.find((c) => c.id === p.cliente_id)?.nombre;
  const alerta = gestor && r.consumoPct !== null && r.consumoPct >= 80;
  return (
    <button type="button" onClick={onAbrir} className="card focus-ring animate-in flex w-full cursor-pointer flex-col gap-3 p-5 text-left transition-colors hover:bg-elev sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} aria-hidden>
          <FolderKanban size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">{p.nombre}</span>
          <span className="block text-[13px] text-muted">
            {[cliente, p.fecha_fin ? `entrega el ${fechaCorta(p.fecha_fin)}` : null].filter(Boolean).join(" · ") || (gestor ? "Sin cliente" : ESTADO_PROYECTO[p.estado])}
          </span>
        </span>
        {p.estado !== "activo" ? <PildoraCobalto>{ESTADO_PROYECTO[p.estado]}</PildoraCobalto> : null}
      </div>
      <div>
        <div className="flex justify-between text-[12.5px] text-muted">
          <span>
            {hechas} de {tareas.length} {tareas.length === 1 ? "tarea" : "tareas"}
          </span>
          <span>{formatoHoras(minutosDe(horas))} registradas</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden>
          <div className="h-full rounded-full" style={{ width: `${tareas.length ? (hechas / tareas.length) * 100 : 0}%`, background: "var(--char-cobalt)" }} />
        </div>
      </div>
      {gestor && r.ingreso !== null ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[13px] text-muted">
            Presupuesto <span className="num font-bold text-fg">{formatoMonto(r.ingreso)}</span>
          </span>
          <span className={cn("text-[13px]", alerta && "font-bold")}>
            {alerta ? <CircleAlert size={14} className="mr-1 inline align-[-2px]" style={{ color: "var(--status-warn)" }} aria-hidden /> : null}
            Te deja <span className="num font-bold">{formatoMonto(r.ganancia ?? 0)}</span> ({(r.margenPct ?? 0).toLocaleString("es-CO")} %)
          </span>
        </div>
      ) : null}
    </button>
  );
}

/* ───────── Detalle ───────── */

function ModalProyecto({ proyecto: p, gestor, onClose, onEditar }: { proyecto: Proyecto; gestor: boolean; onClose: () => void; onEditar: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const { tareas, horas, fin, r } = useResumen(p);
  const [tarea, setTarea] = useState<Tarea | true | null>(null);
  const [horasManual, setHorasManual] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const miembros = datos?.miembros ?? [];
  const persona = (id: string | null) => miembros.find((m) => m.id === id);
  const cliente = datos?.cartera?.clientes.find((c) => c.id === p.cliente_id)?.nombre;
  const cotizacion = datos?.proyectos?.cotizaciones.find((c) => c.id === p.cotizacion_id);
  const cobros = (datos?.cartera?.cobros ?? []).filter((c) => c.proyecto_id === p.id && c.estado !== "anulado");
  const yo = datos?.yo;
  const puedoHoras = gestor || tareas.some((t) => t.responsable_id === yo?.id);
  const porPersona = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of horas) m.set(h.miembro_id, (m.get(h.miembro_id) ?? 0) + h.minutos);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [horas]);

  const cambiarEstado = async (t: Tarea, estado: EstadoTarea) => {
    try {
      await adaptador.cambiarEstadoTarea(t.id, estado);
      await recargar();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  return (
    <>
      <Modal open={!tarea && !horasManual} onClose={onClose} title={p.nombre} description={[cliente, ESTADO_PROYECTO[p.estado], p.fecha_fin ? `entrega el ${fechaCorta(p.fecha_fin)}` : null].filter(Boolean).join(" · ")} size="lg">
        <div className="flex flex-col gap-5">
          {gestor ? (
            <section aria-labelledby="rentabilidad">
              <h3 id="rentabilidad" className="mb-2 text-[15px] font-bold">
                Cuánto te deja
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ["Presupuesto", r.ingreso !== null ? formatoMonto(r.ingreso) : "Sin definir"],
                    ["Tiempo del equipo", formatoHoras(r.minutos)],
                    ["Lo que cuesta ese tiempo", formatoMonto(r.costo)],
                    ["Te deja", r.ganancia !== null ? `${formatoMonto(r.ganancia)} · ${(r.margenPct ?? 0).toLocaleString("es-CO")} %` : "—"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-[14px] bg-bg-2 px-3 py-2.5">
                    <p className="text-[12px] text-muted">{k}</p>
                    <p className="num mt-0.5 text-[15px] font-bold">{v}</p>
                  </div>
                ))}
              </div>
              {r.consumoPct !== null && r.consumoPct >= 80 ? (
                <p className="mt-2 flex items-start gap-2 text-[13px]">
                  <CircleAlert size={16} className="mt-0.5 shrink-0" style={{ color: "var(--status-warn)" }} aria-hidden />
                  El tiempo ya se lleva el {r.consumoPct} % del presupuesto. Revisa el alcance con el cliente antes de seguir.
                </p>
              ) : null}
              {r.minutosSinCosto ? (
                <p className="mt-2 text-[12.5px] text-muted">
                  {formatoHoras(r.minutosSinCosto)} son de personas sin costo por hora: ponlo en Equipo, en «Editar perfil», para que cuenten.
                </p>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="tareas">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id="tareas" className="text-[15px] font-bold">
                Tareas
              </h3>
              {gestor ? (
                <Button size="sm" variant="ghost" onClick={() => setTarea(true)}>
                  <Plus size={15} /> Agregar tarea
                </Button>
              ) : null}
            </div>
            {tareas.length ? (
              <ul className="flex flex-col gap-1.5">
                {tareas.map((t) => {
                  const resp = persona(t.responsable_id);
                  const mia = t.responsable_id === yo?.id;
                  const vencida = t.estado !== "hecha" && t.vence_en && t.vence_en < hoyNegocio();
                  return (
                    <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] bg-bg-2 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={t.estado === "hecha"}
                        disabled={!gestor && !mia}
                        onChange={(e) => void cambiarEstado(t, e.target.checked ? "hecha" : "pendiente")}
                        aria-label={`Marcar «${t.titulo}» como hecha`}
                        className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-fg)] disabled:cursor-not-allowed"
                      />
                      <span className="min-w-0 flex-1 basis-[160px]">
                        <span className={cn("block text-[14px]", t.estado === "hecha" && "text-muted line-through")}>{t.titulo}</span>
                        <span className="block text-[12px] text-muted">
                          {[resp ? nombreVisible(resp.nombre_visible) : "Sin responsable", t.vence_en ? `vence el ${fechaCorta(t.vence_en)}` : null].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {vencida ? <EtiquetaEstado estado="late">Atrasada</EtiquetaEstado> : t.estado === "en_curso" ? <PildoraCobalto>{ESTADO_TAREA.en_curso}</PildoraCobalto> : null}
                      {(gestor || mia) && t.estado === "pendiente" ? (
                        <Button size="sm" variant="ghost" onClick={() => void cambiarEstado(t, "en_curso")}>
                          Empezar
                        </Button>
                      ) : null}
                      {resp ? <Avatar miembro={resp} size={28} /> : null}
                      {gestor ? (
                        <Button size="icon-sm" variant="ghost" aria-label={`Editar «${t.titulo}»`} onClick={() => setTarea(t)}>
                          <Pencil size={14} />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[13.5px] text-muted">Sin tareas todavía.</p>
            )}
          </section>

          <section aria-labelledby="horas-proyecto">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id="horas-proyecto" className="text-[15px] font-bold">
                Horas · {formatoHoras(r.minutos)}
              </h3>
              <div className="flex gap-1">
                {puedoHoras ? (
                  <Button size="sm" variant="ghost" onClick={() => setHorasManual(true)}>
                    <Plus size={15} /> Registrar
                  </Button>
                ) : null}
                <Link href="/negocio/horas" className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium hover:bg-elev">
                  <Timer size={15} /> Cronómetro
                </Link>
              </div>
            </div>
            {porPersona.length ? (
              <ul className="flex flex-wrap gap-2">
                {porPersona.map(([mid, min]) => {
                  const m = persona(mid);
                  return (
                    <li key={mid} className="inline-flex items-center gap-2 rounded-full bg-bg-2 py-1 pl-1 pr-3 text-[13px]">
                      {m ? <Avatar miembro={m} size={26} /> : null}
                      {m ? nombreVisible(m.nombre_visible) : "Alguien"} · <span className="font-bold">{formatoHoras(min)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[13.5px] text-muted">Nadie ha registrado horas en este proyecto.</p>
            )}
          </section>

          {gestor ? (
            <section aria-labelledby="cobros-proyecto">
              <h3 id="cobros-proyecto" className="mb-2 text-[15px] font-bold">
                Cobros
              </h3>
              {cobros.length ? (
                <ul className="flex flex-col divide-y divide-line rounded-[14px] bg-bg-2 px-3 text-[14px]">
                  {cobros.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span>
                        {c.concepto}
                        <span className="block text-[12px] text-muted">{c.vence_en ? `Vence el ${fechaCorta(c.vence_en)}` : "Sin fecha"}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        {c.estado === "pagado" ? <EtiquetaEstado estado="ok">Pagado</EtiquetaEstado> : c.estado === "abonado" ? <EtiquetaEstado estado="warn">Abonado</EtiquetaEstado> : null}
                        <span className="num font-bold">{formatoMonto(c.monto, c.moneda)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13.5px] text-muted">Este proyecto no tiene cobros.</p>
              )}
              <div className="mt-2 flex flex-wrap gap-3 text-[13px]">
                <Link href="/negocio/cobros" className="focus-ring inline-flex items-center gap-1 rounded-full font-medium underline-offset-4 hover:underline">
                  Ir a Cobros <ArrowUpRight size={14} />
                </Link>
                {cotizacion ? <span className="text-muted">Salió de la {numeroCotizacion(cotizacion.numero)}</span> : null}
              </div>
            </section>
          ) : null}

          {gestor ? (
            <Button variant="ghost" className="self-start" onClick={onEditar}>
              <Pencil size={15} /> Editar proyecto{fin ? " y presupuesto" : ""}
            </Button>
          ) : null}
          {error ? (
            <p className="text-[13px] text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
      {tarea ? <ModalTarea tarea={tarea === true ? null : tarea} proyectoId={p.id} onClose={() => setTarea(null)} /> : null}
      {horasManual ? (
        <ModalHorasManual
          proyectoInicial={p.id}
          onClose={() => setHorasManual(false)}
          onListo={() => {
            setHorasManual(false);
            toast("Horas registradas.");
          }}
        />
      ) : null}
    </>
  );
}

function ModalTarea({ tarea, proyectoId, onClose }: { tarea: Tarea | null; proyectoId: string; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [titulo, setTitulo] = useState(tarea?.titulo ?? "");
  const [responsable, setResponsable] = useState(tarea?.responsable_id ?? datos?.yo.id ?? "");
  const [vence, setVence] = useState(tarea?.vence_en ?? "");
  const [error, setError] = useState<string | null>(null);
  const equipo = (datos?.miembros ?? []).filter((m) => m.rol !== "contador");
  const guardar = async () => {
    if (!datos) return;
    if (!titulo.trim()) return setError("Escribe la tarea.");
    try {
      await adaptador.guardarTarea(datos.negocio.id, tarea?.id ?? null, { proyecto_id: proyectoId, titulo: titulo.trim(), responsable_id: responsable || null, vence_en: vence || null });
      await recargar();
      toast("Tarea guardada.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const borrar = async () => {
    if (!tarea) return;
    try {
      await adaptador.borrarTarea(tarea.id);
      await recargar();
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={tarea ? "Editar tarea" : "Nueva tarea"}
      footer={
        <>
          {tarea ? (
            <Button variant="ghost" className="mr-auto" onClick={() => void borrar()}>
              <Trash2 size={15} /> Borrar
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar}>
            Guardar
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Tarea" className="sm:col-span-2">
          {(id) => <Input id={id} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} placeholder="Ej.: Bocetos del logo" autoFocus />}
        </Field>
        <Field label="Responsable" hint="Quien tenga la tarea puede registrar horas en el proyecto.">
          {(id) => (
            <select id={id} value={responsable} onChange={(e) => setResponsable(e.target.value)} className={claseSelect}>
              <option value="">Sin responsable</option>
              {equipo.map((m) => (
                <option key={m.id} value={m.id}>
                  {nombreVisible(m.nombre_visible)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Para cuándo (opcional)">{(id) => <Input id={id} type="date" value={vence} onChange={(e) => setVence(e.target.value)} />}</Field>
      </div>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

function ModalEditarProyecto({ proyecto, onClose }: { proyecto: Proyecto | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const fin = datos?.proyectos?.finanzas.find((f) => f.proyecto_id === proyecto?.id);
  const [nombre, setNombre] = useState(proyecto?.nombre ?? "");
  const [clienteId, setClienteId] = useState(proyecto?.cliente_id ?? "");
  const [estado, setEstado] = useState<EstadoProyecto>(proyecto?.estado ?? "activo");
  const [inicio, setInicio] = useState(proyecto?.fecha_inicio ?? hoyNegocio());
  const [entrega, setEntrega] = useState(proyecto?.fecha_fin ?? "");
  const [presupuesto, setPresupuesto] = useState(fin?.presupuesto != null ? String(fin.presupuesto / 100) : "");
  const [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    if (!datos) return;
    if (!nombre.trim()) return setError("Ponle nombre al proyecto.");
    if (entrega && inicio && entrega < inicio) return setError("La entrega no puede ser antes del inicio.");
    try {
      await adaptador.guardarProyecto(
        datos.negocio.id,
        proyecto?.id ?? null,
        { nombre: nombre.trim(), cliente_id: clienteId || null, estado, fecha_inicio: inicio || null, fecha_fin: entrega || null },
        { presupuesto: presupuesto.trim() ? leerMonto(presupuesto) : null, tarifa_hora: fin?.tarifa_hora ?? null },
      );
      await recargar();
      toast("Proyecto guardado.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={proyecto ? "Editar proyecto" : "Nuevo proyecto"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar}>
            Guardar
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">
          {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoFocus />}
        </Field>
        <Field label="Cliente">
          {(id) => (
            <select id={id} value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={claseSelect}>
              <option value="">Sin cliente</option>
              {(datos?.cartera?.clientes ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Presupuesto (opcional)" hint="Contra esto se mide cuánto te deja.">
          {(id) => <Input id={id} value={presupuesto} onChange={(e) => setPresupuesto(e.target.value)} inputMode="numeric" placeholder="$ 0" />}
        </Field>
        <Field label="Empieza">{(id) => <Input id={id} type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />}</Field>
        <Field label="Entrega (opcional)">{(id) => <Input id={id} type="date" value={entrega} onChange={(e) => setEntrega(e.target.value)} />}</Field>
        {proyecto ? (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13px] text-muted">Estado</span>
            <ChoiceGroup<EstadoProyecto> value={estado} onChange={setEstado} options={(Object.keys(ESTADO_PROYECTO) as EstadoProyecto[]).map((k) => ({ value: k, label: ESTADO_PROYECTO[k] }))} />
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
