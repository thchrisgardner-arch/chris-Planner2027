"use client";

/**
 * Panel de negocio (D3): las cifras del día arriba, accesos rápidos y la actividad reciente.
 * Lo de plata solo lo ven dueño, admin y contador; los accesos dependen del rol y de los módulos.
 */
import { useMemo } from "react";
import { ArrowUpRight, ArrowLeftRight, FileText, HandCoins, Link2, NotebookPen, ReceiptText, Smartphone, Lock, Banknote, Wallet, MinusCircle } from "lucide-react";
import Link from "@/components/Enlace";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { Asistente } from "@/components/asistentes/Asistente";
import { alertaCentavo, productosPorAcabarse } from "@/lib/negocio/inventario";
import { puede, puedeVender } from "@/lib/negocio/permisos";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { actividadReciente, textoVariacion, ventasHoy, ventasSemana, type TipoActividad } from "@/lib/negocio/panel";
import { horaBogota, fechaBogota } from "@/lib/negocio/ventas";
import { cn } from "@/utils/cn";
import { fechaCorta } from "../comun";
import { hoyNegocio } from "../cobros/piezas";
import { useCaja } from "../caja/Caja";

/* ───────── Cifras del día ───────── */

export function PanelCifras() {
  const { datos } = useNegocio();
  const caja = useCaja(datos);
  const hoy = hoyNegocio();
  const ventas = datos?.ventas?.ventas ?? null;
  const conVentas = !!datos?.negocio.modulos_activos.caja_dia && !!ventas;
  const dHoy = useMemo(() => (ventas ? ventasHoy(ventas, hoy) : null), [ventas, hoy]);
  const dSemana = useMemo(() => (ventas ? ventasSemana(ventas, hoy) : null), [ventas, hoy]);
  if (!datos || !puede(datos.yo.rol, "ver_dinero")) return null;
  const dia = new Intl.DateTimeFormat("es-CO", { weekday: "long", timeZone: "America/Bogota" }).format(new Date(`${hoy}T12:00:00-05:00`));

  return (
    <div className={cn("mb-3 grid gap-3", conVentas ? "grid-cols-2 md:grid-cols-3" : "grid-cols-1")}>
      {caja ? (
        <Cifra
          etiqueta="Disponible hoy"
          valor={caja.disponible}
          ayuda={caja.bolsillo > 0 ? `Sin los ${formatoMonto(caja.bolsillo)} del bolsillo de impuestos.` : "Lo que tienes en caja hoy."}
          href="/negocio/caja"
          destacado
        />
      ) : null}
      {conVentas && dHoy ? <Cifra etiqueta="Vendido hoy" valor={dHoy.actual} ayuda={textoVariacion(dHoy, `el ${dia} pasado`) ?? "Sin ventas el mismo día de la semana pasada."} href="/negocio/ventas" tono={dHoy.variacionPct} /> : null}
      {conVentas && dSemana ? <Cifra etiqueta="Últimos 7 días" valor={dSemana.actual} ayuda={textoVariacion(dSemana, "los 7 anteriores") ?? "Todavía no hay una semana anterior para comparar."} href="/negocio/ventas" tono={dSemana.variacionPct} /> : null}
    </div>
  );
}

function Cifra({ etiqueta, valor, ayuda, href, destacado, tono }: { etiqueta: string; valor: number; ayuda: string; href: string; destacado?: boolean; tono?: number | null }) {
  return (
    <Link
      href={href}
      className={cn("card animate-in focus-ring flex min-w-0 flex-col p-4 transition-colors hover:bg-elev sm:p-6", destacado && "col-span-2 md:col-span-1")}
      style={destacado ? { background: "var(--char-cobalt)", color: "var(--char-ink)" } : undefined}
    >
      <span className="text-[14px] font-bold">{etiqueta}</span>
      <span className={cn("figure mt-3 whitespace-nowrap font-bold leading-none", destacado ? "text-[32px] sm:text-[40px]" : "text-[26px] sm:text-[40px]", valor < 0 && "text-[var(--status-late-ink)]")} title={formatoMonto(valor)}>
        {formatoKpi(valor)}
      </span>
      <span className={cn("mt-2 text-[13px]", !destacado && "text-muted", tono !== undefined && tono !== null && !destacado && (tono >= 0 ? "font-medium text-fg" : "font-medium text-[var(--status-late-ink)]"))}>{ayuda}</span>
    </Link>
  );
}

/* ───────── Accesos rápidos ───────── */

interface Acceso {
  href: string;
  texto: string;
  icono: React.ReactNode;
  demo?: boolean;
  pronto?: boolean;
}

