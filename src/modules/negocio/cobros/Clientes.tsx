"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { rutaCliente } from "@/lib/negocio/rutas";
import { ArrowLeft, Mail, MessageCircle, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { filasCartera, formatoMonto, normalizarWhatsApp, pagado, resumenPorCliente, saldo, semaforo } from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import { TIPO_DOCUMENTO, type Cliente, type TipoDocumento } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { EstadoCobro, FilaCobro, ModalCobro, hoyNegocio } from "./piezas";

export function Clientes() {
  return (
    <SoloPara permiso="ver_dinero">
      <Lista />
    </SoloPara>
  );
}

function Lista() {
  const { datos } = useNegocio();
  const [nuevo, setNuevo] = useState(false);
  const [busca, setBusca] = useState("");
  const cartera = datos?.cartera;
  const hoy = hoyNegocio();
  const resumen = useMemo(() => (cartera ? resumenPorCliente(cartera, hoy) : []), [cartera, hoy]);
  if (!datos || !cartera) return null;
  const edita = puede(datos.yo.rol, "editar_dinero");
  const q = busca.trim().toLowerCase();
  const visibles = q ? resumen.filter((r) => r.cliente.nombre.toLowerCase().includes(q)) : resumen;

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${cartera.clientes.length} ${cartera.clientes.length === 1 ? "cliente" : "clientes"} · cuánto te debe cada uno y desde cuándo.`}>
        {edita ? (
          <button type="button" onClick={() => setNuevo(true)} className={claseBotonCobalto} style={estiloBotonCobalto}>
            <Plus size={18} /> Nuevo cliente
          </button>
        ) : null}
      </PageHeader>
      {cartera.clientes.length > 6 ? (
        <Input aria-label="Buscar cliente" placeholder="Buscar cliente" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-3 max-w-[360px]" />
      ) : null}
      {visibles.length ? (
        <ul className="card flex flex-col p-2 sm:p-3">
          {visibles.map((r) => (
            <li key={r.cliente.id}>
              <Link href={rutaCliente(r.cliente.id)} className="focus-ring flex flex-wrap items-center gap-3 rounded-[18px] p-3 hover:bg-bg-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-elev text-[15px] font-medium">{r.cliente.nombre.charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1 basis-[160px]">
                  <span className="block text-[15px] font-medium">{r.cliente.nombre}</span>
                  <span className="block text-[12.5px] text-muted">
                    {r.cobrosAbiertos ? `${r.cobrosAbiertos} ${r.cobrosAbiertos === 1 ? "cobro abierto" : "cobros abiertos"}` : "Sin cobros pendientes"}
                  </span>
                </span>
                {r.peor ? (
                  <EtiquetaEstado estado={r.peor}>{r.moraMaxima ? `${r.moraMaxima} ${r.moraMaxima === 1 ? "día" : "días"} de mora` : r.peor === "warn" ? "Vence pronto" : "Al día"}</EtiquetaEstado>
                ) : null}
                <span className="num min-w-[110px] text-right text-[15px] font-bold">
                  {r.saldos.length ? r.saldos.map((s) => <span key={s.moneda} className="block">{formatoMonto(s.saldo, s.moneda)}</span>) : <span className="text-muted">$0</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[16px] bg-bg-2 px-4 py-3 text-[13.5px] text-muted">{q ? "Ningún cliente con ese nombre." : "Todavía no tienes clientes. Agrega el primero para empezar a cobrar."}</p>
      )}
      {nuevo ? <ModalCliente onClose={() => setNuevo(false)} /> : null}
    </>
  );
}

export function ClienteDetalle() {
  return (
    <SoloPara permiso="ver_dinero">
      <Detalle />
    </SoloPara>
  );
}

function Detalle() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  // En la web el id va en la ruta (/negocio/clientes/abc); en la app nativa, en ?id= (ver lib/negocio/rutas)
  const params = useParams<{ id?: string }>();
  const busqueda = useSearchParams();
  const id = params.id ?? busqueda.get("id") ?? "";
  const [modal, setModal] = useState<"editar" | "cobro" | null>(null);
  const cartera = datos?.cartera;
  const hoy = hoyNegocio();
  const cliente = cartera?.clientes.find((c) => c.id === id);
  if (!datos || !cartera) return null;
  if (!cliente)
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-medium">No encontramos este cliente</p>
        <Link href="/negocio/clientes" className="focus-ring mt-5 inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
          Ver clientes
        </Link>
      </div>
    );
  const edita = puede(datos.yo.rol, "editar_dinero");
  const abiertas = filasCartera({ ...cartera, cobros: cartera.cobros.filter((k) => k.cliente_id === cliente.id) }, hoy);
  const cerrados = cartera.cobros.filter((k) => k.cliente_id === cliente.id && !semaforo(k, cartera.pagos, hoy));
  const pagosDelCliente = cartera.pagos.filter((p) => cartera.cobros.some((k) => k.id === p.cobro_id && k.cliente_id === cliente.id)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const debe = abiertas.reduce((m, f) => ({ ...m, [f.cobro.moneda]: (m[f.cobro.moneda] ?? 0) + f.saldo }), {} as Record<string, number>);
  const total = Object.entries(debe);

  const borrar = async () => {
    if (!(await confirm({ title: `¿Borrar a ${cliente.nombre}?`, description: "Se borran sus datos de contacto. Sus cobros y pagos quedan en la cartera, sin cliente.", confirmLabel: "Borrar cliente", destructive: true }))) return;
    try {
      await adaptador.borrarCliente(cliente.id);
      await recargar();
      router.replace("/negocio/clientes");
      toast("Cliente borrado.");
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const deshacer = async (pagoId: string) => {
    if (!(await confirm({ title: "¿Deshacer este pago?", description: "El cobro vuelve a quedar pendiente por ese valor y se borra su ingreso.", confirmLabel: "Deshacer pago" }))) return;
    try {
      await adaptador.deshacerPago(pagoId);
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };
  const reactivar = async (cobroId: string) => {
    try {
      await adaptador.actualizarCobro(cobroId, { estado: "pendiente" });
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <>
      <Link href="/negocio/clientes" className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded-full text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft size={16} /> Clientes
      </Link>
      <PageHeader
        title={cliente.nombre}
        subtitle={total.length ? `Te debe ${total.map(([m, v]) => formatoMonto(v, m)).join(" y ")}.${edita ? " ¿Le escribimos?" : ""}` : "Está al día contigo."}
      >
        {edita ? (
          <>
            <Button onClick={() => setModal("editar")}>
              <Pencil size={16} /> Editar
            </Button>
            <button type="button" onClick={() => setModal("cobro")} className={claseBotonCobalto} style={estiloBotonCobalto}>
              <Plus size={18} /> Nuevo cobro
            </button>
          </>
        ) : null}
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="flex flex-col gap-3 xl:col-span-8">
          <section className="card animate-in p-2 sm:p-3" aria-labelledby="abiertos">
            <h2 id="abiertos" className="px-3 pb-1 pt-2 text-[16px] font-bold">
              Cobros abiertos
            </h2>
            {abiertas.length ? (
              <ul className="flex flex-col">
                {abiertas.map((f) => (
                  <FilaCobro key={f.cobro.id} fila={f} mostrarCliente={false} />
                ))}
              </ul>
            ) : (
              <p className="px-3 pb-3 text-[13.5px] text-muted">No tiene cobros pendientes.</p>
            )}
          </section>
          {cerrados.length || pagosDelCliente.length ? (
            <section className="card animate-in p-5 sm:p-6" aria-labelledby="historial">
              <h2 id="historial" className="text-[16px] font-bold">
                Historial
              </h2>
              <ul className="mt-3 flex flex-col gap-1">
                {cerrados.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-3 rounded-[14px] py-2">
                    <span className="min-w-0 flex-1 text-[14px]">{k.concepto.charAt(0).toUpperCase() + k.concepto.slice(1)}</span>
                    <EstadoCobro semaforo={null} cobro={k} pagos={cartera.pagos} />
                    <span className="num text-[14px]">{formatoMonto(k.monto, k.moneda)}</span>
                    {edita && k.estado === "anulado" ? (
                      <Button size="sm" variant="ghost" onClick={() => void reactivar(k.id)}>
                        Reactivar
                      </Button>
                    ) : null}
                  </li>
                ))}
                {pagosDelCliente.map((p) => {
                  const k = cartera.cobros.find((x) => x.id === p.cobro_id)!;
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-[14px] py-2">
                      <span className="min-w-0 flex-1 text-[14px] text-muted">
                        Pago de {k.concepto} · {fechaCorta(p.fecha)}
                        {pagado(k, cartera.pagos) < k.monto && saldo(k, cartera.pagos) > 0 ? " (abono)" : ""}
                      </span>
                      <span className="num text-[14px]">{formatoMonto(p.monto, p.moneda)}</span>
                      {edita ? (
                        <Button size="icon-sm" variant="ghost" aria-label="Deshacer este pago" title="Deshacer pago" onClick={() => void deshacer(p.id)}>
                          <Undo2 size={16} />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <section className="card animate-in flex flex-col gap-3 p-5 sm:p-6 xl:col-span-4" aria-labelledby="contacto">
          <h2 id="contacto" className="text-[16px] font-bold">
            Contacto
          </h2>
          <Dato etiqueta="WhatsApp">
            {cliente.whatsapp ? (
              <a href={`https://wa.me/${cliente.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
                <MessageCircle size={15} /> {cliente.whatsapp}
              </a>
            ) : (
              "Sin WhatsApp"
            )}
          </Dato>
          <Dato etiqueta="Correo">
            {cliente.correo ? (
              <a href={`mailto:${cliente.correo}`} className="inline-flex items-center gap-1.5 break-all underline-offset-4 hover:underline">
                <Mail size={15} /> {cliente.correo}
              </a>
            ) : (
              "Sin correo"
            )}
          </Dato>
          {cliente.documento ? <Dato etiqueta={TIPO_DOCUMENTO.find((t) => t.id === cliente.tipo_documento)?.nombre ?? "Documento"}>{cliente.documento}</Dato> : null}
          {cliente.notas ? <Dato etiqueta="Notas">{cliente.notas}</Dato> : null}
          {edita ? (
            <Button variant="danger" size="sm" className="mt-2 self-start" onClick={borrar}>
              <Trash2 size={15} /> Borrar cliente
            </Button>
          ) : null}
        </section>
      </div>
      {modal === "editar" ? <ModalCliente cliente={cliente} onClose={() => setModal(null)} /> : null}
      {modal === "cobro" ? <ModalCobro clienteInicial={cliente.id} onClose={() => setModal(null)} /> : null}
    </>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[12.5px] text-muted">{etiqueta}</p>
      <div className="whitespace-pre-line text-[14.5px]">{children}</div>
    </div>
  );
}

