"use client";

/**
 * Nuevas fuentes de ingreso (Mi negocio → /negocio/fuentes). Cinco vistas, una por fase de
 * docs/negocio/PLAN-FUENTES-INGRESO.md: Perfil, Ideas, Producto, Contenido y Mis fuentes.
 * Las de IA llaman a /api/centavo (modos ideas, producto, contenido) con solo lo que la persona escribió en su perfil.
 * En el demo no se llama a la IA: se muestran ejemplos (lib/negocio/emprenderDemo.ts).
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { AmountInput } from "@/components/ui/FormModal";
import { Badge, Segmented } from "@/components/ui/misc";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { puede } from "@/lib/negocio/permisos";
import { rutaApi } from "@/lib/nativo/api";
import {
  avancePlan,
  cambiarEmprender,
  faltantesPerfil,
  HABILIDADES_SUGERIDAS,
  limpiarContenido,
  limpiarIdeas,
  limpiarProducto,
  NOMBRE_TIPO,
  nuevoId,
  olvidarCacheEmprender,
  ORDENES,
  ordenarIdeas,
  perfilParaIA,
  PLATAFORMAS,
  RIESGOS,
  tablero,
  useEmprender,
  valorHora,
  ventasNetasPorMes,
  ventasParaMeta,
  type EspacioEmprender,
  type Idea,
  type Nivel,
  type OrdenIdeas,
  type PerfilEmprender,
} from "@/lib/negocio/emprender";
import { CONTENIDO_DEMO, IDEAS_DEMO, PERFIL_DEMO, PRODUCTO_DEMO } from "@/lib/negocio/emprenderDemo";
import { addMonths, monthKey, monthShort, todayISO } from "@/utils/dates";
import { formatAmountInput, formatCOP, formatKpiCOP, parseCOP } from "@/utils/money";
import { cn } from "@/utils/cn";

type Vista = "perfil" | "ideas" | "producto" | "contenido" | "tablero";
const VISTAS: { value: Vista; label: string }[] = [
  { value: "perfil", label: "1 · Tu perfil" },
  { value: "ideas", label: "2 · Ideas" },
  { value: "producto", label: "3 · Producto" },
  { value: "contenido", label: "4 · Contenido" },
  { value: "tablero", label: "5 · Mis fuentes" },
];

/** Pide a Centavo una respuesta con forma fija; en el demo devuelve el ejemplo */
async function pedir(modo: "ideas" | "producto" | "contenido", datos: Record<string, string | number>, demo: boolean): Promise<unknown> {
  if (demo) {
    await new Promise((r) => setTimeout(r, 700));
    return modo === "ideas" ? IDEAS_DEMO : modo === "producto" ? { ...PRODUCTO_DEMO, titulo: String(datos.Producto ?? PRODUCTO_DEMO.titulo) } : CONTENIDO_DEMO;
  }
  const res = await fetch(rutaApi("/api/centavo"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo, datos }) });
  const j = (await res.json().catch(() => ({}))) as { resultado?: unknown; error?: string };
  if (!res.ok || !j.resultado) throw new Error(res.status === 503 ? "La IA no está disponible en esta versión todavía." : (j.error ?? "La IA no respondió."));
  return j.resultado;
}

const montoCorto = (v: number) => formatKpiCOP(v).replace(" K", " mil");

