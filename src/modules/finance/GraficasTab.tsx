"use client";

/**
 * Finanzas → Gráficas: gastos e ingresos por separado y completos. A diferencia de la tarjeta del Resumen, aquí
 * salen TODAS las categorías (sin «Otras categorías») y cada una se abre para ver todos sus movimientos.
 * Por mes, por año o todo el historial; las barras muestran cómo ha ido cambiando y llevan al mes que toques.
 */
import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Tag } from "lucide-react";
import { BarrasPastilla } from "@/components/graficas";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Segmented } from "@/components/ui/misc";
import { useToday } from "@/hooks/useToday";
import { useData } from "@/lib/store/DataProvider";
import type { Transaction } from "@/types/db";
import { addMonths, endOfMonth, monthKey, monthLabel, monthShort } from "@/utils/dates";
import { formatCOP, formatKpiCOP, pct, sum } from "@/utils/money";
import { cn } from "@/utils/cn";
import { Dona, ICONO_CATEGORIA, type Parte } from "./Dona";
import { totalsByCategory, totalsBetween } from "./selectors";

type Tipo = "gasto" | "ingreso";
type Periodo = "mes" | "anio" | "todo";

const mezcla = (p: number, con: string) => `color-mix(in srgb, var(--color-brand) ${p}%, ${con})`;
/** Las 5 series de la app y, después, más verdes y grises para que cada categoría tenga su propio tono */
const TONOS = [
  ...[1, 2, 3, 4, 5].map((n) => ({ color: `var(--serie-${n})`, tinta: `var(--tinta-${n})` })),
  { color: mezcla(55, "#000000"), tinta: "#ffffff" },
  { color: mezcla(45, "#ffffff"), tinta: "#0a0a0a" },
  { color: "#4a4a4a", tinta: "#ffffff" },
  { color: "#b5b5b5", tinta: "#0a0a0a" },
  { color: mezcla(32, "#000000"), tinta: "#ffffff" },
  { color: mezcla(70, "#ffffff"), tinta: "#0a0a0a" },
  { color: "#858585", tinta: "#0a0a0a" },
  { color: mezcla(78, "#000000"), tinta: "#0a0a0a" },
  { color: "#d6d6d6", tinta: "#0a0a0a" },
];

const TEXTOS = {
  gasto: { titulo: "Gastos por categoría", nombre: "gastos", vacio: "Sin gastos en este período" },
  ingreso: { titulo: "Ingresos por categoría", nombre: "ingresos", vacio: "Sin ingresos en este período" },
};

const porcentajeTexto = (v: number, base: number) => {
  const p = pct(v, base);
  return p > 0 && p < 1 ? "<1 %" : `${Math.round(p)} %`;
};
const cuantos = (n: number) => `${n} ${n === 1 ? "movimiento" : "movimientos"}`;

