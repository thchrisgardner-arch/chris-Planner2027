"use client";

/**
 * Me deben (simplificación, punto 1): cobros, fiado y cartera en UNA vista. «Todo» y «Vencidos» juntan
 * cobros y fiados del más urgente al menos urgente; «Fiado» y «Cobros» muestran sus pantallas completas
 * (abonos, recordatorios, nuevo fiado o cobro) dentro de esta misma página.
 */
import { useEffect, useMemo, useState } from "react";
import { HandCoins, NotebookPen, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Field";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { puede } from "@/lib/negocio/permisos";
import { filasCartera, formatoMonto, type Semaforo } from "@/lib/negocio/cartera";
import { filasFiado } from "@/lib/negocio/fiado";
import { cn } from "@/utils/cn";
import { EmbebidoCtx, SoloPara, fechaCorta, nombreVisible } from "./comun";
import { EtiquetaEstado, PildoraCobalto, claseBotonCobalto, estiloBotonCobalto } from "./ui";
import { Cobros, ResumenCartera, fiadosDeCartera } from "./cobros/Cobros";
import { FiadoPantalla } from "./fiado/Fiado";
import { hoyNegocio } from "./cobros/piezas";

type Filtro = "todo" | "fiado" | "cobros" | "vencidos";

interface FilaMeDeben {
  id: string;
  tipo: "fiado" | "cobro";
  quien: string;
  concepto: string;
  saldo: number;
  moneda: string;
  semaforo: Semaforo | null;
  detalle: string;
  /** Para ordenar: más atrasado primero */
  peso: number;
}

const PESO: Record<Semaforo, number> = { late: 2, warn: 1, ok: 0 };
const ESTADO: Record<Semaforo, string> = { late: "Vencido", warn: "Por vencer", ok: "Al día" };

export function MeDeben() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos } = useNegocio();
  const [filtro, setFiltro] = useState<Filtro>("todo");
  const hoy = hoyNegocio();
  useEffect(() => {
    // /negocio/me-deben?ver=fiado (desde el inicio o un aviso)
    const ver = new URL(window.location.href).searchParams.get("ver");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ver === "fiado" || ver === "cobros" || ver === "vencidos") setFiltro(ver);
  }, []);
  const cartera = datos?.cartera;
  const conFiado = !!datos?.negocio.modulos_activos.fiado;
  const cobros = useMemo(() => (cartera ? filasCartera(cartera, hoy) : []), [cartera, hoy]);
  const fiados = useMemo(() => (datos?.fiado && cartera && conFiado ? filasFiado(datos.fiado, cartera.clientes, hoy) : []), [datos, cartera, conFiado, hoy]);
  const filas = useMemo<FilaMeDeben[]>(() => {
    const k: FilaMeDeben[] = cobros.map((f) => ({
      id: f.cobro.id,
      tipo: "cobro",
      quien: f.cliente?.nombre ?? "Sin cliente",
      concepto: f.cobro.concepto,
      saldo: f.saldo,
      moneda: f.cobro.moneda,
      semaforo: f.semaforo,
      detalle: f.mora ? `${f.mora} ${f.mora === 1 ? "día" : "días"} de mora` : f.cobro.vence_en ? `Vence el ${fechaCorta(f.cobro.vence_en)}` : "Sin fecha",
      peso: PESO[f.semaforo] * 1000 + f.mora,
    }));
    const fi: FilaMeDeben[] = fiados.map((f) => ({
      id: f.fiado.id,
      tipo: "fiado",
      quien: nombreVisible(f.cliente?.nombre, "Cliente"),
      concepto: f.fiado.concepto ?? "Fiado",
      saldo: f.estado.saldo,
      moneda: "COP",
      semaforo: f.estado.semaforo,
      detalle: f.estado.texto,
      peso: (f.estado.semaforo ? PESO[f.estado.semaforo] : 0) * 1000 + f.estado.diasAtraso,
    }));
    return [...k, ...fi].sort((a, b) => b.peso - a.peso || b.saldo - a.saldo);
  }, [cobros, fiados]);
  if (!datos || !cartera) return null;
  const edita = puede(datos.yo.rol, "editar_dinero");
  const lista = filtro === "vencidos" ? filas.filter((f) => f.semaforo === "late") : filas;
  const vencidos = filas.filter((f) => f.semaforo === "late").length;

  /** Abre la vista de fiado o cobros con su formulario de «nuevo» */
  const nuevo = (vista: "fiado" | "cobros") => {
    const u = new URL(window.location.href);
    u.searchParams.set("nuevo", "1");
    window.history.replaceState(null, "", u.pathname + u.search);
    setFiltro(vista);
  };

  return (
    <>
      <PageHeader title="Me deben" subtitle="Cobros y fiado en un solo lugar, del más urgente al menos urgente.">
        {edita && filtro !== "fiado" && filtro !== "cobros" ? (
          <>
            {conFiado ? (
              <Button variant="secondary" onClick={() => nuevo("fiado")}>
                <NotebookPen size={18} /> Nuevo fiado
              </Button>
            ) : null}
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => nuevo("cobros")}>
              <Plus size={18} /> Nuevo cobro
            </button>
          </>
        ) : null}
      </PageHeader>

      <div className="mb-4">
        <ChoiceGroup<Filtro>
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "todo", label: "Todo" },
            ...(conFiado ? [{ value: "fiado" as const, label: "Fiado" }] : []),
            { value: "cobros", label: "Cobros" },
            { value: "vencidos", label: vencidos ? `Vencidos (${vencidos})` : "Vencidos" },
          ]}
        />
      </div>

      {filtro === "fiado" ? (
        <EmbebidoCtx.Provider value>
          <FiadoPantalla />
        </EmbebidoCtx.Provider>
      ) : filtro === "cobros" ? (
        <EmbebidoCtx.Provider value>
          <Cobros />
        </EmbebidoCtx.Provider>
      ) : (
        <>
          {filtro === "todo" ? <ResumenCartera filas={cobros} fiados={fiadosDeCartera(datos)} className="mb-3" /> : null}
          {lista.length ? (
            <ul className="card animate-in flex flex-col p-2 sm:p-3" aria-label={filtro === "vencidos" ? "Vencidos" : "Todo lo que te deben"}>
              {lista.map((f) => (
                <li key={`${f.tipo}-${f.id}`}>
                  <button
                    type="button"
                    onClick={() => setFiltro(f.tipo === "fiado" ? "fiado" : "cobros")}
                    className="focus-ring flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] px-3 py-3 text-left hover:bg-bg-2"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-elev" aria-hidden>
                      {f.tipo === "fiado" ? <NotebookPen size={18} /> : <HandCoins size={18} />}
                    </span>
                    <span className="min-w-0 flex-1 basis-[180px]">
                      <span className="block text-[15px] font-medium">{f.quien}</span>
                      <span className="block text-[12.5px] text-muted">
                        {f.concepto} · {f.detalle}
                      </span>
                    </span>
                    <span className="ml-auto flex items-center gap-2">
                      <PildoraCobalto>{f.tipo === "fiado" ? "Fiado" : "Cobro"}</PildoraCobalto>
                      {f.semaforo && f.semaforo !== "ok" ? <EtiquetaEstado estado={f.semaforo}>{ESTADO[f.semaforo]}</EtiquetaEstado> : null}
                      <span className={cn("num min-w-[104px] text-right text-[15px] font-bold")}>{formatoMonto(f.saldo, f.moneda)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[16px] bg-bg-2 px-4 py-3 text-[13.5px] text-muted">{filtro === "vencidos" ? "No hay nada vencido. ¡Bien!" : "Nadie te debe nada. ¡Al día!"}</p>
          )}
        </>
      )}
    </>
  );
}
