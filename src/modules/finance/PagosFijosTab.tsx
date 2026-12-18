"use client";

/**
 * Finanzas → Gastos fijos: arriendo, servicios, suscripciones y cuotas. Cada mes se crean como
 * movimientos pendientes; se confirman con un toque ("Pagado", con el monto editable).
 * Finanzas → Ingresos fijos: lo mismo para lo que recibes cada mes ("Recibido").
 */
import { cuentasParaElegir } from "@/modules/finance/selectors";
import { useMemo, useState } from "react";
import { Check, Plus, Repeat, Tag, X } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, EmptyCard, Progress } from "@/components/ui/misc";
import { RowActions } from "@/components/ui/RowActions";
import { FormModal, AmountInput } from "@/components/ui/FormModal";
import { ChoiceGroup, Field, Input, Select } from "@/components/ui/Field";
import { Asistente } from "@/components/asistentes/Asistente";
import { useData } from "@/lib/store/DataProvider";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useToday } from "@/hooks/useToday";
import {
  almacenPagosFijos,
  completarPendiente,
  etiquetasUsadas,
  fechaDelMes,
  MAX_ETIQUETAS,
  mismaEtiqueta,
  nuevoIdPago,
  sumarEtiqueta,
  tieneEtiqueta,
  pagosDelMes,
  resumenMes,
  TIPOS_INGRESO_FIJO,
  TIPOS_PAGO_FIJO,
  type MovFijo,
  type PagoDelMes,
  type PagoFijo,
} from "@/lib/finanzas/pagosFijos";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "./constants";
import { SelectCategoria } from "./SelectCategoria";
import { Kpi } from "./DeudasTab";
import { CobrosRepetidos } from "./CobrosRepetidos";
import { TarjetaFugas } from "./DetectorFugas";
import { NegociarSalario, TarjetaFuentes } from "./FuentesIngreso";
import { monthKey, monthLabel, relativeDay } from "@/utils/dates";
import { formatAmountInput, formatCOP, formatKpiCOP, parseCOP } from "@/utils/money";
import { cn } from "@/utils/cn";

/** Textos de la pestaña según sea de pagos o de ingresos */
const TXT = {
  gasto: {
    vacioTitulo: "Sin gastos fijos",
    vacio: "Arriendo, servicios, suscripciones y cuotas. Cada mes quedan pendientes y los confirmas con un toque.",
    agregar: "Agregar gasto fijo",
    hecho: "Pagado",
    kpiHecho: "Pagado este mes",
    kpiFalta: "Falta por pagar",
    kpiProximo: "Próximo pago",
    nada: "Todo pagado",
    plural: ["pago", "pagos"],
    vencido: ["pago vencido", "pagos vencidos"],
    progreso: "Pagado de los gastos fijos del mes",
  },
  ingreso: {
    vacioTitulo: "Sin ingresos fijos",
    vacio: "Sueldo, arriendo que recibes o un cliente mensual. Cada mes quedan pendientes y los confirmas cuando llegan.",
    agregar: "Agregar ingreso fijo",
    hecho: "Recibido",
    kpiHecho: "Recibido este mes",
    kpiFalta: "Falta por recibir",
    kpiProximo: "Próximo ingreso",
    nada: "Todo recibido",
    plural: ["ingreso", "ingresos"],
    vencido: ["ingreso atrasado", "ingresos atrasados"],
    progreso: "Recibido de los ingresos fijos del mes",
  },
} as const;

