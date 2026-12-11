"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Personaje } from "@/components/personajes/Personaje";
import { POSE_DE_EXPRESION, type PoseNueva } from "@/lib/asistentes/poseNueva";
import { useSearchParams } from "next/navigation";
import { ArrowUp, ChevronDown, FileText, ListTodo, Plus, RotateCcw, Sun, Moon, Calendar } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Input, Select } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/misc";
import { Switch } from "@/components/ui/Switch";
import { MenuItem, Popover } from "@/components/ui/Popover";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { useAsistentes, type AjustesAsistente } from "@/lib/asistentes/estado";
import { AVISOS, FICHAS, TONOS, type Avisos, type Tono } from "@/lib/asistentes/definiciones";
import { motorLocal, type Mensaje } from "@/lib/asistentes/motor";
import {
  ASISTENTE_IDS,
  EXPRESION_LABEL,
  type Angulo,
  type AsistenteId,
  type Momento,
  type Expresion,
} from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";
import { Ban, Lock } from "lucide-react";
import { useGamificacion } from "./Gamificacion";
import { vinculoRequerido } from "@/lib/asistentes/progreso";
import { CATALOGO_CLOSET, condicionPieza, enCloset, piezaDe, useCloset } from "@/lib/asistentes/closet";
import { accesorioArte } from "@/lib/asistentes/catalogo";
import { ACCESORIO_LABEL, type Accesorio } from "@/lib/asistentes/tipos";


/** Vista previa del escenario (no se guarda): momento y ángulo elegidos en "Pose y ánimo" */
type VistaPrevia = { momento: Momento | null; angulo: Angulo | "auto" };

/** Ánimos que se ven distintos con los dibujos nuevos (los demás comparten pose) */
const ANIMOS: Expresion[] = ["feliz", "celebrando", "preocupado", "dormido"];
/** Poses del escenario: cada una con un momento que la muestra */
const POSES_ESCENARIO: { pose: PoseNueva; momento: Momento }[] = [
  { pose: "feliz", momento: "base" },
  { pose: "saludando", momento: "saludo" },
  { pose: "pensando", momento: "pensativo" },
  { pose: "trabajando", momento: "trabajando" },
  { pose: "celebrando", momento: "celebrando" },
  { pose: "preocupado", momento: "preocupado" },
  { pose: "dormido", momento: "dormido" },
];


const TAMANOS = [48, 96, 160, 320] as const;

/**
 * Editor "Tus asistentes": lista · escenario con barra de prueba · propiedades.
 * Autoguardado en cada cambio (clave lifeos:asistentes).
 */
export function EditorAsistentes() {
  const { estado, actualizar, hacerPrincipal, restablecer } = useAsistentes({ crudo: true });
  const { toast, confirm } = useFeedback();
  const params = useSearchParams();
  const asisParam = params.get("asis");
  const [sel, setSel] = useState<AsistenteId>(estado.principal);
  // ?asis=<id> (p. ej. desde "Probarlo" en una celebración) selecciona ese asistente
  useEffect(() => {
    if (asisParam && (ASISTENTE_IDS as readonly string[]).includes(asisParam)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSel(asisParam as AsistenteId);
    }
  }, [asisParam]);
  const [salto, setSalto] = useState(0);
  const [vista, setVista] = useState<VistaPrevia>({ momento: null, angulo: "auto" });
  // Al cambiar de asistente se vuelve a su pose guardada
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVista({ momento: null, angulo: "auto" });
  }, [sel]);
  const ultimoToast = useRef(0);
  const a = estado.ajustes[sel];

  const avisarGuardado = () => {
    const now = Date.now();
    if (now - ultimoToast.current > 2500) toast("Guardado");
    ultimoToast.current = now;
  };
  const cambiar = (patch: Partial<AjustesAsistente>) => {
    if (actualizar(sel, patch)) avisarGuardado();
  };
  const elegir = (id: AsistenteId) => {
    setSel(id);
    setSalto((n) => n + 1);
  };
  const onRestablecer = async () => {
    const ok = await confirm({
      title: `¿Restablecer a ${a.nombre}?`,
      description: "Vuelve a su nombre, colores, expresión, accesorio, tono y avisos por defecto.",
      confirmLabel: "Restablecer",
    });
    if (!ok) return;
    restablecer(sel);
    toast("Restablecido");
  };

  return (
    <section id="asistentes" aria-labelledby="asistentes-titulo" className="min-w-0">
      <h2 id="asistentes-titulo" className="sr-only">
        Tus asistentes
      </h2>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_300px] xl:h-[calc(100dvh-19rem)] xl:min-h-[560px] xl:grid-cols-[260px_minmax(0,1fr)_300px] [&>*]:min-w-0 xl:[&>*]:min-h-0">
        {/* Lista: columna en escritorio, carrusel en tablet y móvil */}
        <Lista estado={estado} sel={sel} onSel={elegir} onActivo={(id, v) => {
          if (!actualizar(id, { activo: v })) toast("El asistente principal no se puede desactivar. Elige otro principal primero.", "error");
          else avisarGuardado();
        }} />

        <Escenario id={sel} a={a} salto={salto} vista={vista} onRestablecer={onRestablecer} onTono={(t) => cambiar({ tono: t })} />

        <Propiedades
          id={sel}
          a={a}
          principal={estado.principal === sel}
          onCambio={cambiar}
          onPrincipal={() => {
            hacerPrincipal(sel);
            avisarGuardado();
          }}
          vista={vista}
          onVista={setVista}
        />
      </div>
    </section>
  );
}

