"use client";

/**
 * Horas (N4): cronómetro (sigue corriendo aunque cierres la página, en este dispositivo) y registro a mano.
 * Cada quien ve y registra las suyas; dueño y admin ven las de todo el equipo. El Miembro registra horas
 * en los proyectos donde tiene una tarea (lo revisa el servidor).
 */
import { useEffect, useMemo, useState } from "react";
import { Pause, Play, Plus, Timer, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { formatoHoras, guardarCronometro, leerCronometro, leerDuracion, minutosDe, relojCronometro, type CronometroActivo } from "@/lib/negocio/proyectos";
import { fechaBogota } from "@/lib/negocio/ventas";
import type { Miembro, Proyecto } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { SoloPara, fechaCorta, nombreVisible } from "../comun";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { Avatar } from "../PerfilMiembro";
import { hoyNegocio } from "../cobros/piezas";
import { ModuloServiciosApagado } from "./Cotizaciones";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

export function Horas() {
  return (
    <SoloPara permiso="ver_equipo">
      <Contenido />
    </SoloPara>
  );
}

/** Proyectos donde puedo registrar horas: gestores, los activos; el Miembro, donde tiene una tarea */
function useProyectosParaHoras(): Proyecto[] {
  const { datos } = useNegocio();
  const d = datos?.proyectos;
  return useMemo(() => {
    if (!d || !datos) return [];
    const activos = d.proyectos.filter((p) => p.estado !== "terminado");
    if (puede(datos.yo.rol, "editar_dinero")) return activos;
    const mios = new Set(d.tareas.filter((t) => t.responsable_id === datos.yo.id).map((t) => t.proyecto_id));
    return activos.filter((p) => mios.has(p.id));
  }, [d, datos]);
}

function Contenido() {
  const { datos } = useNegocio();
  const gestor = puede(datos?.yo.rol, "editar_dinero");
  const [persona, setPersona] = useState<string>("yo");
  const [manual, setManual] = useState(false);
  const d = datos?.proyectos;
  const hoy = hoyNegocio();
  const horas = useMemo(() => {
    const todas = d?.horas ?? [];
    if (!datos) return [];
    if (persona === "todos") return todas;
    const id = persona === "yo" ? datos.yo.id : persona;
    return todas.filter((h) => h.miembro_id === id);
  }, [d, datos, persona]);
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.servicios) return <ModuloServiciosApagado />;
  if (!d) return null;
  const semana = horas.filter((h) => fechaBogota(h.inicio ?? h.created_at) >= addDays(hoy, -6));
  const porDia = new Map<string, typeof horas>();
  for (const h of [...horas].sort((a, b) => (b.inicio ?? b.created_at).localeCompare(a.inicio ?? a.created_at)).slice(0, 60)) {
    const f = fechaBogota(h.inicio ?? h.created_at);
    porDia.set(f, [...(porDia.get(f) ?? []), h]);
  }
  const proyectoDe = (id: string | null) => d.proyectos.find((p) => p.id === id)?.nombre ?? "Sin proyecto";
  const miembro = (id: string) => datos.miembros.find((m) => m.id === id);
  const equipoSemana = gestor
    ? [...d.horas.filter((h) => fechaBogota(h.inicio ?? h.created_at) >= addDays(hoy, -6)).reduce((m, h) => m.set(h.miembro_id, (m.get(h.miembro_id) ?? 0) + h.minutos), new Map<string, number>())].sort((a, b) => b[1] - a[1])
    : [];

  return (
    <>
      <PageHeader title="Horas" subtitle={gestor ? "Lo que trabaja el equipo en cada proyecto." : "Lo que trabajas en cada proyecto."}>
        <Button variant="secondary" onClick={() => setManual(true)}>
          <Plus size={18} /> Registrar a mano
        </Button>
      </PageHeader>

      <Cronometro />

      <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="card p-5">
          <p className="text-[13px] text-muted">{persona === "todos" ? "El equipo" : persona === "yo" ? "Tú" : nombreVisible(miembro(persona)?.nombre_visible)}, últimos 7 días</p>
          <p className="figure mt-1 text-[32px] font-bold leading-tight">{formatoHoras(minutosDe(semana))}</p>
        </div>
        {gestor && equipoSemana.length ? (
          <div className="card p-5">
            <p className="mb-2 text-[13px] text-muted">Por persona, últimos 7 días</p>
            <ul className="flex flex-wrap gap-2">
              {equipoSemana.map(([mid, min]) => {
                const m = miembro(mid);
                return (
                  <li key={mid} className="inline-flex items-center gap-2 rounded-full bg-bg-2 py-1 pl-1 pr-3 text-[13px]">
                    {m ? <Avatar miembro={m} size={26} /> : null}
                    {nombreVisible(m?.nombre_visible)} · <span className="font-bold">{formatoHoras(min)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>

      {gestor ? (
        <label className="mb-3 inline-flex items-center gap-2 text-[13px]">
          <span className="text-muted">Ver horas de</span>
          <select value={persona} onChange={(e) => setPersona(e.target.value)} className="focus-ring h-9 cursor-pointer rounded-full bg-card px-3 text-[13px] font-medium">
            <option value="yo">Mías</option>
            <option value="todos">Todo el equipo</option>
            {datos.miembros
              .filter((m) => m.rol !== "contador" && m.id !== datos.yo.id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {nombreVisible(m.nombre_visible)}
                </option>
              ))}
          </select>
        </label>
      ) : null}

      {porDia.size ? (
        <div className="flex flex-col gap-3">
          {[...porDia].sort((a, b) => b[0].localeCompare(a[0])).map(([fecha, lista]) => (
            <section key={fecha} className="card p-2 sm:p-3" aria-label={`Horas del ${fechaCorta(fecha)}`}>
              <div className="flex items-baseline justify-between gap-3 px-3 pb-1 pt-2">
                <h2 className="text-[14px] font-bold">{fecha === hoy ? "Hoy" : fechaCorta(fecha)}</h2>
                <p className="num text-[14px] font-bold">{formatoHoras(minutosDe(lista))}</p>
              </div>
              <ul className="flex flex-col">
                {lista.map((h) => (
                  <FilaHoras key={h.id} id={h.id} proyecto={proyectoDe(h.proyecto_id)} nota={h.nota} minutos={h.minutos} cronometro={h.origen === "cronometro"} persona={persona === "todos" ? miembro(h.miembro_id) : undefined} borrable={gestor || h.miembro_id === datos.yo.id} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <Timer size={28} aria-hidden />
          <p className="text-[16px] font-bold">Sin horas registradas</p>
          <p className="max-w-md text-[14px] text-muted">Prende el cronómetro cuando empieces a trabajar en un proyecto, o registra el tiempo a mano.</p>
        </div>
      )}

      {manual ? <ModalHorasManual onClose={() => setManual(false)} onListo={() => setManual(false)} /> : null}
    </>
  );
}

function FilaHoras({ id, proyecto, nota, minutos, cronometro, persona: p, borrable }: { id: string; proyecto: string; nota: string | null; minutos: number; cronometro: boolean; persona?: Miembro; borrable: boolean }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  return (
    <li className="flex items-center gap-3 rounded-[16px] px-3 py-2.5 hover:bg-bg-2">
      {p ? <Avatar miembro={p} size={30} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px]">{proyecto}</span>
        <span className="block text-[12px] text-muted">{[p ? nombreVisible(p.nombre_visible) : null, nota, cronometro ? "con cronómetro" : null].filter(Boolean).join(" · ") || "Sin nota"}</span>
      </span>
      <span className="num shrink-0 text-[14.5px] font-bold">{formatoHoras(minutos)}</span>
      {borrable ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Borrar ${formatoHoras(minutos)} de ${proyecto}`}
          onClick={async () => {
            try {
              await adaptador.borrarHoras(id);
              await recargar();
              toast("Registro borrado.");
            } catch (e) {
              toast(mensajeDeError(e));
            }
          }}
        >
          <Trash2 size={15} />
        </Button>
      ) : null}
    </li>
  );
}

/** El cronómetro vive en este dispositivo: si cierras la página sigue contando */
function Cronometro() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const proyectos = useProyectosParaHoras();
  const negocioId = datos?.negocio.id ?? "";
  const [activo, setActivo] = useState<CronometroActivo | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [proyectoId, setProyectoId] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // El cronómetro guardado en este dispositivo (solo existe en el navegador)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActivo(leerCronometro(negocioId));
  }, [negocioId]);
  useEffect(() => {
    if (!activo) return;
    const t = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [activo]);
  if (!datos) return null;

  const empezar = () => {
    if (!proyectos.length && !puede(datos.yo.rol, "editar_dinero")) return setError("Necesitas una tarea en un proyecto para registrar horas ahí.");
    const c: CronometroActivo = { negocioId, proyectoId: proyectoId || null, nota: nota.trim(), inicio: new Date().toISOString() };
    guardarCronometro(c);
    setActivo(c);
    setAhora(Date.now());
    setError(null);
  };
  const detener = async () => {
    if (!activo) return;
    const fin = new Date().toISOString();
    if (Date.parse(fin) - Date.parse(activo.inicio) < 60_000) {
      guardarCronometro(null);
      setActivo(null);
      return toast("Menos de un minuto: no se guardó.");
    }
    try {
      await adaptador.registrarHoras(negocioId, { miembro_id: datos.yo.id, proyecto_id: activo.proyectoId, inicio: activo.inicio, fin, minutos: Math.max(1, Math.round((Date.parse(fin) - Date.parse(activo.inicio)) / 60000)), nota: activo.nota || null, origen: "cronometro" });
      guardarCronometro(null);
      setActivo(null);
      setNota("");
      await recargar();
      toast("Horas guardadas.");
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const descartar = () => {
    guardarCronometro(null);
    setActivo(null);
  };

  const segundos = activo ? (ahora - Date.parse(activo.inicio)) / 1000 : 0;
  const nombreProyecto = activo ? (datos.proyectos?.proyectos.find((p) => p.id === activo.proyectoId)?.nombre ?? "Sin proyecto") : null;

  return (
    <section className="card animate-in mb-3 p-5 sm:p-6" style={activo ? { background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" } : undefined} aria-labelledby="cronometro">
      <h2 id="cronometro" className="text-[16px] font-bold">
        Cronómetro
      </h2>
      {activo ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="figure num text-[44px] font-bold leading-none" aria-live="off">
              {relojCronometro(segundos)}
            </p>
            <p className="mt-2 text-[14px]">
              {nombreProyecto}
              {activo.nota ? ` · ${activo.nota}` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={descartar}>
              <X size={16} /> Descartar
            </Button>
            <button type="button" className={claseBotonCobalto} style={{ background: "var(--char-ink)", color: "#fff" }} onClick={() => void detener()}>
              <Pause size={18} /> Detener y guardar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Proyecto">
            {(id) => (
              <select id={id} value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} className={claseSelect}>
                {puede(datos.yo.rol, "editar_dinero") ? <option value="">Sin proyecto</option> : <option value="">Elige un proyecto</option>}
                {proyectos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="¿En qué? (opcional)">{(id) => <Input id={id} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Ej.: Bocetos" />}</Field>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={empezar} disabled={!puede(datos.yo.rol, "editar_dinero") && !proyectoId}>
            <Play size={18} /> Empezar
          </button>
        </div>
      )}
      {error ? (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/** Registrar horas a mano: proyecto, día y duración («1:30», «1,5» o «90 min») */
export function ModalHorasManual({ proyectoInicial, onClose, onListo }: { proyectoInicial?: string; onClose: () => void; onListo: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const proyectos = useProyectosParaHoras();
  const gestor = puede(datos?.yo.rol, "editar_dinero");
  const [proyectoId, setProyectoId] = useState(proyectoInicial ?? proyectos[0]?.id ?? "");
  const [fecha, setFecha] = useState(hoyNegocio());
  const [duracion, setDuracion] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const minutos = leerDuracion(duracion);
  const guardar = async () => {
    if (!datos) return;
    if (!gestor && !proyectoId) return setError("Elige el proyecto.");
    if (!minutos) return setError("Escribe cuánto tiempo: 1:30, 1,5 o 90 min.");
    if (fecha > hoyNegocio()) return setError("No se registran horas en el futuro.");
    try {
      // Hoy: termina ahora. Otro día: empieza a las 8 a. m. de Colombia (queda en el día correcto)
      const fin = fecha === hoyNegocio() ? new Date() : new Date(Date.parse(`${fecha}T08:00:00-05:00`) + minutos * 60000);
      const inicio = new Date(fin.getTime() - minutos * 60000);
      await adaptador.registrarHoras(datos.negocio.id, { miembro_id: datos.yo.id, proyecto_id: proyectoId || null, inicio: inicio.toISOString(), fin: fin.toISOString(), minutos, nota: nota.trim() || null, origen: "manual" });
      await recargar();
      if (fecha !== hoyNegocio()) toast(`Registradas ${formatoHoras(minutos)}.`);
      onListo();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar horas"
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
        <Field label="Proyecto" className="sm:col-span-2" hint={!gestor && !proyectos.length ? "Necesitas una tarea en un proyecto para registrar horas ahí." : undefined}>
          {(id) => (
            <select id={id} value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} className={claseSelect}>
              {gestor ? <option value="">Sin proyecto</option> : null}
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="¿Cuánto tiempo?" hint={minutos ? formatoHoras(minutos) : "Ej.: 1:30, 1,5 o 90 min"}>
          {(id) => <Input id={id} value={duracion} onChange={(e) => setDuracion(e.target.value)} placeholder="1:30" autoFocus />}
        </Field>
        <Field label="Día">{(id) => <Input id={id} type="date" value={fecha} max={hoyNegocio()} onChange={(e) => setFecha(e.target.value)} />}</Field>
        <Field label="¿En qué? (opcional)" className="sm:col-span-2">
          {(id) => <Input id={id} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} />}
        </Field>
      </div>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
