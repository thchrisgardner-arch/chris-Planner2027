"use client";

/**
 * Lectura: «Mi libro».
 *  - Al escribir el nombre se busca en Open Library: portada, autor y páginas se llenan solos (o a mano).
 *  - Capítulos: se pone cuántos tiene y las páginas se reparten por igual; cada uno se puede ajustar.
 *  - Se lee por capítulos («Terminé el capítulo» o «Leí hasta la página…») y al completar uno aparece una
 *    tarjeta rápida para calificarlo (estrellas y nota opcional). La cuadrícula de páginas queda plegada.
 *  - Al terminar: reseña del libro y «Lo más destacado», hecho con sus reseñas y su ritmo.
 * Tachar páginas hoy marca solo el hábito de leer (suma a la racha).
 */
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, ChevronDown, ChevronUp, Clock, Flame, Heart, Pencil, Plus, Rocket, Search, Sparkles, Star, ThumbsDown, Trophy, Zap, type LucideIcon } from "lucide-react";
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
import { buscarLibros, capitulosConIA, detectarCapitulos, type LibroEncontrado } from "@/lib/salud/buscarLibros";
import {
  MAX_CAPITULOS,
  MAX_PAGINAS,
  almacenLectura,
  alternarPagina,
  cambiarCapitulos,
  capitulosDe,
  capitulosRecienCompletos,
  dejarLibro,
  destacados,
  editarLibro,
  empezarLibro,
  guardarLibro,
  habitoDeLectura,
  leerHasta,
  moverCapitulo,
  nuevoLibro,
  progreso,
  resenarCapitulo,
  terminarLibro,
  type Capitulo,
  type Destacado,
  type Libro,
  type Resena,
} from "@/lib/salud/lectura";

const TRAMO = 100;

/* ── Piezas ── */

/** Portada del libro, o un recuadro con el ícono si no tiene */
function Portada({ src, titulo, ancho = 48 }: { src: string | null; titulo: string; ancho?: number }) {
  const [rota, setRota] = useState(false);
  const alto = Math.round(ancho * 1.45);
  if (!src || rota)
    return (
      <span className="grid shrink-0 place-items-center rounded-[8px] bg-bg text-muted" style={{ width: ancho, height: alto }} aria-hidden>
        <BookOpen size={Math.round(ancho * 0.42)} />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`Portada de ${titulo}`} width={ancho} height={alto} loading="lazy" onError={() => setRota(true)} className="shrink-0 rounded-[8px] bg-bg object-cover" style={{ width: ancho, height: alto }} />
  );
}

/** Estrellas de 1 a 5; con onChange se pueden tocar */
function Estrellas({ valor, onChange, tam = 18, etiqueta = "Calificación" }: { valor: number; onChange?: (n: number) => void; tam?: number; etiqueta?: string }) {
  if (!onChange)
    return (
      <span className="inline-flex gap-0.5" aria-label={`${valor} de 5 estrellas`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={tam} strokeWidth={1.8} className={n <= valor ? "fill-fg text-fg" : "text-line-strong"} aria-hidden />
        ))}
      </span>
    );
  return (
    <span className="inline-flex gap-1" role="radiogroup" aria-label={etiqueta}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
          onClick={() => onChange(n)}
          className="focus-ring grid h-11 w-11 cursor-pointer place-items-center rounded-full hover:bg-elev"
        >
          <Star size={tam} strokeWidth={1.8} className={n <= valor ? "fill-fg text-fg" : "text-line-strong"} aria-hidden />
        </button>
      ))}
    </span>
  );
}

/** − número + para elegir cuántos capítulos */
function Contador({ valor, onChange, max }: { valor: number; onChange: (n: number) => void; max: number }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Menos capítulos" onClick={() => onChange(Math.max(0, valor - 1))} className="focus-ring grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-bg text-[18px] hover:bg-elev">
        −
      </button>
      <input
        inputMode="numeric"
        aria-label="Cantidad de capítulos"
        value={valor ? String(valor) : ""}
        placeholder="0"
        onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, "")) || 0))}
        className="num w-14 bg-transparent text-center text-[28px] font-light leading-none outline-none"
      />
      <button type="button" aria-label="Más capítulos" onClick={() => onChange(Math.min(max, valor + 1))} className="focus-ring grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-bg text-[18px] hover:bg-elev">
        +
      </button>
    </div>
  );
}

