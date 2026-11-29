"use client";

/**
 * Inicio del negocio (simplificación, punto 3): máximo 4 bloques.
 *   (a) «Escribe como hablas» · (b) tarjeta protagonista (vendido hoy o disponible, con «Me deben»)
 *   (c) «Hoy te toca»: lo accionable, ordenado por urgencia, cada acción una vez · (d) actividad reciente.
 * Equipo, Tuerca y la configuración viven en «Más».
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CircleAlert, CircleCheck, FileText, HandCoins, Landmark, ListTodo, NotebookPen, Package, PartyPopper, ReceiptText, Sparkle, Truck, Wallet } from "lucide-react";
import Link from "@/components/Enlace";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { puede, puedeVender } from "@/lib/negocio/permisos";
import { filasCartera, formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { filasFiado, totalesFiado } from "@/lib/negocio/fiado";
import { hoyTeToca, type ItemHoy } from "@/lib/negocio/hoy";
import { textoVariacion, ventasHoy } from "@/lib/negocio/panel";
import type { Venta } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { fechaCorta } from "./comun";
import { hoyNegocio } from "./cobros/piezas";
import { useCaja } from "./caja/Caja";
import { ActividadReciente } from "./panel/Panel";
import { BarraCaptura } from "./captura/BarraCaptura";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";

export function InicioNegocio() {
  const { datos } = useNegocio();
  const caja = useCaja(datos);
  const hoy = hoyNegocio();
  const items = useMemo(() => (datos ? hoyTeToca(datos, hoy, caja?.alertas ?? []) : []), [datos, hoy, caja]);
  if (!datos) return null;
  const saludo = datos.yo.nombre_visible?.trim() ? `Hola, ${datos.yo.nombre_visible.trim()}` : "Hola";

  return (
    <>
      <div className="mb-4">
        <p className="text-[14px] text-muted">{saludo}</p>
        <h1 className="text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[38px]">{datos.negocio.nombre}</h1>
      </div>
      {/* (a) */}
      <BarraCaptura className="mb-3" />
      {/* (b) */}
      <Protagonista />
      {/* (c) */}
      <HoyTeToca items={items} />
      {/* (d) */}
      {puede(datos.yo.rol, "ver_dinero") ? <ActividadReciente className="mb-3" /> : null}
      <p className="mt-6 text-[12.5px] text-dim">Negocio creado el {fechaCorta(datos.negocio.created_at)}. Poku Poku te ayuda a organizarte; no reemplaza a tu contador.</p>
    </>
  );
}

/* ───────── (b) Tarjeta protagonista ───────── */

