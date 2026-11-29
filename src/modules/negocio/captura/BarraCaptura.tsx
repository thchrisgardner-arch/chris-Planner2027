"use client";

/**
 * «Escribe como hablas» (simplificación, punto 4): una frase → vista previa → confirmar.
 * Nunca guarda sin confirmar. Si falta algo (o la persona toca «Corregir»), abre un formulario corto con lo
 * que sí se entendió. Lo guarda con las mismas funciones de siempre (y sus reglas en el servidor).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CornerDownLeft, Pencil, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError, type AdaptadorNegocio } from "@/lib/negocio/adaptador";
import { puede, puedeVender } from "@/lib/negocio/permisos";
import { CATEGORIAS_GASTO } from "@/lib/negocio/caja";
import { filasCartera, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { filasFiado } from "@/lib/negocio/fiado";
import { MEDIOS_VENTA, nombreMedio } from "@/lib/negocio/ventas";
import { NOMBRE_TIPO, interpretarNegocio, resumenPropuesta, type FrecuenciaFiado, type PropuestaNegocio, type TipoNegocioCaptura } from "@/lib/negocio/captura/interpretar";
import type { DatosNegocio, MedioPago, OpcionCliente } from "@/lib/negocio/tipos";
import { addDays } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { cajaPreferida } from "../ventas/modales";

const EJEMPLOS = ["vendí 25 mil por nequi", "don carlos se llevó 180 mil fiado en 4 cuotas", "don carlos abonó 45 mil", "pagué 300 mil al distribuidor"];

/** Tipos que esta persona puede registrar (el servidor lo vuelve a revisar) */
function tiposPermitidos(datos: DatosNegocio): TipoNegocioCaptura[] {
  const gestor = puede(datos.yo.rol, "editar_dinero");
  const vende = puedeVender(datos.yo);
  const m = datos.negocio.modulos_activos;
  return [
    ...((gestor || (vende && m.caja_dia)) ? (["venta"] as const) : []),
    ...((gestor || vende) && m.fiado ? (["fiado", "abono"] as const) : []),
    ...(gestor ? (["gasto", "pago_proveedor"] as const) : []),
  ];
}

