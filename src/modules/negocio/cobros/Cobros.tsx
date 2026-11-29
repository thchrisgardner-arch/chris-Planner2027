"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageCircle, Plus, X } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/misc";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import {
  TONO_NOMBRE,
  TRAMO_NOMBRE,
  filasCartera,
  formatoKpi,
  formatoMonto,
  mensajeCobro,
  pagado,
  propuestaRecordatorio,
  saldo,
  totales,
  type FilaCartera,
  type Propuesta,
  type Tramo,
} from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import { filasFiado, type FilaFiado } from "@/lib/negocio/fiado";
import type { DatosNegocio } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { EncabezadoSeccion, SoloPara, abrirPorUrl, fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { FilaCobro, ModalCobrar, ModalCobro, hoyNegocio } from "./piezas";
import { BarraApilada, MedidorSegmentado, type TonoParte } from "@/components/graficas";
import { pesos } from "@/lib/negocio/graficas";

type Filtro = "abiertos" | "vencidos" | "pronto" | "al_dia" | "pagados";

export function Cobros() {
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
    // Desde «Me deben» (?nuevo=1): abre el formulario al llegar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("nuevo")) setNuevo(true);
  }, []);
  const [filtro, setFiltro] = useState<Filtro>("abiertos");
  const hoy = hoyNegocio();
  const cartera = datos?.cartera;
  const filas = useMemo(() => (cartera ? filasCartera(cartera, hoy) : []), [cartera, hoy]);
  if (!datos || !cartera) return null;
  const edita = puede(datos.yo.rol, "editar_dinero");

  const cerrados: FilaCartera[] = cartera.cobros
    .filter((k) => k.estado === "pagado" || k.estado === "anulado" || saldo(k, cartera.pagos) <= 0)
    .map((cobro) => ({
      cobro,
      cliente: cartera.clientes.find((c) => c.id === cobro.cliente_id) ?? null,
      saldo: 0,
      pagado: pagado(cobro, cartera.pagos),
      semaforo: "ok" as const,
      tramo: "al_dia" as const,
      mora: 0,
    }));
  const visibles =
    filtro === "pagados"
      ? cerrados
      : filas.filter((f) => filtro === "abiertos" || (filtro === "vencidos" ? f.semaforo === "late" : filtro === "pronto" ? f.semaforo === "warn" : f.semaforo === "ok"));

  return (
    <>
      <EncabezadoSeccion title="Cobros" subtitle="Lo que te deben, del más urgente al menos urgente.">
        {edita ? (
          <button type="button" onClick={() => setNuevo(true)} className={claseBotonCobalto} style={estiloBotonCobalto}>
            <Plus size={18} /> Nuevo cobro
          </button>
        ) : null}
      </EncabezadoSeccion>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <ResumenCartera filas={filas} fiados={fiadosDeCartera(datos)} className="xl:col-span-7" />
        {edita ? <Recordatorios filas={filas} className="xl:col-span-5" /> : null}
      </div>

      <section className="mt-6" aria-labelledby="lista-cobros">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="lista-cobros" className="text-[16px] font-bold">
            Cartera
          </h2>
          <Segmented<Filtro>
            value={filtro}
            onChange={setFiltro}
            label="Filtrar cobros"
            options={[
              { value: "abiertos", label: `Por cobrar (${filas.length})` },
              { value: "vencidos", label: "Vencidos" },
              { value: "pronto", label: "Vence pronto" },
              { value: "al_dia", label: "Al día" },
              { value: "pagados", label: "Pagados" },
            ]}
          />
        </div>
        {visibles.length ? (
          <ul className="card flex flex-col p-2 sm:p-3">
            {visibles.map((f) =>
              filtro === "pagados" ? <FilaCerrada key={f.cobro.id} fila={f} /> : <FilaCobro key={f.cobro.id} fila={f} />,
            )}
          </ul>
        ) : (
          <p className="rounded-[16px] bg-bg-2 px-4 py-3 text-[13.5px] text-muted">
            {filtro === "abiertos" ? (cartera.cobros.length ? "Nadie te debe nada. ¡Al día!" : "Todavía no tienes cobros. Crea el primero con «Nuevo cobro».") : "No hay cobros en este grupo."}
          </p>
        )}
      </section>
      {nuevo ? <ModalCobro onClose={() => setNuevo(false)} /> : null}
    </>
  );
}

/** Fiados abiertos para sumar a la cartera (si el módulo de fiado está encendido) */
export function fiadosDeCartera(datos: DatosNegocio | null | undefined): FilaFiado[] {
  if (!datos?.fiado || !datos.negocio.modulos_activos.fiado) return [];
  return filasFiado(datos.fiado, datos.cartera?.clientes ?? [], hoyNegocio());
}