/* ── Formulario: buscar el libro y sus capítulos ── */

function FormLibro({ libro, onClose }: { libro: Libro | null; onClose: () => void }) {
  const today = useToday();
  const [titulo, setTitulo] = useState(libro?.titulo ?? "");
  const [autor, setAutor] = useState(libro?.autor ?? "");
  const [paginas, setPaginas] = useState(libro ? String(libro.paginas) : "");
  const [portada, setPortada] = useState<string | null>(libro?.portada ?? null);
  const [capitulos, setCapitulos] = useState(libro?.capitulos.length ?? 0);
  const [resultados, setResultados] = useState<LibroEncontrado[]>([]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [sinRed, setSinRed] = useState(false);
  const ultimo = useRef(libro?.titulo ?? "");
  /** Capítulos detectados en el índice del libro (con sus páginas, si las trae) */
  const [inicios, setInicios] = useState<number[] | null>(null);
  const [detectado, setDetectado] = useState<"buscando" | "si" | "ia" | "no" | null>(null);
  const deteccion = useRef<AbortController | null>(null);

  // Busca mientras escribe (con pausa), solo si el texto cambió por la persona
  useEffect(() => {
    const q = titulo.trim();
    if (q === ultimo.current || q.length < 3) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      setBuscando(true);
      buscarLibros(q, ctl.signal)
        .then((r) => {
          setResultados(r);
          setSinRed(false);
        })
        .catch((e) => {
          if ((e as Error).name !== "AbortError") setSinRed(true);
        })
        .finally(() => setBuscando(false));
    }, 450);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [titulo]);

  const elegir = (r: LibroEncontrado) => {
    ultimo.current = r.titulo;
    setTitulo(r.titulo);
    setAutor(r.autor);
    if (r.paginas) setPaginas(String(Math.min(r.paginas, MAX_PAGINAS)));
    setPortada(r.portada);
    setElegido(r.clave);
    // Busca cuántos capítulos tiene en el índice de sus ediciones
    deteccion.current?.abort();
    const ctl = new AbortController();
    deteccion.current = ctl;
    setDetectado("buscando");
    const pags = r.paginas ? Math.min(r.paginas, MAX_PAGINAS) : Number(paginas) || null;
    detectarCapitulos(r.clave, pags, ctl.signal)
      .catch(() => null)
      .then(async (c) => {
        if (ctl.signal.aborted) return;
        if (c) {
          setCapitulos(c.cantidad);
          setInicios(c.inicios);
          setDetectado("si");
          return;
        }
        // Sin índice en el catálogo: se le pregunta a la IA
        const n = await capitulosConIA(r.titulo, r.autor, pags, ctl.signal).catch(() => null);
        if (ctl.signal.aborted) return;
        if (n && (!pags || n <= pags)) {
          setCapitulos(n);
          setInicios(null);
          setDetectado("ia");
        } else setDetectado("no");
      })
      .catch(() => {
        if (!ctl.signal.aborted) setDetectado("no");
      });
  };
  const cambiarCantidad = (n: number) => {
    setCapitulos(n);
    setInicios(null);
    setDetectado(null);
  };

  const nPag = Number(paginas) || 0;
  const porCap = capitulos > 0 && nPag ? Math.round(nPag / capitulos) : 0;

  return (
    <FormModal
      open
      size="sm"
      onClose={onClose}
      title={libro ? "Editar libro" : "¿Qué estás leyendo?"}
      submitLabel={libro ? "Guardar" : "Empezar a leer"}
      onSubmit={async () => {
        const n = Number(paginas);
        if (!titulo.trim()) throw new Error("Escribe el nombre del libro.");
        if (!Number.isInteger(n) || n < 1 || n > MAX_PAGINAS) throw new Error(`Las páginas van de 1 a ${MAX_PAGINAS}.`);
        if (capitulos > n) throw new Error("No puede tener más capítulos que páginas.");
        if (libro) {
          editarLibro({ titulo, autor, paginas: n, portada });
          const act = almacenLectura.leer().actual;
          if (act && capitulos !== act.capitulos.length) guardarLibro(cambiarCapitulos(act, capitulos));
          return "Libro actualizado.";
        }
        const l = nuevoLibro(titulo, autor, n, today, undefined, { portada, capitulos, inicios: inicios && inicios[inicios.length - 1] <= n ? inicios : null });
        if (!l) return false;
        empezarLibro(l);
        return `A leer «${l.titulo}».`;
      }}
    >
      <Field label="Nombre del libro">
        {(id) => (
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              id={id}
              value={titulo}
              autoFocus={!libro}
              placeholder="Ej. Don Quijote de la Mancha"
              onChange={(e) => {
                setTitulo(e.target.value);
                setElegido(null);
                if (e.target.value.trim().length < 3) setResultados([]);
              }}
              className="pl-10"
            />
          </div>
        )}
      </Field>

      {buscando || resultados.length || sinRed ? (
        <div className="grid min-w-0 grid-cols-1 gap-2 rounded-[20px] bg-card p-2" aria-live="polite">
          {buscando && !resultados.length ? <p className="px-2 py-1.5 text-[13px] text-muted">Buscando…</p> : null}
          {sinRed ? <p className="px-2 py-1.5 text-[13px] text-muted">No se pudo buscar (¿sin internet?). Escríbelo a mano.</p> : null}
          {resultados.map((r) => (
            <button
              key={r.clave}
              type="button"
              onClick={() => elegir(r)}
              aria-pressed={elegido === r.clave}
              className={cn("focus-ring flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-[14px] bg-bg p-2 text-left hover:bg-elev", elegido === r.clave && "ring-2 ring-fg")}
            >
              <Portada src={r.portada} titulo={r.titulo} ancho={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{r.titulo}</span>
                <span className="block truncate text-[12.5px] text-muted">{[r.autor, r.paginas ? `${r.paginas} págs.` : null, r.anio].filter(Boolean).join(" · ")}</span>
              </span>
              {elegido === r.clave ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[#0a0a0a]">
                  <Check size={14} strokeWidth={2.5} />
                </span>
              ) : null}
            </button>
          ))}
          {resultados.length ? <p className="px-2 pb-1 text-[12px] text-dim">Elige tu edición. Datos de Open Library.</p> : null}
        </div>
      ) : null}

      <Field label="Autor (opcional)">{(id) => <Input id={id} value={autor} placeholder="Ej. Miguel de Cervantes" onChange={(e) => setAutor(e.target.value)} />}</Field>
      <Field label="¿Cuántas páginas tiene?">
        {(id) => <Input id={id} inputMode="numeric" value={paginas} placeholder="Ej. 432" onChange={(e) => setPaginas(e.target.value.replace(/\D/g, ""))} />}
      </Field>

      <div className="rounded-[20px] bg-card p-4">
        <p className="text-[14px] font-bold">Capítulos</p>
        <p className="mt-0.5 text-[12.5px] text-muted">Pon cuántos tiene y repartimos las páginas. Puedes ajustar cada uno después.</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <Contador valor={capitulos} onChange={cambiarCantidad} max={Math.min(MAX_CAPITULOS, nPag || MAX_CAPITULOS)} />
          <span className="text-[12.5px] text-muted">{detectado === "buscando" ? "Buscando el índice…" : capitulos ? (inicios ? "Con sus páginas" : porCap ? `≈ ${porCap} págs. c/u` : "") : "Sin capítulos"}</span>
        </div>
        {detectado === "si" ? (
          <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-fg">
            <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
            {inicios ? `Encontramos el índice: ${capitulos} capítulos con la página donde empieza cada uno.` : `Encontramos ${capitulos} capítulos en el índice del libro.`} Puede variar según tu edición.
          </p>
        ) : detectado === "ia" ? (
          <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-fg">
            <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
            Según la IA, este libro tiene {capitulos} capítulos. Repartimos las páginas por igual; revisa que coincida con tu edición.
          </p>
        ) : detectado === "no" ? (
          <p className="mt-2 text-[12.5px] text-dim">No encontramos el índice de este libro. Pon cuántos capítulos tiene.</p>
        ) : null}
        {libro && libro.capitulos.length && capitulos !== libro.capitulos.length ? (
          <p className="mt-2 text-[12px] text-dim">Al cambiar la cantidad, las páginas se reparten de nuevo.</p>
        ) : null}
      </div>
    </FormModal>
  );
}

/* ── Tarjeta para calificar un capítulo ── */

function CalificarCapitulo({ numero, inicial, onGuardar, onSaltar }: { numero: number; inicial: Resena | null; onGuardar: (r: Resena | null) => void; onSaltar: () => void }) {
  const [estrellas, setEstrellas] = useState(inicial?.estrellas ?? 0);
  const [nota, setNota] = useState(inicial?.nota ?? "");
  const [conNota, setConNota] = useState(!!inicial?.nota);
  return (
    <div className="card bg-warm p-4" role="group" aria-label={`Calificar el capítulo ${numero}`}>
      <p className="text-[14.5px] font-bold">{inicial ? `Tu reseña del cap. ${numero}` : `Terminaste el cap. ${numero} · ¿Qué te pareció?`}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <Estrellas
          valor={estrellas}
          tam={22}
          etiqueta={`Estrellas del capítulo ${numero}`}
          onChange={(n) => {
            setEstrellas(n);
            if (!conNota) onGuardar({ estrellas: n, nota: "" });
          }}
        />
        <div className="flex gap-1">
          {!conNota ? (
            <Button size="sm" variant="ghost" onClick={() => setConNota(true)}>
              <Plus size={15} /> Nota
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={onSaltar}>
            {inicial ? "Cerrar" : "Saltar"}
          </Button>
        </div>
      </div>
      {conNota ? (
        <div className="mt-2 grid gap-2">
          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="¿Qué te gustó o qué pasó en este capítulo?"
            aria-label={`Nota del capítulo ${numero}`}
            className="focus-ring w-full resize-none rounded-[14px] bg-bg p-3 text-[14px] outline-none"
          />
          <div className="flex justify-end gap-2">
            {inicial ? (
              <Button size="sm" variant="ghost" onClick={() => onGuardar(null)}>
                Borrar reseña
              </Button>
            ) : null}
            <Button size="sm" variant="primary" onClick={() => (estrellas ? onGuardar({ estrellas, nota }) : undefined)} disabled={!estrellas}>
              Guardar
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ── Fila de un capítulo ── */

function FilaCapitulo({
  c,
  actual,
  resena,
  abierto,
  onAbrir,
  onTerminar,
  onMover,
}: {
  c: Capitulo;
  actual: boolean;
  resena: Resena | null;
  abierto: boolean;
  onAbrir: () => void;
  onTerminar: () => void;
  onMover: (desde: number) => void;
}) {
  const [desde, setDesde] = useState(String(c.desde));
  return (
    <li className={cn("rounded-[14px] bg-bg px-3 py-2.5", actual && "ring-2 ring-fg")}>
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[10px] text-left">
        {c.completo ? (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--char-lime)] text-[#0a0a0a]">
            <Check size={14} strokeWidth={2.5} />
          </span>
        ) : actual ? (
          <BookOpen size={20} className="shrink-0" aria-hidden />
        ) : (
          <span className="h-6 w-6 shrink-0 rounded-full border-2 border-line-strong" aria-hidden />
        )}
        <span className={cn("min-w-0 flex-1 text-[14px]", actual && "font-bold", !c.completo && !actual && "text-muted")}>
          Cap. {c.numero} <span className="font-normal text-muted">· págs. {c.desde === c.hasta ? c.desde : `${c.desde}–${c.hasta}`}</span>
        </span>
        {resena ? <Estrellas valor={resena.estrellas} tam={13} /> : actual ? <span className="num shrink-0 text-[12.5px] text-muted">{c.leidas} de {c.paginas}</span> : null}
      </button>
      {resena?.nota && !abierto ? <p className="mt-1 ml-9 line-clamp-2 text-[12.5px] text-muted italic">«{resena.nota}»</p> : null}

      {actual ? (
        <>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg-2" role="progressbar" aria-valuemin={0} aria-valuemax={c.paginas} aria-valuenow={c.leidas} aria-label={`Avance del capítulo ${c.numero}`}>
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round((c.leidas / c.paginas) * 100)}%` }} />
          </div>
          <Button size="sm" variant="primary" className="mt-2 w-full" onClick={onTerminar}>
            <Check size={15} /> Terminé el capítulo
          </Button>
        </>
      ) : null}

      {abierto && c.numero > 1 ? (
        <div className="mt-2 flex items-end gap-2 border-t border-line pt-2">
          <label className="min-w-0 flex-1 text-[12.5px] text-muted">
            Empieza en la página
            <Input inputMode="numeric" value={desde} onChange={(e) => setDesde(e.target.value.replace(/\D/g, ""))} className="mt-1" />
          </label>
          <Button size="sm" variant="secondary" className="bg-bg-2" onClick={() => onMover(Number(desde))} disabled={Number(desde) === c.desde}>
            Ajustar
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/* ── Lo más destacado: tarjetas ── */

const ESTILO_DESTACADO: Record<Destacado["tipo"], { icono: LucideIcon; fondo: string }> = {
  favorito: { icono: Heart, fondo: "var(--char-lime)" },
  promedio: { icono: Star, fondo: "var(--color-warn-fill)" },
  menos: { icono: ThumbsDown, fondo: "var(--char-gray-light)" },
  mejorDia: { icono: Zap, fondo: "var(--char-cobalt-soft)" },
  racha: { icono: Flame, fondo: "var(--char-lime-soft)" },
  acelero: { icono: Rocket, fondo: "var(--char-cobalt-soft)" },
  freno: { icono: Rocket, fondo: "var(--char-sand)" },
  duracion: { icono: Clock, fondo: "var(--char-cream-shade)" },
};

function TarjetasDestacadas({ tarjetas, compacto = false }: { tarjetas: Destacado[]; compacto?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {tarjetas.map((t) => {
        const { icono: Icono, fondo } = ESTILO_DESTACADO[t.tipo];
        return (
          <li key={t.tipo} className={cn("flex min-w-0 flex-col rounded-[18px] bg-bg", compacto ? "p-3" : "p-3.5")}>
            <span className={cn("grid shrink-0 place-items-center rounded-full text-[#0a0a0a]", compacto ? "h-8 w-8" : "h-9 w-9")} style={{ background: fondo }} aria-hidden>
              <Icono size={compacto ? 15 : 17} strokeWidth={2.2} />
            </span>
            <p className={cn("num mt-3 font-light leading-none", compacto ? "text-[22px]" : "text-[28px]")}>
              {t.cifra}
              {t.tipo === "promedio" ? <Star size={compacto ? 14 : 16} strokeWidth={1.8} className="ml-1 inline fill-fg align-baseline" aria-label="estrellas" /> : null}
            </p>
            <p className="mt-1.5 text-[13px] font-medium leading-tight">{t.titulo}</p>
            {t.detalle ? <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">{t.detalle}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Medalla del libro terminado */
function Medalla() {
  return (
    <div className="relative mx-auto h-[88px] w-[88px]" aria-hidden>
      <span className="absolute inset-0 rounded-full bg-white/70" />
      <span className="absolute inset-[10px] grid place-items-center rounded-full bg-[var(--char-lime)] shadow-[inset_0_-4px_0_var(--char-lime-shade)]">
        <Trophy size={32} strokeWidth={2} className="text-[#0a0a0a]" />
      </span>
      <Sparkles size={18} className="absolute -top-1 -right-2 text-[#0a0a0a]" />
      <Star size={11} className="absolute bottom-2 -left-2 fill-[#0a0a0a] text-[#0a0a0a]" />
    </div>
  );
}

/* ── Fin del libro: reseña y lo más destacado ── */

function FinDelLibro({ libro, onVolver, onGuardar }: { libro: Libro; onVolver: () => void; onGuardar: (r: Resena | null) => void }) {
  const today = useToday();
  const [estrellas, setEstrellas] = useState(libro.resena?.estrellas ?? 0);
  const [texto, setTexto] = useState(libro.resena?.nota ?? "");
  const d = destacados(libro, today || libro.inicio);
  const p = progreso(libro, today || libro.inicio);
  const caps = libro.capitulos.length;
  return (
    <div className="grid gap-3">
      <div className="card bg-brand/25 p-5 text-center">
        <Medalla />
        <h2 className="mt-3 text-[20px] font-bold leading-tight">¡Terminaste «{libro.titulo}»!</h2>
        <div className="mt-4 grid auto-cols-fr grid-flow-col gap-2">
          {caps ? (
            <div className="rounded-[16px] bg-white/70 px-2 py-3">
              <p className="num text-[24px] font-light leading-none">{caps}</p>
              <p className="mt-1 text-[12px] text-muted">capítulos</p>
            </div>
          ) : null}
          <div className="rounded-[16px] bg-white/70 px-2 py-3">
            <p className="num text-[24px] font-light leading-none">{p.leidas.toLocaleString("es-CO")}</p>
            <p className="mt-1 text-[12px] text-muted">páginas</p>
          </div>
          <div className="rounded-[16px] bg-white/70 px-2 py-3">
            <p className="num text-[24px] font-light leading-none">{d.dias}</p>
            <p className="mt-1 text-[12px] text-muted">{d.dias === 1 ? "día" : "días"}</p>
          </div>
        </div>
      </div>

      <Card>
        <h3 className="text-[15px] font-bold">Tu reseña</h3>
        <div className="mt-1">
          <Estrellas valor={estrellas} onChange={setEstrellas} tam={26} etiqueta="Estrellas del libro" />
        </div>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="¿Qué te pareció el libro? ¿Lo recomendarías?"
          aria-label="Reseña del libro"
          className="focus-ring mt-2 w-full resize-none rounded-[14px] bg-bg p-3 text-[14px] outline-none"
        />
      </Card>

      <Card>
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Sparkles size={18} aria-hidden /> Lo más destacado de tu lectura
        </h3>
        <div className="mt-3">
          <TarjetasDestacadas tarjetas={d.tarjetas} />
        </div>
        <p className="mt-3 text-[12px] text-muted">
          {d.pocasResenas ? "Hecho con tu ritmo de lectura. Si calificas más capítulos en el próximo libro, el resumen sale más completo." : "Hecho con tus reseñas de capítulo y tu ritmo de lectura."}
        </p>
      </Card>

      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" onClick={() => onGuardar(estrellas ? { estrellas, nota: texto } : null)}>
          <Check size={17} /> Guardar en libros leídos
        </Button>
        <Button variant="ghost" onClick={onVolver}>
          Volver al libro
        </Button>
      </div>
    </div>
  );
}

/* ── Panel ── */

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
  const [calificar, setCalificar] = useState<number | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [todos, setTodos] = useState(false);
  const [verPaginas, setVerPaginas] = useState(false);
  const [fin, setFin] = useState(false);
  const [leidoAbierto, setLeidoAbierto] = useState<string | null>(null);
  const libro = datos.actual;
  const habito = habitoDeLectura(db.habits);

  /** Guarda el cambio, pregunta por el capítulo que se completó y, si hoy es la primera página, marca el hábito */
  const aplicar = async (nuevo: Libro) => {
    if (!libro || !today) return;
    const antes = libro.porDia[today] ?? 0;
    guardarLibro(nuevo);
    const recien = capitulosRecienCompletos(libro, nuevo).filter((n) => !nuevo.resenasCap[String(n)]);
    if (recien.length) setCalificar(recien[recien.length - 1]);
    if (nuevo.leidas.length === nuevo.paginas && libro.leidas.length < libro.paginas) setFin(true);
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
        {datos.leidos.map((l) => {
          const k = l.id + (l.fin ?? "");
          const ab = leidoAbierto === k;
          return (
            <li key={k} className="rounded-[14px] bg-bg">
              <button type="button" onClick={() => setLeidoAbierto(ab ? null : k)} aria-expanded={ab} className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left">
                <Portada src={l.portada} titulo={l.titulo} ancho={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-medium">{l.titulo}</span>
                  <span className="block truncate text-[12.5px] text-muted">
                    {[l.autor, `${l.paginas} páginas`, l.fin ? `terminado el ${formatDate(l.fin)}` : null].filter(Boolean).join(" · ")}
                  </span>
                  {l.resena ? (
                    <span className="mt-0.5 block">
                      <Estrellas valor={l.resena.estrellas} tam={12} />
                    </span>
                  ) : null}
                </span>
                {ab ? <ChevronUp size={17} className="shrink-0 text-muted" /> : <ChevronDown size={17} className="shrink-0 text-muted" />}
              </button>
              {ab ? (
                <div className="grid gap-2 px-3 pb-3 text-[13.5px]">
                  {l.resena?.nota ? <p className="rounded-[12px] bg-bg-2 p-3 italic">«{l.resena.nota}»</p> : null}
                  <div className="rounded-[16px] bg-card p-2.5">
                    <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-bold">
                      <Sparkles size={15} aria-hidden /> Lo más destacado
                    </p>
                    <TarjetasDestacadas tarjetas={destacados(l, l.fin ?? today).tarjetas} compacto />
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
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
            <p className="max-w-[440px] text-[14px] text-muted">Busca el libro y te traemos su portada y páginas. Lo lees por capítulos, los calificas y al final ves lo más destacado.</p>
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

  const guardarFin = (r: Resena | null) => {
    setCelebrar(libro.titulo);
    terminarLibro(today, r);
    setFin(false);
    setCalificar(null);
  };

  if (fin) return <FinDelLibro libro={libro} onVolver={() => setFin(false)} onGuardar={guardarFin} />;

  const p = progreso(libro, today || libro.inicio);
  const tramos = Math.ceil(libro.paginas / TRAMO);
  const tramoActual = tramo ?? Math.floor(((p.siguiente ?? libro.paginas) - 1) / TRAMO);
  const desde = tramoActual * TRAMO + 1;
  const hastaPag = Math.min(libro.paginas, desde + TRAMO - 1);
  const set = new Set(libro.leidas);
  const terminado = p.faltan === 0;
  const caps = capitulosDe(libro);
  const capActual = caps.find((c) => !c.completo) ?? null;
  const iActual = capActual ? capActual.numero - 1 : caps.length - 1;
  // Lista corta: los 2 anteriores, el actual y los 2 siguientes (o todos)
  const visibles = todos || caps.length <= 7 ? caps : caps.slice(Math.max(0, iActual - 2), iActual + 3);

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
          <Portada src={libro.portada} titulo={libro.titulo} ancho={52} />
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
              {p.leidas} de {libro.paginas}
              {capActual ? ` · cap. ${capActual.numero} de ${caps.length}` : ""} · {terminado ? "¡terminado!" : `faltan ${p.faltan}`}
            </p>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-bg" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcentaje} aria-label="Avance del libro">
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${p.porcentaje}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {p.hoy ? <span className="font-medium text-fg">Hoy: {p.hoy} {p.hoy === 1 ? "página" : "páginas"}. </span> : null}
            {p.terminaria ? `A tu ritmo (${p.ritmo < 10 ? p.ritmo.toFixed(1).replace(".", ",") : Math.round(p.ritmo)} pág./día) lo terminas el ${formatDate(p.terminaria)}.` : terminado ? "" : "Marca tu primera página para calcular tu ritmo."}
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
              <Check size={17} /> Marcar
            </Button>
          </div>
        ) : null}
        {!habito ? <p className="mt-3 text-[12.5px] text-dim">Si creas un hábito «Leer», se marca solo el día que leas.</p> : null}
      </Card>

      {calificar ? (
        <CalificarCapitulo
          key={calificar}
          numero={calificar}
          inicial={libro.resenasCap[String(calificar)] ?? null}
          onGuardar={(r) => {
            guardarLibro(resenarCapitulo(libro, calificar, r));
            if (!r || r.nota || libro.resenasCap[String(calificar)]) setCalificar(null);
            else setTimeout(() => setCalificar((c) => (c === calificar ? null : c)), 900);
          }}
          onSaltar={() => setCalificar(null)}
        />
      ) : null}

      {/* Capítulos */}
      {caps.length ? (
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold">Capítulos</h3>
            <p className="text-[12.5px] text-muted">
              {caps.filter((c) => c.completo).length} de {caps.length}
            </p>
          </div>
          <ul className="mt-3 grid gap-2">
            {visibles.map((c) => (
              <FilaCapitulo
                key={`${c.numero}-${c.desde}`}
                c={c}
                actual={capActual?.numero === c.numero}
                resena={libro.resenasCap[String(c.numero)] ?? null}
                abierto={abierto === c.numero}
                onAbrir={() => {
                  if (c.completo) setCalificar(c.numero);
                  setAbierto(abierto === c.numero ? null : c.numero);
                }}
                onTerminar={() => void aplicar(leerHasta(libro, c.hasta, today))}
                onMover={(d) => {
                  const nuevo = moverCapitulo(libro, c.numero, d);
                  if (nuevo === libro) return toast(`Debe quedar entre la página ${libro.capitulos[c.numero - 2] + 1} y la ${(libro.capitulos[c.numero] ?? libro.paginas + 1) - 1}.`, "error");
                  guardarLibro(nuevo);
                  setAbierto(null);
                }}
              />
            ))}
          </ul>
          {caps.length > 7 ? (
            <button type="button" onClick={() => setTodos(!todos)} className="focus-ring mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-[13px] text-muted hover:bg-elev">
              {todos ? "Ver menos" : `Ver los ${caps.length} capítulos`} {todos ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          ) : null}
        </Card>
      ) : (
        <button type="button" onClick={() => setForm("editar")} className="focus-ring card flex cursor-pointer items-center gap-3 p-4 text-left hover:bg-elev">
          <Plus size={18} className="shrink-0" />
          <span className="text-[14px]">
            <span className="font-medium">Agregar capítulos</span> <span className="text-muted">para leer por capítulos y calificarlos.</span>
          </span>
        </button>
      )}

      {/* Cuadrícula de páginas, plegada */}
      <Card>
        <button type="button" onClick={() => setVerPaginas(!verPaginas)} aria-expanded={verPaginas} className="focus-ring flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] text-left">
          <h3 className="text-[15px] font-bold">{verPaginas ? `Páginas ${desde}–${hastaPag}` : "Ver páginas"}</h3>
          {verPaginas ? <ChevronUp size={18} className="text-muted" /> : <ChevronDown size={18} className="text-muted" />}
        </button>
        {verPaginas ? (
          <>
            <p className="mt-1 text-[12.5px] text-muted">Toca una página para tacharla.</p>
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
          </>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {terminado ? (
          <Button variant="primary" onClick={() => setFin(true)}>
            <Trophy size={17} /> Terminar y reseñar
          </Button>
        ) : (
          <>
            <Button variant="secondary" className="bg-bg" onClick={() => (window.confirm(`¿Marcar «${libro.titulo}» como terminado?`) ? setFin(true) : undefined)}>
              <Check size={17} /> Ya lo terminé
            </Button>
            <Button variant="ghost" onClick={() => (window.confirm(`¿Dejar «${libro.titulo}» sin terminar? Se borra su avance.`) ? dejarLibro() : undefined)}>
              Dejar este libro
            </Button>
          </>
        )}
      </div>
      {leidos}
      {form ? <FormLibro libro={form === "editar" ? libro : null} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
