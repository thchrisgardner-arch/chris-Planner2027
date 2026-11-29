"use client";

/**
 * Cotizaciones (N4): crear, enviar por WhatsApp con su PDF y aprobar. Al aprobar nace el proyecto con su
 * presupuesto y, si quieres, los cobros (anticipo y saldo) que van a la cartera y a la caja proyectada.
 * El número, los totales y la aprobación los pone el servidor.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, Download, FileText, MessageCircle, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { enlaceWhatsApp, formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { leerCantidad } from "@/lib/negocio/inventario";
import { ESTADO_COTIZACION, cotizacionVencida, numeroCotizacion, resumenCotizaciones, tasaAprobacion, totalesCotizacion } from "@/lib/negocio/proyectos";
import type { Cotizacion, EstadoCotizacion } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { SoloPara, abrirPorUrl, fechaCorta } from "../comun";
import { EtiquetaEstado, PildoraCobalto, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { descargarCotizacionPdf } from "./pdfCotizacion";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

export function Cotizaciones() {
  return (
    <SoloPara permiso="editar_dinero">
      <Contenido />
    </SoloPara>
  );
}

/** Módulo apagado: lo dice (nunca borra datos) */
export function ModuloServiciosApagado() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-[17px] font-bold">El módulo de cotizaciones y proyectos está apagado</p>
      <p className="mt-2 text-[13.5px] text-muted">Enciéndelo en «Mi negocio», en la sección de módulos.</p>
    </div>
  );
}

type Filtro = EstadoCotizacion | "todas";

