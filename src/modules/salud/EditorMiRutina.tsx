"use client";

/**
 * Editor de «Mi rutina»: día por día, reordenar los ejercicios (arrastrando en computador o con las
 * flechas en celular), pasarlos a otro día, cambiar series y repeticiones, quitar, renombrar el día y
 * agregar ejercicios del catálogo o escritos a mano (con su músculo, para que cuenten en los rangos).
 * Trabaja sobre una copia: nada cambia hasta «Guardar».
 */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { FormModal } from "@/components/ui/FormModal";
import { ChoiceGroup, Field, Input, Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { WEEKDAYS_MED } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { GRUPO_DE, type Grupo } from "@/lib/salud/entrenamiento";
import { agregar, editar, guardarDias, mover, pasarADia, quitar, recordarMusculo, renombrarDia, type DiaPropio } from "@/lib/salud/miRutina";

const DIAS_LARGOS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const GRUPOS: { value: Grupo; label: string }[] = [
  { value: "pecho", label: "Pecho" },
  { value: "espalda", label: "Espalda" },
  { value: "hombro", label: "Hombro" },
  { value: "brazos", label: "Brazos" },
  { value: "pierna", label: "Pierna" },
  { value: "core", label: "Core" },
];
const CATALOGO = Object.keys(GRUPO_DE).sort((a, b) => a.localeCompare(b, "es"));
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function EditorMiRutina({ inicial, diaInicial = 0, musculos, onClose }: { inicial: DiaPropio[]; diaInicial?: number; musculos: Record<string, Grupo>; onClose: () => void }) {
  const [dias, setDias] = useState<DiaPropio[]>(inicial);
  const [dia, setDia] = useState(diaInicial);
  const [arrastrando, setArrastrando] = useState<number | null>(null);
  // Agregar ejercicio
  const [nombre, setNombre] = useState("");
  const [series, setSeries] = useState("3");
  const [reps, setReps] = useState("10");
  const [grupo, setGrupo] = useState<Grupo>("pecho");
  const [propios, setPropios] = useState<Record<string, Grupo>>(musculos);

  const actual = dias[dia];
  const limpio = nombre.trim();
  const delCatalogo = CATALOGO.find((c) => sinTildes(c) === sinTildes(limpio));
  const conocido = delCatalogo ?? Object.keys(propios).find((c) => sinTildes(c) === sinTildes(limpio));
  const sugerencias = useMemo(() => {
    const q = sinTildes(limpio);
    if (!q || conocido) return [];
    return [...CATALOGO, ...Object.keys(propios)].filter((c) => sinTildes(c).includes(q)).slice(0, 6);
  }, [limpio, conocido, propios]);

  const agregarEjercicio = () => {
    if (!limpio) return;
    const n = conocido ?? limpio;
    setDias((d) => agregar(d, dia, { nombre: n, series: Number(series) || 3, reps: reps.trim() || "10" }));
    if (!conocido) setPropios((p) => ({ ...p, [n]: grupo }));
    setNombre("");
  };

  return (
    <FormModal
      open
      size="lg"
      onClose={onClose}
      title="Editar mi rutina"
      description="Organízala como la haces en el gimnasio. La recomendada no cambia."
      onSubmit={async () => {
        for (const [n, g] of Object.entries(propios)) if (!musculos[n]) recordarMusculo(n, g);
        guardarDias(dias);
        return "Rutina guardada.";
      }}
    >
      {/* Días: los que tienen ejercicios llevan un punto */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sin-barra" role="tablist" aria-label="Día de la rutina">
        {WEEKDAYS_MED.map((d, i) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={dia === i}
            onClick={() => setDia(i)}
            className={cn("focus-ring relative h-10 min-w-12 shrink-0 cursor-pointer rounded-full px-3 text-[13.5px] font-medium", dia === i ? "bg-fg text-on-fg" : "bg-bg hover:bg-elev")}
          >
            {d}
            {dias[i].ejercicios.length ? <span aria-hidden className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand" /> : null}
          </button>
        ))}
      </div>

      <Field label={`Nombre del ${DIAS_LARGOS[dia].toLowerCase()}`}>
        {(id) => <Input id={id} value={actual.titulo} placeholder={actual.ejercicios.length ? "Ej. Pierna, Push, Espalda y bíceps" : "Descanso"} onChange={(e) => setDias((d) => renombrarDia(d, dia, e.target.value))} />}
      </Field>

      {actual.ejercicios.length ? (
        <ol className="grid gap-2" aria-label={`Ejercicios del ${DIAS_LARGOS[dia].toLowerCase()}`}>
          {actual.ejercicios.map((e, k) => (
            <li
              key={`${e.nombre}-${k}`}
              draggable
              onDragStart={() => setArrastrando(k)}
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={() => {
                if (arrastrando !== null) setDias((d) => mover(d, dia, arrastrando, k));
                setArrastrando(null);
              }}
              onDragEnd={() => setArrastrando(null)}
              className={cn("rounded-[16px] bg-bg p-3", arrastrando === k && "opacity-50")}
            >
              <div className="flex items-center gap-2">
                <GripVertical size={18} aria-hidden className="shrink-0 cursor-grab text-dim max-md:hidden" />
                <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-card text-[12.5px] font-bold">{k + 1}</span>
                <span className="min-w-0 flex-1 text-[14.5px] font-medium leading-snug">{e.nombre}</span>
                <button type="button" aria-label={`Subir ${e.nombre}`} disabled={k === 0} onClick={() => setDias((d) => mover(d, dia, k, k - 1))} className="focus-ring grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-elev disabled:cursor-default disabled:opacity-30">
                  <ArrowUp size={17} />
                </button>
                <button type="button" aria-label={`Bajar ${e.nombre}`} disabled={k === actual.ejercicios.length - 1} onClick={() => setDias((d) => mover(d, dia, k, k + 1))} className="focus-ring grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-elev disabled:cursor-default disabled:opacity-30">
                  <ArrowDown size={17} />
                </button>
                <button type="button" aria-label={`Quitar ${e.nombre}`} onClick={() => setDias((d) => quitar(d, dia, k))} className="focus-ring grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-danger hover:bg-danger/10">
                  <Trash2 size={17} />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-[1fr_1fr_1.4fr] gap-2">
                <label className="text-[12px] text-muted">
                  Series
                  <Input inputMode="numeric" value={String(e.series)} onChange={(ev) => setDias((d) => editar(d, dia, k, { series: Number(ev.target.value.replace(/\D/g, "")) || 1 }))} className="mt-1 bg-card" />
                </label>
                <label className="text-[12px] text-muted">
                  Reps
                  <Input value={e.reps} onChange={(ev) => setDias((d) => editar(d, dia, k, { reps: ev.target.value || "10" }))} className="mt-1 bg-card" />
                </label>
                <label className="text-[12px] text-muted">
                  Pasar a
                  <Select value={String(dia)} onChange={(ev) => setDias((d) => pasarADia(d, dia, k, Number(ev.target.value)))} className="mt-1 bg-card" aria-label={`Pasar ${e.nombre} a otro día`}>
                    {DIAS_LARGOS.map((l, i) => (
                      <option key={l} value={String(i)}>
                        {i === dia ? `${l} (este)` : l}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-[16px] bg-bg px-4 py-5 text-center text-[14px] text-muted">Sin ejercicios: este día queda de descanso.</p>
      )}

      {/* Agregar ejercicio: del catálogo (con su músculo) o escrito a mano */}
      <div className="rounded-[18px] border border-dashed border-line-strong p-3">
        <p className="text-[14px] font-bold">Agregar ejercicio</p>
        <div className="mt-2 grid gap-2">
          <Input
            value={nombre}
            placeholder="Busca o escribe el ejercicio"
            aria-label="Nombre del ejercicio"
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarEjercicio();
              }
            }}
          />
          {sugerencias.length ? (
            <div className="flex flex-wrap gap-1.5">
              {sugerencias.map((s) => (
                <button key={s} type="button" onClick={() => setNombre(s)} className="focus-ring cursor-pointer rounded-full bg-bg px-3 py-1.5 text-[13px] hover:bg-elev">
                  {s}
                </button>
              ))}
            </div>
          ) : null}
          {limpio && !conocido ? (
            <Field label="¿Qué músculo trabaja?">{() => <ChoiceGroup value={grupo} onChange={setGrupo} options={GRUPOS} />}</Field>
          ) : null}
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <label className="text-[12px] text-muted">
              Series
              <Input inputMode="numeric" value={series} onChange={(e) => setSeries(e.target.value.replace(/\D/g, ""))} className="mt-1" />
            </label>
            <label className="text-[12px] text-muted">
              Reps
              <Input value={reps} onChange={(e) => setReps(e.target.value)} className="mt-1" />
            </label>
            <Button type="button" variant="primary" onClick={agregarEjercicio} disabled={!limpio}>
              <Plus size={17} /> Agregar
            </Button>
          </div>
        </div>
      </div>
    </FormModal>
  );
}