export function ModalCliente({ cliente, onClose }: { cliente?: Cliente; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const router = useRouter();
  const [nombre, setNombre] = useState(cliente?.nombre ?? "");
  const [whatsapp, setWhatsapp] = useState(cliente?.whatsapp ?? "");
  const [correo, setCorreo] = useState(cliente?.correo ?? "");
  const [tipoDoc, setTipoDoc] = useState<TipoDocumento | "">(cliente?.tipo_documento ?? "");
  const [documento, setDocumento] = useState(cliente?.documento ?? "");
  const [notas, setNotas] = useState(cliente?.notas ?? "");
  const [error, setError] = useState<{ campo: string; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return setError({ campo: "nombre", texto: "Escribe el nombre del cliente." });
    const wa = whatsapp.trim() ? normalizarWhatsApp(whatsapp) : null;
    if (whatsapp.trim() && !wa) return setError({ campo: "whatsapp", texto: "Revisa el número: 10 dígitos si es de Colombia, o con + y el indicativo si es de otro país." });
    if (correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return setError({ campo: "correo", texto: "Revisa el correo." });
    setGuardando(true);
    const datosCliente = {
      nombre: nombre.trim(),
      whatsapp: wa,
      correo: correo.trim() || null,
      tipo_documento: documento.trim() ? tipoDoc || "otro" : null,
      documento: documento.trim() || null,
      notas: notas.trim() || null,
    };
    try {
      if (cliente) {
        await adaptador.actualizarCliente(cliente.id, datosCliente);
        await recargar();
        toast("Cliente actualizado.");
        onClose();
      } else {
        const id = await adaptador.crearCliente(datos!.negocio.id, datosCliente);
        await recargar();
        toast("Cliente agregado.");
        onClose();
        router.push(rutaCliente(id));
      }
    } catch (err) {
      setError({ campo: "", texto: mensajeDeError(err) });
      setGuardando(false);
    }
  };
  const err = (campo: string) => (error?.campo === campo ? error.texto : null);

  return (
    <Modal open onClose={onClose} title={cliente ? "Editar cliente" : "Nuevo cliente"}>
      <form onSubmit={guardar} className="flex flex-col gap-4">
        <Field label="Nombre" error={err("nombre")}>
          {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} placeholder="Ej.: Café La Loma" autoFocus />}
        </Field>
        <Field label="WhatsApp" error={err("whatsapp")} hint="Para el botón «Cobrar». Ej.: 300 123 4567">
          {(id) => <Input id={id} type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="300 123 4567" />}
        </Field>
        <Field label="Correo (opcional)" error={err("correo")}>
          {(id) => <Input id={id} type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="cliente@correo.com" />}
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
          <Field label="Documento (opcional)">
            {(id) => (
              <Select id={id} value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value as TipoDocumento | "")}>
                <option value="">Tipo</option>
                {TIPO_DOCUMENTO.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Número">{(id) => <Input id={id} value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={30} placeholder="NIT o cédula" />}</Field>
        </div>
        <Field label="Notas (opcional)">{(id) => <Textarea id={id} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={500} placeholder="Ej.: pagan los viernes" />}</Field>
        {error && !error.campo ? (
          <p className="text-[13px] text-danger" role="alert">
            {error.texto}
          </p>
        ) : null}
        <button type="submit" disabled={guardando} className={cn(claseBotonCobalto, "self-start")} style={estiloBotonCobalto}>
          {guardando ? "Guardando…" : cliente ? "Guardar cambios" : "Agregar cliente"}
        </button>
      </form>
    </Modal>
  );
}