function Contenido() {
  const { datos } = useNegocio();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [editor, setEditor] = useState<Cotizacion | true | null>(null);
  const [detalle, setDetalle] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("nueva")) setEditor(true);
  }, []);
  const p = datos?.proyectos;
  const cotizaciones = useMemo(() => p?.cotizaciones ?? [], [p]);
  const hoy = hoyNegocio();
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.servicios) return <ModuloServiciosApagado />;
  if (!p) return null;
  const r = resumenCotizaciones(cotizaciones);
  const tasa = tasaAprobacion(cotizaciones);
  const lista = cotizaciones.filter((c) => filtro === "todas" || c.estado === filtro);
  const clienteDe = (id: string | null) => datos.cartera?.clientes.find((c) => c.id === id)?.nombre ?? "Sin cliente";
  const abierta = cotizaciones.find((c) => c.id === detalle) ?? null;

  return (
    <>
      <PageHeader title="Cotizaciones" subtitle="Cotiza, envíala por WhatsApp y, cuando te digan que sí, conviértela en proyecto y cobros.">
        <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setEditor(true)}>
          <Plus size={18} /> Nueva cotización
        </button>
      </PageHeader>

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra etiqueta="Por aprobar" valor={formatoKpi(r.enviada.total)} ayuda={`${r.enviada.cantidad} ${r.enviada.cantidad === 1 ? "enviada" : "enviadas"}`} />
        <Cifra etiqueta="Aprobado" valor={formatoKpi(r.aprobada.total)} ayuda={`${r.aprobada.cantidad} ${r.aprobada.cantidad === 1 ? "cotización" : "cotizaciones"}`} />
        <Cifra etiqueta="En borrador" valor={String(r.borrador.cantidad)} ayuda={formatoMonto(r.borrador.total)} />
        <Cifra etiqueta="Te dicen que sí" valor={tasa === null ? "—" : `${tasa} %`} ayuda="De las que ya tienen respuesta" />
      </div>

      <div className="mb-3">
        <ChoiceGroup<Filtro>
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "todas", label: "Todas" },
            { value: "borrador", label: "Borrador" },
            { value: "enviada", label: "Enviadas" },
            { value: "aprobada", label: "Aprobadas" },
            { value: "rechazada", label: "Rechazadas" },
          ]}
        />
      </div>

      {lista.length ? (
        <ul className="card animate-in flex flex-col p-2 sm:p-3">
          {lista.map((c) => {
            const e = ESTADO_COTIZACION[c.estado];
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setDetalle(c.id)} className="focus-ring flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] px-3 py-3 text-left hover:bg-bg-2">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-elev" aria-hidden>
                    <FileText size={18} />
                  </span>
                  <span className="min-w-0 flex-1 basis-[180px]">
                    <span className="block text-[15px] font-medium">
                      {numeroCotizacion(c.numero)} · {clienteDe(c.cliente_id)}
                    </span>
                    <span className="block text-[12.5px] text-muted">
                      {fechaCorta(c.created_at)}
                      {c.validez_hasta && c.estado !== "aprobada" ? ` · válida hasta el ${fechaCorta(c.validez_hasta)}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {cotizacionVencida(c, hoy) ? <EtiquetaEstado estado="late">Venció</EtiquetaEstado> : e.estado ? <EtiquetaEstado estado={e.estado}>{e.nombre}</EtiquetaEstado> : <PildoraCobalto>{e.nombre}</PildoraCobalto>}
                    <span className="num min-w-[110px] text-right text-[15px] font-bold">{formatoMonto(c.total, c.moneda)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <FileText size={28} aria-hidden />
          <p className="text-[16px] font-bold">{cotizaciones.length ? "No hay cotizaciones en este estado" : "Haz tu primera cotización"}</p>
          <p className="max-w-md text-[14px] text-muted">Agrega lo que vas a hacer, con cantidad y valor. Poku Poku suma, saca el IVA y te arma el PDF con el nombre de tu negocio.</p>
        </div>
      )}

      {editor ? <ModalEditor cotizacion={editor === true ? null : editor} onClose={() => setEditor(null)} onGuardada={(id) => setDetalle(id)} /> : null}
      {abierta && !editor ? <ModalDetalle cotizacion={abierta} onClose={() => setDetalle(null)} onEditar={() => setEditor(abierta)} /> : null}
    </>
  );
}

function Cifra({ etiqueta, valor, ayuda }: { etiqueta: string; valor: string; ayuda?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13px] text-muted">{etiqueta}</p>
      <p className="figure mt-1 text-[26px] font-bold leading-tight">{valor}</p>
      {ayuda ? <p className="mt-1 text-[12px] text-muted">{ayuda}</p> : null}
    </div>
  );
}

/* ───────── Editor ───────── */

interface FilaItem {
  clave: number;
  descripcion: string;
  cantidad: string;
  valor: string;
}

function ModalEditor({ cotizacion, onClose, onGuardada }: { cotizacion: Cotizacion | null; onClose: () => void; onGuardada: (id: string) => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const clientes = datos?.cartera?.clientes ?? [];
  const previos = (datos?.proyectos?.items ?? []).filter((i) => i.cotizacion_id === cotizacion?.id);
  const [clienteId, setClienteId] = useState(cotizacion?.cliente_id ?? "");
  const [filas, setFilas] = useState<FilaItem[]>(
    previos.length
      ? previos.map((i, k) => ({ clave: k, descripcion: i.descripcion, cantidad: String(i.cantidad).replace(".", ","), valor: String(i.valor_unitario / 100) }))
      : [{ clave: 0, descripcion: "", cantidad: "1", valor: "" }],
  );
  const [iva, setIva] = useState(cotizacion?.incluye_iva ?? false);
  const [ivaPct, setIvaPct] = useState(String(cotizacion?.iva_pct ?? 19));
  const [validez, setValidez] = useState(cotizacion?.validez_hasta ?? addDays(hoyNegocio(), 15));
  const [condiciones, setCondiciones] = useState(cotizacion?.condiciones ?? "50 % para empezar y 50 % al entregar.");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const leidas = filas.map((f) => ({ descripcion: f.descripcion.trim(), cantidad: leerCantidad(f.cantidad) ?? 0, valor_unitario: leerMonto(f.valor) ?? 0 }));
  const pct = Number(ivaPct.replace(",", ".")) || 0;
  const t = totalesCotizacion(leidas, iva, pct);
  const cambiar = (clave: number, campo: keyof Omit<FilaItem, "clave">, valor: string) => setFilas(filas.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)));

  const guardar = async () => {
    if (!datos) return;
    const validas = leidas.filter((l) => l.descripcion || l.valor_unitario);
    if (!validas.length) return setError("Agrega al menos un ítem con descripción y valor.");
    if (validas.some((l) => !l.descripcion)) return setError("Cada ítem necesita una descripción.");
    if (validas.some((l) => l.cantidad <= 0)) return setError("Revisa las cantidades.");
    if (iva && (pct <= 0 || pct > 100)) return setError("Revisa el porcentaje de IVA.");
    setGuardando(true);
    try {
      const id = await adaptador.guardarCotizacion(datos.negocio.id, cotizacion?.id ?? null, { cliente_id: clienteId || null, incluye_iva: iva, iva_pct: pct || 19, validez_hasta: validez || null, condiciones: condiciones.trim() || null }, validas);
      await recargar();
      toast(cotizacion ? "Cotización guardada." : "Cotización creada.");
      onClose();
      onGuardada(id);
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
      title={cotizacion ? `Editar ${numeroCotizacion(cotizacion.numero)}` : "Nueva cotización"}
      confirmarDescarte={filas.some((f) => f.descripcion.trim() || f.valor.trim()) ? "¿Descartar esta cotización?" : undefined}
      size="lg"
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
        <Field label="Cliente" hint={clientes.length ? undefined : "Crea tus clientes en «Clientes» para elegirlos aquí."}>
          {(id) => (
            <select id={id} value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={claseSelect}>
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div>
          <p className="mb-2 text-[13px] text-muted">Lo que vas a hacer</p>
          <ul className="flex flex-col gap-2">
            {filas.map((f, i) => (
              <li key={f.clave} className="grid grid-cols-[1fr_auto] gap-2 rounded-[16px] bg-bg-2 p-3 sm:grid-cols-[1fr_80px_130px_auto] sm:items-center">
                <Input value={f.descripcion} onChange={(e) => cambiar(f.clave, "descripcion", e.target.value)} placeholder="Ej.: Diseño de logo" aria-label={`Descripción del ítem ${i + 1}`} className="col-span-2 bg-card sm:col-span-1" />
                <Input value={f.cantidad} onChange={(e) => cambiar(f.clave, "cantidad", e.target.value)} inputMode="decimal" aria-label={`Cantidad del ítem ${i + 1}`} className="bg-card text-right" />
                <Input value={f.valor} onChange={(e) => cambiar(f.clave, "valor", e.target.value)} inputMode="numeric" placeholder="$ valor" aria-label={`Valor unitario del ítem ${i + 1}`} className="bg-card text-right" />
                <button
                  type="button"
                  onClick={() => setFilas(filas.length > 1 ? filas.filter((x) => x.clave !== f.clave) : [{ clave: f.clave + 1, descripcion: "", cantidad: "1", valor: "" }])}
                  className="focus-ring col-start-2 row-start-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-card sm:col-start-auto sm:row-start-auto"
                  aria-label={`Quitar el ítem ${i + 1}`}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setFilas([...filas, { clave: Math.max(...filas.map((x) => x.clave)) + 1, descripcion: "", cantidad: "1", valor: "" }])}>
            <Plus size={15} /> Agregar ítem
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Switch checked={iva} onChange={setIva} label="Sumar IVA" />
          <span className="text-[14px]">Sumar IVA</span>
          {iva ? (
            <label className="inline-flex items-center gap-2 text-[14px]">
              <Input value={ivaPct} onChange={(e) => setIvaPct(e.target.value)} inputMode="decimal" className="h-9 w-16 text-center" aria-label="Porcentaje de IVA" /> %
            </label>
          ) : null}
        </div>

        <dl className="rounded-[16px] bg-bg-2 p-4 text-[14px]">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Subtotal</dt>
            <dd className="num">{formatoMonto(t.subtotal)}</dd>
          </div>
          {iva ? (
            <div className="mt-1 flex justify-between gap-3">
              <dt className="text-muted">IVA {pct.toLocaleString("es-CO")} %</dt>
              <dd className="num">{formatoMonto(t.iva)}</dd>
            </div>
          ) : null}
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-line pt-2">
            <dt className="font-bold">Total</dt>
            <dd className="figure num text-[22px] font-bold">{formatoMonto(t.total)}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Válida hasta">{(id) => <Input id={id} type="date" value={validez} onChange={(e) => setValidez(e.target.value)} />}</Field>
          <Field label="Condiciones (opcional)" className="sm:col-span-2">
            {(id) => <Textarea id={id} value={condiciones} onChange={(e) => setCondiciones(e.target.value)} rows={2} maxLength={1000} placeholder="Forma de pago, tiempos, qué incluye" />}
          </Field>
        </div>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Detalle, estados y aprobación ───────── */

function ModalDetalle({ cotizacion: c, onClose, onEditar }: { cotizacion: Cotizacion; onClose: () => void; onEditar: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [aprobar, setAprobar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items = (datos?.proyectos?.items ?? []).filter((i) => i.cotizacion_id === c.id);
  const cliente = datos?.cartera?.clientes.find((x) => x.id === c.cliente_id) ?? null;
  const num = numeroCotizacion(c.numero);
  const e = ESTADO_COTIZACION[c.estado];
  const mensaje = `Hola${cliente ? ` ${cliente.nombre}` : ""}, te comparto la cotización ${num} de ${datos?.negocio.nombre ?? ""} por ${formatoMonto(c.total, c.moneda)}${c.validez_hasta ? `, válida hasta el ${fechaCorta(c.validez_hasta)}` : ""}. Te envío el PDF por aquí.`;

  const estado = async (nuevo: "borrador" | "enviada" | "rechazada", texto: string) => {
    try {
      await adaptador.cambiarEstadoCotizacion(c.id, nuevo);
      await recargar();
      toast(texto);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const pdf = async () => {
    if (!datos) return;
    try {
      await descargarCotizacionPdf(c, items, datos.negocio, cliente);
    } catch {
      setError("No se pudo armar el PDF. Intenta de nuevo.");
    }
  };
  const borrar = async () => {
    try {
      await adaptador.borrarCotizacion(c.id);
      await recargar();
      toast("Cotización borrada.");
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  return (
    <>
      <Modal open={!aprobar} onClose={onClose} title={`${num} · ${cliente?.nombre ?? "Sin cliente"}`} description={`Creada el ${fechaCorta(c.created_at)}${c.validez_hasta ? ` · válida hasta el ${fechaCorta(c.validez_hasta)}` : ""}`} size="lg">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {e.estado ? <EtiquetaEstado estado={e.estado}>{e.nombre}</EtiquetaEstado> : <PildoraCobalto>{e.nombre}</PildoraCobalto>}
            {cotizacionVencida(c, hoyNegocio()) ? <EtiquetaEstado estado="late">Venció la validez</EtiquetaEstado> : null}
          </div>
          <ul className="flex flex-col divide-y divide-line rounded-[16px] bg-bg-2 px-4 text-[14px]">
            {items.map((i) => (
              <li key={i.id} className="flex flex-wrap justify-between gap-x-3 py-2.5">
                <span>
                  {i.descripcion}
                  {i.cantidad !== 1 ? <span className="text-muted"> · {i.cantidad.toLocaleString("es-CO")} × {formatoMonto(i.valor_unitario, c.moneda)}</span> : null}
                </span>
                <span className="num font-medium">{formatoMonto(Math.round(i.cantidad * i.valor_unitario), c.moneda)}</span>
              </li>
            ))}
          </ul>
          <dl className="text-[14px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Subtotal</dt>
              <dd className="num">{formatoMonto(c.subtotal, c.moneda)}</dd>
            </div>
            {c.incluye_iva ? (
              <div className="mt-1 flex justify-between gap-3">
                <dt className="text-muted">IVA {c.iva_pct.toLocaleString("es-CO")} %</dt>
                <dd className="num">{formatoMonto(c.iva, c.moneda)}</dd>
              </div>
            ) : null}
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <dt className="font-bold">Total</dt>
              <dd className="figure num text-[26px] font-bold">{formatoMonto(c.total, c.moneda)}</dd>
            </div>
          </dl>
          {c.condiciones ? <p className="rounded-[14px] bg-bg-2 p-3 text-[13.5px]">{c.condiciones}</p> : null}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void pdf()}>
              <Download size={16} /> Descargar PDF
            </Button>
            {c.estado === "borrador" || c.estado === "enviada" ? (
              <a
                href={enlaceWhatsApp(cliente?.whatsapp, mensaje)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => (c.estado === "borrador" ? void estado("enviada", "Marcada como enviada.") : undefined)}
                className="focus-ring inline-flex h-11 items-center gap-2 rounded-full bg-elev px-5 text-[14px] font-medium hover:bg-line-strong"
              >
                <MessageCircle size={16} /> Enviar por WhatsApp
              </a>
            ) : null}
            {c.estado === "borrador" ? (
              <>
                <Button variant="ghost" onClick={onEditar}>
                  <Pencil size={15} /> Editar
                </Button>
                <Button variant="ghost" onClick={() => void estado("enviada", "Marcada como enviada.")}>
                  Marcar enviada
                </Button>
              </>
            ) : null}
            {c.estado === "enviada" ? (
              <>
                <Button variant="ghost" onClick={() => void estado("rechazada", "Marcada como rechazada.")}>
                  Me dijeron que no
                </Button>
                <Button variant="ghost" onClick={() => void estado("borrador", "Volvió a borrador: ya la puedes editar.")}>
                  <RotateCcw size={15} /> Volver a borrador
                </Button>
              </>
            ) : null}
            {c.estado === "rechazada" ? (
              <Button variant="ghost" onClick={() => void estado("borrador", "Volvió a borrador: ya la puedes editar.")}>
                <RotateCcw size={15} /> Volver a borrador
              </Button>
            ) : null}
          </div>

          {c.estado === "borrador" || c.estado === "enviada" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-4" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
              <p className="text-[14px]">
                <span className="font-bold">¿Te dijeron que sí?</span> Apruébala y nace el proyecto con sus cobros.
              </p>
              <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setAprobar(true)}>
                <Check size={18} /> Aprobar
              </button>
            </div>
          ) : null}
          {c.estado === "aprobada" && c.proyecto_id ? (
            <Link href={`/negocio/proyectos?p=${c.proyecto_id}`} className="focus-ring inline-flex items-center gap-2 self-start rounded-full text-[14px] font-medium underline-offset-4 hover:underline">
              Ver el proyecto <ArrowUpRight size={16} />
            </Link>
          ) : null}
          {c.estado === "borrador" || c.estado === "rechazada" ? (
            <Button variant="ghost" className="self-start text-muted" onClick={() => void borrar()}>
              <Trash2 size={15} /> Borrar cotización
            </Button>
          ) : null}
          {error ? (
            <p className="text-[13px] text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
      {aprobar ? <ModalAprobar cotizacion={c} clienteNombre={cliente?.nombre ?? null} primerItem={items[0]?.descripcion ?? null} onClose={() => setAprobar(false)} onListo={onClose} /> : null}
    </>
  );
}

type FormaCobro = "anticipo" | "total" | "ninguno";

function ModalAprobar({ cotizacion: c, clienteNombre, primerItem, onClose, onListo }: { cotizacion: Cotizacion; clienteNombre: string | null; primerItem: string | null; onClose: () => void; onListo: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const hoy = hoyNegocio();
  const [nombre, setNombre] = useState([primerItem, clienteNombre].filter(Boolean).join(" · ").slice(0, 120));
  const [forma, setForma] = useState<FormaCobro>("anticipo");
  const [pctTxt, setPctTxt] = useState("50");
  const [venceAnticipo, setVenceAnticipo] = useState(addDays(hoy, 3));
  const [venceSaldo, setVenceSaldo] = useState(addDays(hoy, 30));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const pct = forma === "total" ? 100 : forma === "anticipo" ? Number(pctTxt.replace(",", ".")) : null;
  const anticipo = pct ? Math.round((c.total * pct) / 100) : 0;

  const aprobar = async () => {
    if (!nombre.trim()) return setError("Ponle nombre al proyecto.");
    if (forma === "anticipo" && (!pct || pct <= 0 || pct >= 100)) return setError("El anticipo va de 1 % a 99 %. Para cobrar todo, elige «Todo en un cobro».");
    setGuardando(true);
    try {
      await adaptador.aprobarCotizacion(c.id, { nombre: nombre.trim(), anticipo_pct: pct, vence_anticipo: pct ? venceAnticipo || null : null, vence_saldo: forma === "anticipo" ? venceSaldo || null : null });
      await recargar();
      toast(forma === "ninguno" ? "Aprobada: ya tienes el proyecto." : "Aprobada: el proyecto y sus cobros ya están creados.");
      onClose();
      onListo();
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
      title={`Aprobar ${numeroCotizacion(c.numero)}`}
      description={`${formatoMonto(c.total, c.moneda)}. Nace el proyecto con este presupuesto.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={aprobar} disabled={guardando}>
            <Check size={18} /> Aprobar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nombre del proyecto">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoFocus />}</Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">¿Cómo le cobras?</span>
          <ChoiceGroup<FormaCobro>
            value={forma}
            onChange={setForma}
            options={[
              { value: "anticipo", label: "Anticipo y saldo" },
              { value: "total", label: "Todo en un cobro" },
              { value: "ninguno", label: "Después" },
            ]}
          />
        </div>
        {forma === "anticipo" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Anticipo (%)" hint={pct && pct > 0 && pct < 100 ? `${formatoMonto(anticipo, c.moneda)} ahora y ${formatoMonto(c.total - anticipo, c.moneda)} de saldo.` : undefined}>
              {(id) => <Input id={id} value={pctTxt} onChange={(e) => setPctTxt(e.target.value)} inputMode="decimal" />}
            </Field>
            <Field label="El anticipo vence">{(id) => <Input id={id} type="date" value={venceAnticipo} onChange={(e) => setVenceAnticipo(e.target.value)} />}</Field>
            <Field label="El saldo vence">{(id) => <Input id={id} type="date" value={venceSaldo} onChange={(e) => setVenceSaldo(e.target.value)} />}</Field>
          </div>
        ) : forma === "total" ? (
          <Field label="Vence" hint={`Un cobro por ${formatoMonto(c.total, c.moneda)}.`}>
            {(id) => <Input id={id} type="date" value={venceAnticipo} onChange={(e) => setVenceAnticipo(e.target.value)} />}
          </Field>
        ) : (
          <p className="text-[13.5px] text-muted">No se crean cobros todavía. Los puedes crear después en «Cobros».</p>
        )}
        <p className={cn("text-[12.5px] text-muted", forma === "ninguno" && "hidden")}>Los cobros entran a tu cartera y a la caja proyectada, y puedes mandarle recordatorios al cliente.</p>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