/** «Te deben $850.000. ¿Le escribimos?» + semáforo por tramos. Incluye el fiado (C3) si lo hay. */
export function ResumenCartera({ filas, fiados = [], className, compacto }: { filas: FilaCartera[]; fiados?: FilaFiado[]; className?: string; compacto?: boolean }) {
  const t = totales(filas);
  const cobrosCop = t.find((x) => x.moneda === "COP");
  const deFiado = fiados.reduce((s, f) => s + f.estado.saldo, 0);
  const fiadoVencido = fiados.filter((f) => f.estado.semaforo === "late").reduce((s, f) => s + f.estado.saldo, 0);
  const cop = cobrosCop || fiados.length ? { porCobrar: (cobrosCop?.porCobrar ?? 0) + deFiado, vencido: (cobrosCop?.vencido ?? 0) + fiadoVencido } : undefined;
  const otras = t.filter((x) => x.moneda !== "COP");
  const tramos: Tramo[] = ["mora_31_mas", "mora_1_30", "por_vencer", "al_dia"];
  const porTramo = (tr: Tramo) => [
    ...filas.filter((f) => f.tramo === tr && f.cobro.moneda === "COP").map((f) => f.saldo),
    ...fiados.filter((f) => f.estado.tramo === tr).map((f) => f.estado.saldo),
  ];
  const ESTADO: Record<Tramo, "ok" | "warn" | "late"> = { al_dia: "ok", por_vencer: "warn", mora_1_30: "late", mora_31_mas: "late" };

  // Semáforo en pesos: lo que está al día (incluye lo que vence pronto) frente a lo vencido
  const sumaTramo = (tr: Tramo) => porTramo(tr).reduce((s, v) => s + v, 0);
  const partes = tramos
    .slice()
    .reverse()
    .map((tr) => ({ etiqueta: TRAMO_NOMBRE[tr], valor: pesos(sumaTramo(tr)), tono: ESTADO[tr] as TonoParte, n: porTramo(tr).length }));
  const totalSemaforo = partes.reduce((s, p) => s + p.valor, 0);
  const alDia = partes.filter((p) => p.tono !== "late").reduce((s, p) => s + p.valor, 0);
  const pctAlDia = totalSemaforo > 0 ? Math.round((alDia / totalSemaforo) * 100) : 0;

  return (
    <section className={cn("card animate-in p-5 sm:p-6", className)} aria-labelledby="resumen-cartera">
      <div className={cn(!compacto && cop && totalSemaforo > 0 && "grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_auto]")}>
      <div className="min-w-0">
      <h2 id="resumen-cartera" className="text-[16px] font-bold">
        Te deben
      </h2>
      <p className={cn("figure mt-5 whitespace-nowrap text-[32px] sm:text-[48px]", !cop?.porCobrar && "text-dim")} title={formatoMonto(cop?.porCobrar ?? 0)}>
        {formatoKpi(cop?.porCobrar ?? 0)}
      </p>
      {otras.map((o) => (
        <p key={o.moneda} className="num mt-1 text-[15px] text-muted">
          y {formatoMonto(o.porCobrar, o.moneda)} en {o.moneda === "USD" ? "dólares" : o.moneda}
        </p>
      ))}
      <p className="mt-2 text-[13.5px] text-muted">
        {filas.length || fiados.length
          ? `${[filas.length ? `${filas.length} ${filas.length === 1 ? "cobro abierto" : "cobros abiertos"}` : "", fiados.length ? `${fiados.length} ${fiados.length === 1 ? "fiado" : "fiados"}` : ""].filter(Boolean).join(" y ")}${cop?.vencido ? `, ${formatoMonto(cop.vencido)} ya vencido` : ""}.`
          : "Nadie te debe nada. ¡Al día!"}
      </p>
      {!compacto && cop && totalSemaforo > 0 ? (
        <div className="mt-5">
          <BarraApilada
            espacio="negocio"
            titulo="¿Cuánto está en riesgo?"
            resumen={`De lo que te deben, ${pctAlDia} % está al día y ${100 - pctAlDia} % ya está vencido`}
            partes={partes.filter((p) => p.valor > 0)}
          />
        </div>
      ) : null}
      </div>
      {!compacto && cop && totalSemaforo > 0 ? (
        <MedidorSegmentado
          espacio="negocio"
          valor={alDia}
          maximo={totalSemaforo}
          ancho={220}
          etiqueta="de la cartera está al día"
          resumen={`${pctAlDia} % de la cartera está al día`}
          className="self-center"
        />
      ) : null}
      </div>
    </section>
  );
}

