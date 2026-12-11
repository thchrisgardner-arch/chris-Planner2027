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
import { ArrowLeft, BookOpen, RotateCcw, Check, ChevronDown, ChevronUp, Clock, Flame, Heart, Pencil, Plus, Rocket, Search, Sparkles, Star, ThumbsDown, Trophy, Zap, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/FormModal";
import { Modal } from "@/components/ui/Modal";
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
  desmarcarDesde,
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
  resenarLeido,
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
          <Star key={n} size={tam} strokeWidth={1.8} className={n <= valor ? "fill-[#f5b301] text-[#f5b301]" : "text-line-strong"} aria-hidden />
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
          <Star size={tam} strokeWidth={1.8} className={n <= valor ? "fill-[#f5b301] text-[#f5b301]" : "text-line-strong"} aria-hidden />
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
          editarLibro(libro.id, { titulo, autor, paginas: n, portada });
          const act = almacenLectura.leer().leyendo.find((x) => x.id === libro.id);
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

/** Hoja que sube desde abajo para calificar un capítulo: aparece donde estés, sin tener que subir en la lista */
function CalificarCapitulo({
  numero,
  inicial,
  siguientes,
  recien,
  onGuardar,
  onSaltar,
  onDesmarcar,
}: {
  numero: number;
  /** true si se acaba de terminar (al marcarlo); false si se abrió tocando un capítulo ya leído */
  recien: boolean;
  inicial: Resena | null;
  /** Capítulos ya leídos después de este (también se desmarcan) */
  siguientes: number;
  onGuardar: (r: Resena | null) => void;
  onSaltar: () => void;
  onDesmarcar: () => void;
}) {
  const [quitando, setQuitando] = useState(false);
  const [estrellas, setEstrellas] = useState(inicial?.estrellas ?? 0);
  const [nota, setNota] = useState(inicial?.nota ?? "");
  // La nota se abre al tocarla: así el teclado no salta solo al abrir la hoja
  const [conNota, setConNota] = useState(false);
  const notaRef = useRef<HTMLTextAreaElement>(null);
  return (
    <Modal
      open
      size="sm"
      onClose={onSaltar}
      title={recien ? `¡Terminaste el capítulo ${numero}!` : `Capítulo ${numero}`}
      description={inicial ? "Cambia tu calificación o tu nota." : recien ? "¿Qué te pareció?" : "¿Qué te pareció este capítulo?"}
      footer={
        <>
          {inicial ? (
            <Button variant="ghost" className="mr-auto" onClick={() => onGuardar(null)}>
              Borrar
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onSaltar}>
            {inicial ? "Cerrar" : "Ahora no"}
          </Button>
          <Button variant="primary" data-autofocus={estrellas ? true : undefined} disabled={!estrellas} onClick={() => onGuardar({ estrellas, nota })}>
            <Check size={17} /> Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex justify-center">
          <Estrellas valor={estrellas} tam={36} etiqueta={`Estrellas del capítulo ${numero}`} onChange={setEstrellas} />
        </div>
        {conNota ? (
          <textarea
            ref={notaRef}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="¿Qué te gustó o qué pasó en este capítulo?"
            aria-label={`Nota del capítulo ${numero}`}
            className="focus-ring w-full resize-none rounded-[14px] bg-card p-3 text-[14px] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setConNota(true);
              setTimeout(() => notaRef.current?.focus(), 0);
            }}
            className={cn("focus-ring w-full cursor-pointer rounded-[14px] bg-card p-3 text-left text-[14px] hover:bg-elev", nota ? "line-clamp-3 italic" : "text-dim")}
          >
            {nota || "Una nota corta (opcional)…"}
          </button>
        )}
        {quitando ? (
          <div className="rounded-[16px] bg-card p-3 text-center" role="alert">
            <p className="text-[14px] font-bold">¿Desmarcar el capítulo {numero}?</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {siguientes === 1 ? `También queda sin leer el capítulo ${numero + 1}, con su reseña.` : siguientes ? `También quedan sin leer los capítulos ${numero + 1} a ${numero + siguientes}, con sus reseñas.` : "Sus páginas vuelven a quedar sin leer y se borra su reseña."}
            </p>
            <div className="mt-3 flex justify-center gap-2">
              <Button size="sm" variant="secondary" className="bg-bg" onClick={() => setQuitando(false)}>
                Cancelar
              </Button>
              <Button size="sm" variant="primary" onClick={onDesmarcar}>
                Sí, desmarcar
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setQuitando(true)} className="focus-ring mx-auto flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-[13px] text-muted hover:bg-card hover:text-fg">
            <RotateCcw size={14} aria-hidden /> Lo marqué por error · desmarcar
          </button>
        )}
      </div>
    </Modal>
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
  mejorDia: { icono: Zap, fondo: "var(--char-yellow-soft)" },
  racha: { icono: Flame, fondo: "var(--char-lime-soft)" },
  acelero: { icono: Rocket, fondo: "var(--char-yellow-soft)" },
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
              {t.tipo === "promedio" ? <Star size={compacto ? 14 : 16} strokeWidth={1.8} className="ml-1 inline fill-[#f5b301] text-[#f5b301] align-baseline" aria-label="estrellas" /> : null}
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
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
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

/* ── Catálogo: tarjeta de cada libro ── */

/** Portada a todo el ancho (catálogo), o un recuadro con el título si no tiene */
function PortadaGrande({ libro, etiqueta, leido }: { libro: Libro; etiqueta: string; leido: boolean }) {
  const [rota, setRota] = useState(false);
  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px] bg-bg">
      {libro.portada && !rota ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={libro.portada} alt={`Portada de ${libro.titulo}`} loading="lazy" onError={() => setRota(true)} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center text-muted" aria-hidden>
          <BookOpen size={28} />
          <span className="line-clamp-3 text-[13px] font-bold text-fg">{libro.titulo}</span>
        </div>
      )}
      <span className={cn("absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#0a0a0a]", leido ? "bg-[var(--char-lime)]" : "bg-white")}>{etiqueta}</span>
    </div>
  );
}

