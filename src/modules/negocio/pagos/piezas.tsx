"use client";

/**
 * Piezas comunes de Recargar y Transferir (D4 · DEMO): franja de simulación, pasos, comprobante,
 * «Anotar como gasto en mi caja» e historial. Nada de esto mueve dinero.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, FlaskConical, MessageCircle, NotebookPen, RotateCcw } from "lucide-react";
import Link from "@/components/Enlace";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { CATEGORIAS_GASTO } from "@/lib/negocio/caja";
import { enlaceWhatsApp, formatoMonto } from "@/lib/negocio/cartera";
import { AVISO_DEMO, SELLO_DEMO, categoriaSugerida, mensajeComprobante, textoDestino } from "@/lib/negocio/pagosDemo";
import { horaBogota, fechaBogota } from "@/lib/negocio/ventas";
import type { SimulacionPago } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";
export { claseSelect };

/** Solo dueño y admin, y con el módulo encendido */
export function PuertaDemo({ children }: { children: React.ReactNode }) {
  const { datos } = useNegocio();
  return (
    <SoloPara permiso="editar_dinero">
      {datos && !datos.negocio.modulos_activos.pagos_demo ? (
        <div className="card mx-auto mt-10 max-w-md p-8 text-center">
          <p className="text-[17px] font-bold">Recargar y Transferir está apagado</p>
          <p className="mt-2 text-[13.5px] text-muted">Puedes encenderlo en Mi negocio, en la sección de módulos.</p>
          <Link href="/negocio/configuracion" className="focus-ring mt-5 inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
            Ir a Mi negocio
          </Link>
        </div>
      ) : (
        children
      )}
    </SoloPara>
  );
}

/** Franja fija arriba de cada paso */
export function FranjaDemo() {
  return (
    <p className="mb-3 flex items-center gap-2 rounded-[14px] bg-elev px-4 py-3 text-[13.5px]" role="note">
      <FlaskConical size={18} aria-hidden className="shrink-0" />
      <span>
        <strong className="font-bold">{AVISO_DEMO}.</strong> <span className="text-muted">Es una demo para que veas cómo funcionaría. Nada sale de tu cuenta.</span>
      </span>
    </p>
  );
}