/** Lo que Centavo propone para hoy, en tres tonos. La persona lo envía o lo descarta. */
export function Recordatorios({ filas, className, max = 6 }: { filas: FilaCartera[]; className?: string; max?: number }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [abierto, setAbierto] = useState<{ fila: FilaCartera; propuesta: Propuesta } | null>(null);
  const hoy = hoyNegocio();
  const recordatorios = datos?.cartera?.recordatorios ?? [];
  const lista = filas.map((f) => ({ fila: f, ...propuestaRecordatorio(f, recordatorios, hoy) }));
  const ahora = lista.filter((x) => x.ahora);
  const proximo = lista
    .filter((x) => !x.ahora && x.proximo)
    .sort((a, b) => a.proximo!.fecha.localeCompare(b.proximo!.fecha))[0];

  const descartar = async (fila: FilaCartera, propuesta: Propuesta) => {
    try {
      const texto = mensajeCobro(propuesta.tono, { negocio: datos!.negocio.nombre, cliente: fila.cliente?.nombre ?? null, concepto: fila.cobro.concepto, monto: formatoMonto(fila.saldo, fila.cobro.moneda), vence: fila.cobro.vence_en, mora: fila.mora, llaveBreb: datos!.negocio.llave_breb, tieneQr: false });
      await adaptador.marcarRecordatorio(datos!.negocio.id, fila.cobro.id, propuesta.tono, texto, "descartado", hoy);
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <section className={cn("card animate-in p-5 sm:p-6", className)} style={{ background: "var(--char-cobalt-soft)" }} aria-labelledby="recordatorios">
      <div className="flex items-start gap-3">
        <Asistente id="centavo" size={64} decorativo animado pose={ahora.length ? "preocupado" : "feliz"} />
        <div className="min-w-0" style={{ color: "var(--char-cobalt-ink)" }}>
          <h2 id="recordatorios" className="text-[16px] font-bold">
            {ahora.length ? `Hoy conviene escribirle a ${ahora.length} ${ahora.length === 1 ? "cliente" : "clientes"}` : "Hoy no hay recordatorios"}
          </h2>
          <p className="mt-1 text-[13.5px] leading-snug">
            {ahora.length
              ? "Centavo te deja los mensajes listos. Tú decides si los envías."
              : proximo
                ? `Centavo te avisa el ${fechaCorta(proximo.proximo!.fecha)} para escribirle a ${proximo.fila.cliente?.nombre ?? "tu cliente"}.`
                : "Cuando tengas cobros con fecha límite, Centavo te dice cuándo escribir."}
          </p>
        </div>
      </div>
      {ahora.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {ahora.slice(0, max).map(({ fila, ahora: p }) => (
            <li key={fila.cobro.id} className="flex flex-wrap items-center gap-2 rounded-[16px] bg-bg p-3">
              <div className="min-w-0 flex-1 basis-[160px]">
                <p className="text-[14px] font-medium">{fila.cliente?.nombre ?? "Sin cliente"}</p>
                <p className="num text-[12.5px] text-muted">
                  {formatoMonto(fila.saldo, fila.cobro.moneda)} · tono {TONO_NOMBRE[p!.tono].toLowerCase()}
                </p>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
              <button type="button" onClick={() => setAbierto({ fila, propuesta: p! })} className={cn(claseBotonCobalto, "h-9 px-3.5 text-[13px]")} style={estiloBotonCobalto}>
                <MessageCircle size={16} /> Escribirle
              </button>
              <Button size="icon-sm" variant="ghost" aria-label={`Descartar recordatorio para ${fila.cliente?.nombre ?? "este cobro"}`} title="Descartar" onClick={() => void descartar(fila, p!)}>
                <X size={16} />
              </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {abierto ? <ModalCobrar fila={abierto.fila} propuesta={abierto.propuesta} onClose={() => setAbierto(null)} /> : null}
    </section>
  );
}

function FilaCerrada({ fila }: { fila: FilaCartera }) {
  const anulado = fila.cobro.estado === "anulado";
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[18px] p-3">
      <div className="min-w-0 flex-1 basis-[200px]">
        <p className="text-[15px] font-medium">{fila.cliente?.nombre ?? "Sin cliente"}</p>
        <p className="text-[13px] text-muted">{fila.cobro.concepto.charAt(0).toUpperCase() + fila.cobro.concepto.slice(1)}</p>
      </div>
      {anulado ? <span className="inline-flex h-6 items-center rounded-full bg-elev px-2.5 text-[12px] font-medium text-muted">Anulado</span> : <EtiquetaEstado estado="ok">Pagado</EtiquetaEstado>}
      <span className="num text-[15px] font-medium">{formatoMonto(fila.cobro.monto, fila.cobro.moneda)}</span>
    </li>
  );
}
