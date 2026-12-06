"use client";

/**
 * Detector de fugas y reto de 30 días (Finanzas → Gastos fijos, fase 3 de docs/finanzas/plan-herramientas.md).
 *  - TarjetaFugas: la entrada; dice cuánto podrías ahorrar al año o cómo va el reto.
 *  - En la ventana: cada fuga con su ahorro al mes y al año, facilidad e impacto, y «Recortar» / «Es necesario».
 *    Con las que vas a recortar empieza el reto; el avance compara con lo que gastabas antes.
 * Todo se calcula en el dispositivo (lib/finanzas/fugas.ts).
 */
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Flag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/misc";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { almacenFugas, avanceReto, DIAS_RETO, detectarFugas, type Fuga } from "@/lib/finanzas/fugas";
import { formatCOP, formatKpiCOP } from "@/utils/money";
import { cn } from "@/utils/cn";

const FACILIDAD = { facil: "Fácil", media: "Media" } as const;
const IMPACTO = { alto: "Impacto alto", medio: "Impacto medio", bajo: "Impacto bajo" } as const;

function useFugas() {
  const { db } = useData();
  const today = useToday();
  const datos = almacenFugas.useValor();
  return useMemo(() => {
    if (!today) return null;
    const fugas = detectarFugas(db.transactions, today);
    const reto = datos.reto ? avanceReto(datos.reto, db.transactions, today) : null;
    return { today, fugas, datos, reto };
  }, [db.transactions, today, datos]);
}

