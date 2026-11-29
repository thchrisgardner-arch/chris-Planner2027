"use client";

/**
 * Inventario (C5): productos con precio, costo y existencias; la alerta de Centavo cuando algo se acaba;
 * entradas («llegó mercancía», con la opción de anotar lo que le quedaste debiendo al proveedor) y ajustes
 * por conteo. Las existencias las pone el servidor: aquí nunca se escriben a mano.
 */
import { useMemo, useState } from "react";
import { ClipboardCheck, MessageCircle, PackagePlus, Pencil, Plus, Search, Truck } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { enlaceWhatsApp, formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { UNIDADES, alertaCentavo, estadoExistencias, formatoCantidad, leerCantidad, margenProducto, productosPorAcabarse, valorInventario } from "@/lib/negocio/inventario";
import type { MovimientoInventario, Producto, UnidadProducto } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta, nombreVisible } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { BarrasHorizontales } from "@/components/graficas";
import { filasExistencias } from "@/lib/negocio/graficas";
import { hoyNegocio } from "../cobros/piezas";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

export function Inventario() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

/** Si el módulo está apagado, lo dice (nunca borra datos) */
export function ModuloInventarioApagado() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-[17px] font-bold">El módulo de inventario y proveedores está apagado</p>
      <p className="mt-2 text-[13.5px] text-muted">Enciéndelo en «Mi negocio», en la sección de módulos.</p>
    </div>
  );
}

function Contenido() {
  const { datos } = useNegocio();
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const [busqueda, setBusqueda] = useState("");
  const [verInactivos, setVerInactivos] = useState(false);
  const [producto, setProducto] = useState<Producto | true | null>(null);
  const [entrada, setEntrada] = useState<string | true | null>(null);
  const [ajuste, setAjuste] = useState<Producto | null>(null);
  const inv = datos?.inventario;
  const productos = useMemo(() => inv?.productos ?? [], [inv]);
  const bajos = useMemo(() => productosPorAcabarse(productos), [productos]);
  const existencias = useMemo(() => filasExistencias(productos), [productos]);
  const lista = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return productos.filter((p) => (verInactivos || p.activo) && (!q || p.nombre.toLocaleLowerCase("es").includes(q)));
  }, [productos, busqueda, verInactivos]);

  if (!datos) return null;
  if (!datos.negocio.modulos_activos.inventario) return <ModuloInventarioApagado />;
  if (!inv) return null;
  const valor = valorInventario(productos);
  const sinCosto = productos.filter((p) => p.activo && p.costo === null).length;

  return (
    <>
      <PageHeader title="Inventario" subtitle="Lo que tienes, lo que se acaba y lo que te deja cada producto.">
        {edita ? (
          <>
            <Button variant="secondary" onClick={() => setEntrada(true)} disabled={!productos.length}>
              <PackagePlus size={18} /> Llegó mercancía
            </Button>
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setProducto(true)}>
              <Plus size={18} /> Nuevo producto
            </button>
          </>
        ) : null}
      </PageHeader>

      {productos.length ? <AlertaCentavo bajos={bajos} edita={edita} onEntrada={(id) => setEntrada(id)} /> : null}

      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Cifra etiqueta="Productos activos" valor={String(productos.filter((p) => p.activo).length)} />
        <Cifra etiqueta="Por pedir" valor={String(bajos.length)} />
        <Cifra etiqueta="Vale a costo" valor={formatoKpi(valor)} ayuda={sinCosto ? `${sinCosto} ${sinCosto === 1 ? "producto no tiene" : "productos no tienen"} costo.` : undefined} />
      </div>

      {existencias.length ? (
        <section className="card animate-in mb-3 p-5 sm:p-6" aria-label="Qué se va a acabar">
          <BarrasHorizontales
            espacio="negocio"
            titulo="¿Qué se va a acabar?"
            nombreReferencia="El mínimo de cada producto"
            resumen={bajos.length ? `${bajos.length} ${bajos.length === 1 ? "producto está" : "productos están"} en el mínimo o agotados: ${bajos.map((p) => p.nombre).join(", ")}` : "Todo está por encima del mínimo"}
            filas={existencias}
          />
          <p className="mt-2 text-[12px] text-muted">Cada barra se mide contra el mínimo de ese producto. Los que no tienen mínimo no salen aquí.</p>
        </section>
      ) : null}

      {productos.length ? (
        <section className="card animate-in p-2 sm:p-3" aria-labelledby="lista-productos">
          <h2 id="lista-productos" className="sr-only">
            Productos
          </h2>
          <div className="flex flex-wrap items-center gap-3 px-2 pb-2 pt-1">
            <label className="relative block min-w-[200px] flex-1">
              <span className="sr-only">Buscar producto</span>
              <Search size={17} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto" className="pl-11" />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
              <input type="checkbox" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} className="h-4 w-4 cursor-pointer accent-[var(--color-fg)]" />
              Ver desactivados
            </label>
          </div>
          <ul className="flex flex-col">
            {lista.map((p) => (
              <FilaProducto key={p.id} p={p} edita={edita} onEditar={() => setProducto(p)} onAjustar={() => setAjuste(p)} />
            ))}
          </ul>
          {!lista.length ? <p className="px-3 py-6 text-center text-[14px] text-muted">Ningún producto coincide con «{busqueda}».</p> : null}
        </section>
      ) : (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <Asistente id="centavo" size={72} decorativo animado pose="feliz" />
          <p className="text-[16px] font-bold">Crea tu primer producto</p>
          <p className="max-w-md text-[14px] text-muted">Nombre, precio y cuántos tienes. Centavo te avisa cuando se esté acabando y las ventas lo descuentan solas.</p>
          {edita ? (
            <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setProducto(true)}>
              <Plus size={18} /> Nuevo producto
            </button>
          ) : null}
        </div>
      )}

      <Movimientos movimientos={inv.movimientos} />

      {producto ? <ModalProducto producto={producto === true ? null : producto} onClose={() => setProducto(null)} /> : null}
      {entrada ? <ModalEntrada productoInicial={entrada === true ? null : entrada} onClose={() => setEntrada(null)} /> : null}
      {ajuste ? <ModalAjuste producto={ajuste} onClose={() => setAjuste(null)} /> : null}
    </>
  );
}

