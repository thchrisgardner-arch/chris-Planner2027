"use client";

/**
 * Fiado y ventas a cuotas (C3).
 *  - Dueño, admin y contador: quién te debe, cuánto y cuándo, por cliente, con semáforo.
 *  - Miembro con «Puede registrar ventas»: crea fiados y abonos; solo ve lo suyo de hoy, sin totales.
 * La app no mueve dinero ni envía mensajes: arma el texto y abre WhatsApp (wa.me).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, ChevronDown, HandCoins, MessageCircle, NotebookPen, Plus, ShieldCheck } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { Asistente } from "@/components/asistentes/Asistente";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede, puedeVender } from "@/lib/negocio/permisos";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { ProgresoCuotas } from "@/components/graficas";
import { pesos } from "@/lib/negocio/graficas";
import { cuotasFiado, disponibleTope, fiadosPorCliente, filasFiado, totalesFiado, type ClienteFiado, type FilaFiado } from "@/lib/negocio/fiado";
import type { AbonoFiado, Fiado, Mostrador } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { EncabezadoSeccion, abrirPorUrl, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { ModalAbonoFiado, ModalAnular, ModalNuevoFiado, ModalRecordarFiado, ModalTope, enlaceComprobante } from "./modales";

const TEXTO_SEMAFORO = { ok: "Al día", warn: "Cuota pronto", late: "Atrasado" } as const;

export function FiadoPantalla() {
  const { datos } = useNegocio();
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.fiado) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-bold">El módulo de fiado está apagado</p>
        <p className="mt-2 text-[13.5px] text-muted">{puede(datos.yo.rol, "editar_negocio") ? "Puedes encenderlo en «Mi negocio», en la sección de módulos." : "Pídele al dueño del negocio que lo encienda."}</p>
      </div>
    );
  }
  if (puede(datos.yo.rol, "ver_dinero")) return <FiadoCompleto />;
  if (puedeVender(datos.yo)) return <FiadoMostrador />;
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-[17px] font-medium">Esta sección no es para tu rol</p>
      <p className="mt-2 text-[13.5px] text-muted">Si atiendes el mostrador, pídele al dueño que te active «Puede registrar ventas».</p>
    </div>
  );
}

/* ───────── Dueño, admin y contador ───────── */