export function Fuentes() {
  const { datos, modo } = useNegocio();
  const negocioId = datos?.negocio.id ?? null;
  const esp = useEmprender(negocioId);
  const [vista, setVista] = useState<Vista>("perfil");
  const demo = modo === "demo";

  // El demo arranca con un perfil y dos fuentes de ejemplo
  useEffect(() => {
    olvidarCacheEmprender();
  }, [demo]);
  useEffect(() => {
    if (!demo || !negocioId || esp.perfil) return;
    const hoy = todayISO();
    const mes = monthKey(hoy);
    const antes = addMonths(mes, -1);
    cambiarEmprender(negocioId, (e) => ({
      ...e,
      perfil: { ...PERFIL_DEMO, habilidades: [...PERFIL_DEMO.habilidades], actualizado: hoy },
      fuentes: [
        {
          id: "f-demo-1",
          nombre: "Diseño para clientes",
          metaMes: 1_200_000,
          usaVentas: false,
          ideaId: null,
          registros: [
            { id: "r0", fecha: `${addMonths(mes, -2)}-20`, monto: 900_000, nota: "Marca de café" },
            { id: "r4", fecha: `${antes}-08`, monto: 1_100_000, nota: "Dos clientes" },
            { id: "r5", fecha: `${mes}-02`, monto: 1_250_000, nota: "Kit de identidad" },
          ],
          creado: hoy,
        },
        {
          id: "f-demo-2",
          nombre: "Plantillas para restaurantes",
          metaMes: 800_000,
          usaVentas: false,
          ideaId: null,
          registros: [
            { id: "r1", fecha: `${antes}-12`, monto: 178_000, nota: "2 paquetes" },
            { id: "r2", fecha: `${antes}-25`, monto: 89_000, nota: "1 paquete" },
            { id: "r3", fecha: `${mes}-03`, monto: 89_000, nota: "1 paquete" },
          ],
          creado: hoy,
        },
      ],
    }));
  }, [demo, negocioId, esp.perfil]);

  if (!datos || !negocioId) return null;
  if (!puede(datos.yo.rol, "editar_dinero"))
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-bold">Nuevas fuentes de ingreso</p>
        <p className="mt-2 text-[13.5px] text-muted">Esta sección es para el dueño y los administradores del negocio.</p>
      </div>
    );

  const cambiar = (fn: (e: EspacioEmprender) => EspacioEmprender) => cambiarEmprender(negocioId, fn);

  return (
    <>
      <Link href="/negocio/herramientas" className="focus-ring mb-2 inline-flex items-center gap-1.5 rounded-full text-[13px] text-muted hover:text-fg">
        <ArrowLeft size={14} /> Caja de herramientas
      </Link>
      <PageHeader
        title="Nuevas fuentes de ingreso"
        subtitle="De lo que sabes hacer a una fuente que te deje plata cada mes. Casi todas piden trabajo al comienzo: Centavo te ayuda a elegir y a ordenarte."
      />
      <div className="-mx-4 mb-5 overflow-x-auto px-4 sin-barra">
        <Segmented label="Fases" value={vista} onChange={setVista} options={VISTAS} desplazable size="md" />
      </div>
      {vista === "perfil" ? <VistaPerfil esp={esp} cambiar={cambiar} siguiente={() => setVista("ideas")} /> : null}
      {vista === "ideas" ? <VistaIdeas esp={esp} cambiar={cambiar} demo={demo} irA={setVista} /> : null}
      {vista === "producto" ? <VistaProducto esp={esp} cambiar={cambiar} demo={demo} /> : null}
      {vista === "contenido" ? <VistaContenido esp={esp} cambiar={cambiar} demo={demo} /> : null}
      {vista === "tablero" ? <VistaTablero esp={esp} cambiar={cambiar} /> : null}
    </>
  );
}

type PropsVista = { esp: EspacioEmprender; cambiar: (fn: (e: EspacioEmprender) => EspacioEmprender) => void };

/* ───────── Fase 1 · Perfil ───────── */

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn("focus-ring h-9 cursor-pointer rounded-full px-3.5 text-[13px] transition-colors", activo ? "bg-fg text-on-fg" : "bg-card hover:bg-elev")}
    >
      {children}
    </button>
  );
}

