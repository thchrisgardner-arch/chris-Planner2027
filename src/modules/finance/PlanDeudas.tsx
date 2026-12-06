"use client";

/**
 * Plan para salir de deudas (Finanzas → Deudas, fase 1 de docs/finanzas/plan-herramientas.md).
 *  - TarjetaPlanDeudas: la entrada, con la fecha en que quedarías libre.
 *  - ModalPlanDeudas: extra al mes, las tres estrategias, el orden de pago y la tabla mes a mes.
 *  - usePlanDeudas: el plan guardado para mostrar en cada deuda su lugar y cómo va este mes.
 * Todo se calcula en el dispositivo (lib/finanzas/planDeudas.ts).
 */
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/misc";
import { AmountInput } from "@/components/ui/FormModal";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import type { Debt, DebtPayment } from "@/types/db";
import {
  almacenPlanDeudas,
  deudasParaPlan,
  ESTRATEGIAS,
  mesDeCierre,
  NOMBRE_ESTRATEGIA,
  recomendar,
  simularTodas,
  type DeudaPlan,
  type Estrategia,
  type ResultadoPlan,
  type TipoTasa,
} from "@/lib/finanzas/planDeudas";
import { monthKey, monthLabel, monthShort } from "@/utils/dates";
import { formatAmountInput, formatCOP, formatKpiCOP, parseCOP } from "@/utils/money";
import { cn } from "@/utils/cn";
import { LogoEntidad } from "./LogoEntidad";

const ATAJOS = [0, 50_000, 100_000, 200_000];

/** «oct 2027» */
function mesCorto(key: string) {
  return `${monthShort(key)} ${key.slice(0, 4)}`;
}
/** «$100 mil», «$1,5 M» */
const montoCorto = (v: number) => (v === 0 ? "$0" : formatKpiCOP(v).replace(" K", " mil"));
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Deudas como estaban al empezar este mes (saldo de hoy + lo pagado este mes): así el plan de este mes no
 * cambia al registrar un pago y se puede comparar lo pagado con lo planeado.
 */
function deudasInicioMes(debts: Debt[], pagos: DebtPayment[], hoy: string, tipos: Record<string, TipoTasa>) {
  const mes = monthKey(hoy);
  const pagadoMes: Record<string, number> = {};
  for (const p of pagos) if (monthKey(p.date) === mes) pagadoMes[p.debt_id] = (pagadoMes[p.debt_id] ?? 0) + p.amount;
  const ajustadas = debts.map((d) =>
    pagadoMes[d.id] ? { ...d, pending_amount: d.pending_amount + pagadoMes[d.id], status: d.status === "pagada" ? ("activa" as const) : d.status } : d,
  );
  return { deudas: deudasParaPlan(ajustadas, tipos), pagadoMes };
}

export interface PlanEnDeuda {
  /** 1.º, 2.º… en el plan */
  lugar: number;
  /** AAAA-MM en que se cierra */
  cierre: string;
  planeadoMes: number;
  pagadoMes: number;
}

/** Plan guardado («Usar este plan»), para mostrar en cada tarjeta de deuda */
export function usePlanDeudas(): { activo: boolean; estrategia: Estrategia; porDeuda: Record<string, PlanEnDeuda> } {
  const { db } = useData();
  const today = useToday();
  const plan = almacenPlanDeudas.useValor();
  const porDeuda = useMemo(() => {
    const out: Record<string, PlanEnDeuda> = {};
    if (!plan.activo || !today) return out;
    const { deudas, pagadoMes } = deudasInicioMes(db.debts, db.debt_payments, today, plan.tipos);
    const r = simularTodas(deudas, plan.extra)[plan.estrategia];
    if (r.nunca) return out;
    r.orden.forEach((id, i) => {
      out[id] = { lugar: i + 1, cierre: mesDeCierre(r.cierres[id], today), planeadoMes: r.pagosEsteMes[id] ?? 0, pagadoMes: pagadoMes[id] ?? 0 };
    });
    return out;
  }, [db.debts, db.debt_payments, today, plan]);
  return { activo: plan.activo, estrategia: plan.estrategia, porDeuda };
}

/* ───────── Entrada en la pestaña Deudas ───────── */