function TarjetaLibro({ libro, leido, onAbrir }: { libro: Libro; leido: boolean; onAbrir: () => void }) {
  const today = useToday();
  const p = progreso(libro, today || libro.inicio);
  const caps = capitulosDe(libro);
  const capActual = caps.find((c) => !c.completo);
  return (
    <li>
      <button type="button" onClick={onAbrir} className="focus-ring flex h-full w-full cursor-pointer flex-col gap-2 rounded-[20px] bg-card p-2.5 text-left transition-colors hover:bg-elev">
        <PortadaGrande libro={libro} leido={leido} etiqueta={leido ? "Leído" : "Leyendo"} />
        <span className="line-clamp-2 text-[14px] leading-tight font-bold">{libro.titulo}</span>
        {libro.autor ? <span className="-mt-1 truncate text-[12px] text-muted">{libro.autor}</span> : null}
        <span className="mt-auto grid gap-1.5">
          {leido ? (
            <>
              {libro.resena ? <Estrellas valor={libro.resena.estrellas} tam={12} /> : null}
              <span className="text-[12px] text-muted">{libro.fin ? `Terminado el ${formatDate(libro.fin)}` : "Terminado"}</span>
            </>
          ) : (
            <>
              <span className="block h-1.5 overflow-hidden rounded-full bg-bg" aria-hidden>
                <span className="block h-full rounded-full bg-brand" style={{ width: `${p.porcentaje}%` }} />
              </span>
              <span className="num text-[12px] text-muted">
                {p.porcentaje}%{capActual ? ` · cap. ${capActual.numero} de ${caps.length}` : caps.length ? " · capítulos listos" : ""}
              </span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}

/* ── Cifras cortas del libro ── */

function Cifras({ items }: { items: { valor: string; etiqueta: string }[] }) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2">
      {items.map((x) => (
        <div key={x.etiqueta} className="rounded-[16px] bg-bg px-2 py-2.5 text-center">
          <p className="num text-[20px] leading-none font-light">{x.valor}</p>
          <p className="mt-1 text-[11.5px] text-muted">{x.etiqueta}</p>
        </div>
      ))}
    </div>
  );
}

const promedioCaps = (l: Libro) => {
  const r = Object.values(l.resenasCap);
  return r.length ? (r.reduce((s, x) => s + x.estrellas, 0) / r.length).toFixed(1).replace(".", ",") : null;
};

/** Lista de reseñas de capítulo */
function ListaResenas({ libro }: { libro: Libro }) {
  const r = Object.entries(libro.resenasCap)
    .map(([k, v]) => ({ cap: Number(k), ...v }))
    .sort((a, b) => a.cap - b.cap);
  if (!r.length) return <p className="py-4 text-center text-[13.5px] text-muted">Todavía no calificas ningún capítulo. Al terminar uno te preguntamos qué te pareció.</p>;
  return (
    <ul className="grid gap-2">
      {r.map((x) => (
        <li key={x.cap} className="rounded-[14px] bg-bg px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-medium">Cap. {x.cap}</span>
            <Estrellas valor={x.estrellas} tam={13} />
          </div>
          {x.nota ? <p className="mt-1 text-[13px] text-muted italic">«{x.nota}»</p> : null}
        </li>
      ))}
    </ul>
  );
}

function Volver({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring flex w-fit cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3 text-[14px] text-muted hover:text-fg">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-card">
        <ArrowLeft size={18} />
      </span>
      Mis libros
    </button>
  );
}

/* ── Detalle de un libro que se está leyendo ── */

type Pestana = "capitulos" | "paginas" | "resenas";

function DetalleLibro({ libro, onVolver, onEditar, onTerminado }: { libro: Libro; onVolver: () => void; onEditar: () => void; onTerminado: (titulo: string) => void }) {
  const { db, insert, remove } = useData();
  const { toast } = useFeedback();
  const today = useToday();
  const [hasta, setHasta] = useState("");
  const [tramo, setTramo] = useState<number | null>(null);
  const [calificar, setCalificar] = useState<number | null>(null);
  const [recienTerminado, setRecienTerminado] = useState(false);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [todos, setTodos] = useState(false);
  const [fin, setFin] = useState(false);
  const [pestana, setPestana] = useState<Pestana>(libro.capitulos.length ? "capitulos" : "paginas");
  const habito = habitoDeLectura(db.habits);

  /** Guarda el cambio, pregunta por el capítulo que se completó y marca (o desmarca) el hábito «Leer» de hoy */
  const aplicar = async (nuevo: Libro) => {
    if (!today) return;
    const hoyEnTodos = () => almacenLectura.leer().leyendo.reduce((s, l) => s + (l.porDia[today] ?? 0), 0);
    const antesHoy = hoyEnTodos();
    guardarLibro(nuevo);
    // Si se desmarcó todo lo de hoy (en todos los libros), el hábito de hoy también se quita
    const log = habito ? logFor(db.habit_logs, habito.id, today) : null;
    if (habito && log && antesHoy > 0 && hoyEnTodos() === 0) {
      try {
        await remove("habit_logs", log.id);
        toast(`Hábito «${habito.name}» desmarcado por hoy.`);
      } catch {
        /* el libro ya quedó guardado */
      }
      return;
    }
    const recien = capitulosRecienCompletos(libro, nuevo).filter((n) => !nuevo.resenasCap[String(n)]);
    if (recien.length) {
      setRecienTerminado(true);
      setCalificar(recien[recien.length - 1]);
    }
    if (nuevo.leidas.length === nuevo.paginas && libro.leidas.length < libro.paginas) setFin(true);
    if (habito && antesHoy === 0 && (nuevo.porDia[today] ?? 0) > 0 && !logFor(db.habit_logs, habito.id, today)) {
      try {
        await insert("habit_logs", { habit_id: habito.id, date: today });
        toast(`Hábito «${habito.name}» marcado por hoy.`);
      } catch {
        /* el libro ya quedó guardado */
      }
    }
  };

  if (fin)
    return (
      <FinDelLibro
        libro={libro}
        onVolver={() => setFin(false)}
        onGuardar={(r) => {
          terminarLibro(libro.id, today, r);
          onTerminado(libro.titulo);
        }}
      />
    );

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
  const prom = promedioCaps(libro);
  const ritmo = p.ritmo ? (p.ritmo < 10 ? p.ritmo.toFixed(1).replace(".", ",") : String(Math.round(p.ritmo))) : "–";

  const marcarHasta = () => {
    const n = Number(hasta);
    if (!Number.isInteger(n) || n < 1) return toast("Escribe una página.", "error");
    if (n > libro.paginas) return toast(`El libro tiene ${libro.paginas} páginas.`, "error");
    void aplicar(leerHasta(libro, n, today));
    setHasta("");
    setTramo(null);
  };

  const PESTANAS: { id: Pestana; nombre: string }[] = [
    { id: "capitulos", nombre: "Capítulos" },
    { id: "paginas", nombre: "Páginas" },
    { id: "resenas", nombre: "Reseñas" },
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <Volver onClick={onVolver} />
      <Card>
        <div className="flex items-start gap-3">
          <Portada src={libro.portada} titulo={libro.titulo} ancho={72} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] leading-tight font-bold">{libro.titulo}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[libro.autor, `${libro.paginas.toLocaleString("es-CO")} páginas`].filter(Boolean).join(" · ")}</p>
            {libro.inicio ? <p className="mt-1.5 text-[12.5px] text-dim">Empezado el {formatDate(libro.inicio)}</p> : null}
          </div>
          <button type="button" aria-label="Editar libro" onClick={onEditar} className="focus-ring grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-bg hover:bg-elev">
            <Pencil size={17} />
          </button>
        </div>

        {/* Avance */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="num text-[30px] leading-none font-light">{p.porcentaje}%</p>
            <p className="num text-[13px] text-muted">
              {p.leidas.toLocaleString("es-CO")} de {libro.paginas.toLocaleString("es-CO")} · {terminado ? "¡terminado!" : `faltan ${p.faltan}`}
            </p>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-bg" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcentaje} aria-label="Avance del libro">
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${p.porcentaje}%` }} />
          </div>
        </div>
        <div className="mt-3">
          <Cifras
            items={[
              ...(caps.length ? [{ valor: `${caps.filter((c) => c.completo).length}/${caps.length}`, etiqueta: "capítulos" }] : []),
              { valor: ritmo, etiqueta: "pág./día" },
              { valor: prom ? `${prom}★` : "–", etiqueta: "promedio" },
            ]}
          />
        </div>
        <p className="mt-3 text-[13px] text-muted">
          {p.hoy ? <span className="font-medium text-fg">Hoy: {p.hoy} {p.hoy === 1 ? "página" : "páginas"}. </span> : null}
          {p.terminaria ? `A tu ritmo lo terminas el ${formatDate(p.terminaria)}.` : terminado ? "" : "Marca tu primera página para calcular tu ritmo."}
        </p>

        {/* Leí hasta la página… */}
        {!terminado ? (
          <div className="mt-3 flex items-end gap-2">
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
            setCalificar(null);
          }}
          onSaltar={() => setCalificar(null)}
          recien={recienTerminado}
          siguientes={caps.filter((c) => c.numero > calificar && c.completo).length}
          onDesmarcar={() => {
            void aplicar(desmarcarDesde(libro, calificar, today));
            setCalificar(null);
            setAbierto(null);
            toast(`Capítulo ${calificar} desmarcado.`);
          }}
        />
      ) : null}

      {/* Pestañas */}
      <div className="flex gap-1 rounded-full bg-card p-1" role="tablist" aria-label="Secciones del libro">
        {PESTANAS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={pestana === t.id}
            onClick={() => setPestana(t.id)}
            className={cn("focus-ring flex-1 cursor-pointer rounded-full py-2 text-[13.5px]", pestana === t.id ? "bg-bg font-medium shadow-none" : "text-muted hover:text-fg")}
          >
            {t.nombre}
          </button>
        ))}
      </div>

      {pestana === "capitulos" ? (
        caps.length ? (
          <Card>
            <ul className="grid gap-2">
              {visibles.map((c) => (
                <FilaCapitulo
                  key={`${c.numero}-${c.desde}`}
                  c={c}
                  actual={capActual?.numero === c.numero}
                  resena={libro.resenasCap[String(c.numero)] ?? null}
                  abierto={abierto === c.numero}
                  onAbrir={() => {
                    if (c.completo) {
                      setRecienTerminado(false);
                      setCalificar(c.numero);
                    }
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
          <button type="button" onClick={onEditar} className="focus-ring card flex cursor-pointer items-center gap-3 p-4 text-left hover:bg-elev">
            <Plus size={18} className="shrink-0" />
            <span className="text-[14px]">
              <span className="font-medium">Agregar capítulos</span> <span className="text-muted">para leer por capítulos y calificarlos.</span>
            </span>
          </button>
        )
      ) : pestana === "paginas" ? (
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
      ) : (
        <Card>
          <ListaResenas libro={libro} />
        </Card>
      )}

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
            <Button
              variant="ghost"
              onClick={() => {
                if (!window.confirm(`¿Dejar «${libro.titulo}» sin terminar? Se borra su avance.`)) return;
                dejarLibro(libro.id);
                onVolver();
              }}
            >
              Dejar este libro
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Ficha de un libro ya leído ── */

function FichaLeido({ libro, onVolver }: { libro: Libro; onVolver: () => void }) {
  const today = useToday();
  const d = destacados(libro, libro.fin ?? today);
  const caps = libro.capitulos.length;
  const [estrellas, setEstrellas] = useState(libro.resena?.estrellas ?? 0);
  const [texto, setTexto] = useState(libro.resena?.nota ?? "");
  const [editando, setEditando] = useState(false);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <Volver onClick={onVolver} />
      <Card>
        <div className="flex items-start gap-3">
          <Portada src={libro.portada} titulo={libro.titulo} ancho={72} />
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-[var(--char-lime)] px-2 py-0.5 text-[11px] font-medium text-[#0a0a0a]">Leído</span>
            <h2 className="mt-1.5 text-[19px] leading-tight font-bold">{libro.titulo}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{[libro.autor, `${libro.paginas.toLocaleString("es-CO")} páginas`].filter(Boolean).join(" · ")}</p>
            {libro.fin ? <p className="mt-1.5 text-[12.5px] text-dim">Terminado el {formatDate(libro.fin)}</p> : null}
          </div>
        </div>
        <div className="mt-4">
          <Cifras
            items={[
              ...(caps ? [{ valor: String(caps), etiqueta: "capítulos" }] : []),
              { valor: libro.paginas.toLocaleString("es-CO"), etiqueta: "páginas" },
              { valor: String(d.dias), etiqueta: d.dias === 1 ? "día" : "días" },
            ]}
          />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold">Tu reseña</h3>
          {!editando ? (
            <Button size="sm" variant="ghost" onClick={() => setEditando(true)}>
              <Pencil size={15} /> {libro.resena ? "Editar" : "Escribir"}
            </Button>
          ) : null}
        </div>
        {editando ? (
          <div className="mt-1 grid gap-2">
            <Estrellas valor={estrellas} onChange={setEstrellas} tam={24} etiqueta="Estrellas del libro" />
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="¿Qué te pareció el libro? ¿Lo recomendarías?"
              aria-label="Reseña del libro"
              className="focus-ring w-full resize-none rounded-[14px] bg-bg p-3 text-[14px] outline-none"
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  resenarLeido(libro.id, estrellas ? { estrellas, nota: texto } : null);
                  setEditando(false);
                }}
              >
                Guardar
              </Button>
            </div>
          </div>
        ) : libro.resena ? (
          <div className="mt-2">
            <Estrellas valor={libro.resena.estrellas} tam={20} />
            {libro.resena.nota ? <p className="mt-2 rounded-[14px] bg-bg p-3 text-[14px] italic">«{libro.resena.nota}»</p> : null}
          </div>
        ) : (
          <p className="mt-1 text-[13.5px] text-muted">Sin reseña todavía.</p>
        )}
      </Card>

      <Card>
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Sparkles size={18} aria-hidden /> Lo más destacado de tu lectura
        </h3>
        <div className="mt-3">
          <TarjetasDestacadas tarjetas={d.tarjetas} />
        </div>
      </Card>

      <Card>
        <h3 className="mb-3 text-[15px] font-bold">Reseñas de capítulos</h3>
        <ListaResenas libro={libro} />
      </Card>
    </div>
  );
}

/* ── Panel: catálogo «Mis libros» ── */

type Filtro = "todos" | "leyendo" | "leidos";

export function LecturaPanel() {
  const datos = almacenLectura.useValor();
  const brote = useAsistentes().estado.ajustes.brote;
  const [form, setForm] = useState<{ libro: Libro | null } | null>(null);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [celebrar, setCelebrar] = useState<string | null>(null);
  // Al abrir un libro o volver al catálogo, la vista empieza arriba
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
  }, [abiertoId]);

  const abiertoLeyendo = abiertoId ? datos.leyendo.find((l) => l.id === abiertoId) : undefined;
  const abiertoLeido = abiertoId && !abiertoLeyendo ? datos.leidos.find((l) => l.id === abiertoId) : undefined;
  const formulario = form ? <FormLibro libro={form.libro} onClose={() => setForm(null)} /> : null;

  if (abiertoLeyendo)
    return (
      <>
        <DetalleLibro
          key={abiertoLeyendo.id}
          libro={abiertoLeyendo}
          onVolver={() => setAbiertoId(null)}
          onEditar={() => setForm({ libro: abiertoLeyendo })}
          onTerminado={(t) => {
            setCelebrar(t);
            setAbiertoId(null);
          }}
        />
        {formulario}
      </>
    );
  if (abiertoLeido) return <FichaLeido key={abiertoLeido.id} libro={abiertoLeido} onVolver={() => setAbiertoId(null)} />;

  const total = datos.leyendo.length + datos.leidos.length;
  const nuevo = () => setForm({ libro: null });
  const celebracion = celebrar ? (
    <div role="status" className="card flex items-center gap-4 bg-brand/25 p-4">
      {brote.activo ? <Asistente id="brote" size={80} pose="celebrando" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
      <p className="min-w-0 flex-1 text-[14.5px] leading-snug">
        <span className="font-bold">¡Terminaste «{celebrar}»!</span> Ya está en tus libros leídos. ¿Cuál sigue?
      </p>
    </div>
  ) : null;

  if (!total)
    return (
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
        {celebracion}
        <Card>
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            {brote.activo ? <Asistente id="brote" size={120} pose="feliz" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : <BookOpen size={40} className="text-muted" />}
            <h2 className="text-[20px] font-bold">¿Qué estás leyendo?</h2>
            <p className="max-w-[440px] text-[14px] text-muted">Busca el libro y te traemos su portada y páginas. Lo lees por capítulos, los calificas y al final ves lo más destacado.</p>
            <Button variant="primary" onClick={nuevo}>
              <Plus size={18} /> Agregar libro
            </Button>
          </div>
        </Card>
        {formulario}
      </div>
    );

  const lista =
    filtro === "leyendo"
      ? datos.leyendo.map((l) => ({ l, leido: false }))
      : filtro === "leidos"
        ? datos.leidos.map((l) => ({ l, leido: true }))
        : [...datos.leyendo.map((l) => ({ l, leido: false })), ...datos.leidos.map((l) => ({ l, leido: true }))];
  const FILTROS: { id: Filtro; nombre: string; n: number }[] = [
    { id: "todos", nombre: "Todos", n: total },
    { id: "leyendo", nombre: "Leyendo", n: datos.leyendo.length },
    { id: "leidos", nombre: "Leídos", n: datos.leidos.length },
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      {celebracion}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[20px] font-bold">Mis libros</h2>
          <p className="text-[13px] text-muted">
            {[datos.leyendo.length ? `${datos.leyendo.length} leyendo` : null, datos.leidos.length ? `${datos.leidos.length} ${datos.leidos.length === 1 ? "leído" : "leídos"}` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button variant="primary" onClick={nuevo}>
          <Plus size={18} /> Agregar
        </Button>
      </div>

      {datos.leyendo.length && datos.leidos.length ? (
        <div className="flex gap-1.5" role="group" aria-label="Filtrar libros">
          {FILTROS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={filtro === x.id}
              onClick={() => setFiltro(x.id)}
              className={cn("focus-ring h-9 cursor-pointer rounded-full px-3.5 text-[13px]", filtro === x.id ? "bg-fg text-on-fg" : "bg-card hover:bg-elev")}
            >
              {x.nombre} <span className="num opacity-60">{x.n}</span>
            </button>
          ))}
        </div>
      ) : null}

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {lista.map(({ l, leido }) => (
          <TarjetaLibro key={l.id + (leido ? "-leido" : "")} libro={l} leido={leido} onAbrir={() => setAbiertoId(l.id)} />
        ))}
        {filtro !== "leidos" ? (
          <li>
            <button
              type="button"
              onClick={nuevo}
              className="focus-ring flex h-full min-h-[240px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-line-strong text-[14px] font-medium text-muted hover:bg-card"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-fg text-on-fg">
                <Plus size={22} />
              </span>
              Agregar libro
            </button>
          </li>
        ) : null}
      </ul>
      {formulario}
    </div>
  );
}
