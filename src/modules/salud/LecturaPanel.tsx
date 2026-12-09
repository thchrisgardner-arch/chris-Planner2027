"use client";

/**
 * Lectura: «Mi libro». Se escribe el libro (título, autor, páginas) y se van tachando las páginas, una
 * por una en la cuadrícula o de un tirón con «Leí hasta la página…». Arriba, el avance, lo que falta y
 * cuándo lo terminarías a tu ritmo. Tachar páginas hoy marca solo el hábito de leer (suma a la racha).
 * Al terminar, Brote celebra y el libro pasa a «Libros leídos».
 */
import { useState } from "react";
import { BookOpen, Check, Pencil, Plus } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/FormModal";
import { Asistente } from "@/components/asistentes/Asistente";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useData } from "@/lib/store/DataProvider";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useToday } from "@/hooks/useToday";
import { logFor } from "@/modules/habits/selectors";
import { cn } from "@/utils/cn";
import { formatShortDate as formatDate } from "@/utils/dates";
import {
  MAX_PAGINAS,
  almacenLectura,
  alternarPagina,
  dejarLibro,
  editarLibro,
  empezarLibro,
  guardarLibro,
  habitoDeLectura,
  leerHasta,
  nuevoLibro,
  progreso,
  terminarLibro,
  type Libro,
} from "@/lib/salud/lectura";

const TRAMO = 100;

/** Formulario del libro: nuevo o editar título, autor y páginas */
function FormLibro({ libro, onClose }: { libro: Libro | null; onClose: () => void }) {
  const today = useToday();
  const [titulo, setTitulo] = useState(libro?.titulo ?? "");
  const [autor, setAutor] = useState(libro?.autor ?? "");
  const [paginas, setPaginas] = useState(libro ? String(libro.paginas) : "");
  return (
    <FormModal
      open
      size="sm"
      onClose={onClose}
      title={libro ? "Editar libro" : "¿Qué estás leyendo?"}
      submitLabel={libro ? "Guardar" : "Empezar"}
      onSubmit={async () => {
        const n = Number(paginas);
        if (!titulo.trim()) throw new Error("Escribe el nombre del libro.");
        if (!Number.isInteger(n) || n < 1 || n > MAX_PAGINAS) throw new Error(`Las páginas van de 1 a ${MAX_PAGINAS}.`);
        if (libro) {
          editarLibro({ titulo, autor, paginas: n });
          return "Libro actualizado.";
        }
        const l = nuevoLibro(titulo, autor, n, today);
        if (!l) return false;
        empezarLibro(l);
        return `A leer «${l.titulo}».`;
      }}
    >
      <Field label="Nombre del libro">{(id) => <Input id={id} value={titulo} autoFocus placeholder="Ej. Cien años de soledad" onChange={(e) => setTitulo(e.target.value)} />}</Field>
      <Field label="Autor (opcional)">{(id) => <Input id={id} value={autor} placeholder="Ej. Gabriel García Márquez" onChange={(e) => setAutor(e.target.value)} />}</Field>
      <Field label="¿Cuántas páginas tiene?">
        {(id) => <Input id={id} inputMode="numeric" value={paginas} placeholder="Ej. 432" onChange={(e) => setPaginas(e.target.value.replace(/\D/g, ""))} />}
      </Field>
    </FormModal>
  );
}