export function AccesosRapidos() {
  const { datos } = useNegocio();
  if (!datos) return null;
  const m = datos.negocio.modulos_activos;
  const gestor = puede(datos.yo.rol, "editar_dinero");
  const vende = puedeVender(datos.yo);
  const accesos: Acceso[] = [
    ...(m.caja_dia && vende ? [{ href: "/negocio/ventas?vender=1", texto: "Vender", icono: <ReceiptText size={20} /> }] : []),
    ...(gestor && m.servicios ? [{ href: "/negocio/cotizaciones?nueva=1", texto: "Nueva cotización", icono: <FileText size={20} /> }] : []),
    ...(gestor ? [{ href: "/negocio/cobrar?nuevo=1", texto: "Cobrar por link", icono: <Link2 size={20} /> }] : []),
    ...(m.fiado && vende ? [{ href: "/negocio/fiado?nuevo=1", texto: "Nuevo fiado", icono: <NotebookPen size={20} /> }] : []),
    ...(gestor && !m.caja_dia ? [{ href: "/negocio/cobros", texto: "Cobros", icono: <HandCoins size={20} /> }] : []),
    ...(gestor && m.pagos_demo ? [{ href: "/negocio/transferir", texto: "Transferir", icono: <ArrowLeftRight size={20} />, demo: true }] : []),
    ...(gestor && m.pagos_demo ? [{ href: "/negocio/recargar", texto: "Recargar", icono: <Smartphone size={20} />, demo: true }] : []),
  ];
  if (!accesos.length) return null;
  return (
    <nav aria-label="Accesos rápidos" className="mb-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {accesos.map((a) => (
          <li key={a.href}>
            {a.pronto ? (
              <span className="card flex h-full flex-col items-center gap-2 p-3 text-center opacity-60" aria-disabled="true" title="Llega en la siguiente fase">
                <IconoAcceso>{a.icono}</IconoAcceso>
                <span className="text-[13px] font-medium leading-tight">{a.texto}</span>
                <span className="text-[11px] text-muted">{a.demo ? "Demo · pronto" : "Pronto"}</span>
              </span>
            ) : (
              <Link href={a.href} className="card focus-ring flex h-full flex-col items-center gap-2 p-3 text-center transition-colors hover:bg-elev">
                <IconoAcceso destacado>{a.icono}</IconoAcceso>
                <span className="text-[13px] font-medium leading-tight">{a.texto}</span>
                {a.demo ? <span className="text-[11px] text-muted">Demo</span> : null}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function IconoAcceso({ children, destacado }: { children: React.ReactNode; destacado?: boolean }) {
  return (
    <span className="grid h-12 w-12 place-items-center rounded-full" style={destacado ? { background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" } : { background: "var(--color-bg-2)" }}>
      {children}
    </span>
  );
}

/* ───────── Actividad reciente ───────── */

const ICONO: Record<TipoActividad, React.ReactNode> = {
  venta: <ReceiptText size={16} aria-hidden />,
  abono: <NotebookPen size={16} aria-hidden />,
  pago: <HandCoins size={16} aria-hidden />,
  link: <Link2 size={16} aria-hidden />,
  gasto: <MinusCircle size={16} aria-hidden />,
  cierre: <Lock size={16} aria-hidden />,
};

export function ActividadReciente({ className }: { className?: string }) {
  const { datos } = useNegocio();
  const items = useMemo(() => (datos ? actividadReciente(datos, 8) : []), [datos]);
  if (!datos || !puede(datos.yo.rol, "ver_dinero")) return null;
  const hoy = hoyNegocio();
  return (
    <section className={cn("card animate-in p-5 sm:p-6", className)} aria-labelledby="actividad">
      <h2 id="actividad" className="text-[16px] font-bold">
        Actividad reciente
      </h2>
      {items.length ? (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-3 py-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bg-2">{ICONO[it.tipo]}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px]">{it.texto}</span>
                <span className="block text-[12px] text-muted">{fechaBogota(it.fecha) === hoy ? `Hoy, ${horaBogota(it.fecha)}` : fechaCorta(it.fecha)}</span>
              </span>
              {it.monto !== null ? (
                <span className={cn("num shrink-0 text-[14px] font-bold", it.monto < 0 && "text-[var(--status-late-ink)]")}>
                  {it.monto < 0 ? "−" : "+"}
                  {formatoMonto(Math.abs(it.monto), it.moneda)}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-[14px] text-muted">
          <Wallet size={16} aria-hidden /> Cuando vendas, cobres o abones, lo ves aquí.
        </p>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
        <Banknote size={13} aria-hidden /> Poku Poku organiza tu plata; no la mueve ni la guarda.
      </p>
    </section>
  );
}

/* ───────── C5 · Centavo avisa lo que se acaba ───────── */

/** Tarjeta corta en el Panel: solo si hay productos por pedir (el detalle está en Inventario) */
export function AlertaInventarioPanel({ className }: { className?: string }) {
  const { datos } = useNegocio();
  const productos = datos?.inventario?.productos;
  const bajos = useMemo(() => productosPorAcabarse(productos ?? []), [productos]);
  if (!datos?.negocio.modulos_activos.inventario || !bajos.length) return null;
  return (
    <Link href="/negocio/inventario" className={cn("card focus-ring flex items-center gap-3 p-4 transition-colors hover:bg-elev sm:p-5", className)} style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
      <Asistente id="centavo" size={48} decorativo animado pose="preocupado" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">Toca pedir mercancía</span>
        <span className="block text-[13.5px]">{alertaCentavo(bajos)}</span>
      </span>
      <ArrowUpRight size={18} aria-hidden className="shrink-0" />
    </Link>
  );
}
