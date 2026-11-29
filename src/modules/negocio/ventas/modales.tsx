"use client";

/** Venta rápida (menos de 5 segundos), abrir y cerrar caja, y anular una venta. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { MEDIOS_VENTA, horaBogota, textoDiferencia } from "@/lib/negocio/ventas";
import type { CajaParaVender, MedioPago, ProductoParaVender, TarifaNegocio, Venta } from "@/lib/negocio/tipos";
import { formatoCantidad } from "@/lib/negocio/inventario";
import { Carrito, cantidadesValidas, totalCarrito, type LineaCarrito } from "./Carrito";
import { cn } from "@/utils/cn";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";

const CLAVE_CAJA = "poku:negocio-caja";

/** La caja que este dispositivo usa por defecto (para no elegirla en cada venta) */
export function cajaPreferida(cajas: CajaParaVender[]): CajaParaVender | null {
  let guardada: string | null = null;
  try {
    guardada = window.localStorage.getItem(CLAVE_CAJA);
  } catch {
    /* sin almacenamiento */
  }
  const abiertas = cajas.filter((c) => c.turno_id);
  return abiertas.find((c) => c.caja_id === guardada) ?? abiertas.find((c) => c.abierto_por_mi) ?? abiertas[0] ?? null;
}

export function recordarCaja(cajaId: string) {
  try {
    window.localStorage.setItem(CLAVE_CAJA, cajaId);
  } catch {
    /* sin almacenamiento */
  }
}

const nombreCaja = (c: CajaParaVender, varios: boolean) => (varios ? `${c.local_nombre} · ${c.caja_nombre}` : c.caja_nombre);

/* ───────── Venta rápida ───────── */

