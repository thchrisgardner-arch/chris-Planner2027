"use client";

/**
 * Ventas (D1).
 *  - Dueño, admin y contador: resumen del día, lista con filtros (día, medio, local, caja, vendedor) y
 *    detalle con anulación (solo dueño y admin).
 *  - Miembro con «Puede registrar ventas»: su caja (abrir y cerrar), venta rápida y sus ventas de hoy.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, LockOpen, MoonStar, Plus, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/misc";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede, puedeVender } from "@/lib/negocio/permisos";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { MEDIOS_VENTA, RANGOS, filtrarVentas, fraseResumen, horaBogota, porDia, resumenVentas, ventasPorVendedor, type FiltroVentas, type Rango } from "@/lib/negocio/ventas";
import { Avatar } from "../PerfilMiembro";
import type { CajaParaVender, MedioPago, MostradorVentas, Venta } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { abrirPorUrl, fechaCorta, nombreVisible } from "../comun";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { ModalAbrirCaja, ModalCerrarCaja, ModalDetalleVenta, ModalVenta } from "./modales";
import { ModalCerrarDia } from "./CerrarDia";
import { BarraApilada, BarrasRango, Diferido, MapaCalor, pesosLargos, type TonoParte } from "@/components/graficas";
import { calorFranjas, FRANJAS, porMedio, rangoPorDiaSemana } from "@/lib/negocio/graficas";

/** Cada medio con su tono (fijo: el color sigue al medio, no a su puesto) */
const TONO_MEDIO: Partial<Record<MedioPago, TonoParte>> = { efectivo: "tinta", nequi: "acento", breb: "destacar", tarjeta: "acento-suave" };

/** ¿Qué días y horas vendo más? Últimas 4 semanas: el rango de cada día y el mapa por franja */
function CuandoVendoMas({ ventas, hoy }: { ventas: Venta[]; hoy: string }) {
  const rangos = useMemo(() => rangoPorDiaSemana(ventas, hoy, 4), [ventas, hoy]);
  const calor = useMemo(() => calorFranjas(ventas, hoy, 28), [ventas, hoy]);
  const conDatos = rangos.filter((r) => r.dias > 0 && r.max > 0);
  const mejor = conDatos.length ? conDatos.reduce((a, b) => (b.medio > a.medio ? b : a)) : null;
  let celda: { f: number; d: number } | null = null;
  calor.forEach((fila, i) => fila.forEach((x, j) => { if (x > 0 && (!celda || x > calor[celda.f][celda.d])) celda = { f: i, d: j }; }));
  const pico = celda as { f: number; d: number } | null;
  const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábados", "domingos"];
  return (
    <section className="card animate-in p-5 sm:p-6" aria-labelledby="cuando-vendo">
      <h2 id="cuando-vendo" className="text-[16px] font-bold">
        ¿Qué días y horas vendo más?
      </h2>
      <p className="mt-1 text-[13px] text-muted">
        Últimas 4 semanas.
        {mejor ? (
          <>
            {" "}
            Los <span className="font-bold text-fg">{DIAS_LARGOS[DIAS.indexOf(mejor.etiqueta)]}</span> vendes en promedio {pesosLargos(mejor.medio)}.
            {pico ? (
              <>
                {" "}
                Tu franja más fuerte: <span className="font-bold text-fg">{FRANJAS[pico.f].nombre.toLowerCase()}</span> ({FRANJAS[pico.f].horas}).
              </>
            ) : null}
          </>
        ) : null}
      </p>
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BarrasRango
          espacio="negocio"
          titulo="Lo que vendes cada día"
          resumen={mejor ? `El mejor día suele ser el ${mejor.detalle}: entre ${pesosLargos(mejor.min)} y ${pesosLargos(mejor.max)}` : "Todavía no hay ventas de las últimas 4 semanas"}
          datos={conDatos.length ? rangos.map((r) => ({ etiqueta: r.etiqueta, min: r.min, max: r.max, medio: r.medio, detalle: r.detalle })) : []}
        />
        <MapaCalor
          espacio="negocio"
          titulo="Por franja del día"
          resumen={pico ? `Franja más fuerte: ${FRANJAS[pico.f].nombre.toLowerCase()} de los ${DIAS_LARGOS[pico.d]}` : "Todavía no hay ventas de las últimas 4 semanas"}
          filas={FRANJAS.map((x) => x.nombre)}
          columnas={DIAS}
          valores={calor}
        />
      </div>
    </section>
  );
}

