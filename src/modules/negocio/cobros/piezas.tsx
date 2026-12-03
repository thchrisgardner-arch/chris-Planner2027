"use client";

/**
 * Piezas de cobro del espacio Negocio (N2): fila de cobro, «Cobrar» por WhatsApp, abono y
 * formulario de cobro. La app nunca mueve dinero ni envía mensajes: arma el texto, abre
 * WhatsApp con wa.me y la persona decide.
 */
import { useMemo, useState } from "react";
import { Ban, Check, Download, MessageCircle, MoreHorizontal, Pencil, PiggyBank, Trash2 } from "lucide-react";
import Link from "@/components/Enlace";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Popover } from "@/components/ui/Popover";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import {
  TONO_NOMBRE,
  enlaceWhatsApp,
  formatoMonto,
  leerMonto,
  mensajeCobro,
  textoEstado,
  type FilaCartera,
  type Propuesta,
  type Semaforo,
  type TonoMensaje,
} from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import type { Cliente, Cobro } from "@/lib/negocio/tipos";
import { addDays, todayISO } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { rutaCliente } from "@/lib/negocio/rutas";

export const hoyNegocio = () => todayISO();

/** Monto de un cobro con su saldo cuando lleva abonos */
export function MontoCobro({ fila }: { fila: Pick<FilaCartera, "cobro" | "saldo" | "pagado"> }) {
  return (
    <span className="flex flex-col items-end">
      <span className="num text-[15px] font-bold">{formatoMonto(fila.saldo, fila.cobro.moneda)}</span>
      {fila.pagado > 0 ? <span className="num text-[12px] text-muted">de {formatoMonto(fila.cobro.monto, fila.cobro.moneda)}</span> : null}
    </span>
  );
}

export function EstadoCobro({ semaforo, cobro, pagos }: { semaforo: Semaforo | null; cobro: Cobro; pagos: Parameters<typeof textoEstado>[1] }) {
  const texto = textoEstado(cobro, pagos, hoyNegocio());
  if (!semaforo) return <span className="inline-flex h-6 items-center rounded-full bg-elev px-2.5 text-[12px] font-medium text-muted">{texto}</span>;
  return <EtiquetaEstado estado={semaforo}>{texto}</EtiquetaEstado>;
}