export function PagosFijos({ mov = "gasto" }: { mov?: MovFijo }) {
  const t = TXT[mov];
  const { db } = useData();
  const today = useToday();
  const datos = almacenPagosFijos.useValor();
  const { estado } = useAsistentes();
  const tic = estado.ajustes.tic;
  const [form, setForm] = useState<{ pago?: PagoFijo } | null>(null);
  const [confirmar, setConfirmar] = useState<PagoDelMes | null>(null);
  const mes = today ? monthKey(today) : "";
  const todos = useMemo(() => (mes ? pagosDelMes(datos, db, mes, mov) : []), [datos, db, mes, mov]);
  // Filtro por etiqueta: los totales de arriba también se filtran («¿cuánto pago de la casa?»)
  const etiquetas = etiquetasUsadas(datos.pagos, mov);
  const [filtro, setFiltro] = useState<string | null>(null);
  const etiqueta = filtro && etiquetas.some((e) => mismaEtiqueta(e, filtro)) ? filtro : null;
  const lista = etiqueta ? todos.filter((x) => tieneEtiqueta(x.pago, etiqueta)) : todos;
  const r = resumenMes(lista);
  const pendientes = lista.filter((x) => x.estado === "pendiente");
  const proximo = pendientes[0];
  const vencidos = pendientes.filter((x) => x.fecha < today);

  const modales = (
    <>
      {form ? <PagoFijoForm pago={form.pago} mov={mov} onClose={() => setForm(null)} /> : null}
      {confirmar ? <ConfirmarPago item={confirmar} mov={mov} onClose={() => setConfirmar(null)} /> : null}
    </>
  );

  if (!datos.pagos.some((p) => (p.mov ?? "gasto") === mov)) {
    return (
      <div className="flex flex-col gap-3">
        {mov === "gasto" ? <TarjetaFugas /> : null}
        {mov === "ingreso" ? <TarjetaFuentes /> : null}
        {mov === "ingreso" ? <NegociarSalario /> : null}
        {mov === "gasto" ? <CobrosRepetidos /> : null}
        <EmptyCard
          ghost="list"
          title={t.vacioTitulo}
          description={t.vacio}
          action={
            <Button variant="secondary" className="bg-bg" onClick={() => setForm({})}>
              <Plus size={18} /> {t.agregar}
            </Button>
          }
        />
        {modales}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {mov === "gasto" ? <TarjetaFugas /> : null}
      {mov === "ingreso" ? <TarjetaFuentes /> : null}
      {mov === "ingreso" ? <NegociarSalario /> : null}
      {mov === "gasto" ? <CobrosRepetidos /> : null}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi inverse label={t.kpiHecho} value={formatKpiCOP(r.pagado)} hint={`${r.cuantosPagados} de ${r.cuantos} ${t.plural[1]}`} />
        <Kpi label={t.kpiFalta} value={formatKpiCOP(r.falta)} alerta={vencidos.length > 0} hint={vencidos.length ? `${vencidos.length} ${vencidos.length === 1 ? t.vencido[0] : t.vencido[1]}` : "En fijos este mes"} />
        <Kpi label={etiqueta ? `Total en «${etiqueta}»` : "Total en fijos"} value={formatKpiCOP(r.total)} hint={monthLabel(mes)} />
        <Kpi label={t.kpiProximo} value={proximo ? formatKpiCOP(proximo.monto) : "—"} hint={proximo ? `${proximo.pago.nombre} · ${relativeDay(proximo.fecha, today)}` : t.nada} />
      </div>

      {proximo ? (
        <Card className="flex items-center gap-3">
          <Asistente id="tic" size={56} pose={vencidos.length ? "preocupado" : "feliz"} colores={tic.colores} accesorio={tic.accesorio} decorativo animado={false} />
          <p className="min-w-0 flex-1 text-[14px]" aria-live="polite">
            <span className="font-medium">{tic.nombre}:</span>{" "}
            {vencidos.length
              ? mov === "ingreso"
                ? `${vencidos[0].pago.nombre} era para ${relativeDay(vencidos[0].fecha, today).toLowerCase()}. Si ya te llegó, confírmalo y quedamos al día.`
                : `${vencidos[0].pago.nombre} era para ${relativeDay(vencidos[0].fecha, today).toLowerCase()}. Si ya lo pagaste, confírmalo y quedamos al día.`
              : `${proximo.pago.nombre} es ${relativeDay(proximo.fecha, today).toLowerCase()}. Yo te aviso, tú confirmas.`}
          </p>
        </Card>
      ) : null}

      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px]">Este mes</h2>
            <p className="text-[12.5px] text-muted">
              {formatCOP(r.pagado)} de {formatCOP(r.total)}
            </p>
          </div>
          <Button variant="ghost" onClick={() => setForm({})}>
            <Plus size={18} /> Agregar
          </Button>
        </div>
        <Progress className="mt-3" value={r.total ? (r.pagado / r.total) * 100 : 0} label={t.progreso} />
        {etiquetas.length ? (
          <div role="group" aria-label="Filtrar por etiqueta" className="mt-4 flex flex-wrap gap-1.5">
            {[null, ...etiquetas].map((e) => {
              const activa = e === null ? !etiqueta : !!etiqueta && mismaEtiqueta(e, etiqueta);
              const suma = e === null ? null : resumenMes(todos.filter((x) => tieneEtiqueta(x.pago, e))).total;
              return (
                <button
                  key={e ?? "todas"}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => setFiltro(e)}
                  className={cn(
                    "focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors",
                    activa ? "bg-fg text-on-fg" : "bg-bg-2 text-muted hover:text-fg",
                  )}
                >
                  {e === null ? "Todas" : (
                    <>
                      <Tag size={13} aria-hidden /> {e}
                      <span className={cn("num font-bold", activa ? "text-on-fg" : "text-fg")}>{formatKpiCOP(suma!)}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ) : null}
        <ul className="mt-4 flex flex-col gap-1.5">
          {lista.map((x) => (
            <li key={x.pago.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] bg-bg-2 px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bg text-muted" aria-hidden>
                <Repeat size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px]">{x.pago.nombre}</p>
                <p className="truncate text-[12.5px] text-muted">
                  {x.pago.categoria} · cada {x.pago.dia} · {relativeDay(x.fecha, today)}
                </p>
                {x.pago.etiquetas?.length ? (
                  <p className="mt-1 flex flex-wrap gap-1">
                    {x.pago.etiquetas.map((e) => (
                      <span key={e} className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[11.5px] text-muted">
                        <Tag size={11} aria-hidden /> {e}
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
              <span className="num shrink-0 text-[14px] font-medium">{formatCOP(x.monto)}</span>
              {/* En celular, las acciones bajan a su propia línea */}
              <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                {x.estado === "pagado" ? (
                  <Badge tone="brand">{t.hecho}</Badge>
                ) : x.estado === "pendiente" ? (
                  <Button variant="primary" size="sm" onClick={() => setConfirmar(x)} aria-label={`Marcar ${x.pago.nombre} como ${t.hecho.toLowerCase()}`}>
                    <Check size={16} /> {t.hecho}
                  </Button>
                ) : x.estado === "omitido" ? (
                  <Badge>Omitido</Badge>
                ) : (
                  <Badge>Sin cuenta</Badge>
                )}
                <RowActions label={x.pago.nombre} onEdit={() => setForm({ pago: x.pago })} onDelete={() => borrarPago(x.pago)} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {modales}
    </div>
  );
}

function borrarPago(p: PagoFijo) {
  // El historial (movimientos ya creados) se conserva; solo deja de generarse
  almacenPagosFijos.cambiar((d) => ({ ...d, pagos: d.pagos.filter((x) => x.id !== p.id) }));
}

function ConfirmarPago({ item, mov, onClose }: { item: PagoDelMes; mov: MovFijo; onClose: () => void }) {
  const { insert, remove } = useData();
  const today = useToday();
  const [monto, setMonto] = useState(formatAmountInput(String(item.monto)));
  const [error, setError] = useState<string | null>(null);
  return (
    <FormModal
      open
      onClose={onClose}
      title={mov === "ingreso" ? `Recibir ${item.pago.nombre}` : `Pagar ${item.pago.nombre}`}
      description={mov === "ingreso" ? "Confirma el valor que recibiste este mes." : "Confirma el valor que pagaste este mes."}
      submitLabel={TXT[mov].hecho}
      size="sm"
      onSubmit={async () => {
        const v = parseCOP(monto);
        if (!v || v <= 0) {
          setError("Ingresa un valor mayor a 0.");
          return false;
        }
        // Se reemplaza el pendiente por un gasto con fecha de hoy (así la XP cuenta el día en que pagas)
        await completarPendiente(item.tx!, { insert, remove }, { amount: v, date: today });
        return `${item.pago.nombre}: ${TXT[mov].hecho.toLowerCase()}.`;
      }}
    >
      <Field label="Monto" error={error}>
        {(id) => <AmountInput id={id} value={monto} onChange={setMonto} invalid={!!error} />}
      </Field>
    </FormModal>
  );
}

function PagoFijoForm({ pago, mov, onClose }: { pago?: PagoFijo; mov: MovFijo; onClose: () => void }) {
  const ingreso = mov === "ingreso";
  const tipos = ingreso ? TIPOS_INGRESO_FIJO : TIPOS_PAGO_FIJO;
  const { db, update } = useData();
  const today = useToday();
  const [nombre, setNombre] = useState(pago?.nombre ?? "");
  const [tipo, setTipo] = useState<string>(pago?.tipo ?? (ingreso ? "salario" : "servicio"));
  const [monto, setMonto] = useState(pago ? formatAmountInput(String(pago.monto)) : "");
  const [categoria, setCategoria] = useState(pago?.categoria ?? (ingreso ? "Salario" : "Servicios"));
  const [cuenta, setCuenta] = useState(pago?.cuentaId ?? db.accounts.find((a) => !a.archived && a.type !== "tarjeta_credito")?.id ?? db.accounts.find((a) => !a.archived)?.id ?? "");
  const [dia, setDia] = useState(String(pago?.dia ?? (today ? Number(today.slice(8)) : 1)));
  const [etiquetasPago, setEtiquetasPago] = useState<string[]>(pago?.etiquetas ?? []);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const usadas = etiquetasUsadas(almacenPagosFijos.useValor().pagos, mov);
  const base = ingreso ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const categorias = [...base, ...db.transaction_categories.filter((c) => c.kind === mov).map((c) => c.name).filter((c) => !base.includes(c))];

  return (
    <FormModal
      open
      onClose={onClose}
      title={ingreso ? (pago ? "Editar ingreso fijo" : "Nuevo ingreso fijo") : pago ? "Editar gasto fijo" : "Nuevo gasto fijo"}
      description="Cada mes queda pendiente para que lo confirmes."
      onSubmit={async () => {
        const e: Record<string, string> = {};
        const v = parseCOP(monto);
        if (!nombre.trim()) e.nombre = "Escribe el nombre.";
        if (!v || v <= 0) e.monto = "Ingresa un valor mayor a 0.";
        if (!db.accounts.length) e.cuenta = "Primero agrega una cuenta en Finanzas → Cuentas.";
        setErrores(e);
        if (Object.keys(e).length) return false;
        const datos = { nombre: nombre.trim(), tipo: tipo as PagoFijo["tipo"], monto: v!, categoria, cuentaId: cuenta || null, dia: Number(dia), etiquetas: etiquetasPago, ...(ingreso ? { mov: "ingreso" as const } : {}) };
        almacenPagosFijos.cambiar((d) => ({
          ...d,
          pagos: pago ? d.pagos.map((x) => (x.id === pago.id ? { ...x, ...datos } : x)) : [...d.pagos, { id: nuevoIdPago(), activo: true, creado: today, ...datos }],
        }));
        // El pendiente que ya se creó para este mes toma los datos nuevos; lo ya pagado o recibido no se toca
        if (pago) {
          for (const [mesTx, txId] of Object.entries(almacenPagosFijos.leer().generados[pago.id] ?? {})) {
            const tx = db.transactions.find((t) => t.id === txId);
            if (!tx || tx.status !== "pendiente") continue;
            await update("transactions", tx.id, {
              amount: datos.monto,
              description: datos.nombre,
              category: datos.categoria,
              date: fechaDelMes({ dia: datos.dia }, mesTx),
              ...(datos.cuentaId && db.accounts.some((a) => a.id === datos.cuentaId) ? { account_id: datos.cuentaId } : {}),
            });
          }
        }
        return ingreso ? (pago ? "Ingreso fijo actualizado." : "Ingreso fijo agregado.") : pago ? "Gasto fijo actualizado." : "Gasto fijo agregado.";
      }}
    >
      <Field label="Nombre" error={errores.nombre}>
        {(id) => <Input id={id} value={nombre} placeholder={ingreso ? "Ej. Sueldo, Arriendo del apartamento" : "Ej. Arriendo, Internet, Netflix"} onChange={(e) => setNombre(e.target.value)} />}
      </Field>
      <Field label="Tipo">
        {() => (
          <ChoiceGroup
            value={tipo}
            onChange={(t) => {
              setTipo(t);
              const cat = tipos.find((x) => x.value === t)?.categoria;
              if (cat && categorias.includes(cat)) setCategoria(cat);
            }}
            options={tipos.map(({ value, label }) => ({ value, label }))}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Monto" error={errores.monto}>
          {(id) => <AmountInput id={id} value={monto} onChange={setMonto} invalid={!!errores.monto} />}
        </Field>
        <Field label={ingreso ? "Día en que llega" : "Día de pago"}>
          {(id) => (
            <Select id={id} value={dia} onChange={(e) => setDia(e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i + 1} value={String(i + 1)}>
                  {`Cada ${i + 1}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Categoría">
          {(id) => (
            <SelectCategoria id={id} value={categoria} onChange={setCategoria} categorias={categorias} kind={ingreso ? "ingreso" : "gasto"} />
          )}
        </Field>
        <Field label="Cuenta" error={errores.cuenta}>
          {(id) => (
            <Select id={id} value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
              {cuentasParaElegir(db.accounts, cuenta).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <CampoEtiquetas valor={etiquetasPago} onChange={setEtiquetasPago} sugeridas={usadas} />
    </FormModal>
  );
}

/** Etiquetas del fijo: las ya usadas se agregan con un toque; una nueva se escribe y se agrega con Enter o coma */
function CampoEtiquetas({ valor, onChange, sugeridas }: { valor: string[]; onChange: (v: string[]) => void; sugeridas: string[] }) {
  const [texto, setTexto] = useState("");
  const lleno = valor.length >= MAX_ETIQUETAS;
  const agregar = (e: string) => {
    onChange(sumarEtiqueta(valor, e));
    setTexto("");
  };
  const libres = sugeridas.filter((s) => !valor.some((v) => mismaEtiqueta(v, s)));
  return (
    <Field label="Etiquetas (opcional)" hint={lleno ? `Hasta ${MAX_ETIQUETAS} etiquetas.` : "Para agrupar: casa, trabajo, mamá… Escribe una y presiona Enter."}>
      {(id) => (
        <div className="flex flex-col gap-2">
          {valor.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Etiquetas elegidas">
              {valor.map((e) => (
                <li key={e} className="inline-flex items-center gap-1 rounded-full bg-fg py-1 pl-3 pr-1 text-[13px] font-medium text-on-fg">
                  {e}
                  <button
                    type="button"
                    onClick={() => onChange(valor.filter((x) => x !== e))}
                    aria-label={`Quitar etiqueta ${e}`}
                    className="focus-ring grid h-6 w-6 cursor-pointer place-items-center rounded-full hover:bg-on-fg/15"
                  >
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {!lleno ? (
            <Input
              id={id}
              value={texto}
              placeholder="Ej. Casa"
              maxLength={24}
              onChange={(e) => {
                const v = e.target.value;
                if (v.endsWith(",")) agregar(v.slice(0, -1));
                else setTexto(v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  // Enter agrega la etiqueta, no envía el formulario
                  e.preventDefault();
                  if (texto.trim()) agregar(texto);
                }
              }}
              onBlur={() => texto.trim() && agregar(texto)}
            />
          ) : null}
          {!lleno && libres.length ? (
            <div className="flex flex-wrap gap-1.5">
              {libres.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => agregar(s)}
                  className="focus-ring inline-flex cursor-pointer items-center gap-1 rounded-full bg-bg-2 px-3 py-1 text-[13px] text-muted hover:text-fg"
                >
                  <Plus size={12} /> {s}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </Field>
  );
}