function Cifra({ etiqueta, valor, ayuda }: { etiqueta: string; valor: string; ayuda?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13px] text-muted">{etiqueta}</p>
      <p className="figure mt-1 text-[28px] font-bold leading-tight">{valor}</p>
      {ayuda ? <p className="mt-1 text-[12px] text-muted">{ayuda}</p> : null}
    </div>
  );
}

/** Centavo avisa lo que se acaba y arma el pedido por WhatsApp para el proveedor */
function AlertaCentavo({ bajos, edita, onEntrada }: { bajos: Producto[]; edita: boolean; onEntrada: (productoId: string) => void }) {
  const { datos } = useNegocio();
  const texto = alertaCentavo(bajos);
  const proveedores = datos?.inventario?.proveedores.filter((p) => p.whatsapp) ?? [];
  const pedido = `Hola, quiero hacer un pedido para ${datos?.negocio.nombre ?? "mi negocio"}:\n${bajos.map((p) => `• ${p.nombre}`).join("\n")}\nGracias.`;
  return (
    <section className="card animate-in mb-3 p-5 sm:p-6" style={{ background: "var(--char-cobalt-soft)" }} aria-labelledby="alerta-centavo">
      <div className="flex items-start gap-3">
        <Asistente id="centavo" size={60} decorativo animado pose={bajos.length ? "preocupado" : "feliz"} />
        <div className="min-w-0" style={{ color: "var(--char-cobalt-ink)" }}>
          <h2 id="alerta-centavo" className="text-[16px] font-bold">
            {bajos.length ? "Algo se está acabando" : "Todo bien surtido"}
          </h2>
          <p className="mt-1 text-[13.5px] leading-snug">{texto ?? "Ningún producto está en su mínimo. Centavo te avisa cuando toque pedir."}</p>
        </div>
      </div>
      {bajos.length ? (
        <>
          <ul className="mt-4 flex flex-wrap gap-2">
            {bajos.map((p) => (
              <li key={p.id}>
                {edita ? (
                  <button type="button" onClick={() => onEntrada(p.id)} className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full bg-bg px-3 py-1.5 text-[13.5px] hover:bg-elev" title="Registrar que llegó">
                    <span className="font-medium">{p.nombre}</span>
                    <span className="text-muted">{p.existencias <= 0 ? "agotado" : `quedan ${formatoCantidad(p.existencias, p.unidad)}`}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full bg-bg px-3 py-1.5 text-[13.5px]">
                    <span className="font-medium">{p.nombre}</span>
                    <span className="text-muted">{p.existencias <= 0 ? "agotado" : `quedan ${formatoCantidad(p.existencias, p.unidad)}`}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {edita ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {proveedores.slice(0, 2).map((pv) => (
                <a key={pv.id} href={enlaceWhatsApp(pv.whatsapp, pedido)} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex h-10 items-center gap-2 rounded-full bg-fg px-4 text-[13.5px] font-medium text-on-fg">
                  <MessageCircle size={16} /> Pedir a {pv.nombre}
                </a>
              ))}
              <Link href="/negocio/proveedores" className="focus-ring inline-flex h-10 items-center gap-2 rounded-full bg-bg px-4 text-[13.5px] font-medium">
                <Truck size={16} /> Proveedores
              </Link>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function FilaProducto({ p, edita, onEditar, onAjustar }: { p: Producto; edita: boolean; onEditar: () => void; onAjustar: () => void }) {
  const estado = estadoExistencias(p);
  const margen = margenProducto(p.precio, p.costo);
  return (
    <li className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] px-3 py-3 hover:bg-bg-2", !p.activo && "opacity-60")}>
      <div className="min-w-0 flex-1 basis-[180px]">
        <p className="text-[15px] font-medium">
          {p.nombre}
          {!p.activo ? <span className="ml-2 text-[12px] font-normal text-muted">(desactivado)</span> : null}
        </p>
        <p className="text-[12.5px] text-muted">
          {formatoMonto(p.precio)} por {UNIDADES.find((u) => u.id === p.unidad)?.nombre}
          {margen ? ` · te deja ${formatoMonto(margen.ganancia)} (${margen.pct.toLocaleString("es-CO")} %)` : p.costo === null ? " · sin costo" : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {estado !== "ok" ? <EtiquetaEstado estado={estado === "agotado" ? "late" : "warn"}>{estado === "agotado" ? "Agotado" : "Por pedir"}</EtiquetaEstado> : null}
        <p className="num min-w-[96px] text-right text-[15px] font-bold">{formatoCantidad(p.existencias, p.unidad)}</p>
      </div>
      {edita ? (
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Ajustar las existencias de ${p.nombre}`} title="Ajustar por conteo" onClick={onAjustar}>
            <ClipboardCheck size={16} />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Editar ${p.nombre}`} onClick={onEditar}>
            <Pencil size={15} />
          </Button>
        </div>
      ) : null}
    </li>
  );
}

const TIPO_MOV: Record<MovimientoInventario["tipo"], string> = { entrada: "Entrada", venta: "Venta", ajuste: "Ajuste", anulacion: "Venta anulada" };

function Movimientos({ movimientos }: { movimientos: MovimientoInventario[] }) {
  const { datos } = useNegocio();
  const [todos, setTodos] = useState(false);
  if (!movimientos.length) return null;
  const visibles = todos ? movimientos.slice(0, 50) : movimientos.slice(0, 8);
  const prod = (id: string) => datos?.inventario?.productos.find((p) => p.id === id);
  const prov = (id: string | null) => (id ? datos?.inventario?.proveedores.find((p) => p.id === id)?.nombre : null);
  const quien = (uid: string) => nombreVisible(datos?.miembros.find((m) => m.user_id === uid)?.nombre_visible, "Alguien del equipo");
  return (
    <section className="card animate-in mt-3 p-5 sm:p-6" aria-labelledby="movimientos-inventario">
      <h2 id="movimientos-inventario" className="text-[16px] font-bold">
        Últimos movimientos
      </h2>
      <ul className="mt-3 flex flex-col divide-y divide-line">
        {visibles.map((m) => {
          const p = prod(m.producto_id);
          return (
            <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2.5 text-[14px]">
              <span className="min-w-0">
                <span className="font-medium">{TIPO_MOV[m.tipo]}</span> · {p?.nombre ?? "Producto"}
                <span className="block text-[12.5px] text-muted">
                  {fechaCorta(m.created_at)} · {quien(m.creado_por)}
                  {prov(m.proveedor_id) ? ` · ${prov(m.proveedor_id)}` : ""}
                  {m.nota ? ` · ${m.nota}` : ""}
                </span>
              </span>
              <span className={cn("num font-bold", m.cantidad < 0 && "text-muted")}>
                {m.cantidad > 0 ? "+" : "−"}
                {formatoCantidad(Math.abs(m.cantidad), p?.unidad ?? "unidad")}
              </span>
            </li>
          );
        })}
      </ul>
      {movimientos.length > 8 ? (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setTodos(!todos)}>
          {todos ? "Ver menos" : "Ver más"}
        </Button>
      ) : null}
    </section>
  );
}

/* ───────── Modales ───────── */

function ModalProducto({ producto, onClose }: { producto: Producto | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [precio, setPrecio] = useState(producto ? String(producto.precio / 100) : "");
  const [costo, setCosto] = useState(producto?.costo !== null && producto?.costo !== undefined ? String(producto.costo / 100) : "");
  const [unidad, setUnidad] = useState<UnidadProducto>(producto?.unidad ?? "unidad");
  const [minimo, setMinimo] = useState(producto?.minimo !== null && producto?.minimo !== undefined ? String(producto.minimo).replace(".", ",") : "");
  const [iniciales, setIniciales] = useState("");
  const [activo, setActivo] = useState(producto?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const vPrecio = leerMonto(precio);
  const vCosto = costo.trim() ? leerMonto(costo) : null;
  const margen = vPrecio ? margenProducto(vPrecio, vCosto) : null;

  const guardar = async () => {
    if (!datos) return;
    if (!nombre.trim()) return setError("Escribe el nombre del producto.");
    if (vPrecio === null) return setError("Escribe el precio de venta.");
    const vMin = minimo.trim() ? leerCantidad(minimo) : null;
    if (minimo.trim() && (vMin === null || vMin < 0)) return setError("Revisa el mínimo.");
    const vIni = iniciales.trim() ? leerCantidad(iniciales) : 0;
    if (vIni === null || vIni < 0) return setError("Revisa cuántos tienes.");
    setGuardando(true);
    try {
      await adaptador.guardarProducto(datos.negocio.id, producto?.id ?? null, { nombre: nombre.trim(), precio: vPrecio, costo: vCosto, unidad, minimo: vMin, activo }, vIni);
      await recargar();
      toast(producto ? "Producto guardado." : "Producto creado.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={producto ? `Editar ${producto.nombre}` : "Nuevo producto"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
            Guardar
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">
          {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Ej.: Arroz" autoFocus />}
        </Field>
        <Field label="Se vende por">
          {(id) => (
            <select id={id} value={unidad} onChange={(e) => setUnidad(e.target.value as UnidadProducto)} className={claseSelect}>
              {UNIDADES.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Precio de venta" hint={vPrecio !== null ? `${formatoMonto(vPrecio)} por ${UNIDADES.find((u) => u.id === unidad)?.nombre}` : undefined}>
          {(id) => <Input id={id} value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="numeric" placeholder="$ 2.800" />}
        </Field>
        <Field label="Costo (opcional)" hint={margen ? `Te deja ${formatoMonto(margen.ganancia)} por unidad (${margen.pct.toLocaleString("es-CO")} %).` : "Lo que te cuesta a ti. No lo ven los vendedores."}>
          {(id) => <Input id={id} value={costo} onChange={(e) => setCosto(e.target.value)} inputMode="numeric" placeholder="$ 2.100" />}
        </Field>
        <Field label="Avísame cuando queden (opcional)" hint="Centavo te avisa al llegar a este mínimo.">
          {(id) => <Input id={id} value={minimo} onChange={(e) => setMinimo(e.target.value)} inputMode="decimal" placeholder="Ej.: 10" />}
        </Field>
        {producto ? (
          <div className="flex items-center gap-3 sm:col-span-2">
            <Switch checked={activo} onChange={setActivo} label="Producto activo" />
            <span className="text-[13.5px]">
              Activo <span className="block text-[12px] text-muted">Desactivado no aparece al vender. Nada se borra.</span>
            </span>
          </div>
        ) : (
          <Field label="¿Cuántos tienes hoy?" hint="Entra como existencias iniciales.">
            {(id) => <Input id={id} value={iniciales} onChange={(e) => setIniciales(e.target.value)} inputMode="decimal" placeholder="0" />}
          </Field>
        )}
      </div>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

/** Llegó mercancía: suma existencias y, si quedaste debiendo, anota la deuda con el proveedor */
function ModalEntrada({ productoInicial, onClose }: { productoInicial: string | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const inv = datos!.inventario!;
  const [productoId, setProductoId] = useState(productoInicial ?? inv.productos.find((p) => p.activo)?.id ?? "");
  const [cantidad, setCantidad] = useState("");
  const [proveedorId, setProveedorId] = useState(inv.proveedores[0]?.id ?? "");
  const [debo, setDebo] = useState(false);
  const [montoDeuda, setMontoDeuda] = useState("");
  const [vence, setVence] = useState(addDays(hoyNegocio(), 8));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const p = inv.productos.find((x) => x.id === productoId);
  const vCant = leerCantidad(cantidad);
  // Sugerencia de lo que se debe: cantidad × costo
  const sugerido = p?.costo && vCant ? Math.round(p.costo * vCant) : null;

  const guardar = async () => {
    if (!datos || !p) return setError("Elige el producto.");
    if (vCant === null || vCant <= 0) return setError("Escribe cuánto llegó.");
    const deuda = debo ? (montoDeuda.trim() ? leerMonto(montoDeuda) : sugerido) : null;
    if (debo && (!deuda || deuda <= 0)) return setError("Escribe cuánto le quedaste debiendo.");
    if (debo && !proveedorId) return setError("Elige el proveedor al que le debes.");
    setGuardando(true);
    try {
      await adaptador.registrarMovimientoInventario(datos.negocio.id, { producto_id: p.id, tipo: "entrada", cantidad: vCant, proveedor_id: proveedorId || null, nota: null });
      if (debo && deuda) await adaptador.guardarDeudaProveedor(datos.negocio.id, null, { proveedor_id: proveedorId, concepto: `${p.nombre} · ${formatoCantidad(vCant, p.unidad)}`, monto: deuda, vence_en: vence || null });
      await recargar();
      toast(debo ? "Entrada y deuda anotadas." : "Entrada anotada.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Llegó mercancía"
      description="Suma a las existencias. Si no pagaste de contado, anota lo que quedaste debiendo."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar} disabled={guardando}>
            Anotar entrada
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Producto">
          {(id) => (
            <select id={id} value={productoId} onChange={(e) => setProductoId(e.target.value)} className={claseSelect}>
              {inv.productos
                .filter((x) => x.activo)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nombre}
                  </option>
                ))}
            </select>
          )}
        </Field>
        <Field label={`¿Cuánto llegó?${p ? ` (${UNIDADES.find((u) => u.id === p.unidad)?.plural})` : ""}`} hint={p ? `Hoy hay ${formatoCantidad(p.existencias, p.unidad)}.` : undefined}>
          {(id) => <Input id={id} value={cantidad} onChange={(e) => setCantidad(e.target.value)} inputMode="decimal" placeholder="Ej.: 24" autoFocus />}
        </Field>
        <Field label="Proveedor (opcional)" className="sm:col-span-2">
          {(id) => (
            <select id={id} value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} className={claseSelect}>
              <option value="">Sin proveedor</option>
              {inv.proveedores.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          )}
        </Field>
        <label className="flex cursor-pointer items-center gap-3 text-[14px] sm:col-span-2">
          <input type="checkbox" checked={debo} onChange={(e) => setDebo(e.target.checked)} className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-fg)]" />
          Le quedé debiendo al proveedor
        </label>
        {debo ? (
          <>
            <Field label="¿Cuánto le debes?" hint={sugerido ? `Con el costo del producto serían ${formatoMonto(sugerido)}.` : undefined}>
              {(id) => <Input id={id} value={montoDeuda} onChange={(e) => setMontoDeuda(e.target.value)} inputMode="numeric" placeholder={sugerido ? formatoMonto(sugerido) : "$ 0"} />}
            </Field>
            <Field label="¿Cuándo le pagas?">{(id) => <Input id={id} type="date" value={vence} onChange={(e) => setVence(e.target.value)} />}</Field>
          </>
        ) : null}
      </div>
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

/** Ajuste por conteo: la persona dice cuántos hay de verdad y se registra la diferencia */
function ModalAjuste({ producto, onClose }: { producto: Producto; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [conteo, setConteo] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const real = leerCantidad(conteo);
  const delta = real !== null ? Math.round((real - producto.existencias) * 100) / 100 : null;

  const guardar = async () => {
    if (!datos) return;
    if (real === null || real < 0) return setError("Escribe cuántos contaste.");
    if (!delta) return onClose();
    try {
      await adaptador.registrarMovimientoInventario(datos.negocio.id, { producto_id: producto.id, tipo: "ajuste", cantidad: delta, proveedor_id: null, nota: nota.trim() || "Conteo" });
      await recargar();
      toast("Existencias ajustadas.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Contar ${producto.nombre}`}
      description={`Según Poku Poku hay ${formatoCantidad(producto.existencias, producto.unidad)}. Si contaste otra cosa, se corrige con un ajuste (queda registrado).`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar}>
            Guardar conteo
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="¿Cuántos hay de verdad?" hint={delta ? `${delta > 0 ? "Sobran" : "Faltan"} ${formatoCantidad(Math.abs(delta), producto.unidad)}.` : undefined}>
          {(id) => <Input id={id} value={conteo} onChange={(e) => setConteo(e.target.value)} inputMode="decimal" autoFocus />}
        </Field>
        <Field label="Nota (opcional)">{(id) => <Input id={id} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Ej.: Se dañaron dos" />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