/** Fila de cobro con sus acciones (Cobrar, Pagado, Abono y menú). Para el contador: solo lectura. */
export function FilaCobro({ fila, mostrarCliente = true }: { fila: FilaCartera; mostrarCliente?: boolean }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const [modal, setModal] = useState<"cobrar" | "abono" | "editar" | null>(null);
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const { cobro, cliente } = fila;

  const pagadoTodo = async () => {
    try {
      await adaptador.registrarPago(cobro.id, fila.saldo);
      await recargar();
      toast(`Listo: ${cliente?.nombre ?? "el cliente"} pagó ${formatoMonto(fila.saldo, cobro.moneda)}.`);
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const anular = async () => {
    if (!(await confirm({ title: "¿Anular este cobro?", description: "Sale de la cartera y no se le vuelve a recordar al cliente. Lo puedes reactivar después.", confirmLabel: "Anular", destructive: true }))) return;
    try {
      await adaptador.actualizarCobro(cobro.id, { estado: "anulado" });
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const borrar = async () => {
    if (!(await confirm({ title: "¿Borrar este cobro?", description: "Desaparece de la cartera. Los pagos que ya registraste quedan en los movimientos.", confirmLabel: "Borrar", destructive: true }))) return;
    try {
      await adaptador.borrarCobro(cobro.id);
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] p-3 hover:bg-bg-2">
      <div className="min-w-0 flex-1 basis-[200px]">
        {mostrarCliente ? (
          cliente ? (
            <Link href={rutaCliente(cliente.id)} className="focus-ring rounded text-[15px] font-medium hover:underline">
              {cliente.nombre}
            </Link>
          ) : (
            <p className="text-[15px] font-medium">Sin cliente</p>
          )
        ) : null}
        <p className={cn(mostrarCliente ? "text-[13px] text-muted" : "text-[15px] font-medium")}>
          {cobro.concepto.charAt(0).toUpperCase() + cobro.concepto.slice(1)}
          {cobro.vence_en ? <span className="text-muted"> · vence el {fechaCorta(cobro.vence_en)}</span> : null}
        </p>
      </div>
      <EstadoCobro semaforo={fila.semaforo} cobro={cobro} pagos={datos?.cartera?.pagos ?? []} />
      <MontoCobro fila={fila} />
      {edita ? (
        <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
          <button type="button" onClick={() => setModal("cobrar")} className={cn(claseBotonCobalto, "h-9 px-3.5 text-[13px]")} style={estiloBotonCobalto}>
            <MessageCircle size={16} /> Cobrar
          </button>
          <Button size="sm" variant="secondary" onClick={pagadoTodo} title="Registrar que ya pagó todo">
            <Check size={16} /> Pagado
          </Button>
          <Popover
            align="end"
            side="bottom"
            trigger={({ open, toggle }) => (
              <Button size="icon-sm" variant="ghost" aria-label="Más acciones del cobro" aria-expanded={open} onClick={toggle}>
                <MoreHorizontal size={18} />
              </Button>
            )}
          >
            {(cerrar) => (
              <div className="flex min-w-[200px] flex-col p-1">
                <ItemMenu icono={<PiggyBank size={16} />} onClick={() => (cerrar(), setModal("abono"))}>
                  Registrar un abono
                </ItemMenu>
                <ItemMenu icono={<Pencil size={16} />} onClick={() => (cerrar(), setModal("editar"))}>
                  Editar cobro
                </ItemMenu>
                <ItemMenu icono={<Ban size={16} />} onClick={() => (cerrar(), void anular())}>
                  Anular
                </ItemMenu>
                <ItemMenu icono={<Trash2 size={16} />} onClick={() => (cerrar(), void borrar())} peligro>
                  Borrar
                </ItemMenu>
              </div>
            )}
          </Popover>
        </div>
      ) : null}
      {modal === "cobrar" ? <ModalCobrar fila={fila} onClose={() => setModal(null)} /> : null}
      {modal === "abono" ? <ModalAbono fila={fila} onClose={() => setModal(null)} /> : null}
      {modal === "editar" ? <ModalCobro cobro={cobro} onClose={() => setModal(null)} /> : null}
    </li>
  );
}

function ItemMenu({ icono, children, onClick, peligro }: { icono: React.ReactNode; children: React.ReactNode; onClick: () => void; peligro?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("focus-ring flex h-10 cursor-pointer items-center gap-2.5 rounded-[12px] px-3 text-left text-[14px] hover:bg-elev", peligro && "text-danger")}>
      {icono}
      {children}
    </button>
  );
}

/** «Cobrar»: arma el mensaje (monto, concepto, fecha, llave Bre-B o QR) y abre WhatsApp */
export function ModalCobrar({ fila, propuesta, onClose }: { fila: FilaCartera; propuesta?: Propuesta | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const negocio = datos!.negocio;
  const qrUrl = datos?.cartera?.qrUrl ?? null;
  const inicial: TonoMensaje = propuesta?.tono ?? (fila.mora > 0 ? "recordatorio" : "cobro");
  const [tono, setTono] = useState<TonoMensaje>(inicial);
  const base = useMemo(
    () =>
      mensajeCobro(tono, {
        negocio: negocio.nombre,
        cliente: fila.cliente?.nombre ?? null,
        concepto: fila.cobro.concepto,
        monto: formatoMonto(fila.saldo, fila.cobro.moneda),
        vence: fila.cobro.vence_en,
        mora: fila.mora,
        llaveBreb: negocio.llave_breb,
        tieneQr: !!qrUrl,
      }),
    [tono, negocio, fila, qrUrl],
  );
  const [editado, setEditado] = useState<{ tono: TonoMensaje; texto: string } | null>(null);
  const texto = editado?.tono === tono ? editado.texto : base;

  const alAbrir = async () => {
    // Los tonos escalonados quedan anotados para no proponerlos otra vez
    if (tono !== "cobro") {
      try {
        await adaptador.marcarRecordatorio(negocio.id, fila.cobro.id, tono, texto, "enviado", hoyNegocio());
        await recargar();
      } catch (e) {
        toast(mensajeDeError(e), "error");
      }
    }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Cobrar a ${fila.cliente?.nombre ?? "tu cliente"}`} description="Revisa el mensaje. Lo envías tú desde WhatsApp.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">Tono</span>
          <ChoiceGroup<TonoMensaje>
            value={tono}
            onChange={setTono}
            options={[
              { value: "cobro", label: "Cobro" },
              { value: "amable", label: TONO_NOMBRE.amable },
              { value: "recordatorio", label: TONO_NOMBRE.recordatorio },
              { value: "firme", label: TONO_NOMBRE.firme },
            ]}
          />
        </div>
        <Field label="Mensaje">{(id) => <Textarea id={id} rows={7} value={texto} onChange={(e) => setEditado({ tono, texto: e.target.value })} />}</Field>
        {!fila.cliente?.whatsapp ? <p className="rounded-[14px] bg-bg-2 px-3 py-2 text-[13px] text-muted">Este cliente no tiene WhatsApp guardado: WhatsApp te deja elegir el contacto.</p> : null}
        {qrUrl ? (
          <div className="flex items-center gap-3 rounded-[16px] bg-bg-2 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="QR de cobro" className="h-16 w-16 rounded-[10px] bg-white object-contain" />
            <p className="min-w-0 flex-1 text-[13px] text-muted">WhatsApp no deja adjuntar imágenes desde un enlace. Descarga el QR y envíalo en el mismo chat.</p>
            <a href={qrUrl} download="qr-cobro.png" className="focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-card px-3 text-[13px] hover:bg-elev">
              <Download size={15} /> QR
            </a>
          </div>
        ) : null}
        <a href={enlaceWhatsApp(fila.cliente?.whatsapp, texto)} target="_blank" rel="noopener noreferrer" onClick={() => void alAbrir()} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          <MessageCircle size={18} /> Abrir WhatsApp
        </a>
      </div>
    </Modal>
  );
}

export function ModalAbono({ fila, onClose }: { fila: FilaCartera; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(hoyNegocio());
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = leerMonto(monto, fila.cobro.moneda);
    if (!m) return setError("Escribe cuánto te pagó.");
    if (m > fila.saldo) return setError(`Falta ${formatoMonto(fila.saldo, fila.cobro.moneda)}: el abono no puede ser mayor.`);
    setGuardando(true);
    try {
      await adaptador.registrarPago(fila.cobro.id, m, fecha);
      await recargar();
      toast(m === fila.saldo ? "Cobro pagado completo." : `Abono de ${formatoMonto(m, fila.cobro.moneda)} registrado.`);
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };
  return (
    <Modal open onClose={onClose} title="Registrar un abono" description={`Falta ${formatoMonto(fila.saldo, fila.cobro.moneda)} de ${fila.cobro.concepto}.`}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <Field label={`¿Cuánto te pagó? (${fila.cobro.moneda})`} error={error}>
          {(id) => <Input id={id} inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder={fila.cobro.moneda === "COP" ? "Ej.: 200.000" : "Ej.: 300"} autoFocus />}
        </Field>
        <Field label="Fecha del pago">{(id) => <Input id={id} type="date" value={fecha} max={hoyNegocio()} onChange={(e) => setFecha(e.target.value)} />}</Field>
        <button type="submit" disabled={guardando} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          {guardando ? "Guardando…" : "Registrar abono"}
        </button>
      </form>
    </Modal>
  );
}

/** Crear o editar un cobro */
export function ModalCobro({ cobro, clienteInicial, onClose }: { cobro?: Cobro; clienteInicial?: string; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const clientes: Cliente[] = datos?.cartera?.clientes ?? [];
  const [clienteId, setClienteId] = useState(cobro?.cliente_id ?? clienteInicial ?? clientes[0]?.id ?? "");
  const [concepto, setConcepto] = useState(cobro?.concepto ?? "");
  const [moneda, setMoneda] = useState(cobro?.moneda ?? "COP");
  const [monto, setMonto] = useState(cobro ? formatoMonto(cobro.monto, cobro.moneda).replace(/^(US)?\$/, "") : "");
  const [vence, setVence] = useState(cobro?.vence_en ?? addDays(hoyNegocio(), 15));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = leerMonto(monto, moneda);
    if (!concepto.trim()) return setError("¿Qué le estás cobrando? Escribe el concepto.");
    if (!m) return setError("Escribe el monto.");
    setGuardando(true);
    try {
      const datosCobro = { cliente_id: clienteId || null, concepto: concepto.trim(), moneda, monto: m, vence_en: vence || null };
      if (cobro) await adaptador.actualizarCobro(cobro.id, datosCobro);
      else await adaptador.crearCobro(datos!.negocio.id, datosCobro);
      await recargar();
      toast(cobro ? "Cobro actualizado." : "Cobro creado. Cuando quieras, tócale «Cobrar».");
      onClose();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={cobro ? "Editar cobro" : "Nuevo cobro"} confirmarDescarte={!cobro && (concepto.trim() || monto.trim()) ? "¿Descartar este cobro?" : undefined}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <Field label="Cliente" hint={clientes.length ? undefined : "Primero agrega un cliente en Clientes."}>
          {(id) => (
            <Select id={id} value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Concepto" hint="Cómo se lee en el mensaje: «el logo», «la cuota de diciembre».">
          {(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={140} placeholder="Ej.: el rediseño de marca" />}
        </Field>
        <div className="grid grid-cols-[110px_1fr] gap-3">
          <Field label="Moneda">
            {(id) => (
              <Select id={id} value={moneda} onChange={(e) => setMoneda(e.target.value)}>
                <option value="COP">COP</option>
                <option value="USD">USD</option>
              </Select>
            )}
          </Field>
          <Field label="Monto">{(id) => <Input id={id} inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder={moneda === "COP" ? "850.000" : "900"} />}</Field>
        </div>
        <Field label="Fecha límite">{(id) => <Input id={id} type="date" value={vence} onChange={(e) => setVence(e.target.value)} />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={guardando} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          {guardando ? "Guardando…" : cobro ? "Guardar cambios" : "Crear cobro"}
        </button>
      </form>
    </Modal>
  );
}
