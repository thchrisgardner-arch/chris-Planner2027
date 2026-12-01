"use client";

/** Widget del inicio: cuántos pendientes hay abiertos y las 3 primeras notas (fijadas primero), tachables desde aquí. */
import "@/components/asistentes/asistentes.css";
import "./pendientes.css";
import { Check, Pin, Plus } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useToday } from "@/hooks/useToday";
import { abiertas, almacenPendientes, ordenar } from "@/lib/pendientes/pendientes";
import { abrirNuevaNota } from "./NuevaNota";
import { usePendientes } from "./usePendientes";
import { cn } from "@/utils/cn";

export function PendientesCard({ className }: { className?: string }) {
  const today = useToday();
  const datos = almacenPendientes.useValor();
  const { tachar } = usePendientes();
  const n = abiertas(datos.notas).length;
  const primeras = today ? ordenar(datos.notas, today).filter((x) => !x.hecho).slice(0, 3) : [];

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title="Pendientes" subtitle={n ? `${n} abiertos` : "Nada pendiente"} href="/pendientes" hrefLabel="Ver todos" />
      {primeras.length ? (
        <ul className="flex flex-col gap-1.5">
          {primeras.map((p) => (
            <li key={p.id} className="nota flex items-center gap-2.5 rounded-[16px] px-3 py-2.5" data-color={p.color}>
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={`Marcar como hecha: ${p.texto}`}
                onClick={() => tachar(p)}
                className="focus-ring grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full"
              >
                <span className="grid h-[22px] w-[22px] place-items-center rounded-full border-[1.5px]" style={{ borderColor: "var(--nota-anillo)" }}>
                  <Check size={13} strokeWidth={3} className="opacity-0" />
                </span>
              </button>
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{p.texto}</span>
              {p.fijado ? <Pin size={13} className="shrink-0 fill-current" aria-label="Fijada" role="img" /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-muted">Anota lo que tengas en la cabeza y táchalo cuando lo hagas.</p>
      )}
      <Button size="sm" className="mt-3 self-start" onClick={() => abrirNuevaNota()}>
        <Plus size={15} /> Nueva nota
      </Button>
    </Card>
  );
}
