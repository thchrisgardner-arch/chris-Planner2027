"use client";

/**
 * Entrenamiento: rutina recomendada de lunes a domingo según los días de tu hábito de entrenar.
 * Arriba, la semana para marcar los días entrenados (el mismo hábito «Entrenar»); la rutina se edita
 * abajo, plegada. Hoy queda abierto y se puede marcar como hecho (marca el hábito y suma XP).
 */
import { useState } from "react";
import { Check, ChevronDown, Circle, Clock, Dumbbell, Flame, Pause, Pencil, Plus, X } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { useAsistentes } from "@/lib/asistentes/estado";
import { fraseSituacion } from "@/lib/asistentes/frasesVariantes";
import { conteoSemana, diasDeSemana, estadoDia, type EstadoDia, HITOS_SEMANAS_GYM, rachaSemanasEntreno, reaccionEntreno, XP_SEMANA_ENTRENO } from "@/lib/salud/semanaEntreno";
import { almacenEntrenos } from "@/lib/salud/entrenos";
import { useMarcarEntreno } from "./useMarcarEntreno";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field } from "@/components/ui/Field";
import { useData } from "@/lib/store/DataProvider";
import { useForms } from "@/components/providers/FormsProvider";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useToday } from "@/hooks/useToday";
import { habitoDeEntreno, rutinaSemanal } from "@/lib/salud/entrenamiento";
import { guardarPerfil, usePerfilFisico, type Lugar, type Nivel } from "@/lib/salud/perfil";
import { WEEKDAYS_MED, addDays, startOfWeek, weekdayMon } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { OBJETIVOS } from "./PerfilFisicoCard";
import { SemanaEntreno } from "./SemanaEntreno";
import { AnotarCarga } from "./AnotarCarga";
import { EditorMiRutina } from "./EditorMiRutina";
import { Segmented } from "@/components/ui/misc";
import { aDiasRutina, activar, almacenMiRutina, copiarRecomendada, guardarDias, rutinaVacia } from "@/lib/salud/miRutina";
import { RangosMusculo } from "./RangosMusculo";
import { esPorTiempo } from "@/lib/salud/fuerza";
import type { Carga } from "@/lib/salud/entrenos";

/** «40 kg × 12» · «45 s» · «× 15» (con el propio cuerpo, sin peso extra) */
const textoCarga = (ejercicio: string, c: Carga) =>
  esPorTiempo(ejercicio) ? `${c.reps} s` : c.kg ? `${String(c.kg).replace(".", ",")} kg × ${c.reps}` : `× ${c.reps}`;
import { BroteEnAccion } from "@/components/asistentes/accion/BroteEnAccion";

