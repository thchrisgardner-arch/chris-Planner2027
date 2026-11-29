"use client";

/**
 * Mi plata → Pagos (Parte 2, etapa 1): PLANEAR la nómina y los pagos a proveedores.
 * Poku Poku NO mueve dinero: «Pagar» copia la llave o la cuenta y abre la app del banco; la persona paga
 * allá y aquí marca «Ya lo pagué» (eso crea el gasto). También exporta el lote en CSV para el banco.
 * Gestionan dueño y admin; el contador solo lee.
 */
import { useMemo, useState } from "react";
import { fondoTono, TiraCalendario } from "@/components/graficas";
import { diasTira, pesos } from "@/lib/negocio/graficas";
import { Check, Copy, Download, ExternalLink, Gift, Pencil, Plus, RotateCcw, Trash2, Truck, UserRound } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { CLAVES_COSTO_EMPLEADO } from "@/lib/calculadoras/costoEmpleado";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { formatoKpi, formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { alertaPagos, calcularPagoEmpleado, csvLote, pagosPlaneados, primaSemestral, textoDia, type PagoPlaneado } from "@/lib/negocio/pagos";
import type { Empleado } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { SoloPara } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { hoyNegocio } from "../cobros/piezas";
import { useCaja } from "../caja/Caja";
import { useParametros } from "../herramientas/useParametros";

/** Bancos y billeteras: solo abre su página (la persona entra a su app y paga allá) */
const BANCOS: { nombre: string; url: string }[] = [
  { nombre: "Nequi", url: "https://www.nequi.com.co/" },
  { nombre: "Bancolombia", url: "https://www.bancolombia.com/personas" },
  { nombre: "Davivienda", url: "https://www.davivienda.com/" },
  { nombre: "Daviplata", url: "https://www.daviplata.com/" },
  { nombre: "Banco de Bogotá", url: "https://www.bancodebogota.com/" },
  { nombre: "BBVA", url: "https://www.bbva.com.co/" },
  { nombre: "Banco de Occidente", url: "https://www.bancodeoccidente.com.co/" },
  { nombre: "Banco Caja Social", url: "https://www.bancocajasocial.com/" },
  { nombre: "Nu", url: "https://nu.com.co/" },
  { nombre: "Lulo Bank", url: "https://www.lulobank.com/" },
];
const CLAVE_BANCO = "poku:negocio-banco";

const claseSelect = "focus-ring h-11 w-full cursor-pointer rounded-[14px] bg-bg-2 px-4 text-[15px]";

export function Pagos() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos } = useNegocio();
  const caja = useCaja(datos);
  const hoy = hoyNegocio();
  const [empleado, setEmpleado] = useState<Empleado | true | null>(null);
  const [pagar, setPagar] = useState<PagoPlaneado | null>(null);
  const edita = puede(datos?.yo.rol, "editar_dinero");
  const p = datos?.pagos;
  const inv = datos?.negocio.modulos_activos.inventario ? datos.inventario : null;
  const planeados = useMemo(() => (p ? pagosPlaneados(p.empleados, p.pagos, inv?.deudas ?? [], inv?.proveedores ?? [], hoy, 30) : []), [p, inv, hoy]);
  const alerta = useMemo(() => (caja ? alertaPagos(planeados, caja.disponible, caja.puntos, hoy) : null), [planeados, caja, hoy]);
  if (!datos || !p) return null;
  const pendientes = planeados.filter((x) => !x.pagado);
  const quincena = pendientes.filter((x) => x.fecha <= addDiasTexto(hoy, 15)).reduce((s, x) => s + x.monto, 0);
  const enQuincena = pendientes.filter((x) => x.fecha <= addDiasTexto(hoy, 14));
  const atrasados = enQuincena.filter((x) => x.fecha < hoy);
  const nominaDoble = datos.finanzas?.movimientos.some((m) => m.es_fijo && m.tipo === "gasto" && m.categoria === "Nómina");
  const porDia = new Map<string, PagoPlaneado[]>();
  for (const x of planeados) porDia.set(x.fecha, [...(porDia.get(x.fecha) ?? []), x]);
  const prima = proximaPrima(p.empleados, hoy);

  const exportar = () => {
    const blob = new Blob(["﻿" + csvLote(planeados)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pagos-${hoy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader title="Pagos" subtitle="Nómina y proveedores: cuánto, a quién y cuándo. Tú pagas desde tu banco; aquí lo marcas y queda en tu caja.">
        <Button variant="secondary" onClick={exportar} disabled={!pendientes.length}>
          <Download size={18} /> Exportar lote (CSV)
        </Button>
        {edita ? (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setEmpleado(true)}>
            <Plus size={18} /> Agregar a la nómina
          </button>
        ) : null}
      </PageHeader>

      <section className="card animate-in mb-3 flex items-start gap-4 p-5 sm:p-6" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} aria-labelledby="alerta-pagos">
        <Asistente id="centavo" size={64} decorativo animado pose={alerta ? "preocupado" : "feliz"} />
        <div className="min-w-0">
          <h2 id="alerta-pagos" className="text-[16px] font-bold">
            {alerta ? "Ojo: no alcanza" : pendientes.length ? "Te alcanza" : "Nada por pagar"}
          </h2>
          <p className="mt-1 text-[14.5px] leading-snug">
            {alerta ? alerta.texto : pendientes.length ? `En los próximos 15 días pagas ${formatoMonto(quincena)} y, con lo que esperas recibir, te alcanza.` : "No tienes pagos de nómina ni de proveedores en los próximos 30 días."}
          </p>
          {alerta ? <p className="mt-1 text-[13px]">Según tu caja proyectada. Mira qué cobros puedes adelantar en «Me deben».</p> : null}
        </div>
      </section>

      {nominaDoble ? (
        <p className="mb-3 rounded-[16px] bg-bg-2 px-4 py-3 text-[13.5px]">
          También tienes la nómina como gasto fijo en <Link href="/negocio/caja" className="font-medium underline underline-offset-4">Caja</Link>. Quítala de ahí para no contarla dos veces en la caja proyectada.
        </p>
      ) : null}

      <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        <Cifra etiqueta="Próximos 15 días" valor={formatoKpi(quincena)} ayuda={`${pendientes.filter((x) => x.fecha <= addDiasTexto(hoy, 15)).length} pagos`} />
        <Cifra etiqueta="Nómina al mes" valor={formatoKpi(p.empleados.filter((e) => e.activo).reduce((s, e) => s + e.costo_mensual, 0))} ayuda="Lo que te cuesta, con prestaciones y aportes" />
        {prima ? <Cifra etiqueta={prima.nombre} valor={formatoKpi(prima.total)} ayuda={`Págala a más tardar ${textoDia(prima.fecha, hoy)}`} /> : <Cifra etiqueta="Personas en la nómina" valor={String(p.empleados.length)} />}
      </div>

      {pendientes.length ? (
        <section className="card animate-in mb-3 p-5 sm:p-6" aria-label="Esta quincena">
          <TiraCalendario
            espacio="negocio"
            titulo="¿Qué viene esta quincena?"
            resumen={`En los próximos 15 días pagas ${formatoMonto(quincena)} en ${enQuincena.length} ${enQuincena.length === 1 ? "pago" : "pagos"}${atrasados.length ? `, y tienes ${atrasados.length} atrasado${atrasados.length === 1 ? "" : "s"}` : ""}`}
            hoy={hoy}
            dias={diasTira(hoy, 15)}
            eventos={enQuincena.map((x) => ({
              // Lo atrasado se muestra hoy, en el tono de «vencido» y con la palabra
              fecha: x.fecha < hoy ? hoy : x.fecha,
              texto: x.fecha < hoy ? `Atrasado: ${x.quien}` : x.quien,
              monto: pesos(x.monto),
              tono: x.fecha < hoy ? "late" : x.tipo === "proveedor" ? "acento" : x.tipo === "prima" ? "acento-suave" : "tinta",
            }))}
          />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
            {(
              [
                ["tinta", "Nómina"],
                ["acento-suave", "Prima"],
                ["acento", "Proveedores"],
                ["late", "Atrasado"],
              ] as const
            ).map(([tono, texto]) => (
              <li key={tono} className="graf inline-flex items-center gap-1.5" data-graf="negocio">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: fondoTono(tono), boxShadow: "inset 0 0 0 1px var(--g-gris)" }} aria-hidden /> {texto}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card animate-in mb-3 p-5 sm:p-6" aria-labelledby="lo-que-viene">
        <h2 id="lo-que-viene" className="mb-3 text-[17px] font-bold">
          Lo que viene
        </h2>
        {porDia.size ? (
          <div className="flex flex-col gap-4">
            {[...porDia].map(([fecha, lista]) => (
              <div key={fecha}>
                <p className="mb-1.5 text-[13px] font-bold">
                  {fecha < hoy ? "Atrasado" : `${textoDia(fecha, hoy).charAt(0).toUpperCase()}${textoDia(fecha, hoy).slice(1)}`}
                  <span className="font-normal text-muted"> · {formatoMonto(lista.filter((x) => !x.pagado).reduce((s, x) => s + x.monto, 0))}</span>
                </p>
                <ul className="flex flex-col gap-1.5">
                  {lista.map((x) => (
                    <FilaPago key={x.id} pago={x} hoy={hoy} edita={edita} onPagar={() => setPagar(x)} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-[16px] bg-bg-2 px-4 py-3 text-[14px] text-muted">Agrega a tu equipo a la nómina, o anota lo que les debes a tus proveedores, y aquí aparece cuándo te toca pagar.</p>
        )}
      </section>

      <section className="card animate-in p-5 sm:p-6" aria-labelledby="nomina">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="nomina" className="text-[17px] font-bold">
            Nómina
          </h2>
          <Link href="/negocio/herramientas/costo-empleado" className="focus-ring rounded-full text-[13px] font-medium underline-offset-4 hover:underline">
            Ver el desglose en la calculadora
          </Link>
        </div>
        {p.empleados.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {p.empleados.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-elev" aria-hidden>
                  <UserRound size={18} />
                </span>
                <span className="min-w-0 flex-1 basis-[180px]">
                  <span className="block text-[15px] font-medium">{e.nombre}</span>
                  <span className="block text-[12.5px] text-muted">
                    {[e.cargo, `Salario ${formatoMonto(e.salario)}`, e.frecuencia === "quincenal" ? "quincenal (15 y fin de mes)" : `mensual, el ${e.dia_pago}`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="text-right">
                  <span className="num block text-[15px] font-bold">{formatoMonto(e.pago_neto)}</span>
                  <span className="block text-[12px] text-muted">le llega {e.frecuencia === "quincenal" ? "cada quincena" : "cada mes"} · te cuesta {formatoMonto(e.costo_mensual)}/mes</span>
                </span>
                {edita ? (
                  <Button size="icon-sm" variant="ghost" aria-label={`Editar a ${e.nombre}`} onClick={() => setEmpleado(e)}>
                    <Pencil size={15} />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-muted">Todavía no hay nadie en la nómina.</p>
        )}
        <p className="mt-3 text-[12.5px] text-muted">Es una guía para planear: el pago neto descuenta salud y pensión del trabajador. Confírmalo con tu contador (y la seguridad social se paga aparte, en la PILA).</p>
      </section>

      {empleado ? <ModalEmpleado empleado={empleado === true ? null : empleado} onClose={() => setEmpleado(null)} /> : null}
      {pagar ? <ModalPagar pago={pagar} onClose={() => setPagar(null)} /> : null}
    </>
  );
}

function addDiasTexto(hoy: string, n: number) {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** La próxima prima (junio o diciembre) si viene en los próximos 45 días */
function proximaPrima(empleados: Empleado[], hoy: string): { nombre: string; total: number; fecha: string } | null {
  const anio = Number(hoy.slice(0, 4));
  const fecha = [`${anio}-06-30`, `${anio}-12-20`, `${anio + 1}-06-30`].find((f) => f >= hoy)!;
  if (fecha > addDiasTexto(hoy, 45)) return null;
  const total = empleados.filter((e) => e.activo).reduce((s, e) => s + primaSemestral(e), 0);
  return total ? { nombre: fecha.endsWith("06-30") ? "Prima de junio" : "Prima de diciembre", total, fecha } : null;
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

const ICONO = { nomina: UserRound, prima: Gift, proveedor: Truck } as const;

function FilaPago({ pago: x, hoy, edita, onPagar }: { pago: PagoPlaneado; hoy: string; edita: boolean; onPagar: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const Icono = ICONO[x.tipo];
  const marcado = x.pagado && x.empleadoId ? datos?.pagos?.pagos.find((p) => p.empleado_id === x.empleadoId && p.periodo === x.periodo) : null;
  return (
    <li className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] bg-bg-2 px-3 py-3", x.pagado && "opacity-70")}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card" aria-hidden>
        <Icono size={18} />
      </span>
      <span className="min-w-0 flex-1 basis-[180px]">
        <span className="block text-[14.5px] font-medium">{x.quien}</span>
        <span className="block text-[12.5px] text-muted">
          {x.concepto}
          {x.referencia ? ` · ${x.referencia}` : ""}
        </span>
      </span>
      <span className="flex items-center gap-2">
        {x.pagado ? <EtiquetaEstado estado="ok">Pagado</EtiquetaEstado> : x.fecha < hoy ? <EtiquetaEstado estado="late">Atrasado</EtiquetaEstado> : null}
        <span className="num min-w-[100px] text-right text-[15px] font-bold">{formatoMonto(x.monto)}</span>
      </span>
      {edita ? (
        x.pagado ? (
          marcado ? (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Deshacer el pago de ${x.quien}`}
              title="Deshacer el pago"
              onClick={async () => {
                try {
                  await adaptador.deshacerPagoNomina(marcado.id);
                  await recargar();
                  toast("Pago deshecho: se quitó el gasto.");
                } catch (e) {
                  toast(mensajeDeError(e));
                }
              }}
            >
              <RotateCcw size={15} />
            </Button>
          ) : null
        ) : (
          <button type="button" className={cn(claseBotonCobalto, "h-9 px-4 text-[13px]")} style={estiloBotonCobalto} onClick={onPagar}>
            Pagar
          </button>
        )
      ) : null}
    </li>
  );
}

/** Pagar = copiar los datos y abrir el banco. Luego «Ya lo pagué» crea el gasto. */
function ModalPagar({ pago: x, onClose }: { pago: PagoPlaneado; onClose: () => void }) {
  const { adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const [banco, setBanco] = useState(() => {
    try {
      return window.localStorage.getItem(CLAVE_BANCO) ?? "Nequi";
    } catch {
      return "Nequi";
    }
  });
  const [fecha, setFecha] = useState(hoyNegocio());
  const [error, setError] = useState<string | null>(null);
  const copiar = async (texto: string, que: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast(`${que} copiado.`);
    } catch {
      toast(`No se pudo copiar: ${texto}`);
    }
  };
  const marcar = async () => {
    try {
      if (x.tipo === "proveedor" && x.deudaId) await adaptador.pagarDeudaProveedor(x.deudaId, fecha);
      else if (x.empleadoId && x.periodo) await adaptador.marcarPagoNomina(x.empleadoId, x.periodo, x.concepto, x.monto, fecha);
      await recargar();
      toast("Listo: quedó como gasto en tu caja.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const url = BANCOS.find((b) => b.nombre === banco)?.url ?? BANCOS[0].url;
  return (
    <Modal
      open
      onClose={onClose}
      title={`Pagarle a ${x.quien}`}
      description="Poku Poku no mueve dinero: copia los datos, paga desde tu banco y vuelve a marcarlo."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={marcar}>
            <Check size={18} /> Ya lo pagué
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-[18px] bg-bg-2 p-4">
          <p className="text-[13px] text-muted">{x.concepto}</p>
          <p className="figure mt-1 text-[32px] font-bold">{formatoMonto(x.monto)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void copiar(String(Math.round(x.monto / 100)), "Valor")}>
              <Copy size={15} /> Copiar valor
            </Button>
            {x.referencia ? (
              <Button size="sm" variant="secondary" onClick={() => void copiar(x.referencia!, "Llave o cuenta")}>
                <Copy size={15} /> Copiar {x.referencia}
              </Button>
            ) : (
              <span className="text-[12.5px] text-muted">Sin llave ni cuenta guardada.</span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Tu banco o billetera">
            {(id) => (
              <select
                id={id}
                value={banco}
                onChange={(e) => {
                  setBanco(e.target.value);
                  try {
                    window.localStorage.setItem(CLAVE_BANCO, e.target.value);
                  } catch {
                    /* sin almacenamiento */
                  }
                }}
                className={claseSelect}
              >
                {BANCOS.map((b) => (
                  <option key={b.nombre}>{b.nombre}</option>
                ))}
              </select>
            )}
          </Field>
          <a href={url} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
            <ExternalLink size={16} /> Abrir {banco}
          </a>
        </div>
        <Field label="¿Cuándo lo pagaste?">{(id) => <Input id={id} type="date" value={fecha} max={hoyNegocio()} onChange={(e) => setFecha(e.target.value)} />}</Field>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ModalEmpleado({ empleado, onClose }: { empleado: Empleado | null; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const hoy = hoyNegocio();
  const { P, cargando, faltan } = useParametros([...CLAVES_COSTO_EMPLEADO, "salud_trabajador_pct", "pension_trabajador_pct"], hoy);
  const [nombre, setNombre] = useState(empleado?.nombre ?? "");
  const [cargo, setCargo] = useState(empleado?.cargo ?? "");
  const [salario, setSalario] = useState(empleado ? String(empleado.salario / 100) : "");
  const [frecuencia, setFrecuencia] = useState<Empleado["frecuencia"]>(empleado?.frecuencia ?? "quincenal");
  const [dia, setDia] = useState(String(empleado?.dia_pago ?? 30));
  const [arl, setArl] = useState<Empleado["arl_clase"]>(empleado?.arl_clase ?? 1);
  const [exonerado, setExonerado] = useState(empleado?.exonerado ?? false);
  const [referencia, setReferencia] = useState(empleado?.referencia_pago ?? "");
  const [error, setError] = useState<string | null>(null);
  const vSalario = leerMonto(salario);
  const calculo = useMemo(() => {
    if (!vSalario || cargando || faltan.length) return null;
    try {
      return calcularPagoEmpleado(vSalario, frecuencia, arl, exonerado, P);
    } catch {
      return null;
    }
  }, [vSalario, frecuencia, arl, exonerado, P, cargando, faltan]);

  const guardar = async () => {
    if (!datos) return;
    if (!nombre.trim()) return setError("Escribe el nombre.");
    if (!vSalario) return setError("Escribe el salario.");
    if (!calculo) return setError(faltan.length ? "Faltan parámetros legales de este año para calcular el pago." : "No se pudo calcular el pago.");
    const d = Number(dia);
    if (frecuencia === "mensual" && !(d >= 1 && d <= 31)) return setError("El día de pago va del 1 al 31.");
    try {
      await adaptador.guardarEmpleado(datos.negocio.id, empleado?.id ?? null, {
        nombre: nombre.trim(),
        cargo: cargo.trim() || null,
        salario: vSalario,
        auxilio: calculo.auxilio,
        pago_neto: calculo.pagoNeto,
        costo_mensual: calculo.costoMensual,
        frecuencia,
        dia_pago: frecuencia === "mensual" ? d : 30,
        arl_clase: arl,
        exonerado,
        referencia_pago: referencia.trim() || null,
        miembro_id: empleado?.miembro_id ?? null,
        activo: true,
      });
      await recargar();
      toast("Nómina guardada.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };
  const quitar = async () => {
    if (!empleado) return;
    try {
      await adaptador.quitarEmpleado(empleado.id);
      await recargar();
      toast(`${empleado.nombre} salió de la nómina.`);
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      confirmarDescarte={!empleado && (nombre.trim() || salario.trim()) ? "¿Descartar esta persona?" : undefined}
      title={empleado ? `Editar a ${empleado.nombre}` : "Agregar a la nómina"}
      footer={
        <>
          {empleado ? (
            <Button variant="ghost" className="mr-auto" onClick={() => void quitar()}>
              <Trash2 size={15} /> Quitar
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar}>
            Guardar
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} autoFocus />}</Field>
        <Field label="Cargo (opcional)">{(id) => <Input id={id} value={cargo} onChange={(e) => setCargo(e.target.value)} maxLength={60} />}</Field>
        <Field label="Salario mensual">{(id) => <Input id={id} value={salario} onChange={(e) => setSalario(e.target.value)} inputMode="numeric" placeholder="$ 1.750.905" />}</Field>
        <Field label="Riesgo de la ARL">
          {(id) => (
            <select id={id} value={arl} onChange={(e) => setArl(Number(e.target.value) as Empleado["arl_clase"])} className={claseSelect}>
              {[1, 2, 3, 4, 5].map((c) => (
                <option key={c} value={c}>
                  Clase {["I", "II", "III", "IV", "V"][c - 1]}
                  {c === 1 ? " (oficina, tienda)" : ""}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-[13px] text-muted">¿Cada cuánto le pagas?</span>
          <ChoiceGroup<Empleado["frecuencia"]>
            value={frecuencia}
            onChange={setFrecuencia}
            options={[
              { value: "quincenal", label: "Cada quincena (15 y fin de mes)" },
              { value: "mensual", label: "Cada mes" },
            ]}
          />
        </div>
        {frecuencia === "mensual" ? <Field label="Día de pago">{(id) => <Input id={id} value={dia} onChange={(e) => setDia(e.target.value)} inputMode="numeric" />}</Field> : null}
        <Field label="Llave Bre-B o cuenta (referencia)" hint="Solo para copiarla al pagar desde tu banco." className={frecuencia === "mensual" ? "" : "sm:col-span-2"}>
          {(id) => <Input id={id} value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={120} placeholder="Ej.: Nequi 300 123 4567" />}
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Switch checked={exonerado} onChange={setExonerado} label="Exonerado de aportes" />
          <span className="text-[13.5px]">
            Tengo la exoneración de salud, SENA e ICBF <span className="block text-[12px] text-muted">Artículo 114-1 del Estatuto Tributario. Verifícalo con tu contador.</span>
          </span>
        </div>
        {calculo ? (
          <dl className={cn("grid grid-cols-2 gap-2 rounded-[16px] p-4 sm:col-span-2")} style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
            <div>
              <dt className="text-[12.5px]">Le llega {frecuencia === "quincenal" ? "cada quincena" : "cada mes"}</dt>
              <dd className="figure text-[22px] font-bold">{formatoMonto(calculo.pagoNeto)}</dd>
            </div>
            <div>
              <dt className="text-[12.5px]">Te cuesta al mes</dt>
              <dd className="figure text-[22px] font-bold">{formatoMonto(calculo.costoMensual)}</dd>
            </div>
            <dd className="col-span-2 text-[12px]">
              {calculo.auxilio ? `Incluye ${formatoMonto(calculo.auxilio)} de auxilio de transporte. ` : ""}Descuenta {formatoMonto(calculo.deducciones)} de salud y pensión del trabajador.
            </dd>
          </dl>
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
