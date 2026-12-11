"use client";

/**
 * Semana de entrenamiento con estados claros: «Fui», «No fui», «Pausa», «Sin marcar» y «Descanso».
 *  - Hoy: un toque = «Fui» (el camino más rápido).
 *  - Cualquier otro día, o un día ya marcado: abre las opciones (Fui · No fui · Pausa · Quitar marca)
 *    y, con «No fui» o «Pausa», el motivo opcional. Los días futuros solo admiten «Pausa».
 *  - Navegador de semanas: todas las semanas pasadas se pueden corregir. Debajo, «Tu balance».
 * «Fui» es el MISMO hábito «Entrenar» (habit_logs): marcarlo aquí es lo mismo que en el inicio.
 */
import { useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Circle, Pause, Plus, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/FormModal";
import { useForms } from "@/components/providers/FormsProvider";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import {
  DIAS_LARGOS,
  diasDeSemana,
  diasSinMarcar,
  estadoDia,
  etiquetaDia,
  opcionesDia,
  resumenSemana,
  tituloSemana,
  type DiaSemana,
  type EstadoDia,
} from "@/lib/salud/semanaEntreno";
import { almacenEntrenos, guardarDetalle, LIMITE_PAUSAS_MES, MOTIVOS, textoDetalle, TIPOS_ENTRENO, type EstadoEntreno, type TipoEntreno } from "@/lib/salud/entrenos";
import type { Habit } from "@/types/db";
import { WEEKDAYS_SHORT, addDays, fechaLocal, parseISO, startOfWeek } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { topePausas, useMarcarEntreno } from "./useMarcarEntreno";
import { BalanceEntreno } from "./BalanceEntreno";

/** Color, ícono y texto de cada estado (ícono + color: nunca solo color) */
const ASPECTO: Record<EstadoDia, { clase: string; icono: React.ReactNode | null; texto: string }> = {
  fui: { clase: "bg-[var(--char-lime)] text-[#0a0a0a]", icono: <Check size={16} strokeWidth={2.75} />, texto: "Fui" },
  no_fui: { clase: "bg-danger/12 text-danger", icono: <X size={16} strokeWidth={2.75} />, texto: "No fui" },
  pausa: { clase: "bg-[var(--char-sand)] text-[#0a0a0a]", icono: <Pause size={15} strokeWidth={2.5} />, texto: "Pausa" },
  pendiente: { clase: "border-[1.5px] border-dashed border-line-strong bg-bg text-fg", icono: <Circle size={14} />, texto: "Sin marcar" },
  sin_marcar: { clase: "border-[1.5px] border-dashed border-line-strong bg-bg text-fg", icono: <Circle size={14} />, texto: "Sin marcar" },
  proximo: { clase: "border-[1.5px] border-dashed border-line-strong bg-bg text-muted", icono: <Circle size={14} />, texto: "Sin marcar" },
  descanso: { clase: "bg-elev/60 text-muted", icono: null, texto: "Descanso" },
};

export function SemanaEntreno({ habito, rutina }: { habito: Habit; rutina?: ReactNode }) {
  const { db } = useData();
  const open = useForms();
  const today = useToday();
  const datos = almacenEntrenos.useValor();
  const marcas = datos.marcas[habito.id] ?? {};
  const { fijar, motivo: cambiarMotivo, ocupado } = useMarcarEntreno(habito);
  const [lunes, setLunes] = useState<string | null>(null);
  /** Día con las opciones abiertas */
  const [menu, setMenu] = useState<string | null>(null);
  // Último día marcado «Fui»: ofrece «Agregar detalle» (nunca obligatorio)
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  if (!today) return null;

  const esta = startOfWeek(today);
  const viendo = lunes ?? esta;
  // Se puede ir hasta la semana en que se creó el hábito (o la de su registro más viejo)
  const propios = db.habit_logs.filter((l) => l.habit_id === habito.id).map((l) => l.date);
  const primera = startOfWeek([fechaLocal(habito.created_at), ...propios, ...Object.keys(marcas)].sort()[0]);
  const dias = diasDeSemana(habito, db.habit_logs, viendo, today, marcas);
  const actual = viendo === esta;
  const sinMarcar = actual ? [] : diasSinMarcar(dias);
  const diaMenu = menu ? dias.find((d) => d.fecha === menu) : undefined;
  const ir = (l: string) => {
    setLunes(l === esta ? null : l);
    setMenu(null);
  };

  const tocar = async (d: DiaSemana) => {
    if (ocupado) return;
    // Hoy sin marcar: un toque = «Fui»
    if (d.hoy && d.estado === null) {
      if (await fijar(d.fecha, "fui")) setUltimo(d.fecha);
      setMenu(null);
      return;
    }
    setMenu((m) => (m === d.fecha ? null : d.fecha));
  };

  const elegir = async (d: DiaSemana, estado: EstadoEntreno | null) => {
    const ok = await fijar(d.fecha, estado);
    if (!ok) return;
    if (estado === "fui") setUltimo(d.fecha);
    else if (ultimo === d.fecha) setUltimo(null);
    // Con «No fui» o «Pausa» el menú queda abierto para el motivo (opcional)
    if (estado === "fui" || estado === null) setMenu(null);
  };

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Semana anterior" disabled={viendo <= primera} onClick={() => ir(addDays(viendo, -7))}>
              <ChevronLeft size={18} />
            </Button>
            <h2 className="min-w-0 text-center text-[16px] font-bold sm:text-[18px]" aria-live="polite">
              {tituloSemana(viendo)}
            </h2>
            <Button size="icon-sm" variant="ghost" aria-label="Semana siguiente" disabled={actual} onClick={() => ir(addDays(viendo, 7))}>
              <ChevronRight size={18} />
            </Button>
          </div>
          {actual ? (
            <span className="rounded-full bg-bg px-3 py-1 text-[12.5px] font-medium text-muted">Esta semana</span>
          ) : (
            <Button size="sm" variant="secondary" className="bg-bg" onClick={() => ir(esta)}>
              Esta semana
            </Button>
          )}
        </div>
        <p className="num mt-1 px-1 text-[13.5px] text-muted">{resumenSemana(habito, dias, today)}</p>

        <div className="mt-4 grid grid-cols-7 gap-1.5" role="group" aria-label={`Días de entrenamiento: ${tituloSemana(viendo)}`}>
          {dias.map((d) => {
            const e = estadoDia(d);
            const a = ASPECTO[e];
            const detalle = d.hecho ? textoDetalle(datos.detalles[d.fecha]) : null;
            return (
              <button
                key={d.fecha}
                type="button"
                aria-label={`${etiquetaDia(d)}${d.motivo ? ` (${MOTIVOS.find((m) => m.value === d.motivo)?.label.toLowerCase()})` : ""}`}
                aria-expanded={menu === d.fecha}
                title={detalle ?? undefined}
                disabled={ocupado === d.fecha}
                onClick={() => void tocar(d)}
                className={cn(
                  "focus-ring flex h-[76px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[16px] text-[11px] transition-all",
                  a.clase,
                  d.hoy && "ring-[1.5px] ring-fg ring-offset-2 ring-offset-[var(--color-card)]",
                  menu === d.fecha && "ring-2 ring-[var(--color-brand)] ring-offset-2 ring-offset-[var(--color-card)]",
                  d.futuro && d.estado === null && "opacity-60",
                )}
              >
                <span>{WEEKDAYS_SHORT[d.dia]}</span>
                <span className="num text-[15px] font-semibold leading-none">{parseISO(d.fecha).getUTCDate()}</span>
                <span className="flex h-4 items-center" aria-hidden>
                  {a.icono ?? <span className="text-[9.5px] font-medium">Descanso</span>}
                </span>
              </button>
            );
          })}
        </div>

        {/* Leyenda: ícono + texto */}
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 px-1 text-[12px] text-muted" aria-label="Qué significa cada día">
          {(["fui", "no_fui", "pausa", "sin_marcar"] as const).map((k) => (
            <li key={k} className="inline-flex items-center gap-1">
              <span className={cn("grid h-4 w-4 place-items-center rounded-full [&_svg]:h-2.5 [&_svg]:w-2.5", ASPECTO[k].clase)} aria-hidden>
                {ASPECTO[k].icono}
              </span>
              {ASPECTO[k].texto}
            </li>
          ))}
        </ul>

        {/* Opciones del día elegido */}
        {diaMenu ? (
          <MenuDia
            dia={diaMenu}
            tope={topePausas(habito.id, diaMenu.fecha) && diaMenu.estado !== "pausa"}
            ocupado={!!ocupado}
            onElegir={(estado) => void elegir(diaMenu, estado)}
            onMotivo={(m) => cambiarMotivo(diaMenu.fecha, m)}
            onAjustarRutina={() => open({ kind: "habit", record: habito })}
            onCerrar={() => setMenu(null)}
          />
        ) : null}

        {/* Semana pasada con días sin marcar */}
        {!diaMenu && sinMarcar.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[16px] bg-bg px-3.5 py-2.5 text-[13px]">
            <span className="min-w-0 flex-1">
              Te {sinMarcar.length === 1 ? "quedó 1 día" : `quedaron ${sinMarcar.length} días`} sin marcar. ¿Los completamos?
            </span>
            <Button size="sm" variant="secondary" className="bg-card" onClick={() => setMenu(sinMarcar[0].fecha)}>
              Completar
            </Button>
          </div>
        ) : null}

        <div aria-live="polite" className={cn("px-1 text-[13px] text-muted", !diaMenu && "mt-3 min-h-9")}>
          {!diaMenu && ultimo && dias.some((d) => d.fecha === ultimo && d.hecho) ? (
            <p className="flex flex-wrap items-center gap-2">
              {DIAS_LARGOS[(parseISO(ultimo).getUTCDay() + 6) % 7]}: fuiste.
              <button
                type="button"
                onClick={() => setEditando(ultimo)}
                className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-bg-2 px-3 text-[12.5px] font-medium text-fg hover:bg-elev"
              >
                {textoDetalle(datos.detalles[ultimo]) ?? (
                  <>
                    <Plus size={14} /> Agregar detalle
                  </>
                )}
              </button>
            </p>
          ) : !diaMenu ? (
            <p>Toca hoy para marcar que fuiste. Toca cualquier otro día para elegir: fui, no fui o pausa.</p>
          ) : null}
        </div>
        {editando ? <DetalleEntrenoForm fecha={editando} onClose={() => setEditando(null)} /> : null}
        {/* «Rutina de la semana»: dentro de la tarjeta, solo al ver la semana actual */}
        {actual && rutina ? <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-5">{rutina}</div> : null}
      </Card>

      <BalanceEntreno habito={habito} marcas={marcas} viendo={viendo} onIr={ir} />
    </>
  );
}

