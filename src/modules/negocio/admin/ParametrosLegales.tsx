"use client";

/**
 * Panel de parámetros legales (esquema referencia, global). Lo ve cualquiera del negocio en solo
 * lectura; lo edita solo un admin de plataforma (la RLS lo protege). Cada valor tiene vigencia por
 * fechas y su fuente: así las calculadoras nunca usan un número quemado ni vencido.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { FECHA_COPIA_PARAMETROS } from "@/lib/negocio/demo";
import { agruparParametros, avisosParametros, estadoVigencia, formatoParametro, type EstadoVigencia } from "@/lib/negocio/parametros";
import type { NuevoParametro, ParametroLegal, UnidadParametro } from "@/lib/negocio/tipos";
import { addDays, todayISO } from "@/utils/dates";
import { fechaCorta } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto, type EstadoSemaforo } from "../ui";

const UNIDADES: { id: UnidadParametro; nombre: string }[] = [
  { id: "cop", nombre: "Pesos (COP)" },
  { id: "pct", nombre: "Porcentaje (%)" },
  { id: "uvt", nombre: "UVT" },
  { id: "smlmv", nombre: "Salarios mínimos" },
  { id: "horas", nombre: "Horas" },
  { id: "dias", nombre: "Días" },
  { id: "hora", nombre: "Hora del día (0–24)" },
  { id: "factor", nombre: "Factor" },
];

const ESTADO: Record<EstadoVigencia, { semaforo: EstadoSemaforo; texto: string }> = {
  vigente: { semaforo: "ok", texto: "Vigente" },
  proxima: { semaforo: "warn", texto: "Próxima" },
  vencida: { semaforo: "late", texto: "Vencida" },
};

type Formulario = { id: string | null; datos: NuevoParametro };

export function ParametrosLegales() {
  const { adaptador, modo, datos } = useNegocio();
  const { toast, confirm } = useFeedback();
  const [lista, setLista] = useState<ParametroLegal[] | null>(null);
  const [admin, setAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [form, setForm] = useState<Formulario | null>(null);
  const hoy = todayISO();

  const cargar = useCallback(async () => {
    try {
      const [l, a] = await Promise.all([adaptador.parametrosLegales(), adaptador.soyAdminPlataforma()]);
      setLista(l);
      setAdmin(a);
      setError(null);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [adaptador]);

  useEffect(() => {
    // Los parámetros se leen en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar, datos?.yo.rol]);

  const grupos = useMemo(() => {
    const g = agruparParametros(lista ?? [], hoy);
    const q = busqueda.trim().toLowerCase();
    return q ? g.filter((x) => x.clave.includes(q) || x.descripcion.toLowerCase().includes(q)) : g;
  }, [lista, hoy, busqueda]);
  const avisos = useMemo(() => avisosParametros(lista ?? [], hoy), [lista, hoy]);

  const nuevaVigencia = (p: ParametroLegal) => {
    const base = sinId(p);
    const desde = p.vigente_hasta ? addDays(p.vigente_hasta, 1) : hoy;
    setForm({ id: null, datos: { ...base, vigente_desde: desde, vigente_hasta: null, notas: null, verificado_en: hoy } });
  };

  const borrar = async (p: ParametroLegal) => {
    const ok = await confirm({
      title: `¿Borrar esta vigencia de «${p.clave}»?`,
      description: `Del ${fechaCorta(p.vigente_desde)}${p.vigente_hasta ? ` al ${fechaCorta(p.vigente_hasta)}` : " en adelante"}: ${formatoParametro(p)}. Los cálculos de esas fechas quedarán sin valor hasta que cargues otro.`,
      confirmLabel: "Borrar",
      destructive: true,
    });
    if (!ok) return;
    try {
      await adaptador.borrarParametro(p.id);
      await cargar();
      toast("Vigencia borrada.");
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <>
      <PageHeader
        title="Parámetros legales"
        subtitle="Salario mínimo, UVT, recargos, aportes y usura. Cada valor con su vigencia y su fuente oficial. Las calculadoras toman de aquí el valor vigente en la fecha que calculan."
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1 sm:max-w-[360px]">
          <span className="sr-only">Buscar parámetro</span>
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar: smlmv, usura o recargo" className="pl-10" />
        </label>
        {admin ? (
          <button
            type="button"
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
            onClick={() =>
              setForm({
                id: null,
                datos: { clave: "", vigente_desde: hoy, vigente_hasta: null, valor: 0, unidad: "pct", descripcion: "", fuente_nombre: "", fuente_url: null, fuente_fecha: null, verificado_en: hoy, notas: null },
              })
            }
          >
            <Plus size={18} /> Agregar parámetro
          </button>
        ) : null}
      </div>

      <div className="mb-3 flex flex-col gap-2">
        <p className="text-[13px] text-muted">
          {admin
            ? modo === "demo"
              ? `En el demo, la dueña hace de admin de plataforma. Copia de los valores verificados el ${fechaCorta(FECHA_COPIA_PARAMETROS)}; lo que cambies aquí no se guarda.`
              : "Eres admin de plataforma: lo que cambies aquí aplica a todos los negocios."
            : "Solo lectura. Los edita el equipo de Poku Poku."}
        </p>
        {avisos.length ? (
          <div className="rounded-[20px] p-4" style={{ background: "var(--status-warn-soft)", color: "var(--status-warn-ink)" }} role="status">
            <p className="text-[14px] font-bold">Hay {avisos.length === 1 ? "un valor" : `${avisos.length} valores`} por cargar</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-[13px]">
              {avisos.map((a) => (
                <li key={a.clave}>{a.texto}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="card p-6 text-center">
          <p className="text-[15px] font-medium">No se pudieron cargar los parámetros</p>
          <p className="mt-1 text-[13px] text-muted">{error}</p>
        </div>
      ) : !lista ? (
        <div className="card h-[320px] animate-pulse" aria-busy="true" />
      ) : !grupos.length ? (
        <div className="card p-8 text-center">
          <p className="text-[15px] font-medium">{busqueda ? "Nada coincide con esa búsqueda" : "Todavía no hay parámetros cargados"}</p>
          <p className="mt-1 text-[13px] text-muted">{busqueda ? "Prueba con otra palabra." : "Ejecuta la migración 1005 en Supabase o agrega el primero."}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {grupos.map((g) => (
            <li key={g.clave} className="card animate-in flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold">{g.descripcion}</p>
                  <p className="mt-0.5 font-mono text-[12px] text-muted">{g.clave}</p>
                </div>
                <p className="figure shrink-0 text-right text-[24px] font-bold leading-none">{g.vigente ? formatoParametro(g.vigente) : "—"}</p>
              </div>
              <ul className="flex flex-col divide-y divide-line">
                {g.vigencias.map((p) => {
                  const e = ESTADO[estadoVigencia(p, hoy)];
                  return (
                    <li key={p.id} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <EtiquetaEstado estado={e.semaforo}>{e.texto}</EtiquetaEstado>
                        <span className="text-[13px]">
                          {fechaCorta(p.vigente_desde)} {p.vigente_hasta ? `– ${fechaCorta(p.vigente_hasta)}` : "en adelante"}
                        </span>
                        <span className="num ml-auto text-[14px] font-bold">{formatoParametro(p)}</span>
                      </div>
                      <p className="text-[12.5px] text-muted">
                        {p.fuente_url ? (
                          <a href={p.fuente_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                            {p.fuente_nombre} <ExternalLink size={12} aria-hidden />
                          </a>
                        ) : (
                          p.fuente_nombre
                        )}
                        {p.verificado_en ? ` · Verificado el ${fechaCorta(p.verificado_en)}` : ""}
                      </p>
                      {p.notas ? <p className="text-[12.5px]">{p.notas}</p> : null}
                      {admin ? (
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setForm({ id: p.id, datos: sinId(p) })}>
                            <Pencil size={14} /> Editar
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => void borrar(p)} aria-label={`Borrar la vigencia de ${p.clave} desde ${p.vigente_desde}`}>
                            <Trash2 size={14} /> Borrar
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {admin ? (
                <Button size="sm" variant="secondary" className="self-start" onClick={() => nuevaVigencia(g.vigencias[0])}>
                  <Plus size={14} /> Nueva vigencia
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {form ? (
        <FormularioParametro
          inicial={form}
          onCerrar={() => setForm(null)}
          onGuardado={async () => {
            setForm(null);
            await cargar();
            toast("Parámetro guardado.");
          }}
        />
      ) : null}
    </>
  );
}

function sinId(p: ParametroLegal): NuevoParametro {
  const resto: Partial<ParametroLegal> = { ...p };
  delete resto.id;
  return resto as NuevoParametro;
}

function FormularioParametro({ inicial, onCerrar, onGuardado }: { inicial: Formulario; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { adaptador } = useNegocio();
  const [d, setD] = useState<NuevoParametro>(inicial.datos);
  const [valor, setValor] = useState(String(inicial.datos.valor).replace(".", ","));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const set = <K extends keyof NuevoParametro>(k: K, v: NuevoParametro[K]) => setD((x) => ({ ...x, [k]: v }));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(valor.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(num)) return setError("El valor debe ser un número (ej. 1750905 o 8,5).");
    if (d.fuente_url && !/^https:\/\//.test(d.fuente_url)) return setError("El enlace de la fuente debe empezar por https://");
    setGuardando(true);
    setError(null);
    try {
      await adaptador.guardarParametro(inicial.id, { ...d, clave: d.clave.trim(), valor: num, fuente_url: d.fuente_url?.trim() || null, notas: d.notas?.trim() || null });
      await onGuardado();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onCerrar}
      title={inicial.id ? `Editar «${d.clave}»` : d.clave ? `Nueva vigencia de «${d.clave}»` : "Agregar parámetro"}
      description="Para un valor nuevo (por ejemplo, el salario mínimo del año siguiente) agrega una vigencia nueva; no edites la anterior: así los cálculos de fechas pasadas no cambian."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <button type="submit" form="form-parametro" disabled={guardando} className={claseBotonCobalto} style={estiloBotonCobalto}>
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </>
      }
    >
      <form id="form-parametro" onSubmit={guardar} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Clave" hint="Minúsculas y guiones bajos. Ej.: smlmv">
          {(id) => <Input id={id} value={d.clave} onChange={(e) => set("clave", e.target.value)} disabled={!!inicial.id} maxLength={60} required />}
        </Field>
        <Field label="Unidad">
          {(id) => (
            <select id={id} value={d.unidad} onChange={(e) => set("unidad", e.target.value as UnidadParametro)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
              {UNIDADES.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Descripción" className="sm:col-span-2">
          {(id) => <Input id={id} value={d.descripcion} onChange={(e) => set("descripcion", e.target.value)} maxLength={200} required />}
        </Field>
        <Field label="Valor" hint={d.unidad === "cop" ? "En pesos, sin centavos" : undefined}>
          {(id) => <Input id={id} value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" required />}
        </Field>
        <div className="hidden sm:block" />
        <Field label="Vigente desde">{(id) => <Input id={id} type="date" value={d.vigente_desde} onChange={(e) => set("vigente_desde", e.target.value)} required />}</Field>
        <Field label="Vigente hasta" hint="Vacío: sin fecha de fin">
          {(id) => <Input id={id} type="date" value={d.vigente_hasta ?? ""} onChange={(e) => set("vigente_hasta", e.target.value || null)} />}
        </Field>
        <Field label="Fuente oficial" hint="Norma con número y fecha. Ej.: Resolución DIAN 000238 de 2025" className="sm:col-span-2">
          {(id) => <Input id={id} value={d.fuente_nombre} onChange={(e) => set("fuente_nombre", e.target.value)} maxLength={300} required />}
        </Field>
        <Field label="Enlace de la fuente" className="sm:col-span-2">
          {(id) => <Input id={id} value={d.fuente_url ?? ""} onChange={(e) => set("fuente_url", e.target.value)} placeholder="https://" />}
        </Field>
        <Field label="Verificado el">{(id) => <Input id={id} type="date" value={d.verificado_en ?? ""} onChange={(e) => set("verificado_en", e.target.value || null)} />}</Field>
        <div className="hidden sm:block" />
        <Field label="Notas" className="sm:col-span-2">
          {(id) => <Textarea id={id} value={d.notas ?? ""} onChange={(e) => set("notas", e.target.value)} maxLength={600} rows={3} />}
        </Field>
        {error ? (
          <p className="text-[13px] text-danger sm:col-span-2" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