export function TarjetaPlanDeudas() {
  const { db } = useData();
  const today = useToday();
  const plan = almacenPlanDeudas.useValor();
  const centavo = useAsistentes().estado.ajustes.centavo;
  const [abierto, setAbierto] = useState(false);

  const resumen = useMemo(() => {
    if (!today) return null;
    const { deudas } = deudasInicioMes(db.debts, db.debt_payments, today, plan.tipos);
    if (!deudas.length) return null;
    const extra = plan.activo ? plan.extra : 100_000;
    const todas = simularTodas(deudas, extra);
    const est = plan.activo ? plan.estrategia : recomendar(todas, deudas, formatCOP).estrategia;
    return { n: deudas.length, extra, r: todas[est] };
  }, [db.debts, db.debt_payments, today, plan]);

  if (!resumen || !today) return null;
  const libre = resumen.r.nunca ? null : mesCorto(mesDeCierre(resumen.r.meses, today));
  const texto = plan.activo
    ? libre
      ? `${NOMBRE_ESTRATEGIA[plan.estrategia]} · libre en ${libre}, aproximado.`
      : "Con lo que pagas hoy, tus deudas no bajan. Revisa el plan."
    : resumen.n === 1
      ? libre
        ? `Con ${montoCorto(resumen.extra)} extra al mes, la terminas en ${libre}.`
        : "Mira cuánto necesitas pagar para que baje."
      : libre
        ? `Con ${montoCorto(resumen.extra)} extra al mes, sales de todo en ${libre}.`
        : "Compara tres formas de pagarlas.";

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[24px] p-4 text-left transition-colors sm:p-5"
        style={{ background: "color-mix(in oklab, var(--color-brand) 28%, var(--color-card))" }}
      >
        {centavo.activo ? (
          <Asistente id="centavo" size={52} pose="orgulloso" colores={centavo.colores} accesorio={centavo.accesorio} decorativo animado={false} />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold">{plan.activo ? "Tu plan para salir de deudas" : resumen.n === 1 ? "¿Cuándo terminas esta deuda?" : "Plan para salir de deudas"}</span>
          <span className="mt-0.5 block text-[13px] text-muted">{texto}</span>
        </span>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
          <ArrowUpRight size={18} />
        </span>
      </button>
      <ModalPlanDeudas abierto={abierto} onClose={() => setAbierto(false)} />
    </>
  );
}

/* ───────── Ventana del plan ───────── */

function ModalPlanDeudas({ abierto, onClose }: { abierto: boolean; onClose: () => void }) {
  return (
    <Modal open={abierto} onClose={onClose} title="Plan para salir de deudas" description="Cálculo aproximado con tus deudas de hoy. Nada sale de tu dispositivo." size="lg">
      {abierto ? <ContenidoPlan onClose={onClose} /> : null}
    </Modal>
  );
}

function ContenidoPlan({ onClose }: { onClose: () => void }) {
  const { db } = useData();
  const today = useToday();
  const { toast } = useFeedback();
  const guardado = almacenPlanDeudas.useValor();
  const centavo = useAsistentes().estado.ajustes.centavo;
  const [extraTxt, setExtraTxt] = useState(formatAmountInput(String(guardado.activo ? guardado.extra : 100_000)));
  const [tipos, setTipos] = useState<Record<string, TipoTasa>>(guardado.tipos);
  const extra = parseCOP(extraTxt) ?? 0;

  const { deudas } = useMemo(() => (today ? deudasInicioMes(db.debts, db.debt_payments, today, tipos) : { deudas: [] as DeudaPlan[] }), [db.debts, db.debt_payments, today, tipos]);
  const todas = useMemo(() => simularTodas(deudas, extra), [deudas, extra]);
  const sinExtra = useMemo(() => simularTodas(deudas, 0), [deudas]);
  const rec = useMemo(() => recomendar(todas, deudas, formatCOP), [todas, deudas]);
  const [elegida, setElegida] = useState<Estrategia | null>(guardado.activo ? guardado.estrategia : null);
  const est = elegida ?? rec.estrategia;
  const r = todas[est];

  if (!today) return null;
  if (!deudas.length) return <p className="text-[14px] text-muted">No tienes deudas activas. Cuando agregues una, aquí verás tu plan.</p>;

  const nombre = (id: string) => deudas.find((d) => d.id === id)?.nombre ?? "";
  const mesLibre = (x: ResultadoPlan) => (x.nunca ? null : mesCorto(mesDeCierre(x.meses, today)));
  const sinCuota = deudas.filter((d) => d.cuota <= 0);
  const sinTasa = deudas.filter((d) => d.tasaOriginal == null || d.tasaOriginal <= 0);
  const libreSinExtra = mesLibre(sinExtra[est]);

  const usar = () => {
    almacenPlanDeudas.guardar({ version: 1, activo: true, estrategia: est, extra, tipos, creado: guardado.creado ?? today });
    toast(`Plan guardado: ${NOMBRE_ESTRATEGIA[est]}${mesLibre(r) ? `, libre en ${mesLibre(r)}` : ""}.`);
    onClose();
  };
  const quitar = () => {
    almacenPlanDeudas.guardar({ ...guardado, activo: false });
    toast("Quitaste el plan de deudas.");
    onClose();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Extra al mes */}
      <section>
        <label htmlFor="extra-deudas" className="text-[14px] font-bold">
          ¿Cuánto extra puedes pagar al mes?
        </label>
        <p className="mt-0.5 text-[12.5px] text-muted">Además de las cuotas. Cuando cierras una deuda, su cuota pasa a la siguiente.</p>
        <div className="mt-2 max-w-[260px]">
          <AmountInput id="extra-deudas" value={extraTxt} onChange={setExtraTxt} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ATAJOS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setExtraTxt(formatAmountInput(String(v)))}
              className={cn("focus-ring h-9 cursor-pointer rounded-full px-3.5 text-[13px] transition-colors", extra === v ? "bg-fg text-on-fg" : "bg-card hover:bg-elev")}
            >
              {montoCorto(v)}
            </button>
          ))}
        </div>
        {extra > 0 && libreSinExtra ? <p className="mt-2 text-[12.5px] text-muted">Sin extra saldrías en {libreSinExtra}.</p> : null}
      </section>

      {/* Tres estrategias */}
      <section>
        <h3 className="text-[14px] font-bold">Elige cómo pagarlas</h3>
        <div className="-mx-6 mt-2 flex snap-x gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sin-barra">
          {ESTRATEGIAS.map((e) => {
            const x = todas[e.id];
            const activa = est === e.id;
            const paraTi = rec.estrategia === e.id;
            return (
              <button
                key={e.id}
                type="button"
                aria-pressed={activa}
                onClick={() => setElegida(e.id)}
                className={cn(
                  "focus-ring flex w-[220px] shrink-0 snap-start cursor-pointer flex-col rounded-[20px] p-4 text-left transition-colors sm:w-auto",
                  activa ? "bg-card ring-2 ring-fg" : "bg-card/60 hover:bg-card",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold">{e.nombre}</span>
                  {paraTi ? <Badge tone="brand">Para ti</Badge> : null}
                </span>
                <span className="mt-0.5 text-[12px] text-muted">{e.idea}</span>
                {x.nunca ? (
                  <span className="mt-3 text-[13px] text-danger">Con esto no bajan</span>
                ) : (
                  <>
                    <span className="mt-3 text-[12px] text-muted">Libre en</span>
                    <span className="figure text-[22px] font-bold leading-tight">{mesLibre(x)}</span>
                    <span className="mt-1 text-[12.5px] text-muted">
                      Intereses <span className="num font-bold text-fg">{formatKpiCOP(x.interesesTotales)}</span>
                    </span>
                    <span className="text-[12.5px] text-muted">Primero cierras {nombre(x.orden[0])}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-start gap-3 rounded-[18px] bg-card p-3">
          {centavo.activo ? <Asistente id="centavo" size={44} pose="feliz" colores={centavo.colores} accesorio={centavo.accesorio} decorativo animado={false} /> : null}
          <p className="text-[13.5px] leading-snug">
            <span className="font-bold">Te recomiendo {NOMBRE_ESTRATEGIA[rec.estrategia].toLowerCase()}.</span> {rec.razon}
          </p>
        </div>
      </section>

      {r.nunca ? (
        <p className="rounded-[18px] bg-danger/10 p-4 text-[13.5px]">
          Con {formatCOP(extra)} extra, los intereses son más grandes que lo que pagas y las deudas no bajan. Sube el extra o revisa las cuotas.
        </p>
      ) : (
        <>
          {/* Orden de pago */}
          <section>
            <h3 className="text-[14px] font-bold">
              {NOMBRE_ESTRATEGIA[est]} · este mes pagas {formatCOP(Object.values(r.pagosEsteMes).reduce((s, v) => s + v, 0))}
            </h3>
            <ol className="mt-2 flex flex-col gap-1.5">
              {r.orden.map((id, i) => {
                const dd = deudas.find((x) => x.id === id)!;
                return (
                  <li key={id} className="flex items-center gap-3 rounded-[16px] bg-card px-3 py-2.5">
                    <span className="num w-5 text-[14px] font-bold">{i + 1}.</span>
                    <LogoEntidad nombre={dd.nombre} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{dd.nombre}</span>
                      <span className="block text-[12px] text-muted">
                        {dd.enMora ? "En mora: va primero · " : ""}
                        Se cierra en {mesCorto(mesDeCierre(r.cierres[id], today))}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="num block text-[14px] font-bold">{formatCOP(r.pagosEsteMes[id] ?? 0)}</span>
                      <span className="block text-[11.5px] text-muted">este mes</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Saldo que baja */}
          <section>
            <GraficaSaldo saldos={r.saldos} inicio={deudas.reduce((s, d) => s + d.saldo, 0)} hoy={today} />
            <details className="group mt-2">
              <summary className="focus-ring flex w-fit cursor-pointer list-none items-center gap-1 rounded-full text-[13px] font-medium">
                Mes a mes <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
              </summary>
              <ul className="mt-2 flex flex-col">
                {r.saldos.map((s, i) => {
                  const cierran = r.orden.filter((id) => r.cierres[id] === i + 1);
                  return (
                    <li key={i} className="flex items-center justify-between gap-3 border-b border-line py-2 text-[13px] last:border-0">
                      <span className="w-[120px] shrink-0 text-muted">{monthLabel(mesDeCierre(i + 1, today))}</span>
                      <span className="min-w-0 flex-1 truncate">{cierran.length ? `Cierras ${cierran.map(nombre).join(" y ")}` : ""}</span>
                      <span className="num font-bold">{formatCOP(s)}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          </section>
        </>
      )}

      {/* Tasas: cómo se leen */}
      <section>
        <h3 className="text-[14px] font-bold">Tus tasas</h3>
        <p className="mt-0.5 text-[12.5px] text-muted">Hasta 5 % las tomo como mensuales; más, como efectivas anuales. Cámbialo si no es así.</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {deudas.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-[16px] bg-card px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[13.5px]">{d.nombre}</span>
              {d.tasaOriginal == null || d.tasaOriginal <= 0 ? (
                <span className="text-[12.5px] text-muted">Sin tasa</span>
              ) : (
                <>
                  <span className="num text-[13px] font-bold">{String(d.tasaOriginal).replace(".", ",")} %</span>
                  <span className="flex rounded-full bg-bg-2 p-0.5" role="group" aria-label={`Tipo de tasa de ${d.nombre}`}>
                    {(["mensual", "anual"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={d.tipoTasa === t}
                        onClick={() => setTipos((x) => ({ ...x, [d.id]: t }))}
                        className={cn("focus-ring h-8 cursor-pointer rounded-full px-3 text-[12px]", d.tipoTasa === t ? "bg-fg text-on-fg" : "text-muted")}
                      >
                        {t === "mensual" ? "Mensual" : "Anual"}
                      </button>
                    ))}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        {sinTasa.length || sinCuota.length ? (
          <p className="mt-2 text-[12.5px] text-muted">
            {sinTasa.length ? `${sinTasa.map((d) => d.nombre).join(", ")}: sin tasa, la cuento sin interés. ` : ""}
            {sinCuota.length ? `${sinCuota.map((d) => d.nombre).join(", ")}: sin cuota, solo recibe el extra. ` : ""}
            Agrégalas en la deuda para un cálculo más exacto.
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {guardado.activo ? (
          <Button variant="ghost" onClick={quitar}>
            Quitar plan
          </Button>
        ) : null}
        <Button variant="primary" onClick={usar} disabled={r.nunca}>
          <Check size={17} /> {guardado.activo ? "Guardar cambios" : "Usar este plan"}
        </Button>
      </div>
      <p className="-mt-3 text-right text-[12px] text-muted">{plural(deudas.length, "deuda", "deudas")} · cifras aproximadas: el banco calcula a su manera.</p>
    </div>
  );
}

/** Barras del saldo total mes a mes (hasta 24 barras; si son más meses, se agrupan) */
function GraficaSaldo({ saldos, inicio, hoy }: { saldos: number[]; inicio: number; hoy: string }) {
  if (!saldos.length) return null;
  const paso = Math.ceil(saldos.length / 24);
  const puntos = saldos.filter((_, i) => i % paso === 0 || i === saldos.length - 1);
  const max = Math.max(inicio, ...saldos) || 1;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[14px] font-bold">Tu saldo total</h3>
        <span className="text-[12.5px] text-muted">
          {formatKpiCOP(inicio)} → $0 en {mesCorto(mesDeCierre(saldos.length, hoy))}
        </span>
      </div>
      <div className="mt-2 flex h-[88px] items-end gap-[3px]" role="img" aria-label={`El saldo baja de ${formatCOP(inicio)} a $0 en ${plural(saldos.length, "mes", "meses")}`}>
        {puntos.map((s, i) => (
          <span
            key={i}
            className={cn("flex-1 rounded-[4px]", i === puntos.length - 1 ? "bg-brand" : "bg-fg")}
            style={{ height: `${Math.max(4, (s / max) * 100)}%` }}
          />
        ))}
      </div>
    </div>
  );
}
