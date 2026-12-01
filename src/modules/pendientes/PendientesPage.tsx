"use client";

/**
 * Pendientes: cosas por hacer sin fecha ni proyecto, como notas de colores.
 * Celular: título con contador y buscar, etiquetas en fila, aviso de Tuerca, 2 columnas y el «+».
 * Escritorio: título grande con etiquetas a la derecha, barra para pegar notas y cuadrícula de 4–5 columnas.
 */
import "./pendientes.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArchiveRestore, ChevronDown, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToday } from "@/hooks/useToday";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import {
  abiertas,
  almacenPendientes,
  archivadas,
  coincide,
  eliminar,
  etiquetas as etiquetasDe,
  filtrarPorEtiqueta,
  ordenar,
  restaurar,
  type ColorNota,
} from "@/lib/pendientes/pendientes";
import { NotaCard } from "./NotaCard";
import { SelectorColor } from "./NuevaNota";
import { AvisoTuerca, RepasoSemanal } from "./AvisosTuerca";
import { usePendientes } from "./usePendientes";
import { cn } from "@/utils/cn";

function Etiquetas({ lista, activa, onCambio, className }: { lista: string[]; activa: string | null; onCambio: (e: string | null) => void; className?: string }) {
  if (!lista.length) return null;
  return (
    <div role="group" aria-label="Filtrar por etiqueta" className={cn("flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      {[null, ...lista].map((e) => {
        const on = (e ?? null) === activa;
        return (
          <button
            key={e ?? "todas"}
            type="button"
            aria-pressed={on}
            onClick={() => onCambio(e)}
            className={cn("focus-ring h-9 shrink-0 cursor-pointer rounded-full px-3.5 text-[13.5px] font-medium transition-colors", on ? "bg-fg text-on-fg" : "bg-card text-fg hover:bg-elev")}
          >
            {e ?? "Todas"}
          </button>
        );
      })}
    </div>
  );
}

/** Barra de escritorio para pegar una nota sin abrir el diálogo */
function BarraAgregar({ etiqueta }: { etiqueta: string | null }) {
  const { nueva } = usePendientes();
  const { toast } = useFeedback();
  const [texto, setTexto] = useState("");
  const [color, setColor] = useState<ColorNota>("verde-suave");
  const pegar = () => {
    if (!texto.trim()) return;
    nueva({ texto, color, etiqueta: etiqueta ?? undefined });
    setTexto("");
    toast("Nota pegada.");
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        pegar();
      }}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-3 rounded-[24px] bg-card p-2 pl-4"
    >
      <label className="min-w-[200px] flex-1">
        <span className="sr-only">Nueva nota pendiente</span>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={etiqueta ? `Agregar en ${etiqueta}…` : "Agregar un pendiente…"}
          className="h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-dim"
        />
      </label>
      <SelectorColor valor={color} onCambio={setColor} />
      <Button type="submit" variant="primary" disabled={!texto.trim()}>
        Pegar nota
      </Button>
    </form>
  );
}

