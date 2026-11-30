"use client";

/**
 * Fija el estado de un día de entrenamiento: «Fui» (registro del hábito), «No fui» / «Pausa» (marca con
 * motivo opcional) o nada («Quitar marca»). Un día tiene un solo estado: al cambiarlo se borra el otro.
 * Respeta el límite de pausas del mes y que los días futuros solo admitan «Pausa».
 */
import { useCallback, useState } from "react";
import { useData } from "@/lib/store/DataProvider";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useToday } from "@/hooks/useToday";
import { logFor } from "@/modules/habits/selectors";
import { almacenEntrenos, guardarMarca, LIMITE_PAUSAS_MES, marcasDe, pausasEnMes, type EstadoEntreno, type MotivoEntreno } from "@/lib/salud/entrenos";
import type { Habit } from "@/types/db";

/** ¿Ya se llegó al tope de pausas en el mes de `fecha`? (sin contar la de ese mismo día) */
export function topePausas(habitId: string, fecha: string): boolean {
  const marcas = marcasDe(habitId);
  const ya = marcas[fecha]?.estado === "pausa" ? 1 : 0;
  return pausasEnMes(marcas, fecha.slice(0, 7)) - ya >= LIMITE_PAUSAS_MES;
}

export function useMarcarEntreno(habito: Habit | null) {
  const id = habito?.id ?? "";
  const { db, insert, remove } = useData();
  const { toast } = useFeedback();
  const today = useToday();
  const [ocupado, setOcupado] = useState<string | null>(null);

  const fijar = useCallback(
    async (fecha: string, estado: EstadoEntreno | null, motivo?: MotivoEntreno): Promise<boolean> => {
      if (!today || ocupado || !id) return false;
      if (fecha > today && (estado === "fui" || estado === "no_fui")) return false;
      if (estado === "pausa" && topePausas(id, fecha)) {
        toast(`Llevas ${LIMITE_PAUSAS_MES} días en pausa este mes. ¿Ajustamos tu rutina?`, "error");
        return false;
      }
      setOcupado(fecha);
      try {
        const log = logFor(db.habit_logs, id, fecha);
        if (estado === "fui") {
          guardarMarca(id, fecha, null);
          if (!log) await insert("habit_logs", { habit_id: id, date: fecha });
        } else {
          if (log) await remove("habit_logs", log.id);
          guardarMarca(id, fecha, estado ? { estado, ...(motivo ? { motivo } : {}) } : null);
        }
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : "No se pudo guardar.", "error");
        return false;
      } finally {
        setOcupado(null);
      }
    },
    [today, ocupado, id, db.habit_logs, insert, remove, toast],
  );

  /** Cambia solo el motivo de una marca que ya existe */
  const motivo = useCallback(
    (fecha: string, m: MotivoEntreno | undefined) => {
      const actual = almacenEntrenos.leer().marcas[id]?.[fecha];
      if (actual) guardarMarca(id, fecha, { estado: actual.estado, ...(m ? { motivo: m } : {}) });
    },
    [id],
  );

  return { fijar, motivo, ocupado };
}