export function BarraCaptura({ className }: { className?: string }) {
  const { datos, adaptador } = useNegocio();
  const [texto, setTexto] = useState("");
  const [propuesta, setPropuesta] = useState<PropuestaNegocio | null>(null);
  const [formulario, setFormulario] = useState(false);
  const [ejemplo, setEjemplo] = useState(0);
  const [clientesMostrador, setClientesMostrador] = useState<OpcionCliente[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  const negocioId = datos?.negocio.id;
  const sinCartera = !datos?.cartera;
  useEffect(() => {
    const t = window.setInterval(() => setEjemplo((e) => (e + 1) % EJEMPLOS.length), 4000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    // El vendedor no ve la cartera: los nombres de clientes le llegan por el mostrador (sin montos)
    if (!negocioId || !sinCartera) return;
    adaptador.mostrador(negocioId).then((m) => setClientesMostrador(m.clientes), () => undefined);
  }, [adaptador, negocioId, sinCartera]);
  const ctx = useMemo(
    () => ({
      clientes: datos?.cartera?.clientes.map((c) => ({ id: c.id, nombre: c.nombre })) ?? clientesMostrador,
      proveedores: datos?.inventario?.proveedores.map((p) => ({ id: p.id, nombre: p.nombre })) ?? [],
    }),
    [datos, clientesMostrador],
  );
  if (!datos) return null;
  const permitidos = tiposPermitidos(datos);
  if (!permitidos.length) return null;

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return ref.current?.focus();
    const p = interpretarNegocio(texto, ctx);
    // Si entendió algo que esta persona no puede registrar, va al formulario con lo permitido
    if (p.tipo && !permitidos.includes(p.tipo)) p.tipo = null;
    setPropuesta(p);
    if (!p.completa || !p.tipo) setFormulario(true);
  };
  const terminar = () => {
    setTexto("");
    setPropuesta(null);
    setFormulario(false);
  };

  return (
    <section className={cn("card animate-in p-3 sm:p-4", className)} aria-label="Escribe como hablas">
      <form onSubmit={enviar} className="flex items-center gap-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} aria-hidden>
          <Sparkles size={19} />
        </span>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Escribe como hablas: una venta, un fiado, un abono o un gasto</span>
          <Input ref={ref} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe como hablas" className="h-12 bg-bg-2 text-[15px]" autoComplete="off" enterKeyHint="send" />
        </label>
        <button type="submit" className={cn(claseBotonCobalto, "h-12 w-12 px-0 sm:w-auto sm:px-5")} style={estiloBotonCobalto} aria-label="Entender la frase">
          <CornerDownLeft size={18} /> <span className="hidden sm:inline">Listo</span>
        </button>
      </form>
      {!propuesta ? (
        <p className="mt-2 pl-[52px] text-[12.5px] text-muted" aria-live="off">
          Por ejemplo: «{EJEMPLOS[ejemplo]}»
        </p>
      ) : null}

      {propuesta && !formulario && propuesta.tipo ? (
        <VistaPrevia propuesta={propuesta} onCorregir={() => setFormulario(true)} onCancelar={terminar} onListo={terminar} />
      ) : null}
      {formulario && propuesta ? <FormularioCaptura inicial={propuesta} permitidos={permitidos} onClose={terminar} /> : null}
    </section>
  );
}

function VistaPrevia({ propuesta, onCorregir, onCancelar, onListo }: { propuesta: PropuestaNegocio; onCorregir: () => void; onCancelar: () => void; onListo: () => void }) {
  const guardar = useGuardarPropuesta();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3 rounded-[16px] p-4" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} role="status">
      <p className="text-[12.5px] font-medium">¿Así está bien?</p>
      <p className="mt-1 text-[17px] font-bold">{resumenPropuesta(propuesta, nombreMedio)}</p>
      {propuesta.concepto ? <p className="mt-0.5 text-[13.5px]">{propuesta.concepto}</p> : null}
      {error ? (
        <p className="mt-2 text-[13px] font-medium" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={claseBotonCobalto}
          style={{ background: "var(--char-ink)", color: "#fff" }}
          disabled={guardando}
          onClick={async () => {
            setGuardando(true);
            setError(null);
            try {
              await guardar(propuesta);
              onListo();
            } catch (e) {
              setError(mensajeDeError(e));
            } finally {
              setGuardando(false);
            }
          }}
        >
          <Check size={18} /> {guardando ? "Guardando…" : "Guardar"}
        </button>
        <Button variant="ghost" onClick={onCorregir}>
          <Pencil size={15} /> Corregir
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          <X size={15} /> Cancelar
        </Button>
      </div>
    </div>
  );
}

/** Formulario corto con lo que se entendió (para completar o corregir) */
function FormularioCaptura({ inicial, permitidos, onClose }: { inicial: PropuestaNegocio; permitidos: TipoNegocioCaptura[]; onClose: () => void }) {
  const { datos } = useNegocio();
  const guardar = useGuardarPropuesta();
  const [tipo, setTipo] = useState<TipoNegocioCaptura>(inicial.tipo && permitidos.includes(inicial.tipo) ? inicial.tipo : permitidos[0]);
  const [monto, setMonto] = useState(inicial.monto ? String(inicial.monto) : "");
  const [medio, setMedio] = useState<MedioPago>(inicial.medio ?? "efectivo");
  const [cliente, setCliente] = useState(inicial.cliente?.nombre ?? "");
  const [proveedor, setProveedor] = useState(inicial.proveedor?.nombre ?? "");
  const [cuotas, setCuotas] = useState(inicial.cuotas ? String(inicial.cuotas) : "");
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFiado>(inicial.frecuencia ?? "semanal");
  const [categoria, setCategoria] = useState(inicial.categoria ?? "Otros gastos");
  const [concepto, setConcepto] = useState(inicial.concepto ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const sucio = monto !== (inicial.monto ? String(inicial.monto) : "") || cliente !== (inicial.cliente?.nombre ?? "") || concepto !== (inicial.concepto ?? "");
  const clientes = datos?.cartera?.clientes ?? [];
  const proveedores = datos?.inventario?.proveedores ?? [];

  const enviar = async () => {
    const valor = leerMonto(monto);
    if (!valor) return setError("Escribe el valor.");
    const pesos = Math.round(valor / 100);
    const porNombre = <T extends { id: string; nombre: string }>(lista: T[], n: string) => lista.find((x) => x.nombre.toLowerCase() === n.trim().toLowerCase());
    const c = cliente.trim() ? { id: porNombre(clientes, cliente)?.id ?? inicial.cliente?.id ?? null, nombre: cliente.trim() } : null;
    if ((tipo === "fiado" || tipo === "abono") && !c) return setError("¿A quién? Escribe el nombre del cliente.");
    const pv = proveedor.trim() ? { id: porNombre(proveedores, proveedor)?.id ?? null, nombre: proveedor.trim() } : null;
    const n = cuotas.trim() ? Number(cuotas) : null;
    if (tipo === "fiado" && frecuencia !== "libre" && n !== null && !(n >= 1 && n <= 52)) return setError("Las cuotas van de 1 a 52.");
    setGuardando(true);
    setError(null);
    try {
      await guardar({ ...inicial, tipo, monto: pesos, medio, cliente: c, proveedor: pv, cuotas: n, frecuencia, categoria, concepto: concepto.trim() || null, completa: true });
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
      confirmarDescarte={sucio ? `¿Descartar ${tipo === "fiado" ? "este fiado" : tipo === "abono" ? "este abono" : tipo === "venta" ? "esta venta" : "este gasto"}?` : undefined}
      title={inicial.tipo ? `Revisa ${NOMBRE_TIPO[tipo].toLowerCase()}` : "No entendí del todo"}
      description={inicial.tipo ? "Corrige lo que haga falta y guarda." : "Esto es lo que entendí. Elige qué es y completa lo que falta."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={enviar} disabled={guardando}>
            <Check size={18} /> Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ChoiceGroup<TipoNegocioCaptura> value={tipo} onChange={setTipo} options={permitidos.map((t) => ({ value: t, label: NOMBRE_TIPO[t] }))} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor" hint={leerMonto(monto) ? formatoMonto(leerMonto(monto)!) : undefined}>
            {(id) => <Input id={id} value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="numeric" placeholder="$ 25.000" autoFocus className="num text-[18px] font-bold" />}
          </Field>
          {tipo === "fiado" || tipo === "abono" || tipo === "venta" ? (
            <Field label={tipo === "venta" ? "Cliente (opcional)" : "Cliente"} hint={cliente && !clientes.some((x) => x.nombre.toLowerCase() === cliente.trim().toLowerCase()) && tipo === "fiado" ? "Cliente nuevo: se crea al guardar." : undefined}>
              {(id) => (
                <>
                  <Input id={id} value={cliente} onChange={(e) => setCliente(e.target.value)} list="clientes-captura" placeholder="Ej.: Don Carlos" autoComplete="off" />
                  <datalist id="clientes-captura">
                    {clientes.map((x) => (
                      <option key={x.id} value={x.nombre} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
          ) : null}
          {tipo === "pago_proveedor" ? (
            <Field label="Proveedor">
              {(id) => (
                <>
                  <Input id={id} value={proveedor} onChange={(e) => setProveedor(e.target.value)} list="proveedores-captura" placeholder="Ej.: Distribuidora El Prado" autoComplete="off" />
                  <datalist id="proveedores-captura">
                    {proveedores.map((x) => (
                      <option key={x.id} value={x.nombre} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
          ) : null}
          {tipo === "gasto" ? (
            <Field label="Categoría">
              {(id) => (
                <select id={id} value={categoria} onChange={(e) => setCategoria(e.target.value)} className="focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]">
                  {CATEGORIAS_GASTO.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          {tipo === "fiado" ? (
            <>
              <Field label="¿En cuántas cuotas?" hint="Vacío: un solo pago.">
                {(id) => <Input id={id} value={cuotas} onChange={(e) => setCuotas(e.target.value)} inputMode="numeric" disabled={frecuencia === "libre"} placeholder="1" />}
              </Field>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-[13px] text-muted">¿Cada cuánto paga?</span>
                <ChoiceGroup<FrecuenciaFiado>
                  value={frecuencia}
                  onChange={setFrecuencia}
                  options={[
                    { value: "semanal", label: "Cada semana" },
                    { value: "quincenal", label: "Cada 15 días" },
                    { value: "mensual", label: "Cada mes" },
                    { value: "libre", label: "Cuando pueda" },
                  ]}
                />
              </div>
            </>
          ) : null}
          {tipo !== "fiado" ? (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[13px] text-muted">{tipo === "venta" || tipo === "abono" ? "¿Cómo te pagaron?" : "¿Cómo pagaste?"}</span>
              <ChoiceGroup<MedioPago> value={medio} onChange={setMedio} options={MEDIOS_VENTA.map((m) => ({ value: m.id, label: m.nombre }))} />
            </div>
          ) : null}
          <Field label="Detalle (opcional)" className="sm:col-span-2">
            {(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder="Ej.: Mercado del mes" />}
          </Field>
        </div>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ───────── Guardar (con las funciones de siempre) ───────── */

function useGuardarPropuesta() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  return async (p: PropuestaNegocio) => {
    if (!datos || !p.tipo || !p.monto) throw new Error("Falta el valor.");
    const texto = await guardarPropuesta(p, datos, adaptador);
    await recargar();
    toast(texto);
  };
}

/** Guarda una propuesta ya confirmada. Devuelve el mensaje para el aviso. */
export async function guardarPropuesta(p: PropuestaNegocio, datos: DatosNegocio, adaptador: AdaptadorNegocio): Promise<string> {
  const negocioId = datos.negocio.id;
  const centavos = Math.round((p.monto ?? 0) * 100);
  const hoy = hoyNegocio();
  const medio = p.medio ?? "efectivo";
  const resumen = resumenPropuesta(p, nombreMedio);

  const clienteId = async (): Promise<string> => {
    if (p.cliente?.id) return p.cliente.id;
    if (!p.cliente?.nombre) throw new Error("¿A quién? Escribe el nombre del cliente.");
    return adaptador.crearClienteRapido(negocioId, p.cliente.nombre, null);
  };

  switch (p.tipo) {
    case "venta": {
      if (datos.negocio.modulos_activos.caja_dia && puedeVender(datos.yo)) {
        const caja = cajaPreferida((await adaptador.mostradorVentas(negocioId)).cajas);
        if (!caja) throw new Error("La caja está cerrada. Ábrela en Vender para registrar ventas.");
        await adaptador.registrarVenta(negocioId, { caja_id: caja.caja_id, monto: centavos, medio_pago: medio, cliente_id: p.cliente?.id ?? null, nota: p.concepto });
      } else {
        // Sin caja del día (servicios): la venta entra como ingreso a la caja
        await adaptador.crearMovimiento(negocioId, { tipo: "ingreso", categoria: "Otros ingresos", descripcion: p.concepto ?? `Venta${p.cliente ? ` a ${p.cliente.nombre}` : ""}`, moneda: "COP", monto: centavos, fecha: hoy, es_fijo: false, recurrencia: null });
      }
      return `Guardado: ${resumen}`;
    }
    case "fiado": {
      const libre = p.frecuencia === "libre";
      const dias = p.frecuencia === "quincenal" ? 15 : p.frecuencia === "mensual" ? 30 : 7;
      const crear = adaptador.crearFiado(negocioId, {
        cliente_id: await clienteId(),
        concepto: p.concepto ?? "Fiado",
        total: centavos,
        num_cuotas: libre ? null : (p.cuotas ?? 1),
        frecuencia: libre ? "libre" : (p.frecuencia ?? "semanal"),
        fecha_inicio: libre ? hoy : addDays(hoy, dias),
      });
      try {
        await crear;
      } catch (e) {
        // Al dueño y al admin no se les dice «pídele al dueño»: ellos mismos ponen el tope
        if (puede(datos.yo.rol, "editar_dinero") && /pasa el tope/i.test(e instanceof Error ? e.message : "")) {
          throw new Error(`Este fiado pasa el tope de fiado de ${p.cliente?.nombre ?? "este cliente"}. Súbele el tope en Me deben → Fiado, o fíale menos.`);
        }
        throw e;
      }
      return `Guardado: ${resumen}`;
    }
    case "abono": {
      if (!p.cliente?.id) throw new Error(`${p.cliente?.nombre ?? "Ese cliente"} no tiene fiados ni cobros abiertos.`);
      // Primero un fiado abierto del cliente (el más atrasado); si no, un cobro con saldo
      let fiadoId: string | null = null;
      if (datos.fiado && datos.cartera) fiadoId = filasFiado(datos.fiado, datos.cartera.clientes, hoy).find((f) => f.fiado.cliente_id === p.cliente!.id)?.fiado.id ?? null;
      else fiadoId = (await adaptador.mostrador(negocioId)).fiadosAbiertos.find((f) => f.cliente_id === p.cliente!.id)?.id ?? null;
      if (fiadoId) {
        await adaptador.registrarAbono(negocioId, { fiado_id: fiadoId, monto: centavos, medio_pago: medio, fecha: hoy });
        return `Guardado: ${resumen}`;
      }
      const cobro = datos.cartera ? filasCartera(datos.cartera, hoy).find((f) => f.cobro.cliente_id === p.cliente!.id && f.cobro.moneda === "COP") : null;
      if (cobro && puede(datos.yo.rol, "editar_dinero")) {
        await adaptador.registrarPago(cobro.cobro.id, centavos, hoy);
        return `Guardado: abono al cobro «${cobro.cobro.concepto}»`;
      }
      throw new Error(`${p.cliente.nombre} no tiene fiados ni cobros abiertos.`);
    }
    case "pago_proveedor": {
      const deuda = p.proveedor?.id ? datos.inventario?.deudas.find((d) => d.proveedor_id === p.proveedor!.id && !d.pagado_en && d.monto === centavos) : null;
      if (deuda) {
        await adaptador.pagarDeudaProveedor(deuda.id, hoy);
        return `Guardado: pagaste «${deuda.concepto}»`;
      }
      await adaptador.crearMovimiento(negocioId, { tipo: "gasto", categoria: "Pago a proveedor", descripcion: [p.proveedor?.nombre, p.concepto].filter(Boolean).join(" · ") || "Pago a proveedor", moneda: "COP", monto: centavos, fecha: hoy, es_fijo: false, recurrencia: null });
      return `Guardado: ${resumen}`;
    }
    case "gasto": {
      await adaptador.crearMovimiento(negocioId, { tipo: "gasto", categoria: p.categoria ?? "Otros gastos", descripcion: p.concepto, moneda: "COP", monto: centavos, fecha: hoy, es_fijo: false, recurrencia: null });
      return `Guardado: ${resumen}`;
    }
    default:
      throw new Error("No entendí qué es.");
  }
}
