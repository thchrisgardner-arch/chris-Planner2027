"use client";

/**
 * Proveedores (C5): a quién le compras, lo que les debes y cuándo. Al marcar una deuda pagada se crea
 * el gasto «Pago a proveedor» en tu caja (Poku Poku no paga: solo lo anota). Las deudas pendientes
 * entran a la caja proyectada en su fecha.
 */
import { useState } from "react";
import { Check, MessageCircle, Pencil, Plus, RotateCcw, Trash2, Truck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { enlaceWhatsApp, formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { estadoDeuda, resumenDeudas } from "@/lib/negocio/inventario";
import type { DeudaProveedor, Proveedor } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { ModuloInventarioApagado } from "./Inventario";

export function Proveedores() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

/** «+573001112233» desde «300 111 2233» o «+57 300…»; null si no se puede */
function normalizarWhatsApp(texto: string): string | null {
  const d = texto.replace(/\D/g, "");
  if (!d) return null;
  if (texto.trim().startsWith("+")) return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  if (/^3\d{9}$/.test(d)) return `+57${d}`;
  if (/^57\d{10}$/.test(d)) return `+${d}`;
  return null;
}

function Contenido() {
  const { datos } = useNegocio();
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const [proveedor, setProveedor] = useState<Proveedor | true | null>(null);
  const [deuda, setDeuda] = useState<{ deuda: DeudaProveedor | null; proveedorId: string | null } | null>(null);
  const [pagar, setPagar] = useState<DeudaProveedor | null>(null);
  const hoy = hoyNegocio();
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.inventario) return <ModuloInventarioApagado />;
  const inv = datos.inventario;
  if (!inv) return null;
  const r = resumenDeudas(inv.deudas, hoy);

  return (
    <>
      <PageHeader title="Proveedores" subtitle="A quién le compras y lo que les debes. Los pagos se anotan en tu caja.">
        {edita ? (
          <>
            <Button variant="secondary" onClick={() => setDeuda({ deuda: null, proveedorId: null })} disabled={!inv.proveedores.length}>
              <Plus size={18} /> Nueva deuda
            </Button>
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setProveedor(true)}>
              <Plus size={18} /> Nuevo proveedor
            </button>
          </>
        ) : null}
      </PageHeader>

      <section className="card animate-in mb-3 p-5 sm:p-6" aria-labelledby="les-debes">
        <h2 id="les-debes" className="text-[16px] font-bold">
          Les debes
        </h2>
        <p className={cn("figure mt-3 text-[36px] font-bold leading-tight", !r.pendiente && "text-dim")}>{formatoKpi(r.pendiente)}</p>
        <p className="mt-1 text-[13.5px]">
          {r.cantidad ? `${r.cantidad} ${r.cantidad === 1 ? "deuda pendiente" : "deudas pendientes"}` : "No le debes nada a nadie."}
          {r.vencido ? <span className="font-bold"> · {formatoMonto(r.vencido)} ya vencido</span> : null}
        </p>
      </section>

      {inv.proveedores.length ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {inv.proveedores.map((p) => (
            <TarjetaProveedor
              key={p.id}
              p={p}
              deudas={inv.deudas.filter((d) => d.proveedor_id === p.id)}
              edita={edita}
              onEditar={() => setProveedor(p)}
              onNuevaDeuda={() => setDeuda({ deuda: null, proveedorId: p.id })}
              onEditarDeuda={(d) => setDeuda({ deuda: d, proveedorId: p.id })}
              onPagar={setPagar}
            />
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <Truck size={28} aria-hidden />
          <p className="text-[16px] font-bold">Agrega a tus proveedores</p>
          <p className="max-w-md text-[14px] text-muted">Con su WhatsApp, Centavo te deja pedirles lo que se está acabando en un toque.</p>
        </div>
      )}

      {proveedor ? <ModalProveedor proveedor={proveedor === true ? null : proveedor} onClose={() => setProveedor(null)} /> : null}
      {deuda ? <ModalDeuda deuda={deuda.deuda} proveedorInicial={deuda.proveedorId} onClose={() => setDeuda(null)} /> : null}
      {pagar ? <ModalPagar deuda={pagar} onClose={() => setPagar(null)} /> : null}
    </>
  );
}

function TarjetaProveedor({
  p,
  deudas,
  edita,
  onEditar,
  onNuevaDeuda,
  onEditarDeuda,
  onPagar,
}: {
  p: Proveedor;
  deudas: DeudaProveedor[];
  edita: boolean;
  onEditar: () => void;
  onNuevaDeuda: () => void;
  onEditarDeuda: (d: DeudaProveedor) => void;
  onPagar: (d: DeudaProveedor) => void;
}) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [verPagadas, setVerPagadas] = useState(false);
  const hoy = hoyNegocio();
  const pendientes = deudas.filter((d) => !d.pagado_en);
  const pagadas = deudas.filter((d) => d.pagado_en).sort((a, b) => (b.pagado_en ?? "").localeCompare(a.pagado_en ?? ""));
  const debe = pendientes.reduce((s, d) => s + d.monto, 0);

  const deshacer = async (d: DeudaProveedor) => {
    try {
      await adaptador.deshacerPagoProveedor(d.id);
      await recargar();
      toast("Pago deshecho: se quitó el gasto de tu caja.");
    } catch (e) {
      toast(mensajeDeError(e));
    }
  };

  return (
    <section className="card animate-in flex flex-col gap-3 p-5 sm:p-6" aria-labelledby={`prov-${p.id}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
          <Truck size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`prov-${p.id}`} className="text-[17px] font-bold">
            {p.nombre}
          </h2>
          <p className="text-[13px] text-muted">{debe ? `Le debes ${formatoMonto(debe)}` : "Al día"}</p>
          {p.notas ? <p className="mt-0.5 text-[12.5px] text-muted">{p.notas}</p> : null}
        </div>
        {edita ? (
          <Button size="icon-sm" variant="ghost" aria-label={`Editar ${p.nombre}`} onClick={onEditar}>
            <Pencil size={15} />
          </Button>
        ) : null}
      </div>
      {pendientes.length ? (
        <ul className="flex flex-col gap-2">
          {pendientes.map((d) => {
            const e = estadoDeuda(d, hoy);
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] bg-bg-2 p-3">
                <div className="min-w-0 flex-1 basis-[160px]">
                  <p className="text-[14px] font-medium">{d.concepto}</p>
                  <p className="text-[12.5px] text-muted">{d.vence_en ? `Vence el ${fechaCorta(d.vence_en)}` : "Sin fecha"}</p>
                </div>
                {e === "vencida" ? <EtiquetaEstado estado="late">Vencida</EtiquetaEstado> : e === "pronto" ? <EtiquetaEstado estado="warn">Esta semana</EtiquetaEstado> : null}
                <p className="num text-[15px] font-bold">{formatoMonto(d.monto)}</p>
                {edita ? (
                  <div className="flex w-full justify-end gap-1 sm:w-auto">
                    <Button size="icon-sm" variant="ghost" aria-label={`Editar la deuda ${d.concepto}`} onClick={() => onEditarDeuda(d)}>
                      <Pencil size={15} />
                    </Button>
                    <button type="button" className={cn(claseBotonCobalto, "h-9 px-4 text-[13px]")} style={estiloBotonCobalto} onClick={() => onPagar(d)}>
                      <Check size={16} /> Ya le pagué
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {p.whatsapp ? (
          <a href={enlaceWhatsApp(p.whatsapp, "Hola, ")} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex h-9 items-center gap-2 rounded-full bg-elev px-4 text-[13px] font-medium hover:bg-line-strong">
            <MessageCircle size={15} /> WhatsApp
          </a>
        ) : null}
        {edita ? (
          <Button size="sm" variant="ghost" onClick={onNuevaDeuda}>
            <Plus size={15} /> Anotar deuda
          </Button>
        ) : null}
        {pagadas.length ? (
          <Button size="sm" variant="ghost" onClick={() => setVerPagadas(!verPagadas)} aria-expanded={verPagadas}>
            {verPagadas ? "Ocultar pagadas" : `Pagadas (${pagadas.length})`}
          </Button>
        ) : null}
      </div>
      {verPagadas ? (
        <ul className="flex flex-col divide-y divide-line">
          {pagadas.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13.5px]">
              <span>
                {d.concepto} <span className="text-muted">· pagada el {fechaCorta(d.pagado_en!)}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="num font-medium">{formatoMonto(d.monto)}</span>
                {edita ? (
                  <Button size="icon-sm" variant="ghost" aria-label={`Deshacer el pago de ${d.concepto}`} title="Deshacer el pago" onClick={() => void deshacer(d)}>
                    <RotateCcw size={15} />
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ModalProveedor({ proveedor, onClose }: { proveedor: Proveedor | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [nombre, setNombre] = useState(proveedor?.nombre ?? "");
  const [whatsapp, setWhatsapp] = useState(proveedor?.whatsapp ?? "");
  const [notas, setNotas] = useState(proveedor?.notas ?? "");
  const [llave, setLlave] = useState(proveedor?.llave_breb ?? "");
  const [cuenta, setCuenta] = useState(proveedor?.cuenta_banco ?? "");
  const [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    if (!datos) return;
    if (!nombre.trim()) return setError("Escribe el nombre del proveedor.");
    const wa = whatsapp.trim() ? normalizarWhatsApp(whatsapp) : null;
    if (whatsapp.trim() && !wa) return setError("Revisa el WhatsApp: un celular de 10 dígitos o con indicativo (+57…).");
    try {
      await adaptador.guardarProveedor(datos.negocio.id, proveedor?.id ?? null, { nombre: nombre.trim(), whatsapp: wa, notas: notas.trim() || null, llave_breb: llave.trim() || null, cuenta_banco: cuenta.trim() || null });
      await recargar();
      toast("Proveedor guardado.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const borrar = async () => {
    if (!proveedor) return;
    try {
      await adaptador.borrarProveedor(proveedor.id);
      await recargar();
      toast("Proveedor quitado.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={proveedor ? `Editar ${proveedor.nombre}` : "Nuevo proveedor"}
      footer={
        <>
          {proveedor ? (
            <Button variant="ghost" className="mr-auto" onClick={() => void borrar()}>
              <Trash2 size={15} /> Quitar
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
      <div className="flex flex-col gap-4">
        <Field label="Nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Ej.: Distribuidora El Prado" autoFocus />}</Field>
        <Field label="WhatsApp (opcional)" hint="Para pedirle lo que se acaba con un toque.">
          {(id) => <Input id={id} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="300 123 4567" />}
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Llave Bre-B (opcional)" hint="Solo como referencia para pagarle desde tu banco.">
            {(id) => <Input id={id} value={llave} onChange={(e) => setLlave(e.target.value)} maxLength={80} placeholder="@elprado" />}
          </Field>
          <Field label="Cuenta (opcional)">{(id) => <Input id={id} value={cuenta} onChange={(e) => setCuenta(e.target.value)} maxLength={120} placeholder="Banco, tipo y número" />}</Field>
        </div>
        <Field label="Notas (opcional)">{(id) => <Textarea id={id} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={300} rows={2} placeholder="Ej.: Pasa los martes y viernes" />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ModalDeuda({ deuda, proveedorInicial, onClose }: { deuda: DeudaProveedor | null; proveedorInicial: string | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const inv = datos!.inventario!;
  const [proveedorId, setProveedorId] = useState(deuda?.proveedor_id ?? proveedorInicial ?? inv.proveedores[0]?.id ?? "");
  const [concepto, setConcepto] = useState(deuda?.concepto ?? "");
  const [monto, setMonto] = useState(deuda ? String(deuda.monto / 100) : "");
  const [vence, setVence] = useState(deuda?.vence_en ?? "");
  const [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    if (!datos) return;
    const valor = leerMonto(monto);
    if (!proveedorId) return setError("Elige el proveedor.");
    if (!concepto.trim()) return setError("Escribe por qué le debes.");
    if (!valor || valor <= 0) return setError("Escribe cuánto le debes.");
    try {
      await adaptador.guardarDeudaProveedor(datos.negocio.id, deuda?.id ?? null, { proveedor_id: proveedorId, concepto: concepto.trim(), monto: valor, vence_en: vence || null });
      await recargar();
      toast("Deuda anotada.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const borrar = async () => {
    if (!deuda) return;
    try {
      await adaptador.borrarDeudaProveedor(deuda.id);
      await recargar();
      toast("Deuda borrada.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={deuda ? "Editar deuda" : "Anotar deuda"}
      footer={
        <>
          {deuda ? (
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
        <Field label="Proveedor" className="sm:col-span-2">
          {(id) => (
            <select id={id} value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} className={claseSelect}>
              {inv.proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="¿Por qué?" className="sm:col-span-2">
          {(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder="Ej.: Pedido de gaseosas" />}
        </Field>
        <Field label="¿Cuánto?">{(id) => <Input id={id} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 350.000" />}</Field>
        <Field label="¿Cuándo le pagas? (opcional)" hint="Entra a tu caja proyectada en esa fecha.">
          {(id) => <Input id={id} type="date" value={vence} onChange={(e) => setVence(e.target.value)} />}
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

function ModalPagar({ deuda, onClose }: { deuda: DeudaProveedor; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [fecha, setFecha] = useState(hoyNegocio());
  const [error, setError] = useState<string | null>(null);
  const pagar = async () => {
    try {
      await adaptador.pagarDeudaProveedor(deuda.id, fecha);
      await recargar();
      toast("Listo: el pago quedó como gasto en tu caja.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`¿Ya pagaste ${formatoMonto(deuda.monto)}?`}
      description="Se anota como gasto «Pago a proveedor» en tu caja. Poku Poku no mueve dinero: el pago lo haces tú."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={pagar}>
            <Check size={18} /> Sí, ya le pagué
          </button>
        </>
      }
    >
      <Field label="¿Cuándo le pagaste?">{(id) => <Input id={id} type="date" value={fecha} max={hoyNegocio()} onChange={(e) => setFecha(e.target.value)} />}</Field>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
