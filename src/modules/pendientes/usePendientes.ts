"use client";

/**
 * Acciones de los pendientes con sus avisos: crear, tachar (con XP), archivar, eliminar (con
 * confirmación) y mover a otro módulo (calendario, proyecto o wishlist) con «Deshacer».
 */
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useData } from "@/lib/store/DataProvider";
import { useGamificacion } from "@/modules/asistentes/Gamificacion";
import {
  almacenPendientes,
  alternarHecho,
  archivar,
  crear,
  eliminar,
  restaurar,
  type ColorNota,
  type Pendiente,
} from "@/lib/pendientes/pendientes";
import type { TableName } from "@/types/db";
import { vibrarSuave } from "@/lib/nativo/haptica";

const ahora = () => new Date().toISOString();

export type Destino = { a: "calendario"; fecha: string } | { a: "proyecto"; proyectoId: string } | { a: "wishlist" };

export function usePendientes() {
  const { db, insert, remove } = useData();
  const { toast, confirm } = useFeedback();
  const g = useGamificacion();

  const nueva = (o: { texto: string; color?: ColorNota; etiqueta?: string; checklist?: string[] }) => {
    let nota: Pendiente | null = null;
    almacenPendientes.cambiar((d) => {
      const r = crear(d, o, ahora());
      nota = r.nota;
      return r.datos;
    });
    return nota as unknown as Pendiente;
  };

  const tachar = (n: Pendiente) => {
    almacenPendientes.cambiar((d) => alternarHecho(d, n.id, ahora()));
    // +2 XP la primera vez que se tacha cada nota (máx. 10 al día; desmarcar y volver a marcar no suma)
    if (!n.hecho) {
      g.registrarPendiente(`pd:${n.id}`);
      vibrarSuave();
    }
  };

  const archivarNota = (n: Pendiente) => {
    almacenPendientes.cambiar((d) => archivar(d, n.id, ahora()));
    toast("Nota archivada.", "success", { label: "Deshacer", onClick: () => almacenPendientes.cambiar((d) => restaurar(d, n.id, ahora())) });
  };

  const eliminarNota = async (n: Pendiente) => {
    const ok = await confirm({ title: "¿Eliminar esta nota?", description: `«${n.texto}»`, confirmLabel: "Eliminar", destructive: true });
    if (!ok) return;
    almacenPendientes.cambiar((d) => eliminar(d, n.id, ahora()));
    toast("Nota eliminada.");
  };

  /** Crea el ítem en el otro módulo con el mismo texto (la mini lista va como subtareas o notas), archiva la nota y ofrece deshacer */
  const mover = async (n: Pendiente, destino: Destino) => {
    const lista = n.checklist ?? [];
    const creados: { tabla: TableName; id: string }[] = [];
    let donde: string;
    try {
      if (destino.a === "calendario") {
        const ev = await insert("calendar_events", {
          title: n.texto,
          date: destino.fecha,
          start_time: null,
          end_time: null,
          type: "personal",
          notes: lista.length ? lista.map((i) => `${i.hecho ? "✓" : "•"} ${i.texto}`).join("\n") : null,
        });
        creados.push({ tabla: "calendar_events", id: ev.id });
        donde = "Calendario";
      } else if (destino.a === "proyecto") {
        const t = await insert("tasks", { name: n.texto, description: null, project_id: destino.proyectoId, parent_task_id: null, due_date: null, priority: "media", status: "pendiente" });
        creados.push({ tabla: "tasks", id: t.id });
        for (const i of lista) {
          const sub = await insert("tasks", {
            name: i.texto,
            description: null,
            project_id: destino.proyectoId,
            parent_task_id: t.id,
            due_date: null,
            priority: "media",
            status: i.hecho ? "completada" : "pendiente",
          });
          creados.push({ tabla: "tasks", id: sub.id });
        }
        donde = db.projects.find((p) => p.id === destino.proyectoId)?.name ?? "Proyectos";
      } else {
        const w = await insert("wishlist_items", {
          name: n.texto,
          image_url: null,
          description: lista.length ? lista.map((i) => i.texto).join(", ") : null,
          price: 0,
          category: "Otros",
          classification: "gusto",
          priority: "media",
          desired_date: null,
          link: null,
          store: null,
          status: "en_consideracion",
          savings_goal_id: null,
        });
        creados.push({ tabla: "wishlist_items", id: w.id });
        donde = "la wishlist";
      }
    } catch (e) {
      // Si algo falló a mitad de camino, se quita lo que alcanzó a crearse
      for (const c of creados.reverse()) await remove(c.tabla, c.id).catch(() => undefined);
      toast(e instanceof Error ? `No se pudo mover: ${e.message}` : "No se pudo mover.", "error");
      return;
    }
    almacenPendientes.cambiar((d) => archivar(d, n.id, ahora()));
    toast(`Movido a ${donde}.`, "success", {
      label: "Deshacer",
      onClick: () => {
        // Las subtareas primero (la tarea madre al final)
        void (async () => {
          for (const c of [...creados].reverse()) await remove(c.tabla, c.id).catch(() => undefined);
          almacenPendientes.cambiar((d) => restaurar(d, n.id, ahora()));
        })();
      },
    });
  };

  return { nueva, tachar, archivarNota, eliminarNota, mover };
}
