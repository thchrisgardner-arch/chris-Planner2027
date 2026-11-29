"use client";

/** Modales del fiado: nuevo fiado en 3 toques, abono, recordatorio, tope y anulación. */
import { useEffect, useMemo, useState } from "react";
import { Check, MessageCircle, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { enlaceWhatsApp, formatoMonto, leerMonto, normalizarWhatsApp, TONO_NOMBRE } from "@/lib/negocio/cartera";
import { FRECUENCIA_FIADO, MEDIOS_ABONO, comprobanteAbono, cuotasFiado, mensajeFiado, tonoSugerido, type FilaFiado, type TonoFiado } from "@/lib/negocio/fiado";
import type { AbonoFiado, Cliente, Fiado, FrecuenciaFiado, MedioPago, Mostrador, Negocio } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { fechaCorta } from "../comun";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { cajaPreferida } from "../ventas/modales";
import { puedeVender } from "@/lib/negocio/permisos";
import type { CajaParaVender } from "@/lib/negocio/tipos";

/** Enlace de WhatsApp con el comprobante de un abono */
export function enlaceComprobante(fila: Pick<FilaFiado, "fiado" | "cliente">, a: Pick<AbonoFiado, "monto" | "fecha">, negocio: Pick<Negocio, "nombre">, saldo: number | null): string {
  return enlaceWhatsApp(
    fila.cliente?.whatsapp,
    comprobanteAbono({ negocio: negocio.nombre, cliente: fila.cliente?.nombre ?? null, monto: formatoMonto(a.monto), fecha: a.fecha, saldo: saldo === null ? null : formatoMonto(saldo), concepto: fila.fiado.concepto }),
  );
}

/* ───────── Nuevo fiado: cliente → monto → plan ───────── */

const CUOTAS_RAPIDAS = [2, 3, 4, 6, 8];
const primeraCuota = (frecuencia: FrecuenciaFiado, hoy: string) => (frecuencia === "semanal" ? addDays(hoy, 7) : frecuencia === "quincenal" ? addDays(hoy, 15) : addDays(hoy, 30));

export function ModalNuevoFiado({ mostrador, onClose, onListo }: { mostrador?: Mostrador | null; onClose: () => void; onListo?: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const hoy = hoyNegocio();
  const clientes = useMemo(() => (mostrador ? mostrador.clientes : (datos?.cartera?.clientes ?? []).map((c) => ({ id: c.id, nombre: c.nombre }))), [mostrador, datos]);
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [busqueda, setBusqueda] = useState("");
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [nuevoCliente, setNuevoCliente] = useState<{ nombre: string; whatsapp: string } | null>(null);
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFiado>("semanal");
  const [cuotas, setCuotas] = useState(4);
  const [inicio, setInicio] = useState(primeraCuota("semanal", hoy));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const filtrados = clientes.filter((c) => c.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())).slice(0, 8);
  const nombreCliente = nuevoCliente?.nombre.trim() || clientes.find((c) => c.id === clienteId)?.nombre || "";
  const total = leerMonto(monto) ?? 0;
  const plan = frecuencia === "libre" ? [] : cuotasFiado({ total, num_cuotas: cuotas, frecuencia, fecha_inicio: inicio });

  const siguiente = () => {
    setError(null);
    if (paso === 1) {
      if (!clienteId && !nuevoCliente?.nombre.trim()) return setError("Elige a quién le fías.");
      if (nuevoCliente?.whatsapp.trim() && !normalizarWhatsApp(nuevoCliente.whatsapp)) return setError("Ese WhatsApp no parece válido. Ej.: 300 123 4567");
      return setPaso(2);
    }
    if (paso === 2) {
      if (total <= 0) return setError("Escribe cuánto le fías.");
      return setPaso(3);
    }
  };

  const guardar = async () => {
    setError(null);
    if (frecuencia !== "libre" && (!Number.isInteger(cuotas) || cuotas < 1 || cuotas > 104)) return setError("Elige entre 1 y 104 cuotas.");
    if (!datos) return;
    setGuardando(true);
    try {
      let id = clienteId;
      if (!id && nuevoCliente) id = await adaptador.crearClienteRapido(datos.negocio.id, nuevoCliente.nombre.trim(), normalizarWhatsApp(nuevoCliente.whatsapp));
      await adaptador.crearFiado(datos.negocio.id, {
        cliente_id: id!,
        concepto: concepto.trim() || "Fiado",
        total,
        num_cuotas: frecuencia === "libre" ? null : cuotas,
        frecuencia,
        fecha_inicio: frecuencia === "libre" ? hoy : inicio,
      });
      await recargar();
      onListo?.();
      toast(`Listo: ${nombreCliente} te debe ${formatoMonto(total)}.`);
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      confirmarDescarte={clienteId || nuevoCliente || monto.trim() || concepto.trim() ? "¿Descartar este fiado?" : undefined}
      title="Nuevo fiado"
      description={paso === 1 ? "Paso 1 de 3 · ¿A quién le fías?" : paso === 2 ? `Paso 2 de 3 · ¿Cuánto le fías a ${nombreCliente}?` : "Paso 3 de 3 · ¿Cómo te va a pagar?"}
      footer={
        <>
          {paso > 1 ? (
            <Button variant="ghost" onClick={() => setPaso((p) => (p - 1) as 1 | 2)}>
              Atrás
            </Button>
          ) : (
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
          )}
          {paso < 3 ? (
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={siguiente}>
              Seguir
            </button>
          ) : (
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
              <Check size={18} /> {guardando ? "Guardando…" : "Guardar fiado"}
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {paso === 1 ? (
          nuevoCliente ? (
            <>
              <Field label="Nombre del cliente">{(id) => <Input id={id} value={nuevoCliente.nombre} onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })} maxLength={120} autoFocus placeholder="Ej.: Don Carlos" />}</Field>
              <Field label="WhatsApp (opcional)" hint="Para recordarle las cuotas y enviarle el comprobante.">
                {(id) => <Input id={id} value={nuevoCliente.whatsapp} onChange={(e) => setNuevoCliente({ ...nuevoCliente, whatsapp: e.target.value })} inputMode="tel" placeholder="300 123 4567" />}
              </Field>
              <Button variant="ghost" className="self-start" onClick={() => setNuevoCliente(null)}>
                Elegir un cliente que ya tengo
              </Button>
            </>
          ) : (
            <>
              <label className="relative">
                <span className="sr-only">Buscar cliente</span>
                <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre" className="pl-10" autoFocus />
              </label>
              <ul className="flex flex-col gap-1" role="radiogroup" aria-label="Clientes">
                {filtrados.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={clienteId === c.id}
                      onClick={() => {
                        setClienteId(c.id);
                        setPaso(2);
                      }}
                      className={cn("focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-[15px] hover:bg-elev", clienteId === c.id && "bg-elev font-medium")}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bg-2 text-[13px] font-medium">{c.nombre.charAt(0).toUpperCase()}</span>
                      {c.nombre}
                    </button>
                  </li>
                ))}
                {!filtrados.length ? <li className="px-3 py-2 text-[14px] text-muted">No hay clientes con ese nombre.</li> : null}
              </ul>
              <Button
                variant="secondary"
                className="self-start"
                onClick={() => {
                  setClienteId(null);
                  setNuevoCliente({ nombre: busqueda.trim(), whatsapp: "" });
                }}
              >
                <UserPlus size={16} /> Cliente nuevo
              </Button>
            </>
          )
        ) : null}

        {paso === 2 ? (
          <>
            <Field label="Valor del fiado">{(id) => <Input id={id} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 180.000" autoFocus className="num text-[20px] font-bold" />}</Field>
            <Field label="¿Qué se lleva? (opcional)">{(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder="Ej.: Mercado del mes" />}</Field>
          </>
        ) : null}

        {paso === 3 ? (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-muted">Cuotas</span>
              <ChoiceGroup<FrecuenciaFiado>
                value={frecuencia}
                onChange={(f) => {
                  setFrecuencia(f);
                  if (f !== "libre") setInicio(primeraCuota(f, hoy));
                }}
                options={FRECUENCIA_FIADO.map((f) => ({ value: f.id, label: f.nombre }))}
              />
            </div>
            {frecuencia !== "libre" ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-muted">¿En cuántas?</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CUOTAS_RAPIDAS.map((n) => (
                      <button key={n} type="button" onClick={() => setCuotas(n)} className={cn("focus-ring h-9 min-w-11 cursor-pointer rounded-full px-3 text-[14px]", cuotas === n ? "bg-fg font-medium text-on-fg" : "bg-elev hover:bg-line-strong")}>
                        {n}
                      </button>
                    ))}
                    <Input aria-label="Otro número de cuotas" value={CUOTAS_RAPIDAS.includes(cuotas) ? "" : String(cuotas)} onChange={(e) => setCuotas(Number(e.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" placeholder="Otro" className="h-9 w-20" />
                  </div>
                </div>
                <Field label="Primera cuota">{(id) => <Input id={id} type="date" value={inicio} onChange={(e) => setInicio(e.target.value || inicio)} />}</Field>
                {plan.length ? (
                  <p className="rounded-[16px] bg-bg-2 p-3 text-[14px]">
                    <span className="font-bold">
                      {plan.length} {plan.length === 1 ? "cuota" : "cuotas"} de {formatoMonto(plan[0].monto)}
                    </span>
                    {plan[plan.length - 1].monto !== plan[0].monto ? ` (la última de ${formatoMonto(plan[plan.length - 1].monto)})` : ""}, la primera el {fechaCorta(plan[0].fecha)} y la última el {fechaCorta(plan[plan.length - 1].fecha)}.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="rounded-[16px] bg-bg-2 p-3 text-[14px]">Sin fechas: {nombreCliente} abona cuando pueda. No entra en la caja proyectada, pero sí en lo que te deben.</p>
            )}
          </>
        ) : null}

        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Abono ───────── */

export function ModalAbonoFiado({ fila, filas, mostrador, onClose, onListo }: { fila: FilaFiado | null; filas: FilaFiado[]; mostrador?: Mostrador | null; onClose: () => void; onListo?: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const [fiadoId, setFiadoId] = useState(fila?.fiado.id ?? filas[0]?.fiado.id ?? mostrador?.fiadosAbiertos[0]?.id ?? "");
  const elegida = filas.find((f) => f.fiado.id === fiadoId) ?? null;
  const sugerido = elegida?.estado.proxima ? Math.min(elegida.estado.proxima.monto, elegida.estado.saldo) : null;
  const [monto, setMonto] = useState(sugerido ? formatoMonto(sugerido).replace("$", "").trim() : "");
  const [medio, setMedio] = useState<MedioPago>("efectivo");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [hecho, setHecho] = useState<{ monto: number; saldo: number | null } | null>(null);
  // El abono en efectivo entra a la caja abierta de este dispositivo (cuenta en su cuadre)
  const [caja, setCaja] = useState<CajaParaVender | null>(null);
  useEffect(() => {
    if (!datos || !datos.negocio.modulos_activos.caja_dia || !puedeVender(datos.yo)) return;
    let vivo = true;
    adaptador.mostradorVentas(datos.negocio.id).then((m) => vivo && setCaja(cajaPreferida(m.cajas)), () => undefined);
    return () => {
      vivo = false;
    };
  }, [adaptador, datos]);

  const opciones = mostrador
    ? mostrador.fiadosAbiertos.map((f) => ({ id: f.id, texto: `${f.cliente_nombre} · ${f.concepto}` }))
    : filas.map((f) => ({ id: f.fiado.id, texto: `${f.cliente?.nombre ?? "Cliente"} · ${f.fiado.concepto} · debe ${formatoMonto(f.estado.saldo)}` }));
  const opcionMostrador = mostrador?.fiadosAbiertos.find((f) => f.id === fiadoId);
  const filaParaComprobante: Pick<FilaFiado, "fiado" | "cliente"> | null = elegida
    ? elegida
    : opcionMostrador
      ? { fiado: { concepto: opcionMostrador.concepto } as Fiado, cliente: { nombre: opcionMostrador.cliente_nombre, whatsapp: null } as Cliente }
      : null;

  const guardar = async () => {
    setError(null);
    const valor = leerMonto(monto);
    if (!fiadoId) return setError("Elige de qué fiado es el abono.");
    if (!valor || valor <= 0) return setError("Escribe cuánto te entregó.");
    if (elegida && valor > elegida.estado.saldo) return setError(`El abono es mayor a lo que falta (${formatoMonto(elegida.estado.saldo)}).`);
    if (!datos) return;
    setGuardando(true);
    try {
      await adaptador.registrarAbono(datos.negocio.id, { fiado_id: fiadoId, monto: valor, medio_pago: medio, turno_id: medio === "efectivo" ? (caja?.turno_id ?? null) : null });
      await recargar();
      onListo?.();
      setHecho({ monto: valor, saldo: elegida ? elegida.estado.saldo - valor : null });
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  if (hecho && filaParaComprobante && datos) {
    return (
      <Modal open onClose={onClose} title="Abono registrado" description={hecho.saldo !== null ? (hecho.saldo > 0 ? `Le quedan ${formatoMonto(hecho.saldo)} por pagar.` : "¡Quedó a paz y salvo!") : "Quedó registrado a tu nombre."}>
        <div className="flex flex-col gap-3">
          <p className="text-[14px]">¿Le mandas el comprobante por WhatsApp?</p>
          <a
            href={enlaceComprobante(filaParaComprobante, { monto: hecho.monto, fecha: hoyNegocio() }, datos.negocio, hecho.saldo)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className={cn(claseBotonCobalto, "self-start")}
            style={estiloBotonCobalto}
          >
            <MessageCircle size={18} /> Enviar comprobante
          </a>
          <Button variant="ghost" className="self-start" onClick={onClose}>
            Ahora no
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar abono"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
            <Check size={18} /> {guardando ? "Guardando…" : "Registrar abono"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {fila ? (
          <p className="text-[14px]">
            <span className="font-bold">{fila.cliente?.nombre}</span> · {fila.fiado.concepto} · debe {formatoMonto(fila.estado.saldo)}
          </p>
        ) : (
          <Field label="¿De quién es el abono?">
            {(id) => (
              <select id={id} value={fiadoId} onChange={(e) => setFiadoId(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                {opciones.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.texto}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <Field label="¿Cuánto te entregó?" hint={sugerido ? `La cuota que toca es de ${formatoMonto(sugerido)}.` : undefined}>
          {(id) => <Input id={id} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 45.000" autoFocus className="num text-[20px] font-bold" />}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">¿Cómo te pagó?</span>
          <ChoiceGroup<MedioPago> value={medio} onChange={setMedio} options={MEDIOS_ABONO.map((m) => ({ value: m.id, label: m.nombre }))} />
        </div>
        {medio === "efectivo" && caja?.turno_id ? <p className="text-[13px] text-muted">El efectivo entra a {caja.caja_nombre} y cuenta en su cuadre.</p> : null}
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Recordatorio por WhatsApp (tres tonos) ───────── */

export function ModalRecordarFiado({ fila, onClose }: { fila: FilaFiado; onClose: () => void }) {
  const { datos } = useNegocio();
  const [tono, setTono] = useState<TonoFiado>(tonoSugerido(fila.estado));
  const base = mensajeFiado(tono, {
    negocio: datos!.negocio.nombre,
    cliente: fila.cliente?.nombre ?? null,
    concepto: fila.fiado.concepto,
    saldo: formatoMonto(fila.estado.saldo),
    cuota: fila.estado.proxima && fila.fiado.frecuencia !== "libre" ? formatoMonto(Math.max(fila.estado.atrasado, Math.min(fila.estado.proxima.monto, fila.estado.saldo))) : null,
    diasAtraso: fila.estado.diasAtraso,
    llaveBreb: datos!.negocio.llave_breb,
  });
  const [editado, setEditado] = useState<{ tono: TonoFiado; texto: string } | null>(null);
  const texto = editado?.tono === tono ? editado.texto : base;
  return (
    <Modal open onClose={onClose} title={`Recordarle a ${fila.cliente?.nombre ?? "tu cliente"}`} description="Revisa el mensaje. Lo envías tú desde WhatsApp.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">Tono</span>
          <ChoiceGroup<TonoFiado> value={tono} onChange={setTono} options={(["amable", "recordatorio", "firme"] as const).map((t) => ({ value: t, label: TONO_NOMBRE[t] }))} />
        </div>
        <Field label="Mensaje">{(id) => <Textarea id={id} rows={6} value={texto} onChange={(e) => setEditado({ tono, texto: e.target.value })} />}</Field>
        {!fila.cliente?.whatsapp ? <p className="rounded-[14px] bg-bg-2 px-3 py-2 text-[13px] text-muted">Este cliente no tiene WhatsApp guardado: WhatsApp te deja elegir el contacto.</p> : null}
        <a href={enlaceWhatsApp(fila.cliente?.whatsapp, texto)} target="_blank" rel="noopener noreferrer" onClick={onClose} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          <MessageCircle size={18} /> Abrir WhatsApp
        </a>
      </div>
    </Modal>
  );
}

/* ───────── Tope de fiado ───────── */

export function ModalTope({ cliente, onClose }: { cliente: Cliente; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [valor, setValor] = useState(cliente.tope_fiado ? formatoMonto(cliente.tope_fiado).replace("$", "").trim() : "");
  const [error, setError] = useState<string | null>(null);
  const guardar = async (tope: number | null) => {
    try {
      await adaptador.cambiarTopeFiado(cliente.id, tope);
      await recargar();
      toast(tope === null ? `${cliente.nombre} ya no tiene tope de fiado.` : `Listo: a ${cliente.nombre} se le fía máximo ${formatoMonto(tope)}.`);
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Tope de fiado de ${cliente.nombre}`}
      description="Lo máximo que le fías en total. Si alguien del mostrador intenta pasarlo, la app no lo deja y le pide tu autorización."
      footer={
        <>
          {cliente.tope_fiado !== null && cliente.tope_fiado !== undefined ? (
            <Button variant="ghost" onClick={() => guardar(null)}>
              Quitar el tope
            </Button>
          ) : null}
          <button
            type="button"
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
            onClick={() => {
              const v = leerMonto(valor);
              if (v === null || v <= 0) return setError("Escribe el tope, por ejemplo $200.000.");
              void guardar(v);
            }}
          >
            Guardar
          </button>
        </>
      }
    >
      <Field label="Fiarle máximo">{(id) => <Input id={id} value={valor} onChange={(e) => setValor(e.target.value)} inputMode="numeric" placeholder="$ 200.000" autoFocus className="num text-[20px] font-bold" />}</Field>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

/* ───────── Anular (queda quién, cuándo y por qué) ───────── */

export function ModalAnular({ objetivo, onClose }: { objetivo: { tipo: "fiado"; fiado: Fiado } | { tipo: "abono"; abono: AbonoFiado }; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const esAbono = objetivo.tipo === "abono";
  return (
    <Modal
      open
      onClose={onClose}
      title={esAbono ? `¿Anular el abono de ${formatoMonto(objetivo.abono.monto)}?` : "¿Anular este fiado?"}
      description={esAbono ? "Se quita su ingreso de la caja y el saldo vuelve a subir. El abono queda en la lista como anulado." : "Desaparece de lo que te deben. Queda registrado como anulado."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (!motivo.trim()) return setError("Escribe por qué lo anulas.");
              try {
                if (objetivo.tipo === "abono") await adaptador.anularAbono(objetivo.abono.id, motivo.trim());
                else await adaptador.anularFiado(objetivo.fiado.id, motivo.trim());
                await recargar();
                toast(esAbono ? "Abono anulado." : "Fiado anulado.");
                onClose();
              } catch (e) {
                setError(mensajeDeError(e));
              }
            }}
          >
            Anular
          </Button>
        </>
      }
    >
      <Field label="¿Por qué?">{(id) => <Input id={id} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ej.: Se registró dos veces" autoFocus />}</Field>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
