"use client";

/**
 * Una nota pendiente: tarjeta plana de un color, arriba pin · etiqueta · círculo de hecho · menú ⋮,
 * el texto (se edita tocándolo), la mini lista opcional (Enter agrega un ítem) y la antigüedad.
 */
import "@/components/asistentes/asistentes.css";
import "./pendientes.css";
import { useEffect, useId, useRef, useState } from "react";
import { Archive, CalendarDays, Check, EllipsisVertical, FolderKanban, Gift, Palette, Pin, PinOff, Tag, Trash2 } from "lucide-react";
import { MenuItem } from "@/components/ui/Popover";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Field";
import { useData } from "@/lib/store/DataProvider";
import {
  agregarItem,
  almacenPendientes,
  alternarItem,
  antiguedad,
  editar,
  editarItem,
  etiquetas,
  fijar,
  type Pendiente,
} from "@/lib/pendientes/pendientes";
import { SelectorColor } from "./NuevaNota";
import { usePendientes } from "./usePendientes";
import { cn } from "@/utils/cn";

const ahora = () => new Date().toISOString();

/** Círculo para marcar hecho (la nota o un ítem) */
function Circulo({ hecho, onClick, label, chico }: { hecho: boolean; onClick: () => void; label: string; chico?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={hecho}
      aria-label={label}
      onClick={onClick}
      className={cn("focus-ring grid shrink-0 cursor-pointer place-items-center rounded-full", chico ? "h-5 w-5" : "h-7 w-7")}
    >
      <span
        className={cn("grid place-items-center rounded-full border-[1.5px]", chico ? "h-[18px] w-[18px]" : "h-[22px] w-[22px]")}
        style={{ borderColor: "var(--nota-anillo)", background: hecho ? "var(--nota-anillo)" : "transparent", color: "var(--nota-bg)" }}
      >
        {hecho ? <Check size={chico ? 11 : 14} strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

/** Texto que se vuelve editable al tocarlo (Enter guarda, Escape cancela) */
function TextoEditable({
  valor,
  onGuardar,
  className,
  tachado,
  etiquetaAria,
  alEnter,
  enfocar,
}: {
  valor: string;
  onGuardar: (v: string) => void;
  className?: string;
  tachado?: boolean;
  etiquetaAria: string;
  alEnter?: () => void;
  enfocar?: boolean;
}) {
  const [editando, setEditando] = useState(!!enfocar);
  const [borrador, setBorrador] = useState(valor);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!editando) return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editando]);
  const ajustar = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(ajustar, [editando, borrador]);

  if (!editando)
    return (
      <button
        type="button"
        onClick={() => {
          setBorrador(valor);
          setEditando(true);
        }}
        aria-label={`Editar: ${valor}`}
        className={cn("focus-ring -mx-1 block w-[calc(100%+0.5rem)] cursor-text rounded-[8px] px-1 text-left", tachado && "line-through", className)}
      >
        {valor}
      </button>
    );
  const terminar = (guardar: boolean) => {
    setEditando(false);
    if (guardar && borrador.trim() !== valor) onGuardar(borrador.trim());
  };
  return (
    <textarea
      ref={ref}
      value={borrador}
      rows={1}
      aria-label={etiquetaAria}
      onChange={(e) => setBorrador(e.target.value.replace(/\n/g, ""))}
      onBlur={() => terminar(true)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setBorrador(valor);
          setEditando(false);
        } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          terminar(true);
          alEnter?.();
        }
      }}
      className={cn("-mx-1 block w-[calc(100%+0.5rem)] resize-none overflow-hidden rounded-[8px] bg-transparent px-1 outline-none ring-2 ring-[color:var(--nota-anillo)]", className)}
    />
  );
}

type Dialogo = "menu" | "fecha" | "proyecto" | "etiqueta" | "color" | null;

