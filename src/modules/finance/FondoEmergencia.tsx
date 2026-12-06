"use client";

/**
 * Fondo de emergencia y ahorro automático (Finanzas → Ahorros, fase 2 de docs/finanzas/plan-herramientas.md).
 *  - AvisoSueldo: el día de sueldo, recuerda apartar el ahorro («Listo» abre Abonar).
 *  - TarjetaFondo: la entrada con el avance; abre la ventana con meses, ritmos y el orden para ahorrar.
 * Todo se calcula en el dispositivo (lib/finanzas/fondoEmergencia.ts).
 */
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge, Segmented } from "@/components/ui/misc";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useForms } from "@/components/providers/FormsProvider";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { almacenPagosFijos } from "@/lib/finanzas/pagosFijos";
import {
  almacenPlanAhorro,
  avisoSueldo,
  deudasCaras,
  diaDeSueldo,
  metaDelFondo,
  metaFondo,
  OPCIONES_MESES,
  PASOS,
  pasoActual,
  promediosMensuales,
  ritmos,
  ritmoSugerido,
  type MesesFondo,
} from "@/lib/finanzas/fondoEmergencia";
import { formatCOP, formatKpiCOP, pct } from "@/utils/money";
import { cn } from "@/utils/cn";

/** Todo lo que necesita la tarjeta y la ventana */
function useFondo() {
  const { db } = useData();
  const today = useToday();
  const plan = almacenPlanAhorro.useValor();
  return useMemo(() => {
    if (!today) return null;
    const prom = promediosMensuales(db.transactions, today);
    const meta = metaFondo(prom.esenciales, plan.meses);
    const goal = metaDelFondo(db.savings_goals, plan.metaId);
    const ahorrado = goal?.current_amount ?? 0;
    const falta = Math.max(0, meta - ahorrado);
    const opciones = ritmos(prom.ingresos, falta);
    const sugerido = ritmoSugerido(opciones, prom.ingresos, prom.gastos);
    const caras = deudasCaras(db.debts);
    return { today, prom, meta, goal, ahorrado, falta, opciones, sugerido, caras, paso: pasoActual(ahorrado, prom.esenciales, meta, caras.length > 0), plan };
  }, [db.transactions, db.savings_goals, db.debts, today, plan]);
}

/* ───────── Aviso del día de sueldo ───────── */

export function AvisoSueldo() {
  const f = useFondo();
  const pagos = almacenPagosFijos.useValor().pagos;
  const open = useForms();
  if (!f || !f.goal || f.falta <= 0) return null;
  const dia = diaDeSueldo(pagos);
  if (!avisoSueldo(f.today, dia, f.plan.avisoVisto)) return null;
  const ritmo = f.opciones.find((o) => o.id === (f.plan.ritmo ?? f.sugerido));
  const monto = ritmo && ritmo.monto > 0 ? Math.min(ritmo.monto, f.falta) : null;
  const visto = () => almacenPlanAhorro.cambiar((v) => ({ ...v, avisoVisto: f.today.slice(0, 7) }));
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[24px] bg-card p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-black" aria-hidden>
        <PiggyBank size={18} />
      </span>
      <p className="min-w-[200px] flex-1 text-[14px]">
        <span className="block font-bold">Ya te pagaron: aparta tu ahorro</span>
        <span className="text-muted">{monto ? `${formatCOP(monto)} para ${f.goal.name}.` : `Lo que puedas para ${f.goal.name}.`}</span>
      </p>
      <div className="ml-auto flex gap-2">
        <Button size="sm" variant="ghost" onClick={visto}>
          Ahora no
        </Button>
        <Button
          size="sm"
          onClick={() => {
            visto();
            open({ kind: "deposit", record: f.goal! });
          }}
        >
          <Check size={14} /> Listo
        </Button>
      </div>
    </div>
  );
}

/* ───────── Entrada en Ahorros ───────── */