function Protagonista() {
  const { datos, adaptador } = useNegocio();
  const caja = useCaja(datos);
  const hoy = hoyNegocio();
  const [misVentas, setMisVentas] = useState<Venta[] | null>(null);
  const negocioId = datos?.negocio.id;
  const veDinero = puede(datos?.yo.rol, "ver_dinero");
  const vende = datos ? puedeVender(datos.yo) : false;
  const conCaja = !!datos?.negocio.modulos_activos.caja_dia;
  useEffect(() => {
    // El vendedor no ve los totales del negocio: solo sus ventas de hoy
    if (!negocioId || veDinero || !vende || !conCaja) return;
    adaptador.mostradorVentas(negocioId).then((m) => setMisVentas(m.misVentasHoy), () => undefined);
  }, [adaptador, negocioId, veDinero, vende, conCaja]);
  const meDeben = useMemo(() => {
    if (!datos?.cartera) return null;
    const cobros = filasCartera(datos.cartera, hoy).filter((f) => f.cobro.moneda === "COP");
    const fiado = datos.fiado && datos.negocio.modulos_activos.fiado ? totalesFiado(filasFiado(datos.fiado, datos.cartera.clientes, hoy)) : null;
    const vencido = cobros.filter((f) => f.semaforo === "late").reduce((s, f) => s + f.saldo, 0) + (fiado?.vencido ?? 0);
    return { total: cobros.reduce((s, f) => s + f.saldo, 0) + (fiado?.porCobrar ?? 0), vencido };
  }, [datos, hoy]);
  if (!datos) return null;

  const ventas = datos.ventas?.ventas ?? null;
  const hoyVentas = conCaja && ventas ? ventasHoy(ventas, hoy) : null;
  const variacion = hoyVentas ? textoVariacion(hoyVentas, "el mismo día de la semana pasada") : null;
  const activas = misVentas ? misVentas.filter((v) => !v.anulada_en) : null;

  // Qué cifra manda: vendido hoy (productos), las ventas propias (vendedor) o el disponible (servicios)
  const principal = hoyVentas
    ? { etiqueta: "Vendido hoy", valor: hoyVentas.actual, ayuda: variacion }
    : activas
      ? { etiqueta: "Tus ventas de hoy", valor: activas.reduce((s, v) => s + v.monto, 0), ayuda: `${activas.length} ${activas.length === 1 ? "venta" : "ventas"}` }
      : caja
        ? { etiqueta: "Disponible", valor: caja.disponible, ayuda: caja.bolsillo > 0 ? `Sin los ${formatoMonto(caja.bolsillo)} del bolsillo de impuestos` : "Lo que tienes hoy" }
        : null;
  const accionVender = conCaja && vende ? "/negocio/ventas?vender=1" : null;
  const gestor = puede(datos.yo.rol, "editar_dinero");
  const accionFiado = datos.negocio.modulos_activos.fiado && conCaja && (vende || gestor) ? (veDinero ? "/negocio/me-deben?ver=fiado&nuevo=1" : "/negocio/fiado?nuevo=1") : null;
  // Servicios: lo del día a día es cotizar y cobrar
  const acciones = [
    accionVender ? { href: accionVender, texto: "Vender", icono: <ReceiptText size={19} />, principal: true } : null,
    accionFiado ? { href: accionFiado, texto: "Fiado", icono: <NotebookPen size={19} />, principal: false } : null,
    !conCaja && gestor && datos.negocio.modulos_activos.servicios ? { href: "/negocio/cotizaciones?nueva=1", texto: "Cotizar", icono: <FileText size={19} />, principal: true } : null,
    !conCaja && gestor ? { href: "/negocio/cobrar?nuevo=1", texto: "Cobrar", icono: <HandCoins size={19} />, principal: false } : null,
  ].filter((a): a is NonNullable<typeof a> => !!a);
  if (!principal && !meDeben && !acciones.length) return null;

  return (
    <section className="card animate-in mb-3 grid grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-[1fr_auto]" aria-label="Cómo vas hoy">
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {principal ? (
          <div className="min-w-0">
            <p className="text-[14px] font-bold">{principal.etiqueta}</p>
            <p className="figure mt-2 whitespace-nowrap text-[40px] font-bold leading-none sm:text-[52px]" title={formatoMonto(principal.valor)}>
              {formatoKpi(principal.valor)}
            </p>
            {principal.ayuda ? <p className="mt-2 text-[13px] text-muted">{principal.ayuda}</p> : null}
          </div>
        ) : null}
        {meDeben ? (
          <Link href="/negocio/me-deben" className="focus-ring group min-w-0 rounded-[16px]">
            <p className="flex items-center gap-1 text-[14px] font-bold">
              Me deben <ArrowUpRight size={15} className="opacity-60 group-hover:opacity-100" aria-hidden />
            </p>
            <p className="figure mt-2 whitespace-nowrap text-[40px] font-bold leading-none sm:text-[52px]" title={formatoMonto(meDeben.total)}>
              {formatoKpi(meDeben.total)}
            </p>
            <p className={cn("mt-2 text-[13px]", meDeben.vencido ? "font-medium" : "text-muted")}>{meDeben.vencido ? `${formatoMonto(meDeben.vencido)} ya vencido` : "Nada vencido"}</p>
          </Link>
        ) : null}
      </div>
      {acciones.length ? (
        <div className="flex flex-row gap-2 md:min-w-[168px] md:flex-col md:justify-center">
          {acciones.map((a) =>
            a.principal ? (
              <Link key={a.href} href={a.href} className={cn(claseBotonCobalto, "h-12 flex-1 px-6 text-[15px] md:flex-none")} style={estiloBotonCobalto}>
                {a.icono} {a.texto}
              </Link>
            ) : (
              <Link key={a.href} href={a.href} className="focus-ring inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-elev px-6 text-[15px] font-medium hover:bg-line-strong md:flex-none">
                {a.icono} {a.texto}
              </Link>
            ),
          )}
        </div>
      ) : null}
    </section>
  );
}