export function VentasPantalla() {
  const { datos } = useNegocio();
  if (!datos) return null;
  if (!datos.negocio.modulos_activos.caja_dia) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-bold">El módulo de caja del día está apagado</p>
        <p className="mt-2 text-[13.5px] text-muted">{puede(datos.yo.rol, "editar_negocio") ? "Puedes encenderlo en «Mi negocio», en la sección de módulos." : "Pídele al dueño del negocio que lo encienda."}</p>
      </div>
    );
  }
  if (!puede(datos.yo.rol, "ver_dinero") && !puedeVender(datos.yo)) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-medium">Esta sección no es para tu rol</p>
        <p className="mt-2 text-[13.5px] text-muted">Si atiendes el mostrador, pídele al dueño que te active «Puede registrar ventas».</p>
      </div>
    );
  }
  return <Contenido />;
}

/** Cajas (para vender, sin el esperado) y mis ventas de hoy: sirve a todos los que venden */
function useMostrador() {
  const { datos, adaptador } = useNegocio();
  const { toast } = useFeedback();
  const [m, setM] = useState<MostradorVentas | null>(null);
  const negocioId = datos?.negocio.id;
  const vende = puedeVender(datos?.yo);
  const cargar = useCallback(async () => {
    if (!negocioId || !vende) return;
    try {
      setM(await adaptador.mostradorVentas(negocioId));
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  }, [adaptador, negocioId, vende, toast]);
  useEffect(() => {
    // Las cajas se leen en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);
  return { m, cargar };
}

function Contenido() {
  const { datos, recargar } = useNegocio();
  const { m, cargar } = useMostrador();
  const [venta, setVenta] = useState(false);
  useEffect(() => {
    // Acceso rápido del Panel (?vender=1): abre el formulario al llegar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (abrirPorUrl("vender")) setVenta(true);
  }, []);
  const [abrir, setAbrir] = useState<string | true | null>(null);
  const [cerrar, setCerrar] = useState<CajaParaVender | null>(null);
  const [cerrarDia, setCerrarDia] = useState(false);
  const completo = puede(datos?.yo.rol, "ver_dinero");
  const vende = puedeVender(datos?.yo);
  const cajas = m?.cajas ?? [];
  const varios = new Set(cajas.map((c) => c.local_id)).size > 1;

  const actualizar = async () => {
    await Promise.all([cargar(), completo ? recargar() : Promise.resolve()]);
  };

  return (
    <>
      <PageHeader title="Ventas" subtitle={completo ? "Lo que vendes cada día, por medio de pago, local y caja." : "Registra tus ventas. Solo ves las tuyas de hoy."}>
        {completo ? (
          <Button variant="secondary" onClick={() => setCerrarDia(true)}>
            <MoonStar size={18} /> Cerrar el día
          </Button>
        ) : null}
        {vende ? (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setVenta(true)}>
            <Plus size={18} /> Nueva venta
          </button>
        ) : null}
      </PageHeader>

      {vende ? <BarraCajas cajas={cajas} varios={varios} cargando={!m} onAbrir={(id) => setAbrir(id ?? true)} onCerrar={setCerrar} /> : null}

      {completo ? <ListaCompleta /> : <MisVentasHoy ventas={m?.misVentasHoy ?? null} cajas={cajas} varios={varios} />}

      {venta ? <ModalVenta cajas={cajas} onClose={() => setVenta(false)} onVendida={() => void actualizar()} onAbrirCaja={() => { setVenta(false); setAbrir(true); }} /> : null}
      {abrir ? <ModalAbrirCaja cajas={cajas} cajaInicial={abrir === true ? undefined : abrir} onClose={() => setAbrir(null)} onListo={() => void actualizar()} /> : null}
      {cerrar ? <ModalCerrarCaja caja={cerrar} varios={varios} onClose={() => setCerrar(null)} onListo={() => void actualizar()} /> : null}
      {cerrarDia ? (
        <ModalCerrarDia
          cajasAbiertas={cajas.filter((c) => c.turno_id)}
          onClose={() => setCerrarDia(false)}
          onCerrarCaja={(c) => {
            setCerrarDia(false);
            setCerrar(c);
          }}
        />
      ) : null}
    </>
  );
}

/** Estado de las cajas: abierta desde…, con botones para abrir y cerrar */
function BarraCajas({ cajas, varios, cargando, onAbrir, onCerrar }: { cajas: CajaParaVender[]; varios: boolean; cargando: boolean; onAbrir: (cajaId?: string) => void; onCerrar: (c: CajaParaVender) => void }) {
  if (cargando) return <div className="mb-3 h-16 animate-pulse rounded-[24px] bg-card" aria-busy="true" />;
  if (!cajas.length) return <p className="card mb-3 p-5 text-[14px] text-muted">No hay cajas activas. El dueño las crea en «Locales y cajas».</p>;
  return (
    <ul className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Cajas">
      {cajas.map((c) => (
        <li key={c.caja_id} className="card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={c.turno_id ? { background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" } : undefined}>
            {c.turno_id ? <LockOpen size={18} aria-hidden /> : <Lock size={18} className="text-muted" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-bold">{varios ? `${c.local_nombre} · ${c.caja_nombre}` : c.caja_nombre}</p>
            <p className="text-[12.5px] text-muted">{c.turno_id && c.abierto_en ? `Abierta desde las ${horaBogota(c.abierto_en)}` : "Cerrada"}</p>
          </div>
          {c.turno_id ? (
            <Button size="sm" variant="secondary" onClick={() => onCerrar(c)}>
              Cerrar
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => onAbrir(c.caja_id)}>
              Abrir
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ───────── Dueño, admin y contador ───────── */

const FILTRO_INICIAL: FiltroVentas = { rango: "hoy", medio: "todos", localId: "todos", cajaId: "todas", vendedor: "todos", anuladas: false };

function ListaCompleta() {
  const { datos } = useNegocio();
  const [f, setF] = useState<FiltroVentas>(FILTRO_INICIAL);
  const [detalle, setDetalle] = useState<Venta | null>(null);
  const hoy = hoyNegocio();
  const v = datos?.ventas;
  const filtradas = useMemo(() => (v ? filtrarVentas(v.ventas, v.cajas, f, hoy) : []), [v, f, hoy]);
  const resumen = resumenVentas(filtradas);
  const dias = porDia(filtradas);
  const multi = !!datos?.negocio.modulos_activos.varios_locales;
  const varios = multi && (v?.locales.length ?? 0) > 1;
  const nombreDeCaja = (id: string) => {
    const c = v?.cajas.find((x) => x.id === id);
    const l = v?.locales.find((x) => x.id === c?.local_id);
    return c ? (varios ? `${l?.nombre} · ${c.nombre}` : c.nombre) : "Caja";
  };
  const nombreDe = (userId: string) => nombreVisible(datos?.miembros.find((mi) => mi.user_id === userId)?.nombre_visible, "Alguien del equipo");
  const vendedores = [...new Set((v?.ventas ?? []).map((x) => x.creado_por))];
  const cuando = RANGOS.find((r) => r.id === f.rango)!.nombre;
  // Por vendedor: con el mismo filtro pero sin elegir vendedor, para comparar a todo el equipo
  const porVendedor = useMemo(() => (v ? ventasPorVendedor(filtrarVentas(v.ventas, v.cajas, { ...f, vendedor: "todos" }, hoy)) : []), [v, f, hoy]);

  if (!v) return null;
  const medios = porMedio(filtradas, "0000-01-01", "9999-12-31");
  return (
    <>
      <section className="card animate-in mb-3 p-5 sm:p-6" aria-labelledby="resumen-ventas">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 id="resumen-ventas" className="text-[16px] font-bold">
              Vendido · {cuando.toLowerCase()}
            </h2>
            <p className={cn("figure mt-4 whitespace-nowrap text-[32px] font-bold sm:text-[44px]", !resumen.total && "text-dim")} title={formatoMonto(resumen.total)}>
              {formatoKpi(resumen.total)}
            </p>
            <p className="mt-2 text-[13.5px]">{fraseResumen(resumen, cuando === "Hoy" ? "Hoy" : cuando === "Ayer" ? "Ayer" : `En ${cuando.toLowerCase()}`)}</p>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-[13px]">
            {(
              [
                ["Ventas", String(resumen.cantidad)],
                ["Comisiones", formatoMonto(resumen.comision)],
                ["Te llega", formatoMonto(resumen.neto)],
              ] as const
            ).map(([k, val]) => (
              <div key={k} className="rounded-[16px] bg-bg-2 px-3 py-2.5">
                <dt className="text-muted">{k}</dt>
                <dd className="num mt-0.5 text-[15px] font-bold">{val}</dd>
              </div>
            ))}
          </dl>
        </div>
        {medios.length ? (
          <div className="mt-5">
            <BarraApilada
              espacio="negocio"
              titulo="¿Cómo me pagan?"
              resumen={`Cómo te pagaron ${cuando.toLowerCase()}: ${medios.map((m) => `${m.etiqueta} ${Math.round((m.valor / Math.max(1, medios.reduce((s, x) => s + x.valor, 0))) * 100)} %`).join(", ")}`}
              partes={medios.map((m) => ({ etiqueta: m.etiqueta, valor: m.valor, tono: TONO_MEDIO[m.medio] ?? "gris" }))}
            />
          </div>
        ) : null}
      </section>

      {multi && porVendedor.length > 1 ? (
        <section className="card animate-in mb-3 p-5 sm:p-6" aria-labelledby="por-vendedor">
          <h2 id="por-vendedor" className="text-[16px] font-bold">
            Por vendedor · {cuando.toLowerCase()}
          </h2>
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {porVendedor.map((g) => {
              const m = datos?.miembros.find((mi) => mi.user_id === g.creado_por);
              const pct = resumen.total ? Math.round((g.resumen.total / resumen.total) * 100) : 0;
              return (
                <li key={g.creado_por}>
                  <button
                    type="button"
                    onClick={() => setF({ ...f, vendedor: f.vendedor === g.creado_por ? "todos" : g.creado_por })}
                    aria-pressed={f.vendedor === g.creado_por}
                    className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-2 py-2.5 text-left hover:bg-bg-2"
                  >
                    {m ? <Avatar miembro={m} size={36} /> : null}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-medium">{nombreDe(g.creado_por)}</span>
                      <span className="block text-[12.5px] text-muted">
                        {g.resumen.cantidad} {g.resumen.cantidad === 1 ? "venta" : "ventas"} · {pct} % del total
                      </span>
                    </span>
                    <span className="num shrink-0 text-[16px] font-bold">{formatoMonto(g.resumen.total)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <Diferido alto={420} className="mb-3">
        <CuandoVendoMas ventas={v.ventas} hoy={hoy} />
      </Diferido>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented<Rango> value={f.rango} onChange={(rango) => setF({ ...f, rango })} options={RANGOS.map((r) => ({ value: r.id, label: r.nombre }))} />
        <Selector etiqueta="Medio" valor={f.medio} onCambio={(medio) => setF({ ...f, medio: medio as FiltroVentas["medio"] })} opciones={[["todos", "Todos los medios"], ...MEDIOS_VENTA.map((m) => [m.id, m.nombre] as [string, string])]} />
        {varios ? <Selector etiqueta="Local" valor={f.localId} onCambio={(localId) => setF({ ...f, localId, cajaId: "todas" })} opciones={[["todos", "Todos los locales"], ...v.locales.map((l) => [l.id, l.nombre] as [string, string])]} /> : null}
        {multi && v.cajas.length > 1 ? (
          <Selector
            etiqueta="Caja"
            valor={f.cajaId}
            onCambio={(cajaId) => setF({ ...f, cajaId })}
            opciones={[["todas", "Todas las cajas"], ...v.cajas.filter((c) => f.localId === "todos" || c.local_id === f.localId).map((c) => [c.id, nombreDeCaja(c.id)] as [string, string])]}
          />
        ) : null}
        {multi && vendedores.length > 1 ? <Selector etiqueta="Vendedor" valor={f.vendedor} onCambio={(vendedor) => setF({ ...f, vendedor })} opciones={[["todos", "Todo el equipo"], ...vendedores.map((u) => [u, nombreDe(u)] as [string, string])]} /> : null}
        <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-[13px]">
          <input type="checkbox" checked={f.anuladas} onChange={(e) => setF({ ...f, anuladas: e.target.checked })} className="h-4 w-4 cursor-pointer accent-[#0a0a0a]" />
          Ver anuladas
        </label>
      </div>

      {dias.length ? (
        <div className="flex flex-col gap-3">
          {dias.map((d) => (
            <section key={d.fecha} className="card p-2 sm:p-3" aria-label={`Ventas del ${fechaCorta(d.fecha)}`}>
              <div className="flex items-baseline justify-between gap-3 px-3 pb-1 pt-2">
                <h3 className="text-[14px] font-bold">{d.fecha === hoy ? "Hoy" : fechaCorta(d.fecha)}</h3>
                <p className="num text-[14px] font-bold">{formatoMonto(d.resumen.total)}</p>
              </div>
              <ul className="flex flex-col">
                {d.ventas.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => setDetalle(x)} className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[16px] px-3 py-2.5 text-left hover:bg-bg-2">
                      <span className="w-[72px] shrink-0 text-[12.5px] text-muted">{horaBogota(x.vendida_en)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px]">{MEDIOS_VENTA.find((mm) => mm.id === x.medio_pago)?.nombre}</span>
                        <span className="block text-[12px] text-muted">
                          {nombreDeCaja(x.caja_id)} · {nombreDe(x.creado_por)}
                          {x.anulada_en ? " · anulada" : ""}
                        </span>
                      </span>
                      <span className={cn("num shrink-0 text-right text-[15px] font-bold", x.anulada_en && "text-muted line-through")}>
                        {formatoMonto(x.monto)}
                        {x.comision ? <span className="block text-[11.5px] font-normal text-muted">llega {formatoMonto(x.neto)}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <ReceiptText size={28} aria-hidden />
          <p className="text-[16px] font-bold">No hay ventas con estos filtros</p>
          <p className="max-w-md text-[14px] text-muted">Abre una caja y registra la primera con «Nueva venta»: valor, cómo te pagaron y listo.</p>
        </div>
      )}

      {detalle ? <ModalDetalleVenta venta={detalle} caja={nombreDeCaja(detalle.caja_id)} vendedor={nombreDe(detalle.creado_por)} onClose={() => setDetalle(null)} /> : null}
    </>
  );
}

function Selector({ etiqueta, valor, onCambio, opciones }: { etiqueta: string; valor: string; onCambio: (v: string) => void; opciones: [string, string][] }) {
  return (
    <label className="inline-flex">
      <span className="sr-only">{etiqueta}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)} className="focus-ring h-9 cursor-pointer rounded-full bg-card px-3 text-[13px] font-medium">
        {opciones.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ───────── Mostrador: solo mis ventas de hoy ───────── */

function MisVentasHoy({ ventas, cajas, varios }: { ventas: Venta[] | null; cajas: CajaParaVender[]; varios: boolean }) {
  const r = resumenVentas(ventas ?? []);
  const nombreDeCaja = (id: string) => {
    const c = cajas.find((x) => x.caja_id === id);
    return c ? (varios ? `${c.local_nombre} · ${c.caja_nombre}` : c.caja_nombre) : "Caja";
  };
  return (
    <section className="card animate-in p-5 sm:p-6" aria-labelledby="mis-ventas">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="mis-ventas" className="text-[16px] font-bold">
          Tus ventas de hoy
        </h2>
        {r.cantidad ? <p className="num text-[15px] font-bold">{formatoMonto(r.total)}</p> : null}
      </div>
      {!ventas ? (
        <div className="mt-4 h-20 animate-pulse rounded-[16px] bg-bg-2" aria-busy="true" />
      ) : ventas.length ? (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {[...ventas].sort((a, b) => b.vendida_en.localeCompare(a.vendida_en)).map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-2.5 text-[14px]">
              <span className="w-[72px] shrink-0 text-[12.5px] text-muted">{horaBogota(x.vendida_en)}</span>
              <span className="min-w-0 flex-1">
                {MEDIOS_VENTA.find((mm) => mm.id === x.medio_pago)?.nombre}
                <span className="block text-[12px] text-muted">
                  {nombreDeCaja(x.caja_id)}
                  {x.anulada_en ? " · anulada por el dueño" : ""}
                </span>
              </span>
              <span className={cn("num shrink-0 font-bold", x.anulada_en && "text-muted line-through")}>{formatoMonto(x.monto)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[14px] text-muted">Todavía no has registrado ventas hoy.</p>
      )}
      <p className="mt-4 text-[12.5px] text-muted">Si te equivocas, avísale al dueño o a un administrador: ellos pueden anular la venta.</p>
    </section>
  );
}