function FiadoCompleto() {
  const { datos } = useNegocio();
  const hoy = hoyNegocio();
  const [nuevo, setNuevo] = useState(false);
  useEffect(() => {
    // Acceso rápido del Panel (?nuevo=1): abre el formulario al llegar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("nuevo")) setNuevo(true);
  }, []);
  const [abonar, setAbonar] = useState<FilaFiado | true | null>(null);
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const clientes = useMemo(() => datos?.cartera?.clientes ?? [], [datos]);
  const filas = useMemo(() => (datos?.fiado ? filasFiado(datos.fiado, clientes, hoy) : []), [datos, clientes, hoy]);
  const grupos = useMemo(() => fiadosPorCliente(filas), [filas]);
  const t = totalesFiado(filas);

  return (
    <>
      <EncabezadoSeccion title="Fiado" subtitle="Quién te debe, cuánto y cuándo te paga. Sin cuaderno y sin perseguir a nadie.">
        {edita ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setAbonar(true)} disabled={!filas.length}>
              <HandCoins size={18} /> Registrar abono
            </Button>
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setNuevo(true)}>
              <Plus size={18} /> Nuevo fiado
            </button>
          </div>
        ) : null}
      </EncabezadoSeccion>

      <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="card animate-in flex items-center gap-5 p-5 sm:p-6 xl:col-span-5" aria-labelledby="te-deben-fiado">
          <div className="min-w-0 flex-1">
            <h2 id="te-deben-fiado" className="text-[16px] font-bold">
              Te deben en fiado
            </h2>
            <p className={cn("figure mt-4 whitespace-nowrap text-[32px] font-bold sm:text-[44px]", !t.porCobrar && "text-dim")} title={formatoMonto(t.porCobrar)}>
              {formatoKpi(t.porCobrar)}
            </p>
            <p className="mt-2 text-[13.5px] text-muted">
              {t.abiertos ? `${t.abiertos} ${t.abiertos === 1 ? "fiado abierto" : "fiados abiertos"}${t.vencido ? `, ${formatoMonto(t.vencido)} atrasado` : ""}.` : "Nadie te debe nada. ¡Al día!"}
              {t.sinFecha ? ` ${formatoMonto(t.sinFecha)} son «cuando pueda» y no entran en la caja proyectada.` : ""}
            </p>
          </div>
          <Asistente id="centavo" size={72} decorativo animado pose={t.vencido ? "preocupado" : "feliz"} />
        </section>
        <section className="card animate-in grid grid-cols-1 gap-2 p-5 sm:grid-cols-3 sm:p-6 xl:col-span-7" aria-label="Fiado por estado">
          {(
            [
              ["late", t.vencido],
              ["warn", t.porVencer],
              ["ok", t.alDia],
            ] as const
          ).map(([e, v]) => (
            <div key={e} className="flex flex-col justify-between gap-3 rounded-[16px] bg-bg-2 p-3">
              <EtiquetaEstado estado={e}>{TEXTO_SEMAFORO[e]}</EtiquetaEstado>
              <p className="num text-[18px] font-bold">{formatoMonto(v)}</p>
            </div>
          ))}
        </section>
      </div>

      {grupos.length ? (
        <ul className="flex flex-col gap-3">
          {grupos.map((g) => (
            <TarjetaCliente key={g.clienteId} grupo={g} edita={edita} onAbonar={(f) => setAbonar(f)} />
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <NotebookPen size={28} aria-hidden />
          <p className="text-[16px] font-bold">Todavía no hay fiados</p>
          <p className="max-w-md text-[14px] text-muted">Cuando le fíes a alguien, regístralo aquí en tres toques: quién, cuánto y en cuántas cuotas. Poku Poku te avisa cuándo toca cobrar.</p>
        </div>
      )}

      {nuevo ? <ModalNuevoFiado onClose={() => setNuevo(false)} /> : null}
      {abonar ? <ModalAbonoFiado fila={abonar === true ? null : abonar} filas={filas} onClose={() => setAbonar(null)} /> : null}
    </>
  );
}

function TarjetaCliente({ grupo, edita, onAbonar }: { grupo: ClienteFiado; edita: boolean; onAbonar: (f: FilaFiado) => void }) {
  const { datos } = useNegocio();
  const [abierto, setAbierto] = useState(grupo.peor === "late");
  const [recordar, setRecordar] = useState<FilaFiado | null>(null);
  const [tope, setTope] = useState(false);
  const cliente = grupo.cliente;
  const libre = cliente ? disponibleTope(cliente, grupo.filas) : null;

  return (
    <li className="card animate-in p-4 sm:p-5">
      <button type="button" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} className="focus-ring flex w-full items-start gap-3 rounded-[16px] text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-elev text-[15px] font-medium">{(cliente?.nombre ?? "?").charAt(0).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-bold leading-snug">{grupo.frase}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-2">
            <EtiquetaEstado estado={grupo.peor}>{TEXTO_SEMAFORO[grupo.peor]}</EtiquetaEstado>
            {cliente?.tope_fiado !== null && cliente?.tope_fiado !== undefined ? (
              <span className="text-[12.5px] text-muted">
                Tope {formatoMonto(cliente.tope_fiado)} · le quedan {formatoMonto(libre ?? 0)}
              </span>
            ) : null}
          </span>
        </span>
        <ChevronDown size={18} className={cn("mt-2 shrink-0 transition-transform", abierto && "rotate-180")} aria-hidden />
      </button>

      {abierto ? (
        <div className="mt-4 flex flex-col gap-3 sm:pl-[52px]">
          {grupo.filas.map((f) => (
            <DetalleFiado key={f.fiado.id} fila={f} edita={edita} onAbonar={() => onAbonar(f)} onRecordar={() => setRecordar(f)} />
          ))}
          {edita && cliente ? (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setTope(true)}>
              <ShieldCheck size={15} /> {cliente.tope_fiado !== null && cliente.tope_fiado !== undefined ? "Cambiar el tope de fiado" : "Ponerle un tope de fiado"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {recordar && datos ? <ModalRecordarFiado fila={recordar} onClose={() => setRecordar(null)} /> : null}
      {tope && cliente ? <ModalTope cliente={cliente} onClose={() => setTope(false)} /> : null}
    </li>
  );
}

function DetalleFiado({ fila, edita, onAbonar, onRecordar }: { fila: FilaFiado; edita: boolean; onAbonar: () => void; onRecordar: () => void }) {
  const { datos } = useNegocio();
  const [anular, setAnular] = useState<{ tipo: "fiado"; fiado: Fiado } | { tipo: "abono"; abono: AbonoFiado } | null>(null);
  const { fiado, estado } = fila;
  const abonos = (datos?.fiado?.abonos ?? []).filter((a) => a.fiado_id === fiado.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const cuotas = cuotasFiado(fiado);
  const negocio = datos!.negocio;

  return (
    <div className="rounded-[20px] bg-bg-2 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14.5px] font-bold">{fiado.concepto}</p>
        <p className="num text-[15px] font-bold">
          {formatoMonto(estado.saldo)} <span className="text-[12.5px] font-normal text-muted">de {formatoMonto(fiado.total)}</span>
        </p>
      </div>
      <p className="mt-0.5 text-[13px] text-muted">
        {estado.texto}
        {estado.proxima && fiado.frecuencia !== "libre" ? ` · cuota de ${formatoMonto(estado.proxima.monto)} el ${fechaCorta(estado.proxima.fecha)}` : ""}
      </p>
      {cuotas.length ? (
        <div className="mt-3">
          <ProgresoCuotas
            espacio="negocio"
            alto={12}
            resumen={`${fiado.concepto}: ${estado.texto}`}
            cuotas={cuotas.map((c) => ({
              estado: c.numero <= estado.cuotasPagadas ? "pagada" : c.fecha < hoyNegocio() ? "atrasada" : "pendiente",
              monto: pesos(c.monto),
              fecha: fechaCorta(c.fecha),
            }))}
          />
        </div>
      ) : null}

      {abonos.length ? (
        <ul className="mt-3 flex flex-col divide-y divide-line text-[13px]">
          {abonos.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <span className={cn("num font-medium", a.anulado_en && "text-muted line-through")}>{formatoMonto(a.monto)}</span>
              <span className="text-muted">
                {fechaCorta(a.fecha)} · {a.medio_pago === "breb" ? "Bre-B" : a.medio_pago.charAt(0).toUpperCase() + a.medio_pago.slice(1)}
                {a.anulado_en ? ` · anulado: ${a.motivo_anulacion}` : ""}
              </span>
              {!a.anulado_en ? (
                <span className="ml-auto flex gap-1">
                  <a
                    href={enlaceComprobante(fila, a, negocio, fila.estado.saldo)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium hover:bg-elev"
                  >
                    <MessageCircle size={14} /> Comprobante
                  </a>
                  {edita ? (
                    <button type="button" onClick={() => setAnular({ tipo: "abono", abono: a })} className="focus-ring inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[12.5px] text-muted hover:bg-elev">
                      <Ban size={14} /> Anular
                    </button>
                  ) : null}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {edita ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={cn(claseBotonCobalto, "h-9 px-4 text-[13px]")} style={estiloBotonCobalto} onClick={onAbonar}>
            <HandCoins size={16} /> Abono
          </button>
          <Button size="sm" variant="secondary" onClick={onRecordar}>
            <MessageCircle size={15} /> Recordar por WhatsApp
          </Button>
          {!abonos.some((a) => !a.anulado_en) ? (
            <Button size="sm" variant="ghost" onClick={() => setAnular({ tipo: "fiado", fiado })}>
              <Ban size={15} /> Anular fiado
            </Button>
          ) : null}
        </div>
      ) : null}
      {anular ? <ModalAnular objetivo={anular} onClose={() => setAnular(null)} /> : null}
    </div>
  );
}

/* ───────── Mostrador (Miembro con «Puede registrar ventas») ───────── */

function FiadoMostrador() {
  const { datos, adaptador } = useNegocio();
  const { toast } = useFeedback();
  const [m, setM] = useState<Mostrador | null>(null);
  const [nuevo, setNuevo] = useState(false);
  useEffect(() => {
    // Acceso rápido del Panel (?nuevo=1): abre el formulario al llegar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("nuevo")) setNuevo(true);
  }, []);
  const [abonar, setAbonar] = useState(false);
  const negocioId = datos?.negocio.id;

  const cargar = useCallback(async () => {
    if (!negocioId) return;
    try {
      setM(await adaptador.mostrador(negocioId));
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  }, [adaptador, negocioId, toast]);
  useEffect(() => {
    // Lo del mostrador se lee en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const nombre = (id: string) => m?.clientes.find((c) => c.id === id)?.nombre ?? "Cliente";
  const fiadoDe = (id: string) => m?.fiadosAbiertos.find((f) => f.id === id) ?? m?.misFiadosHoy.find((f) => f.id === id);

  return (
    <>
      <PageHeader title="Fiado" subtitle="Registra lo que fías y los abonos que recibes. Solo ves lo que registraste hoy." />
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => setNuevo(true)} className="card animate-in focus-ring flex cursor-pointer items-center gap-4 p-5 text-left transition-colors hover:bg-elev">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt)", color: "var(--char-ink)" }}>
            <Plus size={22} />
          </span>
          <span>
            <span className="block text-[17px] font-bold">Nuevo fiado</span>
            <span className="text-[13px] text-muted">Quién, cuánto y en cuántas cuotas</span>
          </span>
        </button>
        <button type="button" onClick={() => setAbonar(true)} disabled={!m?.fiadosAbiertos.length} className="card animate-in focus-ring flex cursor-pointer items-center gap-4 p-5 text-left transition-colors hover:bg-elev disabled:cursor-not-allowed disabled:opacity-50">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-elev">
            <HandCoins size={22} />
          </span>
          <span>
            <span className="block text-[17px] font-bold">Registrar abono</span>
            <span className="text-[13px] text-muted">Lo que te entregó el cliente</span>
          </span>
        </button>
      </div>

      <section className="card animate-in p-5 sm:p-6" aria-labelledby="hoy-mostrador">
        <h2 id="hoy-mostrador" className="text-[16px] font-bold">
          Lo que registraste hoy
        </h2>
        {!m ? (
          <div className="mt-4 h-20 animate-pulse rounded-[16px] bg-bg-2" aria-busy="true" />
        ) : m.misFiadosHoy.length || m.misAbonosHoy.length ? (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {m.misFiadosHoy.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className="min-w-0">
                  <span className="font-medium">Fiado a {nombre(f.cliente_id)}</span>
                  <span className="block text-[12.5px] text-muted">
                    {f.concepto}
                    {f.num_cuotas ? ` · ${f.num_cuotas} cuotas` : " · cuando pueda"}
                    {f.estado === "anulado" ? " · anulado" : ""}
                  </span>
                </span>
                <span className="num shrink-0 font-bold">{formatoMonto(f.total)}</span>
              </li>
            ))}
            {m.misAbonosHoy.map((a) => {
              const fi = fiadoDe(a.fiado_id);
              const cliente = fi ? ("cliente_nombre" in fi ? fi.cliente_nombre : nombre(fi.cliente_id)) : "Cliente";
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                  <span className="min-w-0">
                    <span className="font-medium">Abono de {cliente}</span>
                    <span className="block text-[12.5px] text-muted">{a.anulado_en ? "Anulado por el dueño" : "Recibido hoy"}</span>
                  </span>
                  <span className="num shrink-0 font-bold">{formatoMonto(a.monto)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-[14px] text-muted">Todavía no has registrado nada hoy.</p>
        )}
      </section>
      <p className="mt-3 text-[12.5px] text-muted">
        Si te equivocas, avísale al dueño o a un administrador: ellos pueden anularlo. <Link href="/negocio" className="underline underline-offset-4">Volver al inicio</Link>
      </p>

      {nuevo ? (
        <ModalNuevoFiado
          mostrador={m}
          onClose={() => setNuevo(false)}
          onListo={() => {
            void cargar();
          }}
        />
      ) : null}
      {abonar && m ? (
        <ModalAbonoFiado
          fila={null}
          filas={[]}
          mostrador={m}
          onClose={() => setAbonar(false)}
          onListo={() => {
            void cargar();
          }}
        />
      ) : null}
    </>
  );
}