export function LecturaPanel() {
  const { db, insert } = useData();
  const { toast } = useFeedback();
  const today = useToday();
  const datos = almacenLectura.useValor();
  const brote = useAsistentes().estado.ajustes.brote;
  const [form, setForm] = useState<"nuevo" | "editar" | null>(null);
  const [hasta, setHasta] = useState("");
  const [tramo, setTramo] = useState<number | null>(null);
  const [celebrar, setCelebrar] = useState<string | null>(null);
  const libro = datos.actual;
  const habito = habitoDeLectura(db.habits);

  /** Guarda el cambio y, si hoy es la primera página tachada, marca el hábito de leer */
  const aplicar = async (nuevo: Libro) => {
    if (!libro || !today) return;
    const antes = libro.porDia[today] ?? 0;
    guardarLibro(nuevo);
    if (nuevo.leidas.length === nuevo.paginas && libro.leidas.length < libro.paginas) setCelebrar(nuevo.titulo);
    if (habito && antes === 0 && (nuevo.porDia[today] ?? 0) > 0 && !logFor(db.habit_logs, habito.id, today)) {
      try {
        await insert("habit_logs", { habit_id: habito.id, date: today });
        toast(`Hábito «${habito.name}» marcado por hoy.`);
      } catch {
        /* el libro ya quedó guardado */
      }
    }
  };

  const leidos = datos.leidos.length ? (
    <Card>
      <CardHeader title="Libros leídos" subtitle={`${datos.leidos.length} ${datos.leidos.length === 1 ? "libro" : "libros"}`} />
      <ul className="grid gap-2">
        {datos.leidos.map((l) => (
          <li key={l.id + (l.fin ?? "")} className="flex items-center gap-3 rounded-[14px] bg-bg px-3 py-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--char-lime)] text-[#0a0a0a]">
              <Check size={17} strokeWidth={2.5} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-medium">{l.titulo}</span>
              <span className="block truncate text-[12.5px] text-muted">
                {[l.autor, `${l.paginas} páginas`, l.fin ? `terminado el ${formatDate(l.fin)}` : null].filter(Boolean).join(" · ")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  ) : null;

  if (!libro) {
    return (
      <div className="grid gap-3">
        {celebrar ? (
          <div role="status" className="card flex items-center gap-4 bg-brand/25 p-4">
            {brote.activo ? <Asistente id="brote" size={80} pose="celebrando" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
            <p className="min-w-0 flex-1 text-[14.5px] leading-snug">
              <span className="font-bold">¡Terminaste «{celebrar}»!</span> Ya está en tus libros leídos. ¿Cuál sigue?
            </p>
          </div>
        ) : null}
        <Card>
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            {brote.activo ? <Asistente id="brote" size={120} pose="feliz" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : <BookOpen size={40} className="text-muted" />}
            <h2 className="text-[20px] font-bold">{datos.leidos.length ? "Empieza tu próximo libro" : "¿Qué estás leyendo?"}</h2>
            <p className="max-w-[440px] text-[14px] text-muted">Escribe el libro y cuántas páginas tiene. Luego vas tachando las que lees y ves cuánto te falta.</p>
            <Button variant="primary" onClick={() => setForm("nuevo")}>
              <Plus size={18} /> Agregar libro
            </Button>
          </div>
        </Card>
        {leidos}
        {form ? <FormLibro libro={null} onClose={() => setForm(null)} /> : null}
      </div>
    );
  }

  const p = progreso(libro, today || libro.inicio);
  const tramos = Math.ceil(libro.paginas / TRAMO);
  const tramoActual = tramo ?? Math.floor(((p.siguiente ?? libro.paginas) - 1) / TRAMO);
  const desde = tramoActual * TRAMO + 1;
  const hastaPag = Math.min(libro.paginas, desde + TRAMO - 1);
  const set = new Set(libro.leidas);
  const terminado = p.faltan === 0;

  const marcarHasta = () => {
    const n = Number(hasta);
    if (!Number.isInteger(n) || n < 1) return toast("Escribe una página.", "error");
    if (n > libro.paginas) return toast(`El libro tiene ${libro.paginas} páginas.`, "error");
    void aplicar(leerHasta(libro, n, today));
    setHasta("");
    setTramo(null);
  };

  return (
    <div className="grid gap-3">
      <Card>
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-bg">
            <BookOpen size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-bold leading-tight">{libro.titulo}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[libro.autor, `${libro.paginas} páginas`].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" aria-label="Editar libro" onClick={() => setForm("editar")} className="focus-ring grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-elev">
            <Pencil size={17} />
          </button>
        </div>

        {/* Avance */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="num text-[28px] font-light leading-none">{p.porcentaje}%</p>
            <p className="num text-[13px] text-muted">
              {p.leidas} de {libro.paginas} · {terminado ? "¡terminado!" : `faltan ${p.faltan}`}
            </p>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-bg" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcentaje} aria-label="Avance del libro">
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${p.porcentaje}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {p.hoy ? <span className="font-medium text-fg">Hoy: {p.hoy} {p.hoy === 1 ? "página" : "páginas"}. </span> : null}
            {p.terminaria ? `A tu ritmo (${p.ritmo < 10 ? p.ritmo.toFixed(1).replace(".", ",") : Math.round(p.ritmo)} pág./día) lo terminas el ${formatDate(p.terminaria)}.` : terminado ? "" : "Tacha tu primera página para calcular tu ritmo."}
          </p>
        </div>

        {/* Leí hasta la página… */}
        {!terminado ? (
          <div className="mt-4 flex items-end gap-2">
            <label className="min-w-0 flex-1 text-[13px] text-muted">
              Leí hasta la página
              <Input
                inputMode="numeric"
                value={hasta}
                placeholder={p.siguiente ? `Ej. ${Math.min(libro.paginas, p.siguiente + 9)}` : ""}
                onChange={(e) => setHasta(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    marcarHasta();
                  }
                }}
                className="mt-1"
              />
            </label>
            <Button variant="primary" onClick={marcarHasta} disabled={!hasta}>
              <Check size={17} /> Tachar
            </Button>
          </div>
        ) : null}
        {!habito ? <p className="mt-3 text-[12.5px] text-dim">Si creas un hábito «Leer», se marca solo el día que taches páginas.</p> : null}
      </Card>

      {/* Cuadrícula de páginas, de 100 en 100 */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold">
            Páginas {desde}–{hastaPag}
          </h3>
          <p className="text-[12.5px] text-muted">Toca una página para tacharla</p>
        </div>
        {tramos > 1 ? (
          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 sin-barra" role="group" aria-label="Grupo de páginas">
            {Array.from({ length: tramos }, (_, t) => {
              const a = t * TRAMO + 1;
              const b = Math.min(libro.paginas, a + TRAMO - 1);
              let n = 0;
              for (let i = a; i <= b; i++) if (set.has(i)) n++;
              const lleno = n === b - a + 1;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={t === tramoActual}
                  onClick={() => setTramo(t)}
                  className={cn(
                    "focus-ring num h-9 shrink-0 cursor-pointer rounded-full px-3 text-[12.5px] font-medium",
                    t === tramoActual ? "bg-fg text-on-fg" : lleno ? "bg-[var(--char-lime)] text-[#0a0a0a]" : "bg-bg hover:bg-elev",
                  )}
                >
                  {a}–{b}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1.5">
          {Array.from({ length: hastaPag - desde + 1 }, (_, k) => {
            const n = desde + k;
            const leida = set.has(n);
            return (
              <button
                key={n}
                type="button"
                aria-pressed={leida}
                aria-label={`Página ${n}${leida ? ", leída" : ""}`}
                onClick={() => void aplicar(alternarPagina(libro, n, today))}
                className={cn(
                  "focus-ring num relative grid h-10 cursor-pointer place-items-center rounded-[10px] text-[12.5px] font-medium transition-colors",
                  leida ? "bg-[var(--char-lime)] text-[#0a0a0a]/55 line-through decoration-2" : "bg-bg hover:bg-elev",
                )}
              >
                {n}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {terminado ? (
          <Button variant="primary" onClick={() => terminarLibro(today)}>
            <Check size={17} /> Pasar a libros leídos
          </Button>
        ) : (
          <>
            <Button variant="secondary" className="bg-bg" onClick={() => (window.confirm(`¿Marcar «${libro.titulo}» como terminado?`) ? (setCelebrar(libro.titulo), terminarLibro(today)) : undefined)}>
              <Check size={17} /> Ya lo terminé
            </Button>
            <Button variant="ghost" onClick={() => (window.confirm(`¿Dejar «${libro.titulo}» sin terminar? Se borra su avance.`) ? dejarLibro() : undefined)}>
              Dejar este libro
            </Button>
          </>
        )}
      </div>
      {celebrar && terminado ? (
        <div role="status" className="card flex items-center gap-4 bg-brand/25 p-4">
          {brote.activo ? <Asistente id="brote" size={80} pose="celebrando" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
          <p className="min-w-0 flex-1 text-[14.5px] leading-snug">
            <span className="font-bold">¡Terminaste «{celebrar}»!</span> Pásalo a tus libros leídos y empieza el siguiente.
          </p>
        </div>
      ) : null}
      {leidos}
      {form ? <FormLibro libro={form === "editar" ? libro : null} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
