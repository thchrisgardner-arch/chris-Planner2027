"use client";

import { pagosPlaneados } from "@/lib/negocio/pagos";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, Pencil, Plus, Repeat, Trash2, Wallet } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import {
  CATEGORIAS_GASTO,
  CATEGORIAS_INGRESO,
  CATEGORIA_SUELDO,
  alertasCaja,
  cuandoTexto,
  enPesos,
  eventosFuturos,
  fijosMensuales,
  horizontes,
  ocurrencias,
  proyectar,
  saldoBolsillo,
  saldoHoy,
  sueldoSugerido,
  type AlertaCaja,
} from "@/lib/negocio/caja";
import { formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import { RECURRENCIA_NOMBRE, type DatosNegocio, type Movimiento, type NuevoMovimiento, type Recurrencia } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { filasFiado } from "@/lib/negocio/fiado";
import { GraficaCaja } from "./GraficaCaja";

export const AVISO_CONTADOR = "Poku Poku te ayuda a organizarte; no reemplaza a tu contador.";

/** Todo lo que la caja necesita, calculado una vez */
export function useCaja(datos: DatosNegocio | null) {
  const hoy = hoyNegocio();
  return useMemo(() => {
    const f = datos?.finanzas;
    if (!f) return null;
    const saldo = saldoHoy(f, hoy);
    const bolsillo = saldoBolsillo(f, hoy);
    const disponible = saldo - bolsillo;
    const fiados = datos?.fiado ? filasFiado(datos.fiado, datos.cartera?.clientes ?? [], hoy) : [];
    const inv = datos?.negocio.modulos_activos.inventario ? datos.inventario : null;
    const nomina = datos?.pagos ? pagosPlaneados(datos.pagos.empleados, datos.pagos.pagos, [], [], hoy, 90).filter((p) => !p.pagado) : [];
    const eventos = eventosFuturos(f, datos?.cartera ?? null, hoy, 90, fiados, inv?.deudas ?? [], inv?.proveedores ?? [], nomina);
    const puntos = proyectar(disponible, eventos, hoy, 90);
    const colchon = fijosMensuales(f);
    return {
      f,
      saldo,
      bolsillo,
      disponible,
      eventos,
      puntos,
      horizontes: horizontes(puntos),
      alertas: alertasCaja(disponible, eventos, hoy, 90),
      colchon,
      sueldo: sueldoSugerido(puntos, colchon),
    };
  }, [datos, hoy]);
}

export function CajaNegocio() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos } = useNegocio();
  const caja = useCaja(datos);
  const [modal, setModal] = useState<"saldo" | "movimiento" | "fijo" | "sueldo" | null>(null);
  const [editando, setEditando] = useState<Movimiento | null>(null);
  if (!datos || !caja) return null;
  const edita = puede(datos.yo.rol, "editar_dinero");
  const esDueno = datos.yo.rol === "dueno";
  const hoy = hoyNegocio();
  const fijos = caja.f.movimientos.filter((m) => m.es_fijo);
  const programados = caja.f.movimientos.filter((m) => !m.es_fijo && m.fecha > hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const recientes = caja.f.movimientos.filter((m) => !m.es_fijo && m.fecha <= hoy).slice(0, 8);

  return (
    <>
      <PageHeader title="Caja" subtitle="Cuánto tienes, cuánto vas a tener y si te alcanza.">
        {edita ? (
          <button type="button" onClick={() => setModal("movimiento")} className={claseBotonCobalto} style={estiloBotonCobalto}>
            <Plus size={18} /> Registrar movimiento
          </button>
        ) : null}
      </PageHeader>

      {!caja.f.caja ? (
        <section className="card animate-in mb-3 flex flex-wrap items-center gap-4 p-5 sm:p-6" style={{ background: "var(--char-cobalt-soft)" }}>
          <Wallet size={28} style={{ color: "var(--char-cobalt-ink)" }} aria-hidden />
          <div className="min-w-0 flex-1" style={{ color: "var(--char-cobalt-ink)" }}>
            <h2 className="text-[16px] font-bold">¿Cuánto tienes hoy en las cuentas del negocio?</h2>
            <p className="mt-1 text-[13.5px]">Con ese punto de partida, la caja proyecta los próximos 90 días.</p>
          </div>
          {edita ? (
            <button type="button" onClick={() => setModal("saldo")} className={claseBotonCobalto} style={estiloBotonCobalto}>
              Escribir mi saldo
            </button>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
        <section className="card animate-in flex flex-col p-5 sm:p-6 md:col-span-2 xl:col-span-3" aria-labelledby="disponible">
          <h2 id="disponible" className="text-[16px] font-bold">
            Disponible hoy
          </h2>
          <p className="figure mt-5 whitespace-nowrap text-[32px] sm:text-[48px]" style={caja.disponible < 0 ? { color: "var(--status-late-ink)" } : undefined} title={formatoMonto(caja.disponible)}>
            {formatoKpi(caja.disponible)}
          </p>
          <p className="mt-2 text-[13.5px] text-muted">
            {formatoMonto(caja.saldo)} en cuentas, menos {formatoMonto(caja.bolsillo)} apartado para impuestos.
          </p>
          {caja.f.caja ? (
            <p className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-[12.5px] text-dim">
              Saldo registrado el {fechaCorta(caja.f.caja.fecha_base)}
              {edita ? (
                <button type="button" onClick={() => setModal("saldo")} className="focus-ring cursor-pointer rounded-full bg-bg-2 px-3 py-1 text-[12.5px] font-medium text-fg hover:bg-elev">
                  Actualizar saldo
                </button>
              ) : null}
            </p>
          ) : null}
        </section>
        {caja.horizontes.map((h) => (
          <section key={h.dias} className="card animate-in flex flex-col p-5 sm:p-6 xl:col-span-3" aria-label={`En ${h.dias} días`}>
            <h2 className="text-[16px] font-bold">En {h.dias} días</h2>
            <p className="figure mt-5 whitespace-nowrap text-[28px] sm:text-[40px]" style={h.saldo < 0 ? { color: "var(--status-late-ink)" } : undefined} title={formatoMonto(h.saldo)}>
              {formatoKpi(h.saldo)}
            </p>
            <div className="mt-auto pt-3">
              {h.minimo < 0 ? (
                <EtiquetaEstado estado="late">Te faltaría el {fechaCorta(h.fechaMinimo)}</EtiquetaEstado>
              ) : (
                <p className="text-[12.5px] text-muted">
                  Lo más bajo: {formatoMonto(h.minimo)} el {fechaCorta(h.fechaMinimo)}
                </p>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="card animate-in p-5 sm:p-6 xl:col-span-8" aria-labelledby="proyeccion">
          <h2 id="proyeccion" className="text-[16px] font-bold">
            Caja proyectada
          </h2>
          <p className="mt-1 text-[13px] text-muted">Disponible día a día con tus cobros, gastos fijos y programados. Pasa el cursor para ver cada día.</p>
          <div className="mt-4">
            <GraficaCaja puntos={caja.puntos} />
          </div>
        </section>
        <AlertasCaja alertas={caja.alertas} className="xl:col-span-4" />
      </div>

      {esDueno ? <SueldoDueno sugerido={caja.sueldo} colchon={caja.colchon} onRegistrar={() => setModal("sueldo")} /> : null}

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
        <section className="card animate-in p-5 sm:p-6" aria-labelledby="fijos">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="fijos" className="text-[16px] font-bold">
                Gastos e ingresos fijos
              </h2>
              <p className="mt-1 text-[13px] text-muted">Se repiten solos en la proyección. Un mes de gastos fijos: {formatoMonto(caja.colchon)}.</p>
            </div>
            {edita ? (
              <Button size="sm" onClick={() => setModal("fijo")}>
                <Plus size={16} /> Fijo
              </Button>
            ) : null}
          </div>
          <ListaMovimientos movimientos={fijos} vacio="Agrega la nómina, el arriendo o el software que pagas cada mes." fijo edita={edita} onEditar={setEditando} hoy={hoy} />
        </section>
        <section className="card animate-in p-5 sm:p-6" aria-labelledby="movs">
          <h2 id="movs" className="text-[16px] font-bold">
            Movimientos
          </h2>
          {programados.length ? (
            <>
              <p className="mt-3 text-[12.5px] font-bold text-muted">Programados</p>
              <ListaMovimientos movimientos={programados} edita={edita} onEditar={setEditando} hoy={hoy} />
            </>
          ) : null}
          <p className="mt-3 text-[12.5px] font-bold text-muted">Recientes</p>
          <ListaMovimientos movimientos={recientes} vacio="Los pagos de tus cobros aparecen aquí solos." edita={edita} onEditar={setEditando} hoy={hoy} />
        </section>
      </div>

      <p className="mt-6 text-[12.5px] text-dim">{AVISO_CONTADOR} La caja proyecta en pesos; los cobros en dólares entran cuando registres cuánto llegó.</p>

      {modal === "saldo" ? <ModalSaldo onClose={() => setModal(null)} /> : null}
      {modal === "movimiento" ? <ModalMovimiento onClose={() => setModal(null)} /> : null}
      {modal === "fijo" ? <ModalMovimiento fijo onClose={() => setModal(null)} /> : null}
      {modal === "sueldo" ? <ModalMovimiento sueldo={caja.sueldo} onClose={() => setModal(null)} /> : null}
      {editando ? <ModalMovimiento movimiento={editando} onClose={() => setEditando(null)} /> : null}
    </>
  );
}

/** «En 3 semanas te faltan $1.200.000 para la nómina si Cliente X no paga» */
export function AlertasCaja({ alertas, className }: { alertas: AlertaCaja[]; className?: string }) {
  const hoy = hoyNegocio();
  return (
    <section className={cn("card animate-in p-5 sm:p-6", className)} style={{ background: "var(--char-cobalt-soft)" }} aria-labelledby="alertas-caja">
      <div className="flex items-start gap-3">
        <Asistente id="centavo" size={60} decorativo animado pose={alertas.length ? "preocupado" : "feliz"} />
        <div className="min-w-0" style={{ color: "var(--char-cobalt-ink)" }}>
          <h2 id="alertas-caja" className="text-[16px] font-bold">
            {alertas.length ? "Ojo con la caja" : "La caja aguanta"}
          </h2>
          <p className="mt-1 text-[13.5px] leading-snug">{alertas.length ? "Centavo revisó los próximos 90 días." : "Con lo que esperas cobrar, cubres tus gastos de los próximos 90 días."}</p>
        </div>
      </div>
      {alertas.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {alertas.map((a, i) => (
            <li key={i} className="rounded-[16px] bg-bg p-3 text-[14px]">
              <p className="flex items-start gap-2">
                <CircleAlert size={18} className="mt-0.5 shrink-0" style={{ color: a.nivel === "late" ? "var(--status-late)" : "var(--status-warn)" }} aria-hidden />
                <span>
                  <span className="font-bold">
                    {cuandoTexto(a.fecha, hoy)} te faltan {formatoMonto(a.falta)}
                  </span>{" "}
                  para {a.gasto.toLowerCase().startsWith("tus") ? a.gasto : `«${a.gasto}»`}
                  {a.siNoPaga ? ` si ${a.siNoPaga} no paga.` : ", aunque todos te paguen a tiempo."}
                </span>
              </p>
              {a.siNoPaga ? (
                <Link href="/negocio/cobros" className="focus-ring mt-2 inline-flex h-8 items-center rounded-full bg-card px-3 text-[13px] font-medium hover:bg-elev">
                  Escribirle a {a.siNoPaga}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function SueldoDueno({ sugerido, colchon, onRegistrar }: { sugerido: number; colchon: number; onRegistrar: () => void }) {
  return (
    <section className="card animate-in mt-3 flex flex-wrap items-center gap-4 p-5 sm:p-6" aria-labelledby="sueldo">
      <div className="min-w-0 flex-1 basis-[260px]">
        <h2 id="sueldo" className="text-[16px] font-bold">
          Tu sueldo
        </h2>
        {sugerido > 0 ? (
          <p className="mt-1 text-[13.5px] text-muted">
            Puedes pagarte hasta <span className="font-bold text-fg">{formatoMonto(sugerido)}</span> sin quedarte corto en los próximos 60 días, dejando un colchón de un mes de gastos fijos ({formatoMonto(colchon)}).
          </p>
        ) : (
          <p className="mt-1 text-[13.5px] text-muted">Por ahora la caja no da para sueldo sin quedarte corto. Cuando entren los cobros pendientes, Centavo vuelve a calcular.</p>
        )}
        <p className="mt-1 text-[12.5px] text-dim">Se registra como gasto «Sueldo del dueño» del negocio. No pasa a tu espacio Personal.</p>
      </div>
      <button type="button" onClick={onRegistrar} className={claseBotonCobalto} style={estiloBotonCobalto}>
        Registrar mi sueldo
      </button>
    </section>
  );
}

function ListaMovimientos({
  movimientos,
  vacio,
  fijo,
  edita,
  onEditar,
  hoy,
}: {
  movimientos: Movimiento[];
  vacio?: string;
  fijo?: boolean;
  edita: boolean;
  onEditar: (m: Movimiento) => void;
  hoy: string;
}) {
  const { adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  if (!movimientos.length) return vacio ? <p className="mt-3 rounded-[14px] bg-bg-2 px-3 py-2.5 text-[13px] text-muted">{vacio}</p> : null;
  const borrar = async (m: Movimiento) => {
    if (!(await confirm({ title: `¿Borrar «${m.descripcion || m.categoria}»?`, description: m.cobro_id ? "Es el pago de un cobro: el cobro vuelve a quedar pendiente por ese valor." : undefined, confirmLabel: "Borrar", destructive: true }))) return;
    try {
      await adaptador.borrarMovimiento(m.id);
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  return (
    <ul className="mt-2 flex flex-col">
      {movimientos.map((m) => {
        const v = enPesos(m);
        const proxima = fijo ? ocurrencias(m.fecha, m.recurrencia, addDays(hoy, -1), addDays(hoy, 400))[0] : null;
        return (
          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-[14px] py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bg-2">
              {fijo ? <Repeat size={16} aria-hidden /> : m.tipo === "ingreso" ? <ArrowDownLeft size={16} aria-hidden /> : <ArrowUpRight size={16} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1 basis-[140px]">
              <span className="block text-[14px] font-medium">{m.descripcion || m.categoria}</span>
              <span className="block text-[12.5px] text-muted">
                {m.categoria}
                {fijo ? ` · ${RECURRENCIA_NOMBRE[m.recurrencia ?? "mensual"].toLowerCase()}${proxima ? `, próximo el ${fechaCorta(proxima)}` : ""}` : ` · ${fechaCorta(m.fecha)}`}
              </span>
            </span>
            <span className={cn("num text-[14px] font-bold", m.tipo === "ingreso" && "text-brand-soft")}>
              {m.tipo === "ingreso" ? "+" : "−"}
              {v !== null ? formatoMonto(v) : formatoMonto(m.monto, m.moneda)}
            </span>
            {edita && !m.cobro_id ? (
              <span className="flex">
                <Button size="icon-sm" variant="ghost" aria-label={`Editar ${m.descripcion || m.categoria}`} onClick={() => onEditar(m)}>
                  <Pencil size={15} />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Borrar ${m.descripcion || m.categoria}`} onClick={() => void borrar(m)}>
                  <Trash2 size={15} />
                </Button>
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function ModalSaldo({ onClose }: { onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [monto, setMonto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = leerMonto(monto);
    if (m === null) return setError("Escribe cuánto tienes hoy (puede ser 0).");
    try {
      await adaptador.guardarSaldo(datos!.negocio.id, m, hoyNegocio());
      await recargar();
      toast("Saldo actualizado. La caja ya proyecta desde hoy.");
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  return (
    <Modal open onClose={onClose} title="Saldo de hoy" description="Suma lo que tiene el negocio hoy en sus cuentas y billeteras.">
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <Field label="¿Cuánto tienes hoy? (COP)" error={error}>
          {(id) => <Input id={id} inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="Ej.: 4.200.000" autoFocus />}
        </Field>
        <button type="submit" className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          Guardar saldo
        </button>
      </form>
    </Modal>
  );
}

/** Registrar o editar un movimiento: puntual, programado (fecha futura), fijo, o el sueldo del dueño */
function ModalMovimiento({ movimiento, fijo, sueldo, onClose }: { movimiento?: Movimiento; fijo?: boolean; sueldo?: number; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const esDueno = datos?.yo.rol === "dueno";
  const [tipo, setTipo] = useState<"gasto" | "ingreso">(movimiento?.tipo ?? "gasto");
  const [categoria, setCategoria] = useState(movimiento?.categoria ?? (sueldo !== undefined ? CATEGORIA_SUELDO : fijo ? "Nómina" : "Otros gastos"));
  const [descripcion, setDescripcion] = useState(movimiento?.descripcion ?? "");
  const [monto, setMonto] = useState(movimiento ? formatoMonto(movimiento.monto).slice(1) : sueldo ? formatoMonto(sueldo).slice(1) : "");
  const [fecha, setFecha] = useState(movimiento?.fecha ?? hoyNegocio());
  const [repite, setRepite] = useState(movimiento?.es_fijo ?? !!fijo);
  const [recurrencia, setRecurrencia] = useState<Recurrencia>(movimiento?.recurrencia ?? "mensual");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const categorias = (tipo === "gasto" ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO).filter((c) => c !== CATEGORIA_SUELDO || esDueno || categoria === CATEGORIA_SUELDO);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = leerMonto(monto);
    if (!m) return setError("Escribe el monto.");
    setGuardando(true);
    const datosMov: NuevoMovimiento = { tipo, categoria, descripcion: descripcion.trim() || null, moneda: "COP", monto: m, fecha, es_fijo: repite, recurrencia: repite ? recurrencia : null };
    try {
      if (movimiento) await adaptador.actualizarMovimiento(movimiento.id, datosMov);
      else await adaptador.crearMovimiento(datos!.negocio.id, datosMov);
      await recargar();
      toast(categoria === CATEGORIA_SUELDO ? "Sueldo registrado en el negocio." : movimiento ? "Movimiento actualizado." : "Movimiento registrado.");
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={sueldo !== undefined ? "Registrar mi sueldo" : movimiento ? "Editar movimiento" : repite ? "Nuevo fijo" : "Registrar movimiento"}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        {sueldo === undefined ? (
          <ChoiceGroup<"gasto" | "ingreso">
            value={tipo}
            onChange={(t) => {
              setTipo(t);
              setCategoria(t === "gasto" ? "Otros gastos" : "Otros ingresos");
            }}
            options={[
              { value: "gasto", label: "Gasto" },
              { value: "ingreso", label: "Ingreso" },
            ]}
          />
        ) : null}
        {sueldo === undefined ? (
          <Field label="Categoría">
            {(id) => (
              <Select id={id} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                {categorias.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Field label="Descripción (opcional)">{(id) => <Input id={id} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={120} placeholder={sueldo !== undefined ? "Ej.: Sueldo de diciembre" : "Ej.: Arriendo de la oficina"} />}</Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Monto (COP)" error={error}>
            {(id) => <Input id={id} inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="1.200.000" />}
          </Field>
          <Field label={repite ? "Primera fecha" : "Fecha"} hint={!repite && fecha > hoyNegocio() ? "Fecha futura: queda programado." : undefined}>
            {(id) => <Input id={id} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />}
          </Field>
        </div>
        {sueldo === undefined ? (
          <div className="flex flex-wrap items-center gap-3 rounded-[16px] bg-bg-2 p-3">
            <Switch checked={repite} onChange={setRepite} label="Se repite" />
            <span className="text-[14px]">Se repite</span>
            {repite ? (
              <Select aria-label="Cada cuánto" value={recurrencia} onChange={(e) => setRecurrencia(e.target.value as Recurrencia)} className="ml-auto w-auto min-w-[160px]">
                {(Object.keys(RECURRENCIA_NOMBRE) as Recurrencia[]).map((r) => (
                  <option key={r} value={r}>
                    {RECURRENCIA_NOMBRE[r]}
                  </option>
                ))}
              </Select>
            ) : null}
          </div>
        ) : null}
        <button type="submit" disabled={guardando} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          {guardando ? "Guardando…" : movimiento ? "Guardar cambios" : "Registrar"}
        </button>
      </form>
    </Modal>
  );
}
