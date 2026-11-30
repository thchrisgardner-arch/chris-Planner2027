"use client";

/**
 * Anotar lo que levantaste en un ejercicio (la mejor serie del día): peso y repeticiones, con botones
 * de ±2,5 kg y ±1 rep. Empieza con lo último que anotaste en ese ejercicio. En la plancha se anotan
 * segundos; en los ejercicios con el propio cuerpo, el peso extra (0 si ninguno).
 */
import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { FormModal } from "@/components/ui/FormModal";
import { Button } from "@/components/ui/Button";
import { guardarCarga, ultimaCarga, almacenEntrenos } from "@/lib/salud/entrenos";
import { esPesoCorporal, esPorTiempo } from "@/lib/salud/fuerza";
import { formatShortDate } from "@/utils/dates";

function Paso({ label, valor, onCambio, paso, min, sufijo }: { label: string; valor: number; onCambio: (v: number) => void; paso: number; min: number; sufijo: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  const fijar = (v: number) => onCambio(Math.max(min, Math.round(v * 10) / 10));
  return (
    <div>
      <p className="mb-1.5 text-[13px] text-muted">{label}</p>
      <div className="flex items-center gap-2">
        <Button type="button" size="icon" variant="secondary" aria-label={`Restar ${paso} ${sufijo}`} onClick={() => fijar(valor - paso)}>
          <Minus size={18} />
        </Button>
        <label className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-[14px] border border-line-strong bg-elev px-3">
          <span className="sr-only">{label}</span>
          <input
            inputMode="decimal"
            value={texto ?? String(valor).replace(".", ",")}
            onChange={(e) => {
              const t = e.target.value.replace(/[^\d.,]/g, "").slice(0, 6);
              setTexto(t);
              const n = Number(t.replace(",", "."));
              if (Number.isFinite(n)) fijar(n);
            }}
            onBlur={() => setTexto(null)}
            className="num w-16 bg-transparent text-center text-[20px] font-bold outline-none"
          />
          <span className="text-[13px] text-muted">{sufijo}</span>
        </label>
        <Button type="button" size="icon" variant="secondary" aria-label={`Sumar ${paso} ${sufijo}`} onClick={() => fijar(valor + paso)}>
          <Plus size={18} />
        </Button>
      </div>
    </div>
  );
}

export function AnotarCarga({ ejercicio, fecha, onClose }: { ejercicio: string; fecha: string; onClose: () => void }) {
  const delDia = almacenEntrenos.leer().cargas[fecha]?.[ejercicio];
  const anterior = ultimaCarga(ejercicio, fecha);
  const inicio = delDia ?? anterior?.carga;
  const tiempo = esPorTiempo(ejercicio);
  const corporal = esPesoCorporal(ejercicio);
  const [kg, setKg] = useState(inicio?.kg ?? (corporal || tiempo ? 0 : 20));
  const [reps, setReps] = useState(inicio?.reps ?? (tiempo ? 30 : 10));

  return (
    <FormModal
      open
      onClose={onClose}
      size="sm"
      title={ejercicio}
      description={`${formatShortDate(fecha)} · tu mejor serie del día${anterior && anterior.fecha !== fecha ? `. La última vez: ${anterior.carga.kg ? `${String(anterior.carga.kg).replace(".", ",")} kg × ` : ""}${anterior.carga.reps}${tiempo ? " s" : ""}` : ""}`}
      onSubmit={async () => {
        guardarCarga(fecha, ejercicio, { kg, reps: Math.max(1, Math.round(reps)) });
        return "Anotado. Tus rangos se actualizaron.";
      }}
      extraFooter={
        delDia ? (
          <Button
            type="button"
            variant="ghost"
            className="text-danger"
            onClick={() => {
              guardarCarga(fecha, ejercicio, null);
              onClose();
            }}
          >
            <Trash2 size={16} /> Borrar
          </Button>
        ) : null
      }
    >
      {tiempo ? null : <Paso label={corporal ? "Peso extra (si usas)" : "Peso"} valor={kg} onCambio={setKg} paso={2.5} min={0} sufijo="kg" />}
      <Paso label={tiempo ? "Tiempo" : "Repeticiones"} valor={reps} onCambio={setReps} paso={tiempo ? 5 : 1} min={1} sufijo={tiempo ? "s" : "reps"} />
    </FormModal>
  );
}