export function TarjetaFondo() {
  const f = useFondo();
  const centavo = useAsistentes().estado.ajustes.centavo;
  const [abierto, setAbierto] = useState(false);
  if (!f) return null;
  const sinDatos = f.prom.esenciales <= 0;
  const avance = f.meta > 0 ? Math.min(100, pct(f.ahorrado, f.meta)) : 0;
  const texto = sinDatos
    ? "Registra tus gastos del mes y te digo cuánto necesitas."
    : !f.goal
      ? `Para ${f.plan.meses} meses de tus gastos esenciales necesitas ${formatKpiCOP(f.meta)}.`
      : f.falta <= 0
        ? `Completo: ${f.plan.meses} meses cubiertos.`
        : `${formatKpiCOP(f.ahorrado)} de ${formatKpiCOP(f.meta)} · ${f.plan.meses} meses de gastos esenciales.`;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="focus-ring mb-3 flex w-full cursor-pointer items-center gap-3 rounded-[24px] p-4 text-left transition-colors sm:p-5"
        style={{ background: "color-mix(in oklab, var(--color-brand) 28%, var(--color-card))" }}
      >
        {centavo.activo ? <Asistente id="centavo" size={52} pose="orgulloso" colores={centavo.colores} accesorio={centavo.accesorio} decorativo animado={false} /> : null}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="text-[16px] font-bold">Fondo de emergencia</span>
            {f.goal && !sinDatos ? <span className="figure text-[16px] font-bold">{Math.round(avance)} %</span> : null}
          </span>
          <span className="mt-0.5 block text-[13px] text-muted">{texto}</span>
          {f.goal && !sinDatos ? (
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden>
              <span className="block h-full rounded-full bg-fg" style={{ width: `${avance}%` }} />
            </span>
          ) : null}
        </span>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
          <ArrowUpRight size={18} />
        </span>
      </button>
      <Modal open={abierto} onClose={() => setAbierto(false)} title="Fondo de emergencia" description="Para vivir unos meses si se va tu ingreso. Cálculo aproximado con tus movimientos." size="lg">
        {abierto ? <ContenidoFondo onClose={() => setAbierto(false)} /> : null}
      </Modal>
    </>
  );
}

/* ───────── Ventana ───────── */