/* ═════════ Lista de asistentes ═════════ */
function Lista({
  estado,
  sel,
  onSel,
  onActivo,
}: {
  estado: ReturnType<typeof useAsistentes>["estado"];
  sel: AsistenteId;
  onSel: (id: AsistenteId) => void;
  onActivo: (id: AsistenteId, v: boolean) => void;
}) {
  return (
    <div className="card p-2 md:col-span-2 xl:col-span-1 xl:overflow-y-auto">
      {/* Celular: cuadrícula de 3 (los 6 a la vista, sin cortes); escritorio grande: lista vertical */}
      {/* Lista simple: cada asistente es un botón (elegir) y, al lado, su interruptor (no anidados) */}
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 xl:flex xl:flex-col" aria-label="Asistentes">
        {ASISTENTE_IDS.map((id) => {
          const a = estado.ajustes[id];
          const activo = id === sel;
          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 items-center rounded-[18px] transition-colors xl:pr-2",
                activo ? "bg-bg" : "hover:bg-bg/60",
                !a.activo && "opacity-60",
              )}
            >
              <button
                type="button"
                aria-pressed={activo}
                aria-label={`Editar a ${a.nombre}`}
                onClick={() => onSel(id)}
                className="focus-ring flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 rounded-[18px] p-2 text-left xl:flex-row xl:gap-3"
              >
                <Asistente id={id} size={40} colores={a.colores} accesorio={a.accesorio} mostrarProp={a.mostrarProp} animado={false} decorativo presencia />
                <div className="hidden min-w-0 flex-1 xl:block">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[14px] font-medium">{a.nombre}</span>
                    {estado.principal === id ? <span className="rounded-full bg-brand px-2 py-0.5 text-[10.5px] font-medium text-[#0a0a0a]">Principal</span> : null}
                  </div>
                  <span className="block truncate text-[12.5px] text-muted">{FICHAS[id].modulo}</span>
                </div>
                <span className="max-w-full truncate text-[12.5px] font-medium xl:hidden">{a.nombre}</span>
              </button>
              <Switch
                className="hidden xl:inline-flex"
                checked={a.activo}
                onChange={(v) => onActivo(id, v)}
                label={`${a.activo ? "Desactivar" : "Activar"} a ${a.nombre}`}
                disabled={estado.principal === id}
                title={estado.principal === id ? "El principal no se puede desactivar" : undefined}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ═════════ Escenario de vista previa + barra de prueba ═════════ */
function Escenario({
  id,
  a,
  salto,
  vista,
  onRestablecer,
  onTono,
}: {
  id: AsistenteId;
  a: AjustesAsistente;
  salto: number;
  vista: VistaPrevia;
  onRestablecer: () => void;
  onTono: (t: Tono) => void;
}) {
  const { db } = useData();
  const today = useToday();
  const [oscuro, setOscuro] = useState(false);
  const [tamano, setTamano] = useState<(typeof TAMANOS)[number]>(320);
  const [pregunta, setPregunta] = useState("");
  const [respuesta, setRespuesta] = useState<{ q: string; r: Mensaje } | null>(null);

  // Al cambiar de asistente o de tono se limpia la conversación
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRespuesta(null);
  }, [id, a.tono, a.costeno]);

  const ctx = useMemo(() => ({ db, today, tono: a.tono, costeno: a.costeno === true }), [db, today, a.tono, a.costeno]);
  const mensaje = respuesta?.r ?? motorLocal.mensaje(id, ctx);
  // La expresión elegida manda; si es neutral, el mensaje propone la suya
  const expresion = a.expresion !== "idle" ? a.expresion : mensaje.expresion;
  // Con un momento o un ángulo en vista previa, el escenario muestra el sistema nuevo
  const momento = vista.momento ?? (vista.angulo !== "auto" ? "base" : undefined);
  // Sin pose elegida en la vista previa, se ve con el accesorio del clóset que tiene puesto
  const arteAcc = vista.momento ? null : accesorioArte(a.accesorio);
  const estadoAcc = arteAcc ? (`closet:${arteAcc}` as const) : undefined;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const q = pregunta.trim();
    if (!q) return;
    setRespuesta({ q, r: motorLocal.responder(id, q, ctx) });
    setPregunta("");
  };

  return (
    <div className="card flex min-h-[420px] flex-col p-3 md:min-h-[560px] xl:h-full xl:min-h-0">
      {/* Barra de vista flotante */}
      <div className="mx-auto flex flex-wrap items-center justify-center gap-1 rounded-full bg-bg p-1">
        <button
          type="button"
          onClick={() => setOscuro((o) => !o)}
          aria-pressed={oscuro}
          aria-label={oscuro ? "Ver sobre fondo claro" : "Ver sobre fondo oscuro"}
          className="focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full hover:bg-card"
        >
          {oscuro ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div className="flex rounded-full" role="radiogroup" aria-label="Tamaño de vista previa">
          {TAMANOS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tamano === t}
              onClick={() => setTamano(t)}
              className={cn("focus-ring h-9 cursor-pointer rounded-full px-3 text-[12.5px] font-medium", tamano === t ? "bg-fg text-on-fg" : "hover:bg-card")}
            >
              {t}
            </button>
          ))}
        </div>
        <button type="button" onClick={onRestablecer} className="focus-ring flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium hover:bg-card">
          <RotateCcw size={15} /> Restablecer
        </button>
      </div>

      {/* Escenario */}
      <div className={cn("relative mt-3 flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-[20px] px-4 py-6 transition-colors", oscuro ? "bg-neutral-900" : "bg-bg")}>
        <div aria-live="polite" className="max-w-[340px] rounded-[20px] bg-bg-2 px-4 py-3 text-center text-[14.5px] leading-snug text-fg shadow-[0_0_0_1px_var(--color-line)]">
          {respuesta ? <span className="mb-1 block text-[12px] text-muted">Tú: {respuesta.q}</span> : null}
          {a.avisos === "nunca" && !respuesta ? <span className="text-muted">Avisos apagados: {a.nombre} no mostrará burbujas en la app.</span> : mensaje.texto}
        </div>
        <div className="max-md:hidden">
          <Asistente id={id} size={tamano} colores={a.colores} expresion={expresion} momento={momento} angulo={vista.angulo} entrada={momento ? "pop" : undefined} accesorio={a.accesorio} mostrarProp={a.mostrarProp} nombre={a.nombre} estado={estadoAcc} interactivo presencia celebrar={salto} />
        </div>
        <div className="md:hidden">
          <Asistente id={id} size={Math.min(tamano, 200)} colores={a.colores} expresion={expresion} momento={momento} angulo={vista.angulo} entrada={momento ? "pop" : undefined} accesorio={a.accesorio} mostrarProp={a.mostrarProp} nombre={a.nombre} estado={estadoAcc} interactivo presencia celebrar={salto} />
        </div>
      </div>

      {/* Barra de prueba (en móvil queda pegada sobre la navegación inferior) */}
      <form onSubmit={enviar} className="sticky bottom-24 z-10 mt-3 rounded-[22px] bg-bg p-2 md:static">
        <label htmlFor="asis-pregunta" className="sr-only">
          Pregúntale algo a {a.nombre}
        </label>
        <input
          id="asis-pregunta"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          placeholder={`Pregúntale algo a ${a.nombre}…`}
          className="h-10 w-full rounded-[10px] bg-transparent px-2 text-[14.5px] text-fg outline-none placeholder:text-dim focus-visible:ring-2 focus-visible:ring-fg"
          autoComplete="off"
        />
        <div className="mt-1 flex items-center gap-1.5">
          <Popover
            align="start"
            side="top"
            className="w-[250px]"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-label="Adjuntar"
                aria-expanded={open}
                onClick={toggle}
                className="focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-card hover:bg-elev"
              >
                <Plus size={18} />
              </button>
            )}
          >
            {() => (
              <>
                {[
                  { icon: <FileText size={17} />, label: "Adjuntar movimiento" },
                  { icon: <ListTodo size={17} />, label: "Adjuntar tarea" },
                  { icon: <Calendar size={17} />, label: "Adjuntar evento" },
                ].map((x) => (
                  <div key={x.label} aria-disabled className="flex h-11 items-center gap-3 rounded-[14px] px-3 text-[14.5px] text-muted">
                    {x.icon}
                    <span className="flex-1">{x.label}</span>
                    <span className="rounded-full bg-card px-2 py-0.5 text-[11px]">Pronto</span>
                  </div>
                ))}
              </>
            )}
          </Popover>
          <TonoPill tono={a.tono} onChange={onTono} />
          <button type="submit" aria-label="Enviar" disabled={!pregunta.trim()} className="focus-ring ml-auto grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-fg text-on-fg disabled:opacity-40">
            <ArrowUp size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}

