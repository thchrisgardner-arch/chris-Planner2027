"use client";

/**
 * Cobrar por link (D2): crea un link con concepto y monto, compártelo por WhatsApp y márcalo pagado
 * cuando llegue la plata. La página del link muestra tus medios de pago («Cómo te pagan»).
 */
import { useEffect, useMemo, useState } from "react";
import { Ban, Check, Copy, ExternalLink, Link2, MessageCircle, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { enlaceWhatsApp, formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { ESTADO_LINK, estadoLink, mensajeLink, resumenLinks, urlLink } from "@/lib/negocio/cobrar";
import { MEDIOS_VENTA } from "@/lib/negocio/ventas";
import type { LinkCobro, MedioPago } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, abrirPorUrl, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { ComoTePagan } from "./ComoTePagan";

const origen = () => (typeof window === "undefined" ? "" : window.location.origin);

export function CobrarLink() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos } = useNegocio();
  const [nuevo, setNuevo] = useState(false);
  useEffect(() => {
    // Acceso rápido del Panel (?nuevo=1): abre el formulario al llegar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("nuevo")) setNuevo(true);
  }, []);
  const [creado, setCreado] = useState<LinkCobro | null>(null);
  const hoy = hoyNegocio();
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const links = useMemo(() => datos?.cobrar?.links ?? [], [datos]);
  const r = resumenLinks(links, hoy);
  if (!datos?.cobrar) return null;
  const sinMedios = !datos.cobrar.medios.some((m) => m.activo) && !datos.negocio.llave_breb;

  return (
    <>
      <PageHeader title="Cobrar por link" subtitle="Un link con el valor y tus medios de pago. Lo compartes por WhatsApp y te pagan directo a ti.">
        {edita ? (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setNuevo(true)}>
            <Plus size={18} /> Nuevo link
          </button>
        ) : null}
      </PageHeader>

      <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="card animate-in p-5 sm:p-6 xl:col-span-5" aria-labelledby="por-cobrar">
          <h2 id="por-cobrar" className="text-[16px] font-bold">
            Por cobrar con links
          </h2>
          <p className={cn("figure mt-4 whitespace-nowrap text-[32px] font-bold sm:text-[44px]", !r.porCobrar && "text-dim")} title={formatoMonto(r.porCobrar)}>
            {formatoKpi(r.porCobrar)}
          </p>
          <p className="mt-2 text-[13.5px] text-muted">
            {r.activos} {r.activos === 1 ? "link activo" : "links activos"} · este mes te pagaron {r.pagadosMes} ({formatoMonto(r.cobradoMes)}).
          </p>
        </section>
        <ComoTePagan className="xl:col-span-7" />
      </div>

      {sinMedios ? <p className="card mb-3 p-4 text-[14px]">Antes de compartir un link, agrega cómo te pagan (por ejemplo, tu llave Bre-B o tu Nequi): es lo que verá tu cliente.</p> : null}

      {links.length ? (
        <ul className="flex flex-col gap-2">
          {links.map((l) => (
            <FilaLink key={l.id} link={l} edita={edita} />
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <Link2 size={28} aria-hidden />
          <p className="text-[16px] font-bold">Todavía no has creado links</p>
          <p className="max-w-md text-[14px] text-muted">Crea uno con el valor y el concepto, compártelo por WhatsApp y márcalo pagado cuando te llegue la plata.</p>
        </div>
      )}

      {nuevo ? (
        <ModalNuevoLink
          onClose={() => setNuevo(false)}
          onCreado={(l) => {
            setNuevo(false);
            setCreado(l);
          }}
        />
      ) : null}
      {creado ? <ModalCompartir link={creado} onClose={() => setCreado(null)} titulo="Link listo" /> : null}
    </>
  );
}

function FilaLink({ link, edita }: { link: LinkCobro; edita: boolean }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const [compartir, setCompartir] = useState(false);
  const [pagar, setPagar] = useState(false);
  const est = estadoLink(link, hoyNegocio());
  const cliente = datos?.cartera?.clientes.find((c) => c.id === link.cliente_id) ?? null;
  return (
    <li className="card flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold">
          {cliente ? `${cliente.nombre} · ` : ""}
          {link.concepto}
        </p>
        <p className="text-[12.5px] text-muted">
          Creado el {fechaCorta(link.created_at)}
          {link.vence_en && est === "activo" ? ` · vence el ${fechaCorta(link.vence_en)}` : ""}
          {link.estado === "pagado" && link.pagado_en ? ` · pagado el ${fechaCorta(link.pagado_en)}${link.medio_pago ? ` por ${MEDIOS_VENTA.find((m) => m.id === link.medio_pago)?.nombre}` : ""}` : ""}
        </p>
      </div>
      <p className="num text-[16px] font-bold">{formatoMonto(link.monto)}</p>
      <EtiquetaEstado estado={ESTADO_LINK[est].semaforo}>{ESTADO_LINK[est].texto}</EtiquetaEstado>
      {est === "activo" ? (
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button size="sm" variant="secondary" onClick={() => setCompartir(true)}>
            <MessageCircle size={15} /> Compartir
          </Button>
          {edita ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setPagar(true)}>
                <Check size={15} /> Pagado
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  if (!(await confirm({ title: "¿Anular este link?", description: "Quien lo abra verá que ya no está activo.", confirmLabel: "Anular", destructive: true }))) return;
                  try {
                    await adaptador.anularLinkCobro(link.id);
                    await recargar();
                  } catch (e) {
                    toast(mensajeDeError(e), "error");
                  }
                }}
              >
                <Ban size={15} /> Anular
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {compartir ? <ModalCompartir link={link} onClose={() => setCompartir(false)} titulo="Compartir link" /> : null}
      {pagar ? <ModalPagado link={link} onClose={() => setPagar(false)} /> : null}
    </li>
  );
}

function ModalNuevoLink({ onClose, onCreado }: { onClose: () => void; onCreado: (l: LinkCobro) => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [cliente, setCliente] = useState("");
  const [vence, setVence] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const clientes = datos?.cartera?.clientes ?? [];

  const crear = async () => {
    setError(null);
    const valor = leerMonto(monto);
    if (!concepto.trim()) return setError("Escribe qué estás cobrando.");
    if (!valor || valor <= 0) return setError("Escribe el valor a cobrar.");
    if (vence && vence < hoyNegocio()) return setError("El vencimiento no puede ser antes de hoy.");
    if (!datos) return;
    setGuardando(true);
    try {
      const d = { concepto: concepto.trim(), monto: valor, cliente_id: cliente || null, vence_en: vence || null };
      const token = await adaptador.crearLinkCobro(datos.negocio.id, d);
      await recargar();
      onCreado({ ...d, id: token, negocio_id: datos.negocio.id, token, estado: "activo", pagado_en: null, medio_pago: null, anulado_en: null, creado_por: datos.yo.user_id, created_at: new Date().toISOString() });
    } catch (e) {
      setError(mensajeDeError(e));
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nuevo link de cobro"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={crear} disabled={guardando}>
            <Link2 size={18} /> {guardando ? "Creando…" : "Crear link"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Valor">{(id) => <Input id={id} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 450.000" autoFocus className="num text-[20px] font-bold" />}</Field>
        <Field label="¿Qué cobras?" hint="Lo ve tu cliente: «Por el logo de la marca».">
          {(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder="Ej.: el logo de la marca" />}
        </Field>
        <Field label="Cliente (opcional)">
          {(id) => (
            <select id={id} value={cliente} onChange={(e) => setCliente(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Vence (opcional)">{(id) => <Input id={id} type="date" value={vence} min={hoyNegocio()} onChange={(e) => setVence(e.target.value)} />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ModalCompartir({ link, titulo, onClose }: { link: LinkCobro; titulo: string; onClose: () => void }) {
  const { datos } = useNegocio();
  const [copiado, setCopiado] = useState(false);
  const url = urlLink(origen(), link.token);
  const cliente = datos?.cartera?.clientes.find((c) => c.id === link.cliente_id) ?? null;
  const texto = mensajeLink({ negocio: datos?.negocio.nombre ?? "", cliente: cliente?.nombre ?? null, concepto: link.concepto, monto: link.monto, url, vence: link.vence_en });
  return (
    <Modal open onClose={onClose} title={titulo} description="Compártelo por WhatsApp o copia el link. Lo envías tú.">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 rounded-[16px] bg-bg-2 p-3">
          <p className="min-w-0 flex-1 break-all text-[13px]">{url}</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopiado(true);
              } catch {
                /* sin portapapeles */
              }
            }}
          >
            {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? "Copiado" : "Copiar"}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={enlaceWhatsApp(cliente?.whatsapp, texto)} target="_blank" rel="noopener noreferrer" className={claseBotonCobalto} style={estiloBotonCobalto}>
            <MessageCircle size={18} /> Enviar por WhatsApp
          </a>
          <a href={url} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex h-11 items-center gap-2 rounded-full bg-elev px-5 text-[14px] font-medium hover:bg-line-strong">
            <ExternalLink size={16} /> Ver cómo lo ve tu cliente
          </a>
        </div>
      </div>
    </Modal>
  );
}

function ModalPagado({ link, onClose }: { link: LinkCobro; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [medio, setMedio] = useState<MedioPago>("breb");
  return (
    <Modal
      open
      onClose={onClose}
      title={`¿Te pagaron ${formatoMonto(link.monto)}?`}
      description="Se suma a tu caja como ingreso «Cobros por link»."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button
            type="button"
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
            onClick={async () => {
              try {
                await adaptador.marcarLinkPagado(link.id, medio);
                await recargar();
                toast("¡Pagado! Quedó en tu caja.");
                onClose();
              } catch (e) {
                toast(mensajeDeError(e), "error");
              }
            }}
          >
            <Check size={18} /> Sí, me pagaron
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-muted">¿Cómo te pagó?</span>
        <ChoiceGroup<MedioPago> value={medio} onChange={setMedio} options={MEDIOS_VENTA.map((m) => ({ value: m.id, label: m.nombre }))} />
      </div>
    </Modal>
  );
}