function VistaPerfil({ esp, cambiar, siguiente }: PropsVista & { siguiente: () => void }) {
  const { toast } = useFeedback();
  const p = esp.perfil;
  const [habilidades, setHabilidades] = useState<string[]>(p?.habilidades ?? []);
  const [otra, setOtra] = useState("");
  const [intereses, setIntereses] = useState(p?.intereses ?? "");
  const [horas, setHoras] = useState(p?.horasSemana ?? 0);
  const [presupuesto, setPresupuesto] = useState(p ? formatAmountInput(String(p.presupuesto)) : "");
  const [riesgo, setRiesgo] = useState<PerfilEmprender["riesgo"]>(p?.riesgo ?? "bajo");
  const [meta, setMeta] = useState(p ? formatAmountInput(String(p.metaMes)) : "");
  const [plazo, setPlazo] = useState<PerfilEmprender["plazoMeses"]>(p?.plazoMeses ?? 6);
  // El demo llena el perfil después de la primera pintura
  useEffect(() => {
    if (!p) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setHabilidades(p.habilidades);
    setIntereses(p.intereses);
    setHoras(p.horasSemana);
    setPresupuesto(formatAmountInput(String(p.presupuesto)));
    setRiesgo(p.riesgo);
    setMeta(formatAmountInput(String(p.metaMes)));
    setPlazo(p.plazoMeses);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [p]);

  const borrador = { habilidades, intereses, horasSemana: horas, presupuesto: parseCOP(presupuesto) ?? 0, riesgo, metaMes: parseCOP(meta) ?? 0, plazoMeses: plazo };
  const faltan = faltantesPerfil(borrador);
  const hora = valorHora(borrador);
  const toggle = (h: string) => setHabilidades((xs) => (xs.includes(h) ? xs.filter((x) => x !== h) : [...xs, h]));
  const sugeridas = [...HABILIDADES_SUGERIDAS, ...habilidades.filter((h) => !HABILIDADES_SUGERIDAS.includes(h))];

  const guardar = () => {
    cambiar((e) => ({ ...e, perfil: { ...borrador, actualizado: todayISO() } }));
    toast("Guardaste tu perfil.");
    siguiente();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
      <div className="card flex flex-col gap-6 p-5 sm:p-6">
        <section>
          <h2 className="text-[15px] font-bold">¿Qué sabes hacer?</h2>
          <p className="text-[12.5px] text-muted">Elige las que quieras o agrega otra.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sugeridas.map((h) => (
              <Chip key={h} activo={habilidades.includes(h)} onClick={() => toggle(h)}>
                {h}
              </Chip>
            ))}
          </div>
          <form
            className="mt-2 flex max-w-[360px] gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const v = otra.trim();
              if (v && !habilidades.includes(v)) setHabilidades((xs) => [...xs, v]);
              setOtra("");
            }}
          >
            <Input aria-label="Otra habilidad" placeholder="Otra: carpintería, maquillaje…" value={otra} maxLength={40} onChange={(e) => setOtra(e.target.value)} />
            <Button type="submit" variant="secondary" className="bg-bg-2">
              <Plus size={16} /> Agregar
            </Button>
          </form>
        </section>
        <section>
          <label htmlFor="intereses" className="text-[15px] font-bold">
            ¿Qué te gusta? <span className="font-normal text-muted">(opcional)</span>
          </label>
          <textarea
            id="intereses"
            rows={2}
            maxLength={300}
            value={intereses}
            onChange={(e) => setIntereses(e.target.value)}
            placeholder="Temas, tipo de clientes, lo que harías aunque no te pagaran…"
            className="focus-ring mt-1.5 w-full resize-y rounded-[16px] bg-bg-2 px-4 py-3 text-[15px] placeholder:text-dim"
          />
        </section>
        <section>
          <h2 className="text-[15px] font-bold">Horas a la semana para esto</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[2, 5, 8, 10, 15, 20].map((h) => (
              <Chip key={h} activo={horas === h} onClick={() => setHoras(h)}>
                {h} h
              </Chip>
            ))}
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="presupuesto" className="text-[15px] font-bold">
              Plata para empezar
            </label>
            <div className="mt-1.5">
              <AmountInput id="presupuesto" value={presupuesto} onChange={setPresupuesto} />
            </div>
          </div>
          <div>
            <label htmlFor="meta" className="text-[15px] font-bold">
              ¿Cuánto quieres que te deje al mes?
            </label>
            <div className="mt-1.5">
              <AmountInput id="meta" value={meta} onChange={setMeta} />
            </div>
          </div>
        </section>
        <section>
          <h2 className="text-[15px] font-bold">¿Cuánto riesgo aguantas?</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {RIESGOS.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={riesgo === r.id}
                onClick={() => setRiesgo(r.id)}
                className={cn("focus-ring cursor-pointer rounded-[18px] p-3 text-left transition-colors", riesgo === r.id ? "bg-bg-2 ring-2 ring-fg" : "bg-bg-2/60 hover:bg-bg-2")}
              >
                <span className="block text-[14px] font-bold">{r.nombre}</span>
                <span className="block text-[12.5px] text-muted">{r.idea}</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2 className="text-[15px] font-bold">¿En cuánto tiempo?</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {([3, 6, 12] as const).map((m) => (
              <Chip key={m} activo={plazo === m} onClick={() => setPlazo(m)}>
                {m} meses
              </Chip>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-[200px] flex-1 text-[12.5px] text-muted">{faltan.length ? `Falta: ${faltan.join(", ")}.` : "Se guarda en este dispositivo."}</p>
          <Button variant="primary" className="ml-auto" disabled={faltan.length > 0} onClick={guardar}>
            Guardar y ver ideas <ArrowRight size={16} />
          </Button>
        </div>
      </div>

      <aside className="card flex flex-col gap-3 self-start p-5" aria-live="polite">
        <div className="flex items-center gap-3">
          <Asistente id="centavo" size={52} pose="orgulloso" decorativo animado={false} />
          <p className="text-[15px] font-bold">Tus números</p>
        </div>
        {hora ? (
          <>
            <p className="text-[12.5px] text-muted">Para ganar {montoCorto(borrador.metaMes)} al mes con {horas} horas a la semana, cada hora debe dejarte</p>
            <p className="figure text-[34px] font-bold leading-none">{montoCorto(hora)}</p>
            <p className="text-[12.5px] text-muted">
              {hora > 80_000
                ? "Es alto para cobrar por hora: busca algo que se venda muchas veces, como plantillas o un curso."
                : "Se puede con servicios, y crece si sumas algo que se venda muchas veces."}
            </p>
          </>
        ) : (
          <p className="text-[13px] text-muted">Elige tus horas y tu meta y te digo cuánto debe dejarte cada hora.</p>
        )}
        {borrador.presupuesto > 0 ? <p className="rounded-[16px] bg-bg-2 p-3 text-[12.5px]">Con {montoCorto(borrador.presupuesto)} para empezar, Centavo prioriza ideas que se puedan probar con esa plata.</p> : null}
      </aside>
    </div>
  );
}

/* ───────── Fase 2 · Ideas ───────── */

function Puntos({ n, etiqueta }: { n: Nivel; etiqueta: string }) {
  return (
    <span className="flex items-center justify-between gap-2 text-[12px]">
      <span className="text-muted">{etiqueta}</span>
      <span className="flex gap-0.5" aria-label={`${n} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn("h-2 w-2 rounded-full", i <= n ? "bg-fg" : "bg-bg-2")} />
        ))}
      </span>
    </span>
  );
}

function SinPerfil({ irA }: { irA?: (v: Vista) => void }) {
  return (
    <div className="card p-6 text-[14px] text-muted">
      Primero completa tu perfil: así las ideas salen con tus habilidades, tus horas y tu plata.{" "}
      {irA ? (
        <button type="button" className="focus-ring cursor-pointer font-bold text-fg underline" onClick={() => irA("perfil")}>
          Ir al perfil
        </button>
      ) : null}
    </div>
  );
}

function BotonIA({ onClick, pensando, children, variante = "primary" }: { onClick: () => void; pensando: boolean; children: React.ReactNode; variante?: "primary" | "secondary" }) {
  return (
    <Button variant={variante} onClick={onClick} loading={pensando} className={variante === "secondary" ? "bg-bg-2" : undefined}>
      <Sparkles size={16} /> {pensando ? "Pensando…" : children}
    </Button>
  );
}

function useIA() {
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const correr = async (fn: () => Promise<void>) => {
    setPensando(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "La IA no respondió.");
    } finally {
      setPensando(false);
    }
  };
  return { pensando, error, correr };
}

function VistaIdeas({ esp, cambiar, demo, irA }: PropsVista & { demo: boolean; irA: (v: Vista) => void }) {
  const { toast } = useFeedback();
  const [orden, setOrden] = useState<OrdenIdeas>("para-ti");
  const [soloFav, setSoloFav] = useState(false);
  const ia = useIA();
  const lista = useMemo(() => {
    const base = soloFav ? esp.ideas.filter((i) => esp.favoritas.includes(i.id)) : esp.ideas;
    return ordenarIdeas(base, orden, esp.perfil);
  }, [esp.ideas, esp.favoritas, esp.perfil, orden, soloFav]);
  const p = esp.perfil;
  if (!p) return <SinPerfil irA={irA} />;

  const generar = () =>
    ia.correr(async () => {
      const ideas = limpiarIdeas(await pedir("ideas", perfilParaIA(p), demo));
      if (!ideas.length) throw new Error("Centavo no encontró ideas. Prueba otra vez.");
      // Se conservan las favoritas de antes
      cambiar((e) => ({ ...e, ideas: [...e.ideas.filter((i) => e.favoritas.includes(i.id)), ...ideas] }));
    });
  const favorita = (id: string) => cambiar((e) => ({ ...e, favoritas: e.favoritas.includes(id) ? e.favoritas.filter((x) => x !== id) : [...e.favoritas, id] }));
  const aFuente = (i: Idea) => {
    cambiar((e) => ({ ...e, fuentes: [...e.fuentes, { id: nuevoId("f"), nombre: i.titulo, metaMes: i.ingresoMin, usaVentas: false, ideaId: i.id, registros: [], creado: todayISO() }] }));
    toast(`${i.titulo} quedó en Mis fuentes.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-wrap items-center gap-3 p-5">
        <p className="min-w-[220px] flex-1 text-[13.5px] text-muted">
          {esp.ideas.length ? `${esp.ideas.length} ideas para ti. Los montos son orientativos: valida antes de invertir.` : "Centavo propone ideas con tus habilidades, tus horas y tu plata para empezar."}
        </p>
        <BotonIA onClick={generar} pensando={ia.pensando} variante={esp.ideas.length ? "secondary" : "primary"}>
          {esp.ideas.length ? "Otras ideas" : "Buscar ideas"}
        </BotonIA>
        {ia.error ? <p className="w-full text-[13px] text-danger">{ia.error}</p> : null}
      </div>

      {esp.ideas.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="overflow-x-auto sin-barra">
            <Segmented label="Ordenar" value={orden} onChange={setOrden} options={ORDENES.map((o) => ({ value: o.id, label: o.nombre }))} desplazable />
          </div>
          <Chip activo={soloFav} onClick={() => setSoloFav((v) => !v)}>
            <span className="inline-flex items-center gap-1">
              <Star size={13} /> Favoritas ({esp.favoritas.length})
            </span>
          </Chip>
        </div>
      ) : null}

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {lista.map((i, n) => {
          const fav = esp.favoritas.includes(i.id);
          const cabe = i.costoInicio <= p.presupuesto;
          return (
            <li key={i.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {orden === "para-ti" && n === 0 && !soloFav ? <Badge tone="brand">Para ti</Badge> : null}
                  <Badge>{NOMBRE_TIPO[i.tipo]}</Badge>
                </div>
                <button type="button" onClick={() => favorita(i.id)} aria-pressed={fav} aria-label={fav ? "Quitar de favoritas" : "Guardar en favoritas"} className="focus-ring -m-1 cursor-pointer rounded-full p-1">
                  <Star size={18} className={fav ? "fill-fg" : "text-muted"} />
                </button>
              </div>
              <p className="mt-2 text-[16px] font-bold leading-snug">{i.titulo}</p>
              <p className="mt-1 text-[13px] text-muted">{i.descripcion}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-[14px] bg-bg-2 p-2.5">
                  <p className="text-[11.5px] text-muted">Para empezar</p>
                  <p className="figure text-[18px] font-bold">{i.costoInicio ? montoCorto(i.costoInicio) : "$0"}</p>
                </div>
                <div className="rounded-[14px] bg-bg-2 p-2.5">
                  <p className="text-[11.5px] text-muted">La lanzas en</p>
                  <p className="figure text-[18px] font-bold">{i.semanasLanzar === 1 ? "1 semana" : `${i.semanasLanzar} semanas`}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1">
                <Puntos n={i.dificultad} etiqueta="Dificultad" />
                <Puntos n={i.crecimiento} etiqueta="Puede crecer" />
                <Puntos n={i.mantenimiento} etiqueta="Trabajo cada mes" />
                <Puntos n={i.competencia} etiqueta="Competencia" />
              </div>
              <p className="mt-3 text-[12.5px] text-muted">
                Cuando funciona:{" "}
                <span className="font-bold text-fg">
                  {montoCorto(i.ingresoMin)} a {montoCorto(i.ingresoMax)}
                </span>{" "}
                al mes
              </p>
              <p className={cn("mt-1 text-[12.5px]", cabe ? "text-muted" : "text-danger")}>{cabe ? "Cabe en tu plata para empezar." : "Necesita más plata de la que tienes para empezar."}</p>
              {i.primerPaso ? <p className="mt-3 rounded-[14px] bg-bg-2 p-2.5 text-[12.5px]"><span className="font-bold">Primer paso: </span>{i.primerPaso}</p> : null}
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Button size="sm" variant="secondary" className="bg-bg-2" onClick={() => aFuente(i)}>
                  <Plus size={14} /> A Mis fuentes
                </Button>
                {i.tipo === "producto_digital" || i.tipo === "servicio" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (!fav) favorita(i.id);
                      irA("producto");
                    }}
                  >
                    Planear <ArrowRight size={14} />
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────── Fase 3 · Producto ───────── */

function VistaProducto({ esp, cambiar, demo }: PropsVista & { demo: boolean }) {
  const { confirm } = useFeedback();
  const ia = useIA();
  const p = esp.perfil;
  const candidatas = esp.ideas.filter((i) => esp.favoritas.includes(i.id) && i.tipo !== "contenido");
  const [ideaId, setIdeaId] = useState<string>(candidatas[0]?.id ?? "");
  const [propio, setPropio] = useState("");
  if (!p) return <SinPerfil />;
  const idea = esp.ideas.find((i) => i.id === ideaId) ?? null;
  const titulo = idea ? idea.titulo : propio.trim();

  const armar = () =>
    ia.correr(async () => {
      const datos = { ...perfilParaIA(p), Producto: titulo, ...(idea ? { "Qué es": idea.descripcion, Tipo: NOMBRE_TIPO[idea.tipo] } : {}) };
      const plan = limpiarProducto(await pedir("producto", datos, demo), idea?.id ?? null, todayISO());
      if (!plan) throw new Error("Centavo no pudo armar el plan. Prueba otra vez.");
      cambiar((e) => ({ ...e, productos: [plan, ...e.productos] }));
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-3 p-5">
        <h2 className="text-[15px] font-bold">¿Qué quieres crear?</h2>
        {candidatas.length ? (
          <div className="flex flex-wrap gap-1.5">
            {candidatas.map((i) => (
              <Chip key={i.id} activo={ideaId === i.id} onClick={() => setIdeaId(i.id)}>
                {i.titulo}
              </Chip>
            ))}
            <Chip activo={!ideaId} onClick={() => setIdeaId("")}>
              Otra
            </Chip>
          </div>
        ) : (
          <p className="text-[12.5px] text-muted">Marca ideas con la estrella para verlas aquí, o escribe la tuya.</p>
        )}
        {!idea ? <Input aria-label="Tu producto" placeholder="Curso de fotografía de comida con el celular" value={propio} maxLength={120} onChange={(e) => setPropio(e.target.value)} /> : null}
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-[200px] flex-1 text-[12.5px] text-muted">Centavo arma los pasos por semana, el precio, cómo venderlo y cómo entregarlo.</p>
          <span className={cn(!titulo && "pointer-events-none opacity-50")}>
            <BotonIA onClick={armar} pensando={ia.pensando}>
              Armar el plan
            </BotonIA>
          </span>
        </div>
        {ia.error ? <p className="text-[13px] text-danger">{ia.error}</p> : null}
      </div>

      {esp.productos.map((plan) => {
        const a = avancePlan(plan);
        const ventas = ventasParaMeta(plan.precio, p.metaMes);
        const semanas = [...new Set(plan.pasos.map((x) => x.semana))];
        const marcar = (k: number) =>
          cambiar((e) => ({ ...e, productos: e.productos.map((x) => (x.id === plan.id ? { ...x, pasos: x.pasos.map((s, j) => (j === k ? { ...s, hecho: !s.hecho } : s)) } : x)) }));
        return (
          <article key={plan.id} className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[18px] font-bold leading-snug">{plan.titulo}</p>
                <p className="text-[13px] text-muted">{plan.formato}</p>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Borrar el plan ${plan.titulo}`}
                onClick={async () => {
                  if (await confirm({ title: `¿Borrar el plan «${plan.titulo}»?`, confirmLabel: "Borrar", destructive: true })) cambiar((e) => ({ ...e, productos: e.productos.filter((x) => x.id !== plan.id) }));
                }}
              >
                <Trash2 size={16} />
              </Button>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_300px] [&>*]:min-w-0">
              <section>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <h3 className="font-bold">Pasos</h3>
                  <span className="text-muted">
                    {a.hechos} de {a.total} · <span className="font-bold text-fg">{a.pct} %</span>
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden>
                  <div className="h-full rounded-full bg-fg" style={{ width: `${a.pct}%` }} />
                </div>
                {semanas.map((s) => (
                  <div key={s} className="mt-3">
                    <p className="text-[12px] font-bold text-muted">Semana {s}</p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {plan.pasos.map((x, k) =>
                        x.semana === s ? (
                          <li key={k}>
                            <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] p-1.5 text-[14px] hover:bg-bg-2">
                              <input type="checkbox" checked={x.hecho} onChange={() => marcar(k)} className="mt-1 h-4 w-4 shrink-0 accent-fg" />
                              <span className={cn(x.hecho && "text-muted line-through")}>{x.titulo}</span>
                            </label>
                          </li>
                        ) : null,
                      )}
                    </ul>
                  </div>
                ))}
              </section>
              <section className="flex flex-col gap-2">
                <div className="rounded-[18px] bg-bg-2 p-4">
                  <p className="text-[12px] text-muted">Precio sugerido</p>
                  <p className="figure text-[30px] font-bold leading-tight">{formatCOP(plan.precio)}</p>
                  <p className="text-[12.5px] text-muted">{plan.razonPrecio}</p>
                  {ventas ? (
                    <p className="mt-2 text-[12.5px]">
                      Para tu meta de {montoCorto(p.metaMes)}: <span className="font-bold">{ventas} ventas al mes</span>
                    </p>
                  ) : null}
                </div>
                <div className="rounded-[18px] bg-bg-2 p-4 text-[13px]">
                  <p className="font-bold">Cómo venderlo</p>
                  <ul className="mt-1 flex flex-col gap-1 text-muted">
                    {plan.venta.map((v, k) => (
                      <li key={k}>• {v}</li>
                    ))}
                  </ul>
                  <p className="mt-3 font-bold">Entrega</p>
                  <p className="text-muted">{plan.entrega}</p>
                  <p className="mt-3 font-bold">Mantenimiento</p>
                  <p className="text-muted">{plan.mantenimiento}</p>
                </div>
              </section>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* ───────── Fase 4 · Contenido ───────── */

function VistaContenido({ esp, cambiar, demo }: PropsVista & { demo: boolean }) {
  const ia = useIA();
  const p = esp.perfil;
  const [elegidas, setElegidas] = useState<string[]>(esp.contenido ? esp.contenido.plataformas.map((x) => x.nombre).filter((n) => PLATAFORMAS.includes(n)) : ["Instagram"]);
  if (!p) return <SinPerfil />;
  const c = esp.contenido;
  const armar = () =>
    ia.correr(async () => {
      const vende = [...esp.productos.map((x) => x.titulo), ...esp.fuentes.map((f) => f.nombre)].slice(0, 6).join(", ");
      const datos = { ...perfilParaIA(p), "Plataformas que elijo": elegidas.join(", "), ...(vende ? { "Lo que vendo o quiero vender": vende } : {}) };
      const plan = limpiarContenido(await pedir("contenido", datos, demo), todayISO());
      if (!plan) throw new Error("Centavo no pudo armar el sistema. Prueba otra vez.");
      cambiar((e) => ({ ...e, contenido: plan }));
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-3 p-5">
        <h2 className="text-[15px] font-bold">¿Dónde quieres publicar?</h2>
        <div className="flex flex-wrap gap-1.5">
          {PLATAFORMAS.map((n) => (
            <Chip key={n} activo={elegidas.includes(n)} onClick={() => setElegidas((xs) => (xs.includes(n) ? xs.filter((x) => x !== n) : [...xs, n]))}>
              {n}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-[200px] flex-1 text-[12.5px] text-muted">Con tus {p.horasSemana} horas a la semana. Centavo arma la frecuencia, cómo reutilizar cada pieza y cómo cada fuente alimenta a las otras.</p>
          <BotonIA onClick={armar} pensando={ia.pensando} variante={c ? "secondary" : "primary"}>
            {c ? "Armar de nuevo" : "Armar mi sistema"}
          </BotonIA>
        </div>
        {ia.error ? <p className="text-[13px] text-danger">{ia.error}</p> : null}
      </div>

      {c ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {c.plataformas.map((x) => (
              <li key={x.nombre} className="card p-5">
                <p className="text-[16px] font-bold">{x.nombre}</p>
                <p className="mt-1 text-[13px] font-bold">{x.frecuencia}</p>
                <p className="text-[12.5px] text-muted">{x.formato}</p>
              </li>
            ))}
          </ul>
          <section className="card p-5 sm:p-6">
            <h3 className="text-[15px] font-bold">Cómo cada fuente alimenta a las otras</h3>
            <ol className="mt-3 flex flex-col gap-2">
              {c.flujo.map((f, k) => (
                <li key={k} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-fg px-3 py-1 text-[13px] font-bold text-on-fg">{f.de}</span>
                  <ArrowRight size={16} className="shrink-0 text-muted" aria-label="lleva a" />
                  <span className="rounded-full bg-brand px-3 py-1 text-[13px] font-bold text-black">{f.a}</span>
                  <span className="min-w-[160px] flex-1 text-[12.5px] text-muted">{f.como}</span>
                </li>
              ))}
            </ol>
          </section>
          <div className="grid gap-3 md:grid-cols-2">
            <section className="card p-5">
              <h3 className="text-[15px] font-bold">Una pieza, varios lugares</h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-muted">
                {c.reutilizar.map((r, k) => (
                  <li key={k}>• {r}</li>
                ))}
              </ul>
            </section>
            <section className="card p-5">
              <h3 className="text-[15px] font-bold">Tu primer mes</h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
                {c.primerMes.map((r, k) => (
                  <li key={k} className="flex gap-2">
                    <Check size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden /> {r}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* ───────── Fase 5 · Mis fuentes ───────── */

function VistaTablero({ esp, cambiar }: PropsVista) {
  const { datos } = useNegocio();
  const { toast, confirm } = useFeedback();
  const hoy = todayISO();
  const meses = useMemo(() => {
    const m = monthKey(hoy);
    return [addMonths(m, -2), addMonths(m, -1), m];
  }, [hoy]);
  const ventas = useMemo(() => ventasNetasPorMes(datos?.ventas?.ventas ?? []), [datos?.ventas?.ventas]);
  const t = useMemo(() => tablero(esp.fuentes, meses, ventas, esp.perfil?.metaMes ?? 0), [esp.fuentes, meses, ventas, esp.perfil?.metaMes]);
  const [nombre, setNombre] = useState("");
  const [meta, setMeta] = useState("");
  const [anotar, setAnotar] = useState<string | null>(null);
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");

  const agregar = () => {
    const n = nombre.trim();
    if (!n) return;
    cambiar((e) => ({ ...e, fuentes: [...e.fuentes, { id: nuevoId("f"), nombre: n, metaMes: parseCOP(meta) ?? 0, usaVentas: false, ideaId: null, registros: [], creado: hoy }] }));
    setNombre("");
    setMeta("");
  };
  const guardarRegistro = (id: string) => {
    const m = parseCOP(monto) ?? 0;
    if (m <= 0) return;
    cambiar((e) => ({ ...e, fuentes: e.fuentes.map((f) => (f.id === id ? { ...f, registros: [...f.registros, { id: nuevoId("r"), fecha: hoy, monto: m, nota: nota.trim().slice(0, 80) }] } : f)) }));
    toast(`Anotaste ${formatCOP(m)}.`);
    setAnotar(null);
    setMonto("");
    setNota("");
  };
  const maxBarra = Math.max(1, ...t.filas.flatMap((f) => f.ultimos));

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <div className="min-w-[200px] flex-1">
          <p className="text-[13px] text-muted">Este mes, entre todas tus fuentes</p>
          <p className="figure text-[40px] font-bold leading-tight">{formatKpiCOP(t.totalMes)}</p>
          <p className="text-[13px] text-muted">{t.metaTotal ? `de ${formatKpiCOP(t.metaTotal)} de tu meta · ${t.pctTotal} %` : "Ponle una meta a tus fuentes o a tu perfil."}</p>
        </div>
        {t.metaTotal ? (
          <div className="h-3 w-full overflow-hidden rounded-full bg-bg-2 sm:w-[260px]" role="progressbar" aria-label="Avance a tu meta" aria-valuenow={Math.min(100, t.pctTotal)} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn("h-full rounded-full", t.pctTotal >= 100 ? "bg-brand" : "bg-fg")} style={{ width: `${Math.min(100, t.pctTotal)}%` }} />
          </div>
        ) : null}
      </div>

      <ul className="grid gap-3 md:grid-cols-2">
        {t.filas.map(({ fuente: f, mes, pct, ultimos, quieta }) => (
          <li key={f.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold leading-snug">{f.nombre}</p>
                <p className="text-[12.5px] text-muted">{f.metaMes ? `Meta: ${formatKpiCOP(f.metaMes)} al mes` : "Sin meta"}</p>
              </div>
              {quieta ? <Badge tone="warn">Va más lento</Badge> : pct >= 100 ? <Badge tone="brand">Meta cumplida</Badge> : null}
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <p className="figure text-[26px] font-bold leading-none">{formatKpiCOP(mes)}</p>
                <p className="mt-1 text-[12px] text-muted">este mes{f.metaMes ? ` · ${pct} %` : ""}</p>
              </div>
              <div className="flex h-12 items-end gap-1.5" aria-label="Últimos 3 meses">
                {ultimos.map((v, k) => (
                  <div key={k} className="flex flex-col items-center gap-1">
                    <div className={cn("w-6 rounded-t-[6px]", k === ultimos.length - 1 ? "bg-fg" : "bg-bg-2")} style={{ height: `${Math.max(3, (v / maxBarra) * 36)}px` }} title={formatCOP(v)} />
                    <span className="text-[10px] text-muted">{monthShort(meses[k])}</span>
                  </div>
                ))}
              </div>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12.5px] text-muted">
              <input type="checkbox" checked={f.usaVentas} onChange={() => cambiar((e) => ({ ...e, fuentes: e.fuentes.map((x) => (x.id === f.id ? { ...x, usaVentas: !x.usaVentas } : x)) }))} className="h-4 w-4 accent-fg" />
              Sumar las ventas del negocio (Vender)
            </label>
            {anotar === f.id ? (
              <form
                className="mt-3 flex flex-col gap-2 rounded-[16px] bg-bg-2 p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  guardarRegistro(f.id);
                }}
              >
                <AmountInput id={`monto-${f.id}`} value={monto} onChange={setMonto} />
                <Input aria-label="Nota" placeholder="Nota (opcional)" value={nota} maxLength={80} onChange={(e) => setNota(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setAnotar(null)}>
                    Cancelar
                  </Button>
                  <Button size="sm" variant="primary" type="submit">
                    Anotar
                  </Button>
                </div>
              </form>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <Button size="sm" variant="secondary" className="bg-bg-2" onClick={() => setAnotar(f.id)}>
                <Plus size={14} /> Anotar ingreso
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Quitar ${f.nombre}`}
                onClick={async () => {
                  if (await confirm({ title: `¿Quitar «${f.nombre}»?`, description: "Se borran sus ingresos anotados aquí. Tus ventas no cambian.", confirmLabel: "Quitar", destructive: true }))
                    cambiar((e) => ({ ...e, fuentes: e.fuentes.filter((x) => x.id !== f.id) }));
                }}
              >
                <Trash2 size={14} /> Quitar
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <form
        className="card flex flex-wrap items-end gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          agregar();
        }}
      >
        <div className="min-w-[200px] flex-1">
          <label htmlFor="nueva-fuente" className="text-[14px] font-bold">
            Nueva fuente
          </label>
          <div className="mt-1.5">
            <Input id="nueva-fuente" placeholder="Plantillas, clases, asesorías…" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} />
          </div>
        </div>
        <div className="w-full sm:w-[220px]">
          <label htmlFor="meta-fuente" className="text-[14px] font-bold">
            Meta al mes
          </label>
          <div className="mt-1.5">
            <AmountInput id="meta-fuente" value={meta} onChange={setMeta} />
          </div>
        </div>
        <Button type="submit" variant="primary" disabled={!nombre.trim()}>
          <Plus size={16} /> Agregar
        </Button>
      </form>
    </div>
  );
}