export function TarjetaFugas() {
  const f = useFugas();
  const centavo = useAsistentes().estado.ajustes.centavo;
  const [abierto, setAbierto] = useState(false);
  if (!f) return null;
  const abiertas = f.fugas.filter((x) => f.datos.decisiones[x.id] !== "necesario");
  if (!f.reto && !abiertas.length) return null;
  const alAnio = abiertas.reduce((s, x) => s + x.ahorroAnio, 0);
  const titulo = f.reto ? (f.reto.terminado ? "Terminaste el reto de 30 días" : `Reto de 30 días · día ${f.reto.dia}`) : "Detector de fugas";
  const texto = f.reto
    ? f.reto.ahorro >= 0
      ? `Llevas ${formatKpiCOP(f.reto.ahorro)} ahorrados frente a antes.`
      : `Vas ${formatKpiCOP(-f.reto.ahorro)} por encima de antes. Aún puedes darle la vuelta.`
    : `${abiertas.length === 1 ? "Encontré 1 fuga" : `Encontré ${abiertas.length} fugas`}: podrías ahorrar ${formatKpiCOP(alAnio)} al año.`;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[24px] p-4 text-left transition-colors sm:p-5"
        style={{ background: "color-mix(in oklab, var(--color-brand) 28%, var(--color-card))" }}
      >
        {centavo.activo ? (
          <Asistente id="centavo" size={52} pose={f.reto && f.reto.ahorro < 0 ? "preocupado" : "orgulloso"} colores={centavo.colores} accesorio={centavo.accesorio} decorativo animado={false} />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold">{titulo}</span>
          <span className="mt-0.5 block text-[13px] text-muted">{texto}</span>
          {f.reto ? (
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden>
              <span className="block h-full rounded-full bg-fg" style={{ width: `${(f.reto.dia / DIAS_RETO) * 100}%` }} />
            </span>
          ) : null}
        </span>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
          <ArrowUpRight size={18} />
        </span>
      </button>
      <Modal open={abierto} onClose={() => setAbierto(false)} title="Detector de fugas" description="Gastos de los últimos 30 días que se pueden recortar. Nada sale de tu dispositivo." size="lg">
        {abierto ? <ContenidoFugas onClose={() => setAbierto(false)} /> : null}
      </Modal>
    </>
  );
}

function ContenidoFugas({ onClose }: { onClose: () => void }) {
  const f = useFugas();
  const { toast } = useFeedback();
  if (!f) return null;
  const { fugas, datos, reto } = f;
  const recortar = fugas.filter((x) => datos.decisiones[x.id] === "recortar");
  const decidir = (id: string, d: "recortar" | "necesario") =>
    almacenFugas.cambiar((v) => {
      const decisiones = { ...v.decisiones };
      if (decisiones[id] === d) delete decisiones[id];
      else decisiones[id] = d;
      return { ...v, decisiones };
    });
  const empezar = () => {
    almacenFugas.cambiar((v) => ({ ...v, reto: { inicio: f.today, fugas: recortar.map((x) => ({ id: x.id, titulo: x.titulo, base: x.mensual, criterio: x.criterio })) } }));
    toast("Empezó tu reto de 30 días.");
  };
  const terminar = () => {
    almacenFugas.cambiar((v) => ({ ...v, reto: null, historial: reto ? [...v.historial, { inicio: v.reto!.inicio, ahorro: reto.ahorro }] : v.historial }));
    toast(reto && reto.ahorro > 0 ? `Cerraste el reto con ${formatCOP(reto.ahorro)} ahorrados.` : "Cerraste el reto.");
    onClose();
  };

  return (
    <div className="flex flex-col gap-6">
      {reto ? (
        <section className="rounded-[20px] bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold">
              Reto de 30 días · día {reto.dia} de {DIAS_RETO}
            </h3>
            {reto.terminado ? <Badge tone="brand">Terminado</Badge> : null}
          </div>
          <p className={cn("figure mt-2 text-[30px] font-bold leading-tight", reto.ahorro < 0 && "text-danger")}>{formatKpiCOP(Math.abs(reto.ahorro))}</p>
          <p className="text-[12.5px] text-muted">{reto.ahorro >= 0 ? "ahorrados frente a lo que gastabas antes" : "por encima de lo que gastabas antes"}</p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {reto.porFuga.map((x) => (
              <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                <span className="font-bold">{x.titulo}</span>
                <span className="text-muted">
                  Gastaste <span className="num font-bold text-fg">{formatCOP(x.gastado)}</span> de {formatCOP(x.esperado)} a tu ritmo de antes
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant={reto.terminado ? "primary" : "ghost"} onClick={terminar}>
              <Flag size={14} /> {reto.terminado ? "Cerrar el reto" : "Terminar antes"}
            </Button>
          </div>
        </section>
      ) : null}

      <section>
        <h3 className="text-[14px] font-bold">Tus fugas</h3>
        {!fugas.length ? (
          <p className="mt-1 text-[13px] text-muted">No encontré fugas en los últimos 30 días.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {fugas.map((x) => (
              <FilaFuga key={x.id} fuga={x} decision={datos.decisiones[x.id]} onDecidir={(d) => decidir(x.id, d)} />
            ))}
          </ul>
        )}
      </section>

      {!reto && fugas.length ? (
        <section className="flex flex-wrap items-center gap-3 rounded-[20px] bg-card p-4">
          <p className="min-w-[200px] flex-1 text-[13px] text-muted">
            {recortar.length
              ? `Reto de 30 días con ${recortar.length === 1 ? "1 fuga" : `${recortar.length} fugas`}: podrías ahorrar ${formatCOP(recortar.reduce((s, x) => s + x.ahorroMes, 0))}.`
              : "Marca «Recortar» en las que quieras bajar y empieza un reto de 30 días."}
          </p>
          <Button className="ml-auto" disabled={!recortar.length} onClick={empezar}>
            <Flag size={16} /> Empezar el reto
          </Button>
        </section>
      ) : null}
      {datos.historial.length ? (
        <p className="text-[12px] text-dim">
          Retos anteriores: {datos.historial.map((h) => `${formatKpiCOP(h.ahorro)}`).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

function FilaFuga({ fuga, decision, onDecidir }: { fuga: Fuga; decision?: "recortar" | "necesario"; onDecidir: (d: "recortar" | "necesario") => void }) {
  return (
    <li className={cn("rounded-[20px] p-4", decision === "necesario" ? "bg-card/50" : "bg-card")}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold">{fuga.titulo}</p>
          <p className="text-[12.5px] text-muted">
            {formatCOP(fuga.mensual)} en 30 días · {fuga.detalle}
          </p>
        </div>
        <div className="text-right">
          <p className="figure text-[20px] font-bold leading-tight">{formatKpiCOP(fuga.ahorroAnio)}</p>
          <p className="text-[12px] text-muted">al año · {formatKpiCOP(fuga.ahorroMes)} al mes</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge>{FACILIDAD[fuga.facilidad]}</Badge>
        <Badge tone={fuga.impacto === "alto" ? "brand" : undefined}>{IMPACTO[fuga.impacto]}</Badge>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant={decision === "necesario" ? "secondary" : "ghost"} className={decision === "necesario" ? "bg-bg-2" : undefined} aria-pressed={decision === "necesario"} onClick={() => onDecidir("necesario")}>
            Es necesario
          </Button>
          <Button size="sm" variant={decision === "recortar" ? "primary" : "secondary"} className={decision === "recortar" ? undefined : "bg-bg-2"} aria-pressed={decision === "recortar"} onClick={() => onDecidir("recortar")}>
            {decision === "recortar" ? <Check size={14} /> : null} Recortar
          </Button>
        </div>
      </div>
    </li>
  );
}