const LUGARES: { value: Lugar; label: string }[] = [
  { value: "gym", label: "Gimnasio" },
  { value: "casa", label: "Casa" },
];
const NIVELES: { value: Nivel; label: string }[] = [
  { value: "principiante", label: "Principiante" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];
const DIAS_LARGOS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Etiqueta de estado en la lista de la rutina (mismos colores e íconos que la semana) */
const CHIP: Partial<Record<EstadoDia, { texto: string; clase: string; marcado: boolean; icono: (n: number) => React.ReactNode }>> = {
  fui: { texto: "Fui", clase: "bg-[var(--char-lime)] text-[#0a0a0a]", marcado: true, icono: (n) => <Check size={n} strokeWidth={2.5} /> },
  no_fui: { texto: "No fui", clase: "bg-danger/12 text-danger", marcado: true, icono: (n) => <X size={n} strokeWidth={2.5} /> },
  pausa: { texto: "Pausa", clase: "bg-[var(--char-sand)] text-[#0a0a0a]", marcado: true, icono: (n) => <Pause size={n} strokeWidth={2.5} /> },
  pendiente: { texto: "Sin marcar", clase: "border border-dashed border-line-strong bg-bg text-muted", marcado: false, icono: (n) => <Circle size={n - 2} /> },
  sin_marcar: { texto: "Sin marcar", clase: "border border-dashed border-line-strong bg-bg text-muted", marcado: false, icono: (n) => <Circle size={n - 2} /> },
};

export function EntrenamientoPanel() {
  const { db, insert, update } = useData();
  const open = useForms();
  const { toast } = useFeedback();
  const today = useToday();
  const p = usePerfilFisico();
  const brote = useAsistentes().estado.ajustes.brote;
  const habito = habitoDeEntreno(db.habits);
  const datosEntreno = almacenEntrenos.useValor();
  const { fijar } = useMarcarEntreno(habito);
  const hoy = today ? weekdayMon(today) : 0;
  const [abierto, setAbierto] = useState<number | null>(null);
  const [nuevosDias, setNuevosDias] = useState<number[]>([0, 2, 4]);
  const [ocupado, setOcupado] = useState(false);
  // «Arma tu rutina» (lugar, nivel y objetivo) queda plegado cuando ya hay rutina
  const [editarRutina, setEditarRutina] = useState(false);
  const [anotar, setAnotar] = useState<{ ejercicio: string; fecha: string } | null>(null);
  // «Mi rutina»: la que la persona arma a mano; null = editor cerrado, número = día abierto en el editor
  const miRutina = almacenMiRutina.useValor();
  const [editor, setEditor] = useState<number | null>(null);

  const preferencias = (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label="Dónde entrenas">{() => <ChoiceGroup value={p.lugar} onChange={(v) => guardarPerfil({ lugar: v })} options={LUGARES} />}</Field>
      <Field label="Tu nivel">{() => <ChoiceGroup value={p.nivel} onChange={(v) => guardarPerfil({ nivel: v })} options={NIVELES} />}</Field>
      <Field label="Objetivo">{() => <ChoiceGroup value={p.objetivo} onChange={(v) => guardarPerfil({ objetivo: v })} options={OBJETIVOS} />}</Field>
    </div>
  );

  if (!habito) {
    const crear = async () => {
      if (!nuevosDias.length) return toast("Elige al menos un día.", "error");
      setOcupado(true);
      try {
        await insert("habits", { name: "Entrenar", days: nuevosDias, color: "#5ce65c" });
        toast("Rutina creada: ya tienes el hábito Entrenar.");
      } finally {
        setOcupado(false);
      }
    };
    return (
      <Card>
        <CardHeader title="Arma tu rutina" subtitle="Te recomiendo qué hacer cada día" />
        <div className="grid grid-cols-1 gap-4">
          <Field label="¿Qué días quieres entrenar?">
            {() => (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Días de entrenamiento">
                {WEEKDAYS_MED.map((d, i) => {
                  const on = nuevosDias.includes(i);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setNuevosDias((x) => (on ? x.filter((y) => y !== i) : [...x, i].sort()))}
                      className={cn("focus-ring h-10 min-w-12 cursor-pointer rounded-full px-3 text-[13.5px] font-medium", on ? "bg-fg text-on-fg" : "bg-bg hover:bg-elev")}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            )}
          </Field>
          {preferencias}
          <Button variant="primary" className="justify-self-start" onClick={crear} disabled={ocupado}>
            <Plus size={18} /> Crear mi rutina
          </Button>
          <p className="text-[12.5px] text-dim">Se crea el hábito «Entrenar» con esos días; al marcarlo sumas XP y racha.</p>
        </div>
      </Card>
    );
  }

  const recomendada = rutinaSemanal(habito.days, p.lugar, p.nivel, p.objetivo);
  const propia = miRutina.activa && miRutina.dias ? miRutina.dias : null;
  const semana = propia ? aDiasRutina(propia, miRutina.musculos) : recomendada;
  // Días con ejercicios en «Mi rutina» que no coinciden con los del hábito: se ofrece igualarlos
  const diasPropios = propia ? propia.flatMap((d, i) => (d.ejercicios.length ? [i] : [])) : [];
  const diasDistintos = !!propia && diasPropios.length > 0 && diasPropios.join() !== [...habito.days].sort().join();
  const elegirRutina = (v: "recomendada" | "propia") => {
    if (v === "recomendada") return activar(false);
    if (!miRutina.dias) {
      guardarDias(copiarRecomendada(recomendada));
      setEditor(hoy);
    }
    activar(true);
  };
  const igualarDias = async () => {
    await update("habits", habito.id, { days: diasPropios });
    toast("Listo: tu hábito «" + habito.name + "» ahora usa los días de tu rutina.");
  };
  const lunes = today ? startOfWeek(today) : "";
  const fechaDe = (d: number) => (lunes ? addDays(lunes, d) : "");
  const diasEntreno = semana.filter((d) => d.entrena).length;
  // Mismos registros que la tarjeta de la semana (hábito «Entrenar» + «No fui» / «Pausa»)
  const marcas = datosEntreno.marcas[habito.id] ?? {};
  const dias = today ? diasDeSemana(habito, db.habit_logs, lunes, today, marcas) : [];
  // La meta descuenta los días en pausa
  const { hechos, meta } = conteoSemana(habito, dias);
  const reaccion = today ? reaccionEntreno(habito, dias) : null;
  const racha = today ? rachaSemanasEntreno(habito, db.habit_logs, today, marcas) : { actual: 0, mejor: 0 };
  const proximoHito = HITOS_SEMANAS_GYM.find((h) => h > racha.actual) ?? null;

  /** Marca o desmarca un día de esta semana (hoy o un día que ya pasó) */
  /** «Fui» ↔ sin marcar en un día de esta semana (hoy o uno que ya pasó). «No fui» y «Pausa», arriba en la semana. */
  const marcar = async (fecha: string, fui: boolean) => {
    if (!today || fecha > today) return;
    setOcupado(true);
    try {
      if (await fijar(fecha, fui ? null : "fui")) {
        if (!fui) toast(fecha === today ? "Entrenamiento de hoy cumplido." : "Entrenamiento marcado: fuiste.");
      }
    } finally {
      setOcupado(false);
    }
  };

  return (
    // Escritorio ancho: «Tu balance» y «Tus rangos» (clase .lado) van uno al lado del otro, del mismo alto; lo demás, a todo el ancho
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 xl:[&>*]:col-span-2 xl:[&>.lado]:col-span-1">
      {/* La rutina de la semana va dentro de la tarjeta de la semana (solo en la semana actual) */}
      <SemanaEntreno
        habito={habito}
        rutina={
          <>
      {/* Recomendada (la arma la App) o Mi rutina (la que la persona organiza a mano) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <Segmented
          size="md"
          label="Qué rutina ver"
          value={propia ? "propia" : "recomendada"}
          onChange={elegirRutina}
          options={[
            { value: "recomendada", label: "Recomendada" },
            { value: "propia", label: "Mi rutina" },
          ]}
        />
        {propia ? (
          <Button variant="secondary" className="bg-bg" onClick={() => setEditor(abierto !== null && abierto >= 0 ? abierto : hoy)}>
            <Pencil size={16} /> Editar mi rutina
          </Button>
        ) : null}
      </div>
      {propia ? (
        <p className="-mt-1 px-1 text-[12.5px] text-muted">
          Tu rutina, organizada a mano. La recomendada sigue guardada aparte.{" "}
          <button
            type="button"
            className="focus-ring cursor-pointer rounded font-medium text-fg underline underline-offset-2"
            onClick={() => {
              if (window.confirm("¿Empezar «Mi rutina» desde cero? Se borran los ejercicios que organizaste.")) {
                guardarDias(rutinaVacia());
                setEditor(hoy);
              }
            }}
          >
            Empezar de cero
          </button>
        </p>
      ) : null}
      {diasDistintos ? (
        <div className="card flex flex-wrap items-center gap-3 bg-warn/10 p-4">
          <p className="min-w-0 flex-1 text-[13.5px] leading-snug">
            Tu rutina entrena {diasPropios.map((d) => WEEKDAYS_MED[d]).join(", ")}, pero tu hábito «{habito.name}» está en {habito.days.map((d) => WEEKDAYS_MED[d]).join(", ")}. ¿Los igualamos para que la racha cuente bien?
          </p>
          <Button variant="primary" size="sm" onClick={() => void igualarDias()}>
            Usar los días de mi rutina
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
        <h3 className="text-[15px] font-bold">{propia ? "Mi rutina de la semana" : "Rutina de la semana"}</h3>
        <p className="num text-[13px] text-muted">
          {Math.min(hechos, meta)} de {meta} realizados{hechos >= meta && meta > 0 ? ` · +${XP_SEMANA_ENTRENO} XP` : ""}
        </p>
      </div>
      {/* Racha de semanas completas y el próximo logro (4, 8 y 12 semanas) */}
      {racha.actual > 0 || racha.mejor > 0 ? (
        <p className="-mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[13px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-fg px-2.5 py-1 font-medium text-on-fg">
            <Flame size={14} /> {racha.actual} {racha.actual === 1 ? "semana completa" : "semanas completas"} seguidas
          </span>
          {proximoHito ? (
            <span className="text-muted">
              {proximoHito - racha.actual === 1 ? "Falta 1" : `Faltan ${proximoHito - racha.actual}`} para el logro de {proximoHito} semanas
            </span>
          ) : null}
          {racha.mejor > racha.actual ? <span className="text-dim">· tu mejor racha: {racha.mejor}</span> : null}
        </p>
      ) : null}

      <ol className="grid grid-cols-1 gap-2">
        {semana.map((d) => {
          const esHoy = d.dia === hoy;
          const desplegado = abierto === null ? esHoy : abierto === d.dia;
          const info = dias[d.dia];
          const estado = info ? estadoDia(info) : d.entrena ? "proximo" : "descanso";
          const realizado = estado === "fui";
          const chip = CHIP[estado];
          return (
            <li key={d.dia} className={cn("card overflow-hidden bg-bg p-0", esHoy && "ring-2 ring-[var(--color-brand)]")}>
              <button
                type="button"
                onClick={() => setAbierto(desplegado ? -1 : d.dia)}
                aria-expanded={desplegado}
                aria-label={`${DIAS_LARGOS[d.dia]}: ${d.titulo}${chip ? `, ${chip.texto.toLowerCase()}` : ""}`}
                className="focus-ring flex w-full cursor-pointer items-center gap-3 p-4 text-left"
              >
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-full",
                    // Sin negro: marcado con su color; sin marcar, borde punteado; descanso, gris
                    chip?.marcado ? chip.clase : d.entrena ? "border-[1.5px] border-dashed border-line-strong bg-bg text-fg" : "bg-elev text-muted",
                  )}
                >
                  {chip?.marcado ? chip.icono(20) : d.entrena ? <Dumbbell size={19} /> : <span className="text-[12px] font-bold">{WEEKDAYS_MED[d.dia]}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                    {DIAS_LARGOS[d.dia]}
                    {esHoy ? <span className="rounded-full bg-brand px-2 py-0.5 text-[11.5px] font-medium text-[#0a0a0a]">Hoy</span> : null}
                    {fechaDe(d.dia) ? <span className="num text-dim">{fechaDe(d.dia).slice(8)}</span> : null}
                  </span>
                  <span className="block truncate text-[15.5px] font-bold">{d.titulo}</span>
                  <span className="block truncate text-[12.5px] text-muted">{d.enfoque}</span>
                </span>
                {/* Fui / No fui / Pausa / Sin marcar (en celular también); la duración, desde tablet */}
                {chip ? (
                  <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium", chip.clase)}>
                    {chip.icono(13)}
                    {chip.texto}
                  </span>
                ) : null}
                <span className="num hidden shrink-0 items-center gap-1 text-[12.5px] text-muted sm:flex">
                  <Clock size={14} /> {d.minutos} min
                </span>
                <ChevronDown size={18} className={cn("shrink-0 text-dim transition-transform", desplegado && "rotate-180")} />
              </button>
              {desplegado ? (
                <div className="border-t border-line px-4 pb-4 pt-3">
                  {d.ejercicios.length ? (
                    <ul className="grid grid-cols-1 gap-1.5">
                      {d.ejercicios.map((e, k) => {
                        const fecha = fechaDe(d.dia);
                        const carga = fecha ? datosEntreno.cargas[fecha]?.[e.nombre] : undefined;
                        // Hoy y los días que ya pasaron: tocar el ejercicio para anotar el peso (suma a tus rangos)
                        const anotable = !!info && !info.futuro && !!fecha;
                        const contenido = (
                          <>
                            {/* Brote haciendo el ejercicio (animado; quieto con «reducir movimiento») */}
                            <BroteEnAccion nombre={e.nombre} respaldo="expresion:vamos" size={76} className="-my-1 rounded-[10px] bg-bg" />
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-2 text-[14px] leading-snug">{e.nombre}</span>
                              {anotable ? (
                                <span className={cn("mt-0.5 flex items-center gap-1 text-[12.5px]", carga ? "font-medium text-fg" : "text-muted")}>
                                  {carga ? <Dumbbell size={13} /> : <Plus size={13} />}
                                  {carga ? textoCarga(e.nombre, carga) : "Anotar peso"}
                                </span>
                              ) : null}
                            </span>
                            <span className="num shrink-0 text-[13px] font-medium">
                              {e.series} × {e.reps}
                            </span>
                          </>
                        );
                        return (
                          <li key={k}>
                            {anotable ? (
                              <button
                                type="button"
                                onClick={() => setAnotar({ ejercicio: e.nombre, fecha })}
                                aria-label={`${e.nombre}: ${carga ? `anotado ${textoCarga(e.nombre, carga)}` : "anotar peso"}`}
                                className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[14px] bg-bg-2 px-2.5 py-1.5 text-left transition-colors hover:bg-elev"
                              >
                                {contenido}
                              </button>
                            ) : (
                              <div className="flex items-center gap-3 rounded-[14px] bg-bg-2 px-2.5 py-1.5">{contenido}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {propia ? (
                    <button type="button" onClick={() => setEditor(d.dia)} className="focus-ring mt-3 flex cursor-pointer items-center gap-1.5 rounded-full px-1 text-[13px] font-medium text-muted hover:text-fg">
                      <Pencil size={14} /> {d.ejercicios.length ? "Editar este día" : "Agregar ejercicios a este día"}
                    </button>
                  ) : null}
                  {d.extra ? <p className={cn("text-[13px] text-muted", d.ejercicios.length && "mt-3")}>{d.extra}</p> : null}
                  {/* Hoy y los días que ya pasaron se pueden marcar «Fui» (o deshacerlo); «No fui» y «Pausa», en la semana de arriba */}
                  {info && !info.futuro && (d.entrena || realizado) ? (
                    <Button variant={realizado ? "secondary" : "primary"} className={cn("mt-3", realizado && "bg-bg")} onClick={() => void marcar(info.fecha, realizado)} disabled={ocupado}>
                      <Check size={17} />{" "}
                      {realizado ? "Fui (deshacer)" : esHoy ? "Marcar que fui hoy" : "Marcar que fui"}
                    </Button>
                  ) : info && !info.futuro && !d.entrena ? (
                    <button type="button" onClick={() => void marcar(info.fecha, false)} disabled={ocupado} className="focus-ring mt-3 cursor-pointer rounded-full px-1 text-[13px] font-medium text-muted hover:text-fg">
                      Entrené este día igual (cuenta como extra)
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="text-center text-[12.5px] text-dim">
        Rutina orientativa. Calienta 5–10 minutos antes y, si tienes una lesión o condición médica, consulta a un profesional.
      </p>
          </>
        }
      />
      <RangosMusculo />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold">Tu semana de entrenamiento</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {diasEntreno} {diasEntreno === 1 ? "día" : "días"} según tu hábito «{habito.name}»: {habito.days.map((d) => WEEKDAYS_MED[d]).join(", ")}
            </p>
          </div>
          <Button variant="secondary" className="bg-bg" onClick={() => open({ kind: "habit", record: habito })}>
            Cambiar días
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setEditarRutina((v) => !v)}
          aria-expanded={editarRutina}
          className="focus-ring mt-3 flex cursor-pointer items-center gap-1.5 rounded-full px-1 py-1 text-[13.5px] font-medium text-muted hover:text-fg"
        >
          <ChevronDown size={16} className={cn("transition-transform", editarRutina && "rotate-180")} />
          {editarRutina ? "Cerrar" : "Editar rutina (lugar, nivel y objetivo)"}
        </button>
        {editarRutina ? <div className="mt-3">{preferencias}</div> : null}
      </Card>

      {/* Brote reacciona a la semana: celebra si está completa, se preocupa o se pone triste si faltaste */}
      {reaccion ? (
        <div
          role="status"
          className={cn(
            "card flex items-center gap-3 p-4",
            reaccion.clave === "gymSemana" ? "bg-brand/25" : reaccion.clave === "gymFalta" ? "bg-warn/10" : "bg-danger/10",
          )}
        >
          {brote.activo ? <Asistente id="brote" size={64} pose={reaccion.expresion} colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
          <p className="min-w-0 flex-1 text-[14px] leading-snug">
            <span className="font-medium">{brote.nombre}:</span> {fraseSituacion("brote", reaccion.clave, brote.tono, reaccion.datos, today, brote.costeno === true)}
          </p>
        </div>
      ) : null}

      {editor !== null && miRutina.dias ? <EditorMiRutina inicial={miRutina.dias} diaInicial={editor} musculos={miRutina.musculos} onClose={() => setEditor(null)} /> : null}
      {anotar ? <AnotarCarga ejercicio={anotar.ejercicio} fecha={anotar.fecha} onClose={() => setAnotar(null)} /> : null}
    </div>
  );
}