export function PendientesPage() {
  const today = useToday();
  const datos = almacenPendientes.useValor();
  const { confirm, toast } = useFeedback();
  const params = useSearchParams();
  const [etiqueta, setEtiqueta] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [q, setQ] = useState("");
  const [verArchivo, setVerArchivo] = useState(false);
  const buscador = useRef<HTMLInputElement>(null);
  const resaltada = params.get("nota");

  const lista = useMemo(() => etiquetasDe(datos.notas), [datos.notas]);
  // Si la etiqueta del filtro ya no existe (se borró su última nota), vuelve a «Todas»
  const filtro = etiqueta && lista.some((e) => e.toLocaleLowerCase("es") === etiqueta.toLocaleLowerCase("es")) ? etiqueta : null;
  const visibles = useMemo(() => {
    const base = today ? ordenar(datos.notas, today) : [];
    const porEtiqueta = filtrarPorEtiqueta(base, filtro);
    return q.trim() ? filtrarPorEtiqueta(datos.notas.filter((n) => !n.archivado), filtro).filter((n) => coincide(n, q)) : porEtiqueta;
  }, [datos.notas, today, filtro, q]);
  const nAbiertas = abiertas(datos.notas).length;
  const archivo = archivadas(datos.notas);

  useEffect(() => {
    if (buscando) buscador.current?.focus();
  }, [buscando]);
  // Llegó desde la búsqueda global: lleva a la nota
  useEffect(() => {
    if (!resaltada) return;
    const el = document.getElementById(`nota-${resaltada}`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [resaltada, visibles.length]);

  if (!today) return null;

  const buscar = (
    <Button
      size="icon"
      variant={buscando ? "primary" : "secondary"}
      aria-label={buscando ? "Cerrar búsqueda" : "Buscar en pendientes"}
      aria-expanded={buscando}
      onClick={() => {
        setBuscando((b) => !b);
        setQ("");
      }}
    >
      {buscando ? <X size={19} /> : <Search size={19} />}
    </Button>
  );

  return (
    <>
      {/* Encabezado */}
      <header className="mb-4 flex flex-col gap-3 md:mb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-end justify-between gap-3">
          <h1 className="text-[32px] font-bold leading-[1.05] tracking-[-0.03em] md:text-[44px] xl:text-[48px]">
            Pendientes{" "}
            <span className="num align-middle text-[18px] font-medium text-muted md:text-[22px]" aria-label={`${nAbiertas} abiertos`}>
              {nAbiertas}
            </span>
          </h1>
          <div className="lg:hidden">{buscar}</div>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <Etiquetas lista={lista} activa={filtro} onCambio={setEtiqueta} className="min-w-0 lg:justify-end" />
          <div className="hidden lg:block">{buscar}</div>
        </div>
      </header>

      {buscando ? (
        <label className="mb-4 block">
          <span className="sr-only">Buscar en pendientes</span>
          <input
            ref={buscador}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setBuscando(false), setQ(""))}
            placeholder="Buscar en notas, listas y etiquetas…"
            className="focus-ring h-12 w-full rounded-full border border-line-strong bg-bg px-5 text-[15px]"
          />
        </label>
      ) : null}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-stretch">
        <div className="hidden min-w-0 flex-[3] lg:flex">
          <BarraAgregar etiqueta={filtro} />
        </div>
        <AvisoTuerca hoy={today} className="lg:flex-[2]" />
      </div>
      <div className="mb-4 empty:hidden">
        <RepasoSemanal hoy={today} />
      </div>

      {visibles.length ? (
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3 lg:grid-cols-4 2xl:grid-cols-5" aria-label="Notas pendientes">
          {visibles.map((n) => (
            <li key={n.id} id={`nota-${n.id}`} className={cn("flex min-w-0 [&>article]:flex-1", resaltada === n.id && "rounded-[20px] ring-2 ring-fg ring-offset-2 ring-offset-bg")}>
              <NotaCard nota={n} hoy={today} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[24px] bg-card px-5 py-10 text-center">
          <p className="text-[16px] font-semibold">{q ? "Nada con esa búsqueda." : filtro ? `Nada pendiente en ${filtro}.` : "Nada pendiente. ¡Qué paz!"}</p>
          <p className="mt-1 text-[13.5px] text-muted">
            {q ? "Prueba con otra palabra." : "Anota lo que tengas en la cabeza con el botón +"}
            <span className="hidden lg:inline"> o la tecla N</span>
            {q ? null : "."}
          </p>
        </div>
      )}

      {/* Archivados */}
      {archivo.length ? (
        <section className="mt-8" aria-label="Archivados">
          <button
            type="button"
            onClick={() => setVerArchivo((v) => !v)}
            aria-expanded={verArchivo}
            className="focus-ring flex cursor-pointer items-center gap-1.5 rounded-full px-1 py-1 text-[14px] font-medium text-muted hover:text-fg"
          >
            <ChevronDown size={17} className={cn("transition-transform", verArchivo && "rotate-180")} />
            Archivados ({archivo.length})
          </button>
          {verArchivo ? (
            <ul className="mt-2 flex flex-col gap-1.5">
              {archivo.map((n) => (
                <li key={n.id} className="flex items-center gap-2 rounded-[16px] bg-card px-4 py-2.5">
                  <span className={cn("min-w-0 flex-1 truncate text-[14px]", n.hecho && "line-through")}>{n.texto}</span>
                  {n.etiqueta ? <span className="hidden shrink-0 text-[12px] text-muted sm:inline">{n.etiqueta}</span> : null}
                  <Button size="sm" variant="ghost" onClick={() => almacenPendientes.cambiar((d) => restaurar(d, n.id, new Date().toISOString()))}>
                    <ArchiveRestore size={16} /> Restaurar
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Eliminar: ${n.texto}`}
                    className="hover:text-danger"
                    onClick={async () => {
                      if (!(await confirm({ title: "¿Eliminar esta nota?", description: `«${n.texto}»`, confirmLabel: "Eliminar", destructive: true }))) return;
                      almacenPendientes.cambiar((d) => eliminar(d, n.id, new Date().toISOString()));
                      toast("Nota eliminada.");
                    }}
                  >
                    <Trash2 size={15} />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