/** Opciones de un día: Fui · No fui · Pausa · Quitar marca; con «No fui» o «Pausa», el motivo (opcional) */
function MenuDia({
  dia,
  tope,
  ocupado,
  onElegir,
  onMotivo,
  onAjustarRutina,
  onCerrar,
}: {
  dia: DiaSemana;
  tope: boolean;
  ocupado: boolean;
  onElegir: (e: EstadoEntreno | null) => void;
  onMotivo: (m: (typeof MOTIVOS)[number]["value"] | undefined) => void;
  onAjustarRutina: () => void;
  onCerrar: () => void;
}) {
  const op = opcionesDia(dia);
  const titulo = `${DIAS_LARGOS[dia.dia]} ${parseISO(dia.fecha).getUTCDate()}${dia.hoy ? " (hoy)" : ""}`;
  const opciones: { estado: EstadoEntreno | null; texto: string; icono: React.ReactNode; puede: boolean; clase: string }[] = [
    { estado: "fui", texto: "Fui", icono: <Check size={16} strokeWidth={2.75} />, puede: op.fui, clase: ASPECTO.fui.clase },
    { estado: "no_fui", texto: "No fui", icono: <X size={16} strokeWidth={2.75} />, puede: op.noFui, clase: ASPECTO.no_fui.clase },
    { estado: "pausa", texto: "Pausa", icono: <Pause size={15} strokeWidth={2.5} />, puede: op.pausa && !tope, clase: ASPECTO.pausa.clase },
    { estado: null, texto: "Quitar marca", icono: <Circle size={14} />, puede: op.quitar, clase: "bg-bg text-fg" },
  ];
  return (
    <div
      className="mt-3 rounded-[20px] bg-bg p-3.5"
      role="group"
      aria-label={`Opciones del ${titulo}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCerrar();
      }}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="text-[14px] font-bold">{titulo}</p>
        <button type="button" onClick={onCerrar} aria-label="Cerrar opciones" className="focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-elev hover:text-fg">
          <X size={18} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {opciones.map((o) => {
          const actual = dia.estado === o.estado && o.estado !== null;
          return (
            <button
              key={o.texto}
              type="button"
              disabled={!o.puede || ocupado}
              aria-pressed={o.estado ? actual : undefined}
              onClick={() => onElegir(o.estado)}
              className={cn(
                "focus-ring inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40",
                o.clase,
                actual && "ring-2 ring-fg ring-offset-2 ring-offset-[var(--color-bg)]",
              )}
            >
              {o.icono} {o.texto}
            </button>
          );
        })}
      </div>
      {dia.futuro ? <p className="mt-2 text-[12.5px] text-muted">Es un día que todavía no llega: solo puedes ponerlo en pausa (por ejemplo, un viaje).</p> : null}
      {tope ? (
        <p className="mt-2 text-[12.5px] text-muted">
          Llevas {LIMITE_PAUSAS_MES} días en pausa este mes.{" "}
          <button type="button" onClick={onAjustarRutina} className="focus-ring cursor-pointer rounded-full font-medium text-fg underline underline-offset-4">
            ¿Ajustamos tu rutina?
          </button>
        </p>
      ) : null}
      {dia.estado === "no_fui" || dia.estado === "pausa" ? (
        <div className="mt-3">
          <p className="mb-1.5 text-[12.5px] text-muted">Motivo (opcional)</p>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVOS.map((m) => {
              const sel = dia.motivo === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => onMotivo(sel ? undefined : m.value)}
                  className={cn("focus-ring h-9 cursor-pointer rounded-full px-3.5 text-[13px] transition-colors", sel ? "bg-fg font-medium text-on-fg" : "bg-card text-fg hover:bg-elev")}
                >
                  {m.label}
                </button>
              );
            })}
            <button type="button" onClick={onCerrar} className="focus-ring h-9 cursor-pointer rounded-full px-3 text-[13px] font-medium text-muted hover:text-fg">
              Listo
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DetalleEntrenoForm({ fecha, onClose }: { fecha: string; onClose: () => void }) {
  const actual = almacenEntrenos.leer().detalles[fecha];
  const [tipo, setTipo] = useState<TipoEntreno | "">(actual?.tipo ?? "");
  const [minutos, setMinutos] = useState(actual?.minutos ? String(actual.minutos) : "");
  return (
    <FormModal
      open
      onClose={onClose}
      title="Detalle del entrenamiento"
      description={`${DIAS_LARGOS[(parseISO(fecha).getUTCDay() + 6) % 7]} ${parseISO(fecha).getUTCDate()}. Es opcional.`}
      size="sm"
      onSubmit={async () => {
        const m = Number(minutos);
        guardarDetalle(fecha, { tipo: tipo || null, minutos: Number.isFinite(m) && m > 0 ? Math.round(m) : null });
        return "Detalle guardado.";
      }}
    >
      <Field label="Tipo">{() => <ChoiceGroup value={tipo} onChange={(v) => setTipo(v as TipoEntreno)} options={TIPOS_ENTRENO} />}</Field>
      <Field label="Duración (minutos)">
        {(id) => <Input id={id} inputMode="numeric" value={minutos} placeholder="Ej. 45" onChange={(e) => setMinutos(e.target.value.replace(/\D/g, "").slice(0, 3))} />}
      </Field>
    </FormModal>
  );
}