/* ───────── (c) Hoy te toca ───────── */

const ICONO: Record<ItemHoy["tipo"], React.ComponentType<{ size?: number }>> = {
  cobro: HandCoins,
  fiado: NotebookPen,
  pago: Wallet,
  proveedor: Truck,
  mercancia: Package,
  tic: Landmark,
  caja: CircleAlert,
  tarea: ListTodo,
  cotizacion: FileText,
  paso: Sparkle,
};

const ESTADO: Record<ItemHoy["urgencia"], string | null> = { late: "Vencido", warn: "Pronto", ok: null };

function HoyTeToca({ items }: { items: ItemHoy[] }) {
  const [todos, setTodos] = useState(false);
  const visibles = todos ? items : items.slice(0, 6);
  return (
    <section className="card animate-in mb-3 p-5 sm:p-6" aria-labelledby="hoy-te-toca">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="hoy-te-toca" className="text-[17px] font-bold">
          Hoy te toca
        </h2>
        {items.length ? <span className="text-[13px] text-muted">{items.length === 1 ? "1 cosa" : `${items.length} cosas`}</span> : null}
      </div>
      {items.length ? (
        <ul className="flex flex-col gap-1.5">
          {visibles.map((i) => {
            const Icono = ICONO[i.tipo];
            // La caja habla del futuro: «Ojo», no «Vencido»
            const estado = i.tipo === "caja" ? (i.urgencia === "late" ? "Ojo" : "Atento") : ESTADO[i.urgencia];
            return (
              <li key={i.id}>
                <Link href={i.href} className="focus-ring flex items-center gap-3 rounded-[16px] bg-bg-2 px-3 py-3 transition-colors hover:bg-elev">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
                    style={i.urgencia === "ok" ? { background: "var(--color-card)" } : { background: `var(--status-${i.urgencia}-soft)`, color: `var(--status-${i.urgencia}-ink)` }}
                    aria-hidden
                  >
                    <Icono size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-medium">{i.titulo}</span>
                    <span className="block text-[12.5px] text-muted">
                      {estado ? (
                        <span className="font-medium" style={{ color: `var(--status-${i.urgencia}-ink)` }}>
                          {estado} ·{" "}
                        </span>
                      ) : null}
                      {i.detalle}
                    </span>
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-card px-3 py-1.5 text-[13px] font-medium sm:inline">{i.accion}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="flex items-center gap-2 rounded-[16px] bg-bg-2 px-4 py-4 text-[14px]">
          <PartyPopper size={18} aria-hidden /> Nada pendiente por hoy. Todo al día.
        </p>
      )}
      {items.length > 6 ? (
        <button type="button" onClick={() => setTodos(!todos)} className="focus-ring mt-3 inline-flex cursor-pointer items-center gap-1 rounded-full text-[13.5px] font-medium underline-offset-4 hover:underline">
          {todos ? "Ver menos" : `Ver las ${items.length - 6} que faltan`}
        </button>
      ) : null}
      {items.length && items.every((i) => i.urgencia === "ok") ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted">
          <CircleCheck size={14} aria-hidden /> Nada vencido.
        </p>
      ) : null}
    </section>
  );
}