/** «Paso 2 de 4 · Cuánto» con barra */
export function Pasos({ actual, nombres }: { actual: number; nombres: string[] }) {
  return (
    <div className="mb-4">
      <p className="text-[13px] text-muted">
        Paso {actual + 1} de {nombres.length} · <span className="font-medium text-fg">{nombres[actual]}</span>
      </p>
      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${nombres.length}, minmax(0, 1fr))` }} aria-hidden>
        {nombres.map((n, i) => (
          <span key={n} className="h-1.5 rounded-full" style={{ background: i <= actual ? "var(--char-cobalt)" : "var(--color-bg-2)" }} />
        ))}
      </div>
    </div>
  );
}

/** Pie de cada paso: Atrás y Continuar */
export function PieDePaso({ onAtras, onSeguir, textoSeguir = "Continuar", deshabilitado }: { onAtras?: () => void; onSeguir: () => void; textoSeguir?: string; deshabilitado?: boolean }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
      {onAtras ? (
        <Button variant="ghost" onClick={onAtras}>
          Atrás
        </Button>
      ) : null}
      <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={onSeguir} disabled={deshabilitado}>
        {textoSeguir}
      </button>
    </div>
  );
}

/** Fila del resumen: etiqueta a la izquierda, valor a la derecha (sin recortar) */
export function FilaResumen({ etiqueta, children, fuerte }: { etiqueta: string; children: React.ReactNode; fuerte?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-line py-3 last:border-0">
      <dt className="text-[13.5px] text-muted">{etiqueta}</dt>
      <dd className={cn("text-right text-[15px]", fuerte && "figure text-[22px] font-bold")}>{children}</dd>
    </div>
  );
}

/** Comprobante final: sello de demo, compartir y anotar como gasto */
export function Comprobante({ simulacion, onOtra, onAnotada }: { simulacion: SimulacionPago; onOtra: () => void; onAnotada: () => void }) {
  const { datos } = useNegocio();
  const [anotar, setAnotar] = useState(false);
  const que = simulacion.tipo === "recarga" ? "Recarga" : "Transferencia";
  const negocio = datos?.negocio.nombre ?? "";
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} aria-hidden>
          <Check size={28} strokeWidth={2.5} />
        </span>
        <p className="mt-3 text-[15px] text-muted">{que} simulada</p>
        <p className="figure mt-1 text-[36px] font-bold leading-tight">{formatoMonto(simulacion.monto)}</p>
        <p className="mt-3 inline-flex items-center rounded-full border-2 border-dashed border-fg px-3 py-1 text-[12.5px] font-bold uppercase tracking-wide">{SELLO_DEMO}</p>
      </div>
      <dl className="mt-5">
        <FilaResumen etiqueta="Para">{textoDestino(simulacion)}</FilaResumen>
        {simulacion.datos.concepto ? <FilaResumen etiqueta="Concepto">{simulacion.datos.concepto}</FilaResumen> : null}
        <FilaResumen etiqueta="Referencia">
          <span className="font-mono text-[14px]">{simulacion.referencia}</span>
        </FilaResumen>
        <FilaResumen etiqueta="Fecha">
          {fechaCorta(fechaBogota(simulacion.created_at))} · {horaBogota(simulacion.created_at)}
        </FilaResumen>
      </dl>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <a href={enlaceWhatsApp(null, mensajeComprobante(simulacion, negocio))} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex h-11 items-center gap-2 rounded-full bg-elev px-5 text-[14px] font-medium hover:bg-line-strong">
          <MessageCircle size={18} /> Compartir por WhatsApp
        </a>
        {simulacion.movimiento_id ? (
          <span className="inline-flex h-11 items-center gap-2 px-3 text-[14px] text-muted">
            <Check size={18} /> Anotado en tu caja
          </span>
        ) : (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setAnotar(true)}>
            <NotebookPen size={18} /> Anotar como gasto en mi caja
          </button>
        )}
        <Button variant="ghost" onClick={onOtra}>
          <RotateCcw size={16} /> Hacer otra
        </Button>
      </div>
      {anotar ? <ModalAnotar simulacion={simulacion} onClose={() => setAnotar(false)} onListo={onAnotada} /> : null}
    </div>
  );
}

function ModalAnotar({ simulacion, onClose, onListo }: { simulacion: SimulacionPago; onClose: () => void; onListo: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [categoria, setCategoria] = useState(categoriaSugerida(simulacion));
  const [descripcion, setDescripcion] = useState(`${simulacion.tipo === "recarga" ? "Recarga" : "Transferencia"} · ${textoDestino(simulacion)}`.slice(0, 120));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    if (!datos) return;
    setGuardando(true);
    try {
      await adaptador.anotarSimulacionComoGasto(datos.negocio.id, simulacion.id, {
        tipo: "gasto",
        categoria,
        descripcion: descripcion.trim() || null,
        moneda: "COP",
        monto: simulacion.monto,
        fecha: hoyNegocio(),
        es_fijo: false,
        recurrencia: null,
      });
      await recargar();
      toast("Anotado en tu caja.");
      onListo();
      onClose();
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
      title="Anotar como gasto"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
            Anotar {formatoMonto(simulacion.monto)}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[13.5px] text-muted">Esto solo lo anota en tu caja para que tus cuentas cuadren. Si de verdad hiciste el pago desde tu banco, aquí queda registrado.</p>
        <Field label="Categoría">
          {(id) => (
            <select id={id} value={categoria} onChange={(e) => setCategoria(e.target.value)} className={claseSelect}>
              {CATEGORIAS_GASTO.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Descripción">{(id) => <Input id={id} value={descripcion} maxLength={120} onChange={(e) => setDescripcion(e.target.value)} />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/** Historial de simulaciones del tipo (solo dueño y admin lo ven) */
export function useSimulaciones(tipo: SimulacionPago["tipo"]) {
  const { datos, adaptador } = useNegocio();
  const negocioId = datos?.negocio.id;
  const [lista, setLista] = useState<SimulacionPago[] | null>(null);
  const cargar = useCallback(async () => {
    if (!negocioId) return;
    try {
      setLista((await adaptador.simulacionesPago(negocioId)).filter((s) => s.tipo === tipo));
    } catch {
      setLista([]);
    }
  }, [adaptador, negocioId, tipo]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);
  return { lista, cargar };
}

export function Historial({ lista, titulo }: { lista: SimulacionPago[] | null; titulo: string }) {
  if (!lista?.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-[15px] font-bold">{titulo}</h2>
      <ul className="card divide-y divide-line">
        {lista.slice(0, 10).map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[14.5px]">{textoDestino(s)}</p>
              <p className="text-[12.5px] text-muted">
                {fechaCorta(fechaBogota(s.created_at))} · {s.referencia} · Demo{s.movimiento_id ? " · Anotado en caja" : ""}
              </p>
            </div>
            <p className="figure text-[16px] font-bold">{formatoMonto(s.monto)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