function TonoPill({ tono, onChange }: { tono: Tono; onChange: (t: Tono) => void }) {
  const actual = TONOS.find((t) => t.value === tono)!;
  return (
    <Popover
      align="start"
      side="top"
      className="w-[230px]"
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-label={`Tono: ${actual.label}`}
          aria-expanded={open}
          onClick={toggle}
          className="focus-ring flex h-9 cursor-pointer items-center gap-1 rounded-full bg-card px-3 text-[13px] font-medium hover:bg-elev"
        >
          {actual.label} <ChevronDown size={15} />
        </button>
      )}
    >
      {(close) =>
        TONOS.map((t) => (
          <MenuItem
            key={t.value}
            hint={t.value === tono ? "Actual" : undefined}
            onClick={() => {
              onChange(t.value);
              close();
            }}
          >
            {t.label}
          </MenuItem>
        ))
      }
    </Popover>
  );
}

/* ═════════ Propiedades ═════════ */
function Bloque({ titulo, children, defaultOpen = true }: { titulo: string; children: React.ReactNode; defaultOpen?: boolean }) {
  // En móvil se comporta como acordeón; en tablet y escritorio queda abierto
  return (
    <details open={defaultOpen} className="group border-b border-line px-4 py-4 last:border-b-0 md:[&>summary]:pointer-events-none">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-bold">
        {titulo}
        <Plus size={16} className="text-muted transition-transform group-open:rotate-45 md:hidden" aria-hidden />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function Propiedades({
  id,
  a,
  principal,
  onCambio,
  onPrincipal,
  vista,
  onVista,
}: {
  id: AsistenteId;
  a: AjustesAsistente;
  principal: boolean;
  onCambio: (p: Partial<AjustesAsistente>) => void;
  onPrincipal: () => void;
  vista: VistaPrevia;
  onVista: (v: VistaPrevia) => void;
}) {
  const ficha = FICHAS[id];
  const g = useGamificacion();
  const vinculo = g.vinculos[id].nivel;
  const [nombre, setNombre] = useState(a.nombre);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNombre(a.nombre);
  }, [id, a.nombre]);

  return (
    <div className="card self-start p-0 xl:h-full xl:self-stretch xl:overflow-y-auto">
      <Bloque titulo="Nombre">
        <Input
          value={nombre}
          placeholder={ficha.nombre}
          aria-label="Nombre del asistente"
          maxLength={20}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={() => {
            const n = nombre.trim() || ficha.nombre;
            setNombre(n);
            if (n !== a.nombre) onCambio({ nombre: n });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
        <p className="mt-2 text-[12.5px] text-muted">
          {ficha.animal} · {ficha.modulo}
        </p>
      </Bloque>

      <Bloque titulo="Ánimo de siempre">
        <div className="grid max-w-[300px] grid-cols-4 gap-1.5" role="radiogroup" aria-label="Ánimo de siempre">
          {ANIMOS.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={POSE_DE_EXPRESION[a.expresion] === POSE_DE_EXPRESION[e]}
              aria-label={EXPRESION_LABEL[e]}
              title={EXPRESION_LABEL[e]}
              onClick={() => onCambio({ expresion: e })}
              className={cn("focus-ring grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-[14px] bg-bg", POSE_DE_EXPRESION[a.expresion] === POSE_DE_EXPRESION[e] && "ring-2 ring-fg")}
            >
              <Personaje nombre={id} pose={POSE_DE_EXPRESION[e]} tamano={60} animado={false} decorativo />
            </button>
          ))}
        </div>
      </Bloque>

      <Bloque titulo="Poses">
        <p className="mb-1.5 text-[12.5px] text-muted">Vista previa en el escenario</p>
        <div className="grid max-w-[300px] grid-cols-4 gap-1.5" role="group" aria-label="Poses">
          {POSES_ESCENARIO.map(({ pose, momento: m }) => {
            const req = g.activo && vinculo < vinculoRequerido("pose", pose) ? vinculoRequerido("pose", pose) : 0;
            const etiqueta = pose[0].toUpperCase() + pose.slice(1);
            return (
              <button
                key={pose}
                type="button"
                aria-pressed={vista.momento === m}
                aria-disabled={req ? true : undefined}
                aria-label={req ? `${etiqueta}, bloqueada: vínculo ${req} con ${a.nombre}` : etiqueta}
                title={req ? `Vínculo ${req} con ${a.nombre}` : etiqueta}
                onClick={() => !req && onVista({ ...vista, momento: vista.momento === m ? null : m })}
                className={cn(
                  "focus-ring relative grid aspect-square place-items-center overflow-hidden rounded-[14px] bg-bg",
                  vista.momento === m && "ring-2 ring-fg",
                  req ? "cursor-not-allowed" : "cursor-pointer",
                )}
              >
                <span className={cn(req && "opacity-35 grayscale")}>
                  <Personaje nombre={id} pose={pose} tamano={60} animado={false} decorativo />
                </span>
                {req ? <Candado /> : null}
              </button>
            );
          })}
        </div>
        {g.activo ? <ProximoDesbloqueo vinculo={vinculo} nombre={a.nombre} /> : null}
      </Bloque>

      <BloqueCloset key={id} id={id} a={a} vinculo={vinculo} activo={g.activo} onCambio={onCambio} />

      <Bloque titulo="Personalidad">
        <Segmented size="sm" label="Tono" value={a.tono} onChange={(t) => onCambio({ tono: t })} options={TONOS.map((t) => ({ value: t.value, label: t.label }))} />
        <p className="mt-2 text-[12.5px] text-muted">{TONOS.find((t) => t.value === a.tono)?.descripcion}</p>
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-medium">Habla costeño</p>
            <p className="mt-0.5 text-[12.5px] text-muted">Sus mensajes salen con sabor de Barranquilla: ajá, erda, qué molleja.</p>
          </div>
          <Switch checked={a.costeno === true} onChange={(v) => onCambio({ costeno: v })} label="Habla costeño" />
        </div>
      </Bloque>

      <Bloque titulo="Avisos">
        <Select aria-label="Avisos" value={a.avisos} onChange={(e) => onCambio({ avisos: e.target.value as Avisos })}>
          {AVISOS.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
      </Bloque>

      <Bloque titulo="Asistente principal">
        <label className="flex items-center justify-between gap-3 text-[13.5px]">
          <span>{principal ? `${a.nombre} es tu principal` : `Hacer principal a ${a.nombre}`}</span>
          <Switch checked={principal} disabled={principal} onChange={(v) => v && onPrincipal()} label="Asistente principal" title={principal ? "Para cambiarlo, elige otro asistente como principal" : undefined} />
        </label>
        <p className="mt-2 text-[12.5px] text-muted">Aparece en el inicio. Solo uno puede serlo a la vez.</p>
      </Bloque>
    </div>
  );
}

/**
 * El clóset: al tocar un accesorio, la tarjeta muestra al asistente con él puesto (animado), con el nombre y la
 * condición debajo. Si está ganado, se lo pone (queda guardado en sus ajustes y aparece en el inicio, el saludo
 * y aquí). Los bloqueados se ven quietos, apagados y con candado.
 */
function BloqueCloset({
  id,
  a,
  vinculo,
  activo,
  onCambio,
}: {
  id: AsistenteId;
  a: AjustesAsistente;
  vinculo: number;
  activo: boolean;
  onCambio: (p: Partial<AjustesAsistente>) => void;
}) {
  const closet = useCloset();
  const puesto = CATALOGO_CLOSET.some((p) => p.acc === a.accesorio) ? a.accesorio : null;
  const [visto, setVisto] = useState<Accesorio | null>(puesto);
  const pieza = visto ? piezaDe(visto) : undefined;
  const ganado = (acc: Accesorio) => !activo || enCloset(acc, closet, vinculo);
  const arte = accesorioArte(visto);
  const bloqueadoVisto = visto ? !ganado(visto) : false;

  return (
    <Bloque titulo="Clóset">
      <div className="flex items-center gap-4 rounded-[20px] bg-bg p-3">
        <span className={cn("shrink-0", bloqueadoVisto && "opacity-40 grayscale")}>
          <Asistente id={id} size={96} estado={arte ? `closet:${arte}` : "expresion:feliz"} animado={!bloqueadoVisto} nombre={a.nombre} />
        </span>
        <div className="min-w-0">
          <p className="text-[14.5px] font-bold">{visto ? ACCESORIO_LABEL[visto] : "Sin accesorio"}</p>
          <p className="text-[12.5px] text-muted">
            {pieza ? (bloqueadoVisto ? `Se gana con: ${condicionPieza(pieza)}` : condicionPieza(pieza)) : `Toca uno y ${a.nombre} se lo pone.`}
          </p>
          {visto && puesto === visto ? <p className="mt-1 text-[12.5px] font-medium">Lo tiene puesto</p> : null}
        </div>
      </div>
      <div className="mt-2 grid max-w-[300px] grid-cols-4 gap-1.5" role="radiogroup" aria-label="Accesorios del clóset">
        <button
          type="button"
          role="radio"
          aria-checked={!puesto}
          aria-label="Sin accesorio"
          title="Sin accesorio"
          onClick={() => {
            setVisto(null);
            if (puesto) onCambio({ accesorio: "ninguno" });
          }}
          className={cn("focus-ring grid aspect-square cursor-pointer place-items-center rounded-[14px] bg-bg text-muted", !puesto && "ring-2 ring-fg")}
        >
          <Ban size={18} aria-hidden />
        </button>
        {CATALOGO_CLOSET.map((p) => {
          const bloqueado = !ganado(p.acc);
          const cond = condicionPieza(p);
          const x = accesorioArte(p.acc);
          return (
            <button
              key={p.acc}
              type="button"
              role="radio"
              aria-checked={puesto === p.acc}
              aria-label={bloqueado ? `${ACCESORIO_LABEL[p.acc]}, bloqueado: ${cond}` : ACCESORIO_LABEL[p.acc]}
              title={bloqueado ? cond : ACCESORIO_LABEL[p.acc]}
              onClick={() => {
                setVisto(p.acc);
                if (!bloqueado) onCambio({ accesorio: p.acc });
              }}
              className={cn(
                "focus-ring relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-[14px] bg-bg",
                puesto === p.acc && "ring-2 ring-fg",
                visto === p.acc && puesto !== p.acc && "ring-2 ring-line-strong",
              )}
            >
              <span className={cn(bloqueado && "opacity-35 grayscale")}>
                {x ? <Asistente id={id} size={48} estado={`closet:${x}`} animado={false} decorativo /> : null}
              </span>
              {bloqueado ? <Candado /> : null}
            </button>
          );
        })}
      </div>
    </Bloque>
  );
}

function Candado() {
  return (
    <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
      <Lock size={11} />
    </span>
  );
}

function ProximoDesbloqueo({ vinculo, nombre }: { vinculo: number; nombre: string }) {
  if (vinculo >= 10) return <p className="mt-2 text-[12.5px] text-muted">Vínculo máximo con {nombre}: todo desbloqueado.</p>;
  return (
    <p className="mt-2 text-[12.5px] text-muted">
      Vínculo {vinculo} con {nombre}. Lo bloqueado se abre al ganar XP en su módulo.
    </p>
  );
}
