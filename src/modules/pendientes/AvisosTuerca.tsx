"use client";

/**
 * Tuerca, sin culpa: un aviso suave por la nota abierta más antigua (más de 30 días) y el repaso
 * de los domingos («¿Alguno ya lo hiciste?»). Nada de rojo, de «atrasados» ni de reproches.
 */
import { useState } from "react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { DatePicker } from "@/components/ui/DatePicker";
import { useAsistentes } from "@/lib/asistentes/estado";
import {
  abiertas,
  almacenPendientes,
  avisoViejo,
  descartarAviso,
  repasoPendiente,
  verRepaso,
  type Pendiente,
} from "@/lib/pendientes/pendientes";
import { usePendientes } from "./usePendientes";
import { cn } from "@/utils/cn";

function Cara({ size = 44 }: { size?: number }) {
  const t = useAsistentes().estado.ajustes.tuerca;
  if (!t.activo) return null;
  return <Asistente id="tuerca" size={size} pose="idle" colores={t.colores} accesorio={t.accesorio} decorativo />;
}

export function AvisoTuerca({ hoy, className }: { hoy: string; className?: string }) {
  const datos = almacenPendientes.useValor();
  const { archivarNota, mover } = usePendientes();
  const nombre = useAsistentes().estado.ajustes.tuerca.nombre;
  const aviso = avisoViejo(datos, hoy);
  const [fecha, setFecha] = useState<{ nota: Pendiente; valor: string } | null>(null);
  if (!aviso && !fecha) return null;

  return (
    <>
      {aviso ? (
        <div className={cn("flex items-center gap-3 rounded-[20px] bg-card p-3 pr-4", className)} role="status">
          <Cara />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-muted">{nombre}</p>
            <p className="text-[14px] leading-snug">
              La nota «{aviso.nota.texto}» lleva {aviso.dias} días. ¿Le ponemos fecha?
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" variant="primary" onClick={() => setFecha({ nota: aviso.nota, valor: hoy })}>
                Ponerle fecha
              </Button>
              <Button size="sm" onClick={() => archivarNota(aviso.nota)}>
                Archivar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => almacenPendientes.cambiar((d) => descartarAviso(d, aviso.nota.id, hoy))}>
                Ahora no
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <Modal
        open={!!fecha}
        onClose={() => setFecha(null)}
        title="Ponerle fecha"
        description={fecha ? `«${fecha.nota.texto}» pasa al calendario y la nota se archiva.` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFecha(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (fecha) void mover(fecha.nota, { a: "calendario", fecha: fecha.valor });
                setFecha(null);
              }}
            >
              Agendar
            </Button>
          </>
        }
      >
        {fecha ? <DatePicker clearable={false} value={fecha.valor} onChange={(e) => setFecha({ ...fecha, valor: e.target.value || hoy })} aria-label="Fecha" /> : null}
      </Modal>
    </>
  );
}

/** Repaso de los domingos: una invitación y, al abrirla, la lista para tachar rápido */
export function RepasoSemanal({ hoy, forzar = false }: { hoy: string; forzar?: boolean }) {
  const datos = almacenPendientes.useValor();
  const { tachar } = usePendientes();
  const [abierto, setAbierto] = useState(false);
  const lista = abiertas(datos.notas);
  // Las que se tachan durante el repaso siguen visibles (tachadas) hasta cerrar
  const [vistas, setVistas] = useState<string[]>([]);
  const toca = forzar || repasoPendiente(datos, hoy);
  if (!toca && !abierto) return null;
  const cerrar = () => {
    setAbierto(false);
    setVistas([]);
    almacenPendientes.cambiar((d) => verRepaso(d, hoy));
  };
  const enRepaso = [...lista.map((n) => n.id), ...vistas.filter((id) => !lista.some((n) => n.id === id))]
    .map((id) => datos.notas.find((n) => n.id === id))
    .filter((n): n is Pendiente => !!n);

  return (
    <>
      {toca && !abierto ? (
        <div className="flex items-center gap-3 rounded-[20px] bg-card p-3 pr-4" role="status">
          <Cara />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] leading-snug">
              Tienes {lista.length} {lista.length === 1 ? "pendiente" : "pendientes"}. ¿Alguno ya lo hiciste?
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setVistas(lista.map((n) => n.id));
                  setAbierto(true);
                }}
              >
                Repasar
              </Button>
              <Button size="sm" variant="ghost" onClick={cerrar}>
                Ahora no
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <Modal
        open={abierto}
        onClose={cerrar}
        title="Repaso de la semana"
        description="Tacha lo que ya hiciste. Lo demás sigue aquí, sin afán."
        size="sm"
        footer={
          <Button variant="primary" onClick={cerrar}>
            Listo
          </Button>
        }
      >
        <ul className="flex flex-col gap-1.5">
          {enRepaso.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={n.hecho}
                onClick={() => tachar(n)}
                className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[16px] bg-card px-3 py-2.5 text-left hover:bg-elev"
              >
                <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-fg", n.hecho && "bg-fg text-on-fg")} aria-hidden>
                  {n.hecho ? "✓" : null}
                </span>
                <span className={cn("min-w-0 flex-1 text-[14.5px]", n.hecho && "text-muted line-through")}>{n.texto}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