export function NotaCard({ nota, hoy }: { nota: Pendiente; hoy: string }) {
  const { db } = useData();
  const { tachar, archivarNota, eliminarNota, mover } = usePendientes();
  const sugeridas = etiquetas(almacenPendientes.useValor().notas);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [fecha, setFecha] = useState(hoy);
  const [proyecto, setProyecto] = useState("");
  const [etiqueta, setEtiqueta] = useState(nota.etiqueta ?? "");
  const [nuevoItem, setNuevoItem] = useState<string | null>(null);
  const [lado, setLado] = useState<"top" | "bottom">("bottom");
  const listaId = useId();
  const proyectos = db.projects.filter((p) => p.status !== "completado");
  const cambiar = (fn: Parameters<typeof almacenPendientes.cambiar>[0]) => almacenPendientes.cambiar(fn);
  const cerrarDialogo = () => setDialogo(null);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    // El propio botón ⋮ no cuenta como «afuera» (si no, cerraría y volvería a abrir)
    const fuera = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && !botonRef.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);
  const opciones = (close: () => void) => {
    const y = (fn: () => void) => () => {
      close();
      fn();
    };
    return (
      <div role="menu" aria-label="Opciones de la nota">
        <MenuItem icon={<CalendarDays size={18} />} onClick={y(() => setDialogo("fecha"))}>
          Ponerle fecha
        </MenuItem>
        <MenuItem icon={<FolderKanban size={18} />} onClick={y(() => setDialogo("proyecto"))}>
          Pasar a un proyecto
        </MenuItem>
        <MenuItem icon={<Gift size={18} />} onClick={y(() => void mover(nota, { a: "wishlist" }))}>
          Mandar a la wishlist
        </MenuItem>
        <MenuItem icon={<Palette size={18} />} onClick={y(() => setDialogo("color"))}>
          Cambiar color
        </MenuItem>
        <MenuItem
          icon={<Tag size={18} />}
          onClick={y(() => {
            setEtiqueta(nota.etiqueta ?? "");
            setDialogo("etiqueta");
          })}
        >
          Editar etiqueta
        </MenuItem>
        <MenuItem icon={nota.fijado ? <PinOff size={18} /> : <Pin size={18} />} onClick={y(() => cambiar((d) => fijar(d, nota.id, ahora())))}>
          {nota.fijado ? "Desfijar" : "Fijar"}
        </MenuItem>
        <MenuItem icon={<Archive size={18} />} onClick={y(() => archivarNota(nota))}>
          Archivar
        </MenuItem>
        <MenuItem icon={<Trash2 size={18} />} danger onClick={y(() => void eliminarNota(nota))}>
          Eliminar
        </MenuItem>
      </div>
    );
  };

  return (
    <article
      className={cn("nota relative flex min-w-0 flex-col gap-2 rounded-[18px] p-3.5 transition-opacity", nota.hecho && "opacity-50")}
      data-color={nota.color}
      aria-label={`${nota.hecho ? "Hecha: " : ""}${nota.texto}`}
    >
      <div className="flex items-center gap-1.5">
        {nota.fijado ? <Pin size={14} className="shrink-0 fill-current" aria-label="Fijada" role="img" /> : null}
        {nota.etiqueta ? (
          <span className="min-w-0 truncate text-[12px] font-medium" style={{ color: "var(--nota-sub)" }}>
            {nota.etiqueta}
          </span>
        ) : null}
        <span className="flex-1" />
        <Circulo hecho={nota.hecho} onClick={() => tachar(nota)} label={`${nota.hecho ? "Marcar como pendiente" : "Marcar como hecha"}: ${nota.texto}`} />
        <button
          ref={botonRef}
          type="button"
          onClick={(e) => {
            // Celular: el menú sale como hoja abajo (no se sale de la pantalla). Escritorio: desplegable.
            if (window.innerWidth < 768) return setDialogo("menu");
            setLado(e.currentTarget.getBoundingClientRect().top > window.innerHeight * 0.5 ? "top" : "bottom");
            setMenu((m) => !m);
          }}
          aria-haspopup="menu"
          aria-expanded={menu || dialogo === "menu"}
          aria-label={`Opciones de la nota: ${nota.texto}`}
          className="focus-ring -mr-1.5 grid h-8 w-7 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5"
        >
          <EllipsisVertical size={18} />
        </button>
      </div>

      <TextoEditable
        valor={nota.texto}
        tachado={nota.hecho}
        etiquetaAria="Texto de la nota"
        className="text-[15.5px] font-semibold leading-snug"
        onGuardar={(v) => (v ? cambiar((d) => editar(d, nota.id, { texto: v }, ahora())) : undefined)}
      />

      {nota.checklist?.length ? (
        <ul className="flex flex-col gap-1" aria-label={`Lista de ${nota.texto}`}>
          {nota.checklist.map((i) => (
            <li key={i.id} className="flex items-start gap-2">
              <Circulo chico hecho={i.hecho} onClick={() => cambiar((d) => alternarItem(d, nota.id, i.id, ahora()))} label={`${i.hecho ? "Desmarcar" : "Marcar"}: ${i.texto}`} />
              <div className="min-w-0 flex-1 pt-px">
                <TextoEditable
                  key={i.id === nuevoItem ? `${i.id}-nuevo` : i.id}
                  enfocar={i.id === nuevoItem}
                  valor={i.texto}
                  tachado={i.hecho}
                  etiquetaAria="Ítem de la lista"
                  className={cn("text-[13.5px] leading-snug", i.hecho && "opacity-70")}
                  onGuardar={(v) => cambiar((d) => editarItem(d, nota.id, i.id, v, ahora()))}
                  alEnter={() => {
                    let nuevo = "";
                    cambiar((d) => {
                      const r = agregarItem(d, nota.id, " ", ahora(), i.id);
                      nuevo = r.itemId;
                      return r.datos;
                    });
                    setNuevoItem(nuevo);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="mt-auto pt-0.5 text-[11.5px]" style={{ color: "var(--nota-sub)" }}>
        {nota.hecho ? "Hecha hoy" : antiguedad(nota.creadoEn, hoy)}
      </p>

      {menu ? (
        <div
          ref={menuRef}
          className={cn(
            "absolute right-2 z-[60] w-[230px] rounded-[24px] border border-line bg-bg p-2 text-fg animate-in",
            lado === "top" ? "bottom-[calc(100%-2.5rem)]" : "top-11",
          )}
        >
          {opciones(() => setMenu(false))}
        </div>
      ) : null}

      {/* Celular: el menú como hoja */}
      <Modal open={dialogo === "menu"} onClose={cerrarDialogo} title={nota.texto} size="sm">
        {opciones(() => setDialogo(null))}
      </Modal>

      {/* Diálogos del menú */}
      <Modal
        open={dialogo === "fecha"}
        onClose={cerrarDialogo}
        title="Ponerle fecha"
        description={`«${nota.texto}» pasa al calendario y la nota se archiva.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={cerrarDialogo}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                cerrarDialogo();
                void mover(nota, { a: "calendario", fecha });
              }}
            >
              Agendar
            </Button>
          </>
        }
      >
        <label className="block">
          <span className="mb-2 block text-[13px] text-muted">Fecha</span>
          <DatePicker clearable={false} value={fecha} onChange={(e) => setFecha(e.target.value || hoy)} aria-label="Fecha" />
        </label>
      </Modal>

      <Modal
        open={dialogo === "proyecto"}
        onClose={cerrarDialogo}
        title="Pasar a un proyecto"
        description={nota.checklist?.length ? "Queda como tarea, con la mini lista como subtareas." : "Queda como tarea del proyecto."}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={cerrarDialogo}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!proyecto}
              onClick={() => {
                cerrarDialogo();
                void mover(nota, { a: "proyecto", proyectoId: proyecto });
              }}
            >
              Pasar
            </Button>
          </>
        }
      >
        {proyectos.length ? (
          <label className="block">
            <span className="mb-2 block text-[13px] text-muted">Proyecto</span>
            <Select value={proyecto} onChange={(e) => setProyecto(e.target.value)} aria-label="Proyecto">
              <option value="">Selecciona…</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </label>
        ) : (
          <p className="text-[14px] text-muted">Aún no tienes proyectos activos. Crea uno en Proyectos y vuelve.</p>
        )}
      </Modal>

      <Modal open={dialogo === "color"} onClose={cerrarDialogo} title="Cambiar color" size="sm">
        <SelectorColor
          valor={nota.color}
          onCambio={(c) => {
            cambiar((d) => editar(d, nota.id, { color: c }, ahora()));
            cerrarDialogo();
          }}
        />
      </Modal>

      <Modal
        open={dialogo === "etiqueta"}
        onClose={cerrarDialogo}
        title="Editar etiqueta"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={cerrarDialogo}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              type="submit"
              form={`${listaId}-f`}
            >
              Guardar
            </Button>
          </>
        }
      >
        <form
          id={`${listaId}-f`}
          onSubmit={(e) => {
            e.preventDefault();
            cambiar((d) => editar(d, nota.id, { etiqueta: etiqueta.trim() }, ahora()));
            cerrarDialogo();
          }}
        >
          <label className="block">
            <span className="mb-2 block text-[13px] text-muted">Etiqueta (vacía para quitarla)</span>
            <input
              value={etiqueta}
              list={`${listaId}-e`}
              maxLength={24}
              autoFocus
              onChange={(e) => setEtiqueta(e.target.value)}
              placeholder="Casa, Compras, Moto…"
              className="focus-ring h-11 w-full rounded-full border border-line-strong bg-bg px-4 text-[14px]"
            />
          </label>
          <datalist id={`${listaId}-e`}>
            {sugeridas.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {sugeridas.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {sugeridas.map((s) => (
                <button key={s} type="button" onClick={() => setEtiqueta(s)} className="focus-ring h-8 cursor-pointer rounded-full bg-card px-3 text-[13px] hover:bg-elev">
                  {s}
                </button>
              ))}
            </div>
          ) : null}
        </form>
      </Modal>
    </article>
  );
}