function ContenidoFondo({ onClose }: { onClose: () => void }) {
  const f = useFondo();
  const { db, insert, update } = useData();
  const { toast } = useFeedback();
  const open = useForms();
  const [ocupado, setOcupado] = useState(false);
  if (!f) return null;
  const { prom, meta, goal } = f;

  if (prom.esenciales <= 0)
    return (
      <p className="text-[14px] text-muted">
        Aún no tienes gastos esenciales registrados (vivienda, servicios, comida, transporte, salud, deudas, familia). Cuando los anotes, aquí verás cuánto necesitas.
      </p>
    );

  const elegir = (meses: MesesFondo) => almacenPlanAhorro.cambiar((v) => ({ ...v, meses }));
  const ritmoActivo = f.plan.ritmo ?? f.sugerido;

  const crear = async () => {
    setOcupado(true);
    try {
      const g = await insert("savings_goals", {
        name: "Fondo de emergencia",
        target_amount: meta,
        current_amount: 0,
        target_date: null,
        priority: "alta",
        account_id: null,
        description: `${f.plan.meses} meses de gastos esenciales`,
      });
      almacenPlanAhorro.cambiar((v) => ({ ...v, metaId: g.id }));
      toast("Creaste tu fondo de emergencia.");
    } finally {
      setOcupado(false);
    }
  };
  const ajustarMeta = async () => {
    if (!goal) return;
    await update("savings_goals", goal.id, { target_amount: meta });
    toast(`Meta actualizada a ${formatCOP(meta)}.`);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Meta */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold">¿Cuántos meses quieres cubrir?</h3>
          <Segmented label="Meses" value={String(f.plan.meses) as "3" | "4" | "6"} onChange={(v) => elegir(Number(v) as MesesFondo)} options={OPCIONES_MESES.map((m) => ({ value: String(m) as "3" | "4" | "6", label: `${m} meses` }))} />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-[20px] bg-card p-4">
            <p className="text-[12px] text-muted">Tu meta</p>
            <p className="figure text-[30px] font-bold leading-tight">{formatKpiCOP(meta)}</p>
            <p className="mt-1 text-[12.5px] text-muted">
              {formatCOP(prom.esenciales)} al mes en gastos esenciales × {f.plan.meses}
            </p>
          </div>
          <div className="rounded-[20px] bg-card p-4">
            <p className="text-[12px] text-muted">{goal ? `Llevas en ${goal.name}` : "Llevas"}</p>
            <p className="figure text-[30px] font-bold leading-tight">{formatKpiCOP(f.ahorrado)}</p>
            <p className="mt-1 text-[12.5px] text-muted">{f.falta > 0 ? `Te faltan ${formatCOP(f.falta)}` : "Ya lo completaste"}</p>
          </div>
        </div>
        <p className="mt-2 text-[12px] text-dim">
          {prom.mesesConDatos > 0 ? `Promedio de tus últimos ${prom.mesesConDatos === 1 ? "mes completo" : `${prom.mesesConDatos} meses completos`}.` : "Con lo que va de este mes; se ajusta cuando cierre."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!goal ? (
            <Button onClick={crear} disabled={ocupado}>
              <PiggyBank size={16} /> Crear la meta Fondo de emergencia
            </Button>
          ) : (
            <>
              {goal.target_amount !== meta ? (
                <Button variant="secondary" onClick={ajustarMeta}>
                  Ajustar la meta a {formatKpiCOP(meta)}
                </Button>
              ) : null}
              {f.falta > 0 ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    onClose();
                    open({ kind: "deposit", record: goal });
                  }}
                >
                  <PiggyBank size={16} /> Abonar
                </Button>
              ) : null}
            </>
          )}
        </div>
        {db.savings_goals.length > 0 && !goal ? <p className="mt-2 text-[12px] text-dim">Tip: si ya ahorras para esto, ponle «emergencia» en el nombre a esa meta y la tomo.</p> : null}
      </section>

      {/* Ritmos */}
      {f.falta > 0 ? (
        <section>
          <h3 className="text-[14px] font-bold">¿A qué ritmo?</h3>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {prom.ingresos > 0 ? `Sobre tu ingreso promedio de ${formatCOP(prom.ingresos)} al mes.` : "Registra tus ingresos para calcular los ritmos."}
          </p>
          {prom.ingresos > 0 ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {f.opciones.map((o) => {
                const activo = ritmoActivo === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => almacenPlanAhorro.cambiar((v) => ({ ...v, ritmo: o.id }))}
                    className={cn("focus-ring flex cursor-pointer flex-col rounded-[20px] p-4 text-left transition-colors", activo ? "bg-card ring-2 ring-fg" : "bg-card/60 hover:bg-card")}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold">
                        {o.nombre} · {o.pct} %
                      </span>
                      {f.sugerido === o.id ? <Badge tone="brand">Para ti</Badge> : null}
                    </span>
                    <span className="figure mt-2 text-[22px] font-bold leading-tight">{formatKpiCOP(o.monto)}</span>
                    <span className="text-[12.5px] text-muted">al mes · {o.meses ? `lo completas en ${o.meses} ${o.meses === 1 ? "mes" : "meses"}` : "—"}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
          {prom.ingresos > 0 && prom.ingresos - prom.gastos <= 0 ? (
            <p className="mt-2 text-[12.5px] text-danger">Hoy gastas lo mismo o más de lo que ganas: empieza por el suave y revisa tus gastos.</p>
          ) : null}
        </section>
      ) : null}

      {/* Orden */}
      <section>
        <h3 className="text-[14px] font-bold">En qué orden ahorrar</h3>
        <ol className="mt-2 flex flex-col gap-1.5">
          {PASOS.map((p) => {
            const hecho = p.n < f.paso;
            const ahora = p.n === f.paso;
            return (
              <li key={p.n} className={cn("flex items-start gap-3 rounded-[18px] p-3", ahora ? "bg-card ring-2 ring-fg" : "bg-card/60")}>
                <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", hecho ? "bg-brand text-black" : ahora ? "bg-fg text-on-fg" : "bg-bg-2 text-muted")}>
                  {hecho ? <Check size={14} /> : p.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
                    {p.titulo}
                    {ahora ? <Badge tone="brand">Estás aquí</Badge> : null}
                  </span>
                  <span className="block text-[12.5px] text-muted">
                    {p.n === 2 && f.caras.length ? `${p.texto} Tienes ${f.caras.length}: ${f.caras.map((d) => d.creditor).join(", ")}.` : p.texto}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
