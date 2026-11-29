"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Info, ListPlus, Pencil, Trash2 } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { CATEGORIAS_IMPUESTOS, PLANTILLA_TRIBUTARIA, copiarAnio, proximasFechas, recordatoriosTic, saldoBolsillo, type RecordatorioTic } from "@/lib/negocio/caja";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import { REGIMEN_NOMBRE, type FechaTributaria, type NuevaFecha, type Regimen } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { MedidorSegmentado } from "@/components/graficas";
import { estimadoImpuestos } from "@/lib/negocio/graficas";
import { AVISO_CONTADOR } from "./Caja";

export function Impuestos() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const hoy = hoyNegocio();
  const f = datos?.finanzas;
  const [pct, setPct] = useState(String(f?.config.porcentaje_apartar ?? 0));
  const [regimen, setRegimen] = useState<Regimen | "">(f?.config.regimen ?? "");
  const [modal, setModal] = useState<"plantilla" | "fecha" | null>(null);
  const [editando, setEditando] = useState<FechaTributaria | null>(null);
  const anio = Number(hoy.slice(0, 4));
  const [anioVista, setAnioVista] = useState(anio);
  if (!datos || !f) return null;
  const edita = puede(datos.yo.rol, "editar_dinero");
  const bolsillo = saldoBolsillo(f, hoy);
  const estimado = estimadoImpuestos(f, datos.ventas?.ventas ?? [], hoy);
  const apartados = [...f.bolsillo].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);
  const anios = [...new Set([anio, anio + 1, ...f.fechas.map((x) => x.anio)])].sort();
  const delAnio = f.fechas.filter((x) => x.anio === anioVista).sort((a, b) => a.fecha.localeCompare(b.fecha));

  const guardarConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(pct.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 100) return toast("El porcentaje va de 0 a 100.", "error");
    try {
      await adaptador.guardarConfigImpuestos(datos.negocio.id, Math.round(n * 100) / 100, regimen || null);
      await recargar();
      toast(n > 0 ? `Listo: apartas el ${n} % de cada ingreso desde hoy.` : "Listo: ya no se aparta nada de los ingresos.");
    } catch (err) {
      toast(mensajeDeError(err), "error");
    }
  };

  return (
    <>
      <PageHeader title="Impuestos" subtitle="Lo que apartas para impuestos y seguridad social, y las fechas que no se te pueden pasar." />

      <p className="mb-3 flex items-start gap-2 rounded-[18px] px-4 py-3 text-[14px]" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} role="note">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          <span className="font-bold">{AVISO_CONTADOR}</span> Las fechas y los porcentajes los defines tú con tu contador.
        </span>
      </p>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="card animate-in flex flex-col p-5 sm:p-6 xl:col-span-5" aria-labelledby="bolsillo">
          <h2 id="bolsillo" className="text-[16px] font-bold">
            Bolsillo de impuestos
          </h2>
          <p className="figure mt-5 whitespace-nowrap text-[32px] sm:text-[48px]" title={formatoMonto(bolsillo)}>
            {formatoKpi(bolsillo)}
          </p>
          {estimado > 0 ? (
            <div className="mt-4">
              <MedidorSegmentado
                espacio="negocio"
                valor={bolsillo}
                maximo={estimado}
                ancho={220}
                etiqueta={`de lo estimado a pagar (${formatoMonto(estimado)})`}
                resumen={`Llevas apartado ${formatoMonto(bolsillo)} de ${formatoMonto(estimado)} estimados: el ${f.config.porcentaje_apartar} % de lo que entró este año`}
              />
              <p className="mt-1 text-[12px] text-muted">Estimado: el {f.config.porcentaje_apartar} % de lo que entró este año (ingresos y ventas). Lo real te lo dice tu contador.</p>
            </div>
          ) : null}
          <p className="mt-2 text-[13.5px] text-muted">
            {f.config.porcentaje_apartar > 0 ? `Apartas el ${f.config.porcentaje_apartar} % de cada ingreso.` : "Todavía no apartas nada de tus ingresos."} Es un bolsillo virtual: el dinero sigue en tus cuentas, pero la caja no lo cuenta como disponible.
          </p>
          {apartados.length ? (
            <ul className="mt-4 flex flex-col gap-1">
              {apartados.map((b) => {
                const m = f.movimientos.find((x) => x.id === b.movimiento_id);
                return (
                  <li key={b.id} className="flex items-center justify-between gap-3 text-[13.5px]">
                    <span className="min-w-0 text-muted">
                      {m?.descripcion || m?.categoria || "Ingreso"} · {fechaCorta(b.fecha)}
                    </span>
                    <span className="num font-bold">+{formatoMonto(b.monto_apartado)}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="mt-4 text-[12.5px] text-dim">
            Cuando pagues, regístralo en <Link href="/negocio/caja" className="underline underline-offset-4">Caja</Link> como gasto «{CATEGORIAS_IMPUESTOS.join("» o «")}»: sale del bolsillo.
          </p>
        </section>

        <form onSubmit={guardarConfig} className="card animate-in flex flex-col gap-4 p-5 sm:p-6 xl:col-span-3" aria-labelledby="config-imp">
          <h2 id="config-imp" className="text-[16px] font-bold">
            Cuánto apartar
          </h2>
          <Field label="Porcentaje de cada ingreso" hint="Pregúntale a tu contador cuánto te conviene.">
            {(id) => (
              <div className="relative">
                <Input id={id} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} disabled={!edita} className="pr-10" />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] text-muted">%</span>
              </div>
            )}
          </Field>
          <Field label="Régimen">
            {(id) => (
              <Select id={id} value={regimen} onChange={(e) => setRegimen(e.target.value as Regimen | "")} disabled={!edita}>
                <option value="">Sin definir</option>
                {(Object.keys(REGIMEN_NOMBRE) as Regimen[]).map((r) => (
                  <option key={r} value={r}>
                    {REGIMEN_NOMBRE[r]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {edita ? (
            <button type="submit" className={cn(claseBotonCobalto, "mt-auto self-start")} style={estiloBotonCobalto}>
              Guardar
            </button>
          ) : null}
        </form>

        <AvisosTic fechas={f.fechas} className="xl:col-span-4" />
      </div>

      <section className="card animate-in mt-3 p-5 sm:p-6" aria-labelledby="fechas">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="fechas" className="text-[16px] font-bold">
              Fechas tributarias
            </h2>
            <p className="mt-1 text-[13px] text-muted">Cambian cada año y según tu NIT: revísalas con el calendario de la DIAN o con tu contador.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Año" value={String(anioVista)} onChange={(e) => setAnioVista(Number(e.target.value))} className="w-auto min-w-[110px]">
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            {edita ? (
              <>
                <Button size="sm" onClick={() => setModal("plantilla")}>
                  <ListPlus size={16} /> Plantilla {anioVista}
                </Button>
                <Button size="sm" onClick={() => setModal("fecha")}>
                  <CalendarPlus size={16} /> Fecha
                </Button>
              </>
            ) : null}
          </div>
        </div>
        {delAnio.length ? (
          <ul className="mt-3 flex flex-col">
            {delAnio.map((x) => {
              const dias = Math.round((Date.parse(x.fecha) - Date.parse(hoy)) / 864e5);
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-3 rounded-[14px] py-2">
                  <span className="num w-[92px] shrink-0 text-[13.5px] font-bold">{fechaCorta(x.fecha)}</span>
                  <span className="min-w-0 flex-1 basis-[200px]">
                    <span className="block text-[14px]">{x.nombre}</span>
                    {x.descripcion ? <span className="block text-[12.5px] text-muted">{x.descripcion}</span> : null}
                  </span>
                  {dias < 0 ? (
                    <span className="text-[12.5px] text-muted">Ya pasó</span>
                  ) : dias <= x.recordar_dias_antes ? (
                    <EtiquetaEstado estado="warn">{dias === 0 ? "Hoy" : `En ${dias} ${dias === 1 ? "día" : "días"}`}</EtiquetaEstado>
                  ) : (
                    <span className="text-[12.5px] text-muted">Tic avisa {x.recordar_dias_antes} días antes</span>
                  )}
                  {edita ? <AccionesFecha fecha={x} onEditar={() => setEditando(x)} /> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 rounded-[14px] bg-bg-2 px-3 py-2.5 text-[13px] text-muted">
            Sin fechas para {anioVista}. {edita ? "Carga la plantilla de tu régimen y escribe los días, o agrega una fecha." : ""}
          </p>
        )}
      </section>

      {modal === "plantilla" ? <ModalPlantilla anio={anioVista} onClose={() => setModal(null)} /> : null}
      {modal === "fecha" ? <ModalFecha anio={anioVista} onClose={() => setModal(null)} /> : null}
      {editando ? <ModalFecha anio={editando.anio} fecha={editando} onClose={() => setEditando(null)} /> : null}
    </>
  );
}

/** Tic recuerda las fechas que se acercan (según los días de aviso de cada una) */
export function AvisosTic({ fechas, className, compacto }: { fechas: FechaTributaria[]; className?: string; compacto?: boolean }) {
  const hoy = hoyNegocio();
  const avisos: RecordatorioTic[] = recordatoriosTic(fechas, hoy);
  const proximas = proximasFechas(fechas, hoy, compacto ? 2 : 4).filter((x) => !avisos.some((a) => a.fecha.id === x.id));
  return (
    <section className={cn("card animate-in p-5 sm:p-6", className)} aria-labelledby="tic">
      <div className="flex items-start gap-3">
        <Asistente id="tic" size={60} decorativo animado pose={avisos.length ? "preocupado" : "idle"} />
        <div className="min-w-0">
          <h2 id="tic" className="text-[16px] font-bold">
            {avisos.length ? (avisos[0].dias === 0 ? `Hoy vence: ${avisos[0].fecha.nombre}` : `En ${avisos[0].dias} ${avisos[0].dias === 1 ? "día" : "días"} vence: ${avisos[0].fecha.nombre}`) : "Tic cuida tus fechas"}
          </h2>
          <p className="mt-1 text-[13.5px] text-muted">{avisos.length ? "Tic te lo recuerda a tiempo. Confírmalo con tu contador." : fechas.length ? "No hay nada por vencer en estos días." : "Agrega tus fechas tributarias y Tic te avisa antes."}</p>
        </div>
      </div>
      {avisos.length > 1 || proximas.length ? (
        <ul className="mt-4 flex flex-col gap-1.5">
          {avisos.slice(1).map((a) => (
            <li key={a.fecha.id} className="flex items-center justify-between gap-3 text-[13.5px]">
              <span className="min-w-0">{a.fecha.nombre}</span>
              <EtiquetaEstado estado="warn">{a.dias === 0 ? "Hoy" : `En ${a.dias} días`}</EtiquetaEstado>
            </li>
          ))}
          {proximas.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 text-[13.5px]">
              <span className="min-w-0 text-muted">{x.nombre}</span>
              <span className="num shrink-0 font-bold">{fechaCorta(x.fecha)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function AccionesFecha({ fecha, onEditar }: { fecha: FechaTributaria; onEditar: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  return (
    <span className="flex">
      <Button size="icon-sm" variant="ghost" aria-label={`Editar ${fecha.nombre}`} onClick={onEditar}>
        <Pencil size={15} />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Borrar ${fecha.nombre}`}
        onClick={async () => {
          if (!(await confirm({ title: `¿Borrar «${fecha.nombre}»?`, confirmLabel: "Borrar", destructive: true }))) return;
          try {
            await adaptador.borrarFecha(fecha.id);
            await recargar();
          } catch (e) {
            toast(mensajeDeError(e), "error");
          }
        }}
      >
        <Trash2 size={15} />
      </Button>
    </span>
  );
}

/** Plantilla editable: nombres del régimen + fechas que escribe la persona (o las del año anterior + 1) */
function ModalPlantilla({ anio, onClose }: { anio: number; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const f = datos!.finanzas!;
  const regimen: Regimen = f.config.regimen ?? "simple";
  const inicial = useMemo(() => {
    const previas = copiarAnio(f.fechas, anio - 1);
    const existentes = new Set(f.fechas.filter((x) => x.anio === anio).map((x) => x.nombre));
    const nombres = [...new Set([...PLANTILLA_TRIBUTARIA[regimen], ...previas.map((p) => p.nombre)])].filter((n) => !existentes.has(n));
    return nombres.map((nombre) => ({ nombre, fecha: previas.find((p) => p.nombre === nombre)?.fecha ?? "", incluir: true }));
  }, [f.fechas, anio, regimen]);
  const [filas, setFilas] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const listas = filas.filter((x) => x.incluir && x.fecha && x.nombre.trim());

  const guardar = async () => {
    setGuardando(true);
    try {
      const nuevas: NuevaFecha[] = listas.map((x) => ({ anio, nombre: x.nombre.trim(), fecha: x.fecha, descripcion: null, origen: "plantilla", recordar_dias_antes: 5 }));
      await adaptador.crearFechas(datos!.negocio.id, nuevas);
      await recargar();
      toast(`${nuevas.length} ${nuevas.length === 1 ? "fecha guardada" : "fechas guardadas"}. Tic te avisa 5 días antes.`);
      onClose();
    } catch (e) {
      toast(mensajeDeError(e), "error");
      setGuardando(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Plantilla ${anio}`} description={`${REGIMEN_NOMBRE[regimen]}. Escribe el día de cada una según el calendario DIAN de tu NIT. Puedes cambiar los nombres o quitar las que no te aplican.`} size="lg">
      <div className="flex flex-col gap-2">
        {filas.length ? (
          filas.map((x, i) => (
            <div key={i} className="grid grid-cols-[auto_1fr] items-center gap-2 sm:grid-cols-[auto_1fr_170px]">
              <input
                type="checkbox"
                aria-label={`Incluir ${x.nombre}`}
                checked={x.incluir}
                onChange={(e) => setFilas((fs) => fs.map((y, j) => (j === i ? { ...y, incluir: e.target.checked } : y)))}
                className="h-[18px] w-[18px] cursor-pointer accent-[#0a0a0a]"
              />
              <Input aria-label="Nombre" value={x.nombre} onChange={(e) => setFilas((fs) => fs.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)))} />
              <Input
                aria-label={`Fecha de ${x.nombre}`}
                type="date"
                min={`${anio}-01-01`}
                max={`${anio + 1}-12-31`}
                value={x.fecha}
                onChange={(e) => setFilas((fs) => fs.map((y, j) => (j === i ? { ...y, fecha: e.target.value } : y)))}
                className="col-span-2 sm:col-span-1"
              />
            </div>
          ))
        ) : (
          <p className="text-[13.5px] text-muted">Ya tienes todas las fechas de la plantilla para {anio}.</p>
        )}
        <button
          type="button"
          onClick={() => setFilas((fs) => [...fs, { nombre: "", fecha: "", incluir: true }])}
          className="focus-ring mt-1 self-start rounded-full px-1 text-[13.5px] font-medium underline underline-offset-4"
        >
          Agregar otra
        </button>
        <button type="button" onClick={guardar} disabled={guardando || !listas.length} className={cn(claseBotonCobalto, "mt-2 self-start")} style={estiloBotonCobalto}>
          {guardando ? "Guardando…" : `Guardar ${listas.length} ${listas.length === 1 ? "fecha" : "fechas"}`}
        </button>
      </div>
    </Modal>
  );
}

function ModalFecha({ anio, fecha, onClose }: { anio: number; fecha?: FechaTributaria; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const [nombre, setNombre] = useState(fecha?.nombre ?? "");
  const [dia, setDia] = useState(fecha?.fecha ?? "");
  const [descripcion, setDescripcion] = useState(fecha?.descripcion ?? "");
  const [aviso, setAviso] = useState(String(fecha?.recordar_dias_antes ?? 5));
  const [error, setError] = useState<string | null>(null);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !dia) return setError("Escribe el nombre y la fecha.");
    const d = Math.min(60, Math.max(0, Number(aviso) || 0));
    const datosFecha: NuevaFecha = { anio: Number(dia.slice(0, 4)) || anio, nombre: nombre.trim(), fecha: dia, descripcion: descripcion.trim() || null, origen: fecha?.origen ?? "manual", recordar_dias_antes: d };
    try {
      if (fecha) await adaptador.actualizarFecha(fecha.id, datosFecha);
      else await adaptador.crearFechas(datos!.negocio.id, [datosFecha]);
      await recargar();
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  return (
    <Modal open onClose={onClose} title={fecha ? "Editar fecha" : "Nueva fecha tributaria"}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <Field label="Nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} placeholder="Ej.: Pago de la PILA" autoFocus />}</Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Fecha" error={error}>
            {(id) => <Input id={id} type="date" value={dia} onChange={(e) => setDia(e.target.value)} />}
          </Field>
          <Field label="Tic avisa (días antes)">{(id) => <Input id={id} inputMode="numeric" value={aviso} onChange={(e) => setAviso(e.target.value)} />}</Field>
        </div>
        <Field label="Nota (opcional)">{(id) => <Input id={id} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={200} />}</Field>
        <button type="submit" className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          {fecha ? "Guardar cambios" : "Agregar fecha"}
        </button>
      </form>
    </Modal>
  );
}