export function Graficas({ lista }: { /** La lista de movimientos de Finanzas (editar, borrar, completar) */ lista: (rows: Transaction[]) => React.ReactNode }) {
  const { db } = useData();
  const today = useToday();
  const [tipo, setTipo] = useState<Tipo>("gasto");
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  /** Mes que se está viendo; en «Año» solo cuenta su año. null = el actual */
  const [mesElegido, setMes] = useState<string | null>(null);
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [activa, setActiva] = useState<number | null>(null);
  const filas = useRef<Record<string, HTMLLIElement | null>>({});

  const actual = monthKey(today);
  const mes = mesElegido ?? actual;
  const anio = mes.slice(0, 4);

  const delTipo = useMemo(() => db.transactions.filter((t) => t.type === tipo).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)), [db.transactions, tipo]);
  // El recorrido va del primer movimiento registrado (de cualquier tipo) hasta hoy, o más allá si hay algo con fecha futura
  const [primero, ultimo] = useMemo(() => {
    const meses = db.transactions.filter((t) => t.type !== "transferencia").map((t) => monthKey(t.date));
    return [meses.reduce((a, b) => (b < a ? b : a), actual), meses.reduce((a, b) => (b > a ? b : a), actual)];
  }, [db.transactions, actual]);

  const [desde, hasta] = periodo === "mes" ? [`${mes}-01`, endOfMonth(mes)] : periodo === "anio" ? [`${anio}-01-01`, `${anio}-12-31`] : [`${primero}-01`, endOfMonth(ultimo)];
  const enPeriodo = delTipo.filter((t) => t.date >= desde && t.date <= hasta);
  const confirmados = enPeriodo.filter((t) => t.status === "completado");
  const pendientes = enPeriodo.filter((t) => t.status !== "completado");

  const partes: Parte[] = totalsByCategory(db.transactions, tipo, desde, hasta).map((c, i) => ({
    name: c.name,
    value: c.value,
    ...TONOS[i % TONOS.length],
    icono: ICONO_CATEGORIA[c.name] ?? Tag,
    categorias: [c.name],
  }));
  const total = sum(partes.map((p) => p.value));
  const nombrePeriodo = periodo === "mes" ? monthLabel(mes) : periodo === "anio" ? anio : `Desde ${monthLabel(primero).toLowerCase()}`;
  const t = TEXTOS[tipo];
  const todasAbiertas = partes.length > 0 && partes.every((p) => abiertas.includes(p.name));

  const alternar = (nombre: string) => setAbiertas((a) => (a.includes(nombre) ? a.filter((x) => x !== nombre) : [...a, nombre]));
  const abrirDesdeDona = (p: Parte) => {
    setAbiertas((a) => (a.includes(p.name) ? a : [...a, p.name]));
    filas.current[p.name]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const paso = periodo === "anio" ? 12 : 1;
  const limitar = (k: string) => (k < primero ? primero : k > ultimo ? ultimo : k);
  const hayAntes = periodo === "anio" ? `${Number(anio) - 1}` >= primero.slice(0, 4) : mes > primero;
  const hayDespues = periodo === "anio" ? `${Number(anio) + 1}` <= ultimo.slice(0, 4) : mes < ultimo;

  // Barras: 12 meses que terminan en el actual (o en el que se ve, si es más viejo), los 12 del año, o todo el historial
  const porAnios = periodo === "todo" && primero.slice(0, 4) !== ultimo.slice(0, 4);
  const claves = useMemo(() => {
    if (porAnios) {
      const a = Number(primero.slice(0, 4));
      return Array.from({ length: Number(ultimo.slice(0, 4)) - a + 1 }, (_, i) => String(a + i));
    }
    if (periodo !== "mes") return Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, "0")}`);
    const base = mes > actual ? mes : mes < addMonths(actual, -11) ? mes : actual;
    return Array.from({ length: 12 }, (_, i) => addMonths(base, i - 11));
  }, [porAnios, primero, ultimo, periodo, anio, mes, actual]);
  const barras = useMemo(
    () =>
      claves.map((k) => {
        const s = k.length === 4 ? totalsBetween(db.transactions, `${k}-01-01`, `${k}-12-31`) : totalsBetween(db.transactions, `${k}-01`, endOfMonth(k));
        return { etiqueta: k.length === 4 ? k : monthShort(k), detalle: k.length === 4 ? k : monthLabel(k), valor: tipo === "gasto" ? s.expense : s.income };
      }),
    [claves, db.transactions, tipo],
  );
  const mayor = barras.reduce((a, b) => (b.valor > a.valor ? b : a), barras[0]);

  if (!today) return null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="md"
          label="Qué ver"
          value={tipo}
          onChange={(v) => {
            setTipo(v);
            setAbiertas([]);
            setActiva(null);
          }}
          options={[
            { value: "gasto", label: "Gastos" },
            { value: "ingreso", label: "Ingresos" },
          ]}
        />
        <Segmented
          size="md"
          label="Período"
          value={periodo}
          onChange={(v) => {
            setPeriodo(v);
            setActiva(null);
          }}
          options={[
            { value: "mes", label: "Mes" },
            { value: "anio", label: "Año" },
            { value: "todo", label: "Todo" },
          ]}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <Card className="flex flex-col">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold tracking-[-0.01em]">{t.titulo}</h2>
              <p className="mt-0.5 text-[13px] text-muted" aria-live="polite">
                {nombrePeriodo} · {cuantos(confirmados.length)}
              </p>
            </div>
            {periodo !== "todo" ? (
              <div className="flex shrink-0 gap-1.5">
                <Button size="icon-sm" variant="ghost" className="bg-bg" disabled={!hayAntes} onClick={() => setMes(limitar(addMonths(mes, -paso)))} aria-label={periodo === "mes" ? "Mes anterior" : "Año anterior"}>
                  <ChevronLeft size={18} />
                </Button>
                <Button size="icon-sm" variant="ghost" className="bg-bg" disabled={!hayDespues} onClick={() => setMes(limitar(addMonths(mes, paso)))} aria-label={periodo === "mes" ? "Mes siguiente" : "Año siguiente"}>
                  <ChevronRight size={18} />
                </Button>
              </div>
            ) : null}
          </div>
          {partes.length ? (
            <div className="@container grid flex-1 place-items-center py-2">
              <Dona etiqueta={t.titulo} partes={partes} base={total} foco={activa !== null && activa < partes.length ? activa : null} elegida={-1} clicable onActiva={setActiva} onElegir={abrirDesdeDona} />
            </div>
          ) : (
            <EmptyState compact title={t.vacio} />
          )}
        </Card>

        <Card className="flex flex-col">
          <CardHeader title={porAnios ? "Año por año" : "Mes a mes"} subtitle={`Toca una barra para ver ${porAnios ? "ese año" : "ese mes"}`} />
          <BarrasPastilla
            datos={barras}
            seleccionado={periodo === "mes" ? claves.indexOf(mes) : undefined}
            onSeleccionar={(i) => {
              const k = claves[i];
              setPeriodo(k.length === 4 ? "anio" : "mes");
              setMes(limitar(k.length === 4 ? `${k}-${ultimo.slice(5, 7)}` : k));
              setActiva(null);
            }}
            tonoResto="gris"
            resumen={mayor.valor > 0 ? `${t.titulo}: el mayor fue ${mayor.detalle}, ${formatCOP(mayor.valor)}` : t.vacio}
            alto={230}
          />
        </Card>
      </div>

      {partes.length ? (
        <Card className="p-4 sm:p-6">
          <CardHeader
            title={`Todas las categorías (${partes.length})`}
            subtitle={`${formatCOP(total)} ${periodo === "todo" ? "" : "en "}${nombrePeriodo.toLowerCase()}`}
            action={
              <button type="button" onClick={() => setAbiertas(todasAbiertas ? [] : partes.map((p) => p.name))} className="focus-ring cursor-pointer rounded-full px-1 text-[13px] font-medium text-muted hover:text-fg">
                {todasAbiertas ? "Cerrar todo" : "Abrir todo"}
              </button>
            }
          />
          {abiertas.length ? <p className="mb-2 text-[12.5px] text-muted sm:hidden">Desliza un movimiento para editarlo o borrarlo.</p> : null}
          <ul className="divide-y divide-line">
            {partes.map((p, i) => {
              const Icono = p.icono;
              const abierta = abiertas.includes(p.name);
              const suyos = confirmados.filter((x) => (x.category ?? "Sin categoría") === p.name);
              return (
                <li
                  key={p.name}
                  ref={(el) => {
                    filas.current[p.name] = el;
                  }}
                  onMouseEnter={() => setActiva(i)}
                  onMouseLeave={() => setActiva(null)}
                >
                  <button type="button" aria-expanded={abierta} onClick={() => alternar(p.name)} className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[12px] py-3 text-left">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: p.color, color: p.tinta }} aria-hidden>
                      <Icono size={17} strokeWidth={2.25} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 text-[14.5px] [overflow-wrap:anywhere]">{p.name}</span>
                        <span className="num shrink-0 text-[14.5px] font-medium">{formatCOP(p.value)}</span>
                      </span>
                      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden>
                        <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(1, pct(p.value, total))}%`, background: p.color }} />
                      </span>
                      <span className="mt-1 flex justify-between gap-3 text-[12px] text-muted">
                        <span>{cuantos(suyos.length)}</span>
                        <span className="num">{porcentajeTexto(p.value, total)}</span>
                      </span>
                    </span>
                    <ChevronDown size={18} className={cn("shrink-0 text-muted transition-transform duration-200", abierta && "rotate-180")} aria-hidden />
                  </button>
                  {abierta ? <div className="mb-3 rounded-[18px] bg-bg-2 px-3 sm:px-4">{lista(suyos)}</div> : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {pendientes.length ? (
        <Card className="p-4 sm:p-6">
          <CardHeader title={`Pendientes (${pendientes.length})`} subtitle={`${formatKpiCOP(sum(pendientes.map((x) => x.amount)))} · aún no suman a la gráfica`} />
          {lista(pendientes)}
        </Card>
      ) : null}
    </div>
  );
}
