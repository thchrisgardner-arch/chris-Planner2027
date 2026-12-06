"use client";

/**
 * Fuentes de ingreso (Finanzas → Ingresos fijos, fase 4 de docs/finanzas/plan-herramientas.md): cuánto pesa cada
 * categoría en los últimos 6 meses, qué tanto dependes de la principal, cómo va frente a los 6 meses anteriores y
 * cuántos meses aguantas con tus ahorros si se va. Todo se calcula en el dispositivo (lib/finanzas/fuentesIngreso.ts).
 */
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/components/Enlace";
import { Card } from "@/components/ui/Card";
import { TarjetaHerramientaIA } from "@/components/ia/HerramientaIA";
import { Badge } from "@/components/ui/misc";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { fuentesIngreso, mesesDeAguante } from "@/lib/finanzas/fuentesIngreso";
import { almacenPlanAhorro, metaDelFondo, promediosMensuales } from "@/lib/finanzas/fondoEmergencia";
import { monthShort } from "@/utils/dates";
import { formatKpiCOP } from "@/utils/money";
import { cn } from "@/utils/cn";

const DEPENDENCIA = {
  alta: { tono: "warn" as const, texto: "Dependencia alta", idea: "Casi todo viene de una sola fuente. Una segunda, aunque sea pequeña, te da aire." },
  media: { tono: "neutral" as const, texto: "Dependencia media", idea: "Una fuente pesa bastante. Vale la pena hacer crecer las otras." },
  baja: { tono: "brand" as const, texto: "Bien repartido", idea: "Ninguna fuente pesa demasiado." },
};

const mesesTexto = (n: number) => (n === 1 ? "1 mes" : `${String(n).replace(".", ",")} meses`);

export function TarjetaFuentes() {
  const { db } = useData();
  const today = useToday();
  const plan = almacenPlanAhorro.useValor();
  const r = useMemo(() => (today ? fuentesIngreso(db.transactions, today) : null), [db.transactions, today]);
  const aguante = useMemo(() => {
    if (!today) return null;
    const { esenciales } = promediosMensuales(db.transactions, today);
    const fondo = metaDelFondo(db.savings_goals, plan.metaId);
    const ahorros = fondo ? fondo.current_amount : db.savings_goals.reduce((s, g) => s + g.current_amount, 0);
    return { meses: mesesDeAguante(ahorros, esenciales), conFondo: !!fondo };
  }, [db.transactions, db.savings_goals, today, plan.metaId]);

  if (!r || !r.total || !r.dependencia) return null;
  const principal = r.fuentes[0];
  const dep = DEPENDENCIA[r.dependencia];
  const periodo = `${monthShort(r.desde)} ${r.desde.slice(0, 4)} – ${monthShort(r.hasta)} ${r.hasta.slice(0, 4)}`;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[16px] font-bold">De dónde viene tu plata</h3>
          <p className="text-[12.5px] text-muted">
            Últimos 6 meses ({periodo}) · {formatKpiCOP(r.promedioMes)} al mes en promedio
          </p>
        </div>
        <Badge tone={dep.tono}>{dep.texto}</Badge>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {r.fuentes.map((f) => (
          <li key={f.categoria}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[14px]">
              <span className="font-bold">{f.categoria}</span>
              <span className="text-muted">
                <span className="num font-bold text-fg">{formatKpiCOP(f.monto)}</span> · <span className="font-bold text-fg">{Math.round(f.pct)} %</span>
                {f.cambio != null ? (
                  <span className={cn("ml-2", f.cambio < 0 ? "text-danger" : undefined)}>
                    {f.cambio > 0 ? "▲" : f.cambio < 0 ? "▼" : "="} {Math.abs(f.cambio)} %
                  </span>
                ) : (
                  <span className="ml-2">nueva</span>
                )}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-bg-2" aria-hidden>
              <div className={cn("h-full rounded-full", f === principal ? "bg-fg" : "bg-brand")} style={{ width: `${Math.max(2, f.pct)}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12px] text-dim">▲▼ frente a los 6 meses anteriores.</p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="rounded-[18px] bg-bg-2 p-3 text-[13px]">
          <p className="font-bold">{Math.round(principal.pct)} % viene de {principal.categoria}</p>
          <p className="mt-0.5 text-muted">{dep.idea}</p>
          {r.dependencia !== "baja" ? (
            <Link href="/negocio/fuentes" className="focus-ring mt-2 inline-flex items-center gap-1 rounded-full font-bold text-fg underline-offset-2 hover:underline">
              Crea una segunda fuente en Mi negocio <ArrowRight size={14} aria-hidden />
            </Link>
          ) : null}
        </div>
        <div className="rounded-[18px] bg-bg-2 p-3 text-[13px]">
          {aguante?.meses != null ? (
            <>
              <p className="font-bold">
                Si se va {principal.categoria}, aguantas {mesesTexto(aguante.meses)}
              </p>
              <p className="mt-0.5 text-muted">
                Con {aguante.conFondo ? "tu fondo de emergencia" : "lo que tienes en tus metas de ahorro"}, cubriendo solo tus gastos esenciales
                {aguante.meses < 3 ? ". Lo ideal son 3 meses o más." : "."}
              </p>
            </>
          ) : (
            <p className="text-muted">Registra tus gastos esenciales para saber cuántos meses aguantas si se va {principal.categoria}.</p>
          )}
        </div>
      </div>
    </Card>
  );
}

/** Negociación salarial con IA (fase 5): un formulario guiado; solo se envía lo que la persona escribe */
export function NegociarSalario() {
  return (
    <TarjetaHerramientaIA
      modo="salario"
      titulo="Prepara tu aumento"
      resumen="Cuéntale a Centavo tu cargo y tus logros: te arma el argumento, cuánto pedir y el guion."
      descripcion="Con lo que escribas aquí, Centavo prepara la conversación con tu jefe."
      campos={[
        { id: "cargo", label: "Tu cargo", tipo: "texto", placeholder: "Diseñadora gráfica senior", requerido: true },
        { id: "experiencia", label: "Años de experiencia", tipo: "texto", placeholder: "6 años, 2 en esta empresa" },
        { id: "ciudad", label: "Ciudad", tipo: "texto", placeholder: "Barranquilla" },
        { id: "actual", label: "Sueldo actual al mes", tipo: "monto", requerido: true },
        { id: "pedir", label: "Lo que quieres pedir al mes", tipo: "monto" },
        { id: "logros", label: "Tus logros del último año", tipo: "largo", placeholder: "Lideré la nueva marca, subí las ventas en línea…", requerido: true },
        { id: "contexto", label: "Algo más que deba saber", tipo: "largo", placeholder: "Hace 2 años no me suben; asumí tareas de otra persona…" },
      ]}
    />
  );
}