export function ModalVenta({ cajas, onClose, onVendida, onAbrirCaja }: { cajas: CajaParaVender[]; onClose: () => void; onVendida: () => void; onAbrirCaja: () => void }) {
  const { datos, adaptador } = useNegocio();
  const abiertas = cajas.filter((c) => c.turno_id);
  const variosLocales = new Set(cajas.map((c) => c.local_id)).size > 1;
  const [cajaId, setCajaId] = useState(cajaPreferida(cajas)?.caja_id ?? "");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<MedioPago>("efectivo");
  const [tarifas, setTarifas] = useState<TarifaNegocio[]>([]);
  const [tarifa, setTarifa] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ultimas, setUltimas] = useState<{ monto: number; medio: MedioPago }[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  // C5: con el módulo de inventario se puede vender eligiendo productos (descuenta existencias)
  const conInventario = !!datos?.negocio.modulos_activos.inventario;
  const [modo, setModo] = useState<"valor" | "productos">("valor");
  const [productos, setProductos] = useState<ProductoParaVender[]>([]);
  const [lineas, setLineas] = useState<LineaCarrito[]>([]);
  const negocioId = datos?.negocio.id;
  const cargarProductos = useMemo(
    () => () => {
      if (!negocioId || !conInventario) return;
      adaptador.productosParaVender(negocioId).then(setProductos, () => undefined);
    },
    [adaptador, negocioId, conInventario],
  );
  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);
  const totalProductos = totalCarrito(lineas, productos);

  useEffect(() => {
    if (!datos) return;
    let vivo = true;
    adaptador.tarifasMedioPago(datos.negocio.id).then((t) => vivo && setTarifas(t), () => undefined);
    return () => {
      vivo = false;
    };
  }, [adaptador, datos]);

  // Medios con comisión: se elige la tarifa (datáfono, link…). Efectivo, Nequi y Bre-B no cobran.
  const delMedio = useMemo(() => tarifas.filter((t) => t.medio === medio && (t.pct > 0 || t.fijo > 0)), [tarifas, medio]);
  const tarifaUsada = delMedio.find((t) => t.clave === tarifa) ?? delMedio[0] ?? null;

  const vender = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    const porProductos = modo === "productos";
    const items = porProductos ? cantidadesValidas(lineas) : null;
    const valor = porProductos ? totalProductos : leerMonto(monto);
    if (porProductos && !lineas.length) return setError("Agrega al menos un producto.");
    if (porProductos && !items) return setError("Revisa las cantidades.");
    if (!valor || valor <= 0) return setError("Escribe el valor de la venta.");
    if (!cajaId) return setError("Abre una caja para vender.");
    if (!datos) return;
    setGuardando(true);
    try {
      if (items) await adaptador.venderConProductos(datos.negocio.id, { caja_id: cajaId, items, medio_pago: medio, tarifa_clave: tarifaUsada?.clave ?? null });
      else await adaptador.registrarVenta(datos.negocio.id, { caja_id: cajaId, monto: valor, medio_pago: medio, tarifa_clave: tarifaUsada?.clave ?? null });
      recordarCaja(cajaId);
      setUltimas((u) => [{ monto: valor, medio }, ...u].slice(0, 3));
      setMonto("");
      setLineas([]);
      if (items) cargarProductos();
      setMedio("efectivo");
      onVendida();
      ref.current?.focus();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  };

  if (!abiertas.length) {
    return (
      <Modal open onClose={onClose} title="Nueva venta" description="Para vender, primero abre una caja con la plata con la que arrancas (la base).">
        <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={onAbrirCaja}>
          <LockOpen size={18} /> Abrir caja
        </button>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      confirmarDescarte={monto.trim() || lineas.length ? "¿Descartar esta venta?" : undefined}
      title="Nueva venta"
      description="Valor, cómo te pagaron y listo. Puedes registrar varias seguidas."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Terminar
          </Button>
          <button type="submit" form="form-venta" className={claseBotonCobalto} style={estiloBotonCobalto} disabled={guardando}>
            <Check size={18} /> {guardando ? "Guardando…" : "Registrar venta"}
          </button>
        </>
      }
    >
      <form id="form-venta" onSubmit={vender} className="flex flex-col gap-4">
        {conInventario ? (
          <ChoiceGroup<"valor" | "productos">
            value={modo}
            onChange={(v) => {
              setModo(v);
              setError(null);
            }}
            options={[
              { value: "valor", label: "Por valor" },
              { value: "productos", label: "Con productos" },
            ]}
          />
        ) : null}
        {modo === "productos" ? (
          <>
            <Carrito productos={productos} lineas={lineas} onCambio={setLineas} />
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-[13px] text-muted">Total</span>
              <span className="figure num text-[26px] font-bold">{formatoMonto(totalProductos)}</span>
            </p>
          </>
        ) : (
          <Field label="Valor de la venta">
            {(id) => <Input id={id} ref={ref} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 25.000" autoFocus className="num h-14 text-[26px] font-bold" />}
          </Field>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">¿Cómo te pagaron?</span>
          <ChoiceGroup<MedioPago> value={medio} onChange={setMedio} options={MEDIOS_VENTA.map((m) => ({ value: m.id, label: m.nombre }))} />
        </div>
        {delMedio.length ? (
          <Field label="Con qué" hint={tarifaUsada ? `Comisión ${tarifaUsada.pct.toLocaleString("es-CO")} %${tarifaUsada.fijo ? ` + ${formatoMonto(tarifaUsada.fijo * 100)}` : ""}${tarifaUsada.iva_sobre_comision ? " + IVA" : ""}${tarifaUsada.retencion_pct ? `, y retención de ${tarifaUsada.retencion_pct.toLocaleString("es-CO")} %` : ""}. En la caja entra lo que te llega.` : undefined}>
            {(id) => (
              <select id={id} value={tarifaUsada?.clave ?? ""} onChange={(e) => setTarifa(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                {delMedio.map((t) => (
                  <option key={t.clave} value={t.clave}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        {abiertas.length > 1 ? (
          <Field label="Caja">
            {(id) => (
              <select id={id} value={cajaId} onChange={(e) => setCajaId(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                {abiertas.map((c) => (
                  <option key={c.caja_id} value={c.caja_id}>
                    {nombreCaja(c, variosLocales)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : (
          <p className="text-[13px] text-muted">Caja: {nombreCaja(abiertas[0], variosLocales)}</p>
        )}
        {ultimas.length ? (
          <ul className="flex flex-col gap-1 rounded-[16px] bg-bg-2 p-3 text-[13.5px]" aria-live="polite">
            {ultimas.map((u, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check size={15} aria-hidden />
                <span className="num font-bold">{formatoMonto(u.monto)}</span>
                <span className="text-muted">{MEDIOS_VENTA.find((m) => m.id === u.medio)?.frase}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

/* ───────── Abrir caja ───────── */

export function ModalAbrirCaja({ cajas, cajaInicial, onClose, onListo }: { cajas: CajaParaVender[]; cajaInicial?: string; onClose: () => void; onListo: () => void }) {
  const { adaptador } = useNegocio();
  const { toast } = useFeedback();
  const cerradas = cajas.filter((c) => !c.turno_id);
  const variosLocales = new Set(cajas.map((c) => c.local_id)).size > 1;
  const [cajaId, setCajaId] = useState(cajaInicial ?? cerradas[0]?.caja_id ?? "");
  const [base, setBase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const abrir = async () => {
    const valor = base.trim() ? leerMonto(base) : 0;
    if (valor === null || valor < 0) return setError("Escribe la base en efectivo, o déjala en blanco si arrancas sin plata.");
    try {
      await adaptador.abrirCaja(cajaId, valor);
      recordarCaja(cajaId);
      toast("Caja abierta. ¡Buenas ventas!");
      onListo();
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Abrir caja"
      description="La base es el efectivo con el que arrancas (el cambio). Al cerrar se cuadra contra ella."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={abrir} disabled={!cajaId}>
            <LockOpen size={18} /> Abrir caja
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {cerradas.length > 1 ? (
          <Field label="Caja">
            {(id) => (
              <select id={id} value={cajaId} onChange={(e) => setCajaId(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                {cerradas.map((c) => (
                  <option key={c.caja_id} value={c.caja_id}>
                    {nombreCaja(c, variosLocales)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : cerradas[0] ? (
          <p className="text-[14px]">
            <span className="font-bold">{nombreCaja(cerradas[0], variosLocales)}</span>
          </p>
        ) : (
          <p className="text-[14px] text-muted">Todas las cajas están abiertas.</p>
        )}
        <Field label="Base en efectivo">{(id) => <Input id={id} value={base} onChange={(e) => setBase(e.target.value)} inputMode="numeric" placeholder="$ 50.000" autoFocus className="num text-[20px] font-bold" />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Cerrar caja ───────── */

export function ModalCerrarCaja({ caja, varios, onClose, onListo }: { caja: CajaParaVender; varios: boolean; onClose: () => void; onListo: () => void }) {
  const { adaptador } = useNegocio();
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ diferencia: number | null } | null>(null);

  const cerrar = async () => {
    const valor = leerMonto(contado);
    if (valor === null || valor < 0) return setError("Cuenta el efectivo de la caja y escribe cuánto hay.");
    try {
      const diferencia = await adaptador.cerrarCaja(caja.turno_id!, valor, nota);
      onListo();
      setResultado({ diferencia });
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  if (resultado) {
    const d = resultado.diferencia === null ? null : textoDiferencia(resultado.diferencia);
    return (
      <Modal open onClose={onClose} title="Caja cerrada" description={d ? "Este es el cuadre del turno." : "Listo. El dueño revisa el cuadre del turno."}>
        <div className="flex flex-col items-start gap-4">
          {d ? <EtiquetaEstado estado={d.estado}>{d.texto}</EtiquetaEstado> : null}
          <Button onClick={onClose}>Entendido</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Cerrar ${nombreCaja(caja, varios)}`}
      description="Cuenta el efectivo que hay en la caja (con la base) y escríbelo. El cuadre lo hace Poku Poku."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={cerrar}>
            <Lock size={18} /> Cerrar caja
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {caja.abierto_en ? <p className="text-[13.5px] text-muted">Abierta desde las {horaBogota(caja.abierto_en)}.</p> : null}
        <Field label="Efectivo contado">{(id) => <Input id={id} value={contado} onChange={(e) => setContado(e.target.value)} inputMode="numeric" placeholder="$ 400.000" autoFocus className="num text-[20px] font-bold" />}</Field>
        <Field label="Nota (opcional)">{(id) => <Input id={id} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Ej.: Pagué el hielo con la caja" />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Detalle y anulación de una venta ───────── */

export function ModalDetalleVenta({ venta, caja, vendedor, onClose }: { venta: Venta; caja: string; vendedor: string; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [motivo, setMotivo] = useState("");
  const [anulando, setAnulando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gestor = datos?.yo.rol === "dueno" || datos?.yo.rol === "admin";
  const items = (datos?.ventas?.items ?? []).filter((i) => i.venta_id === venta.id);
  const unidadDe = (id: string) => datos?.inventario?.productos.find((p) => p.id === id)?.unidad ?? "unidad";
  return (
    <Modal
      open
      onClose={onClose}
      title={`Venta de ${formatoMonto(venta.monto)}`}
      description={`${horaBogota(venta.vendida_en)} · ${caja} · ${vendedor}`}
      footer={
        gestor && !venta.anulada_en ? (
          anulando ? (
            <>
              <Button variant="ghost" onClick={() => setAnulando(false)}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  if (!motivo.trim()) return setError("Escribe por qué la anulas.");
                  try {
                    await adaptador.anularVenta(venta.id, motivo.trim());
                    await recargar();
                    toast("Venta anulada.");
                    onClose();
                  } catch (e) {
                    setError(mensajeDeError(e));
                  }
                }}
              >
                Anular venta
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => setAnulando(true)}>
              Anular esta venta
            </Button>
          )
        ) : undefined
      }
    >
      {items.length ? (
        <ul className="mb-3 flex flex-col gap-1.5 rounded-[14px] bg-bg-2 p-3 text-[14px]" aria-label="Productos de la venta">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span>
                {i.nombre} <span className="text-muted">· {formatoCantidad(i.cantidad, unidadDe(i.producto_id))}</span>
              </span>
              <span className="num font-medium">{formatoMonto(Math.round(i.precio_unitario * i.cantidad))}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="flex flex-col divide-y divide-line text-[14px]">
        {(
          [
            ["Medio de pago", MEDIOS_VENTA.find((m) => m.id === venta.medio_pago)?.nombre ?? venta.medio_pago],
            ["Valor", formatoMonto(venta.monto)],
            ["Comisión, IVA y retenciones", venta.comision ? `−${formatoMonto(venta.comision)}` : "$0"],
            ["Te llega", formatoMonto(venta.neto)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-2">
            <dt className="text-muted">{k}</dt>
            <dd className={cn("num", k === "Te llega" && "font-bold")}>{v}</dd>
          </div>
        ))}
      </dl>
      {venta.anulada_en ? (
        <p className="mt-3 rounded-[14px] bg-bg-2 p-3 text-[13.5px]">
          <span className="font-bold">Anulada:</span> {venta.motivo_anulacion}
        </p>
      ) : null}
      {anulando ? (
        <div className="mt-4">
          <Field label="¿Por qué la anulas?">{(id) => <Input id={id} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Ej.: El cliente devolvió el producto" autoFocus />}</Field>
        </div>
      ) : null}
      {error ? (
        <p className="mt-3 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
