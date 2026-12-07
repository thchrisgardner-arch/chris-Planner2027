"use client";

import { cuentasParaElegir } from "@/modules/finance/selectors";
import { Switch } from "@/components/ui/Switch";
import { useMemo, useState } from "react";
import { AmountInput, FormModal } from "@/components/ui/FormModal";
import { DatePicker } from "@/components/ui/DatePicker";
import { ChoiceGroup, Field, Input, Select, Textarea } from "@/components/ui/Field";
import { useData } from "@/lib/store/DataProvider";
import type { Account, AccountType, Beneficiary, Priority, SavingsGoal, Transaction, TxStatus, TxType } from "@/types/db";
import { todayISO } from "@/utils/dates";
import { formatAmountInput, formatCOP, parseCOP } from "@/utils/money";
import { PRIORITIES } from "@/modules/projects/constants";
import {
  ACCOUNT_TYPES,
  BENEFICIARIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "./constants";
import { StoreLogo } from "@/components/ui/StoreLogo";
import { BANK_PRESETS, detectStoreInText, findStore, normalize } from "@/modules/other/stores";
import { AccountIcon } from "@/components/ui/BrandIcons";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useForms } from "@/components/providers/FormsProvider";
import { Button } from "@/components/ui/Button";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/utils/cn";
import { almacenCaptura, proyectosAprendidos, recordarProyecto } from "@/lib/captura/aprendizaje";
import { esPagoDeTarjeta, normalizar, palabraClave } from "@/lib/captura/interpretar";
import { CampoImagenMeta } from "./MetasAhorro";
import { CampoRecibo, guardarRecibos } from "./FotoRecibo";
import { CampoTasa, MontoMoneda, NOMBRE_MONEDA } from "./CamposMoneda";
import { aPesos, formatoMonto, monedaCuenta, monedaDelMovimiento, montoATexto, parseMonto, saldoEnMoneda } from "@/lib/finanzas/monedaCuentas";
import { almacenMonedas, MONEDAS, type Moneda } from "@/lib/monedas";

/** Bancos que se pueden crear al vuelo desde el selector de cuenta. */
const QUICK_BANKS = ["nequi", "nu", "morse", "plata"];

/** Cuentas que siempre se ofrecen en el selector (se crean al guardar si aún no existen). */
const QUICK_FIJAS: { key: string; name: string; type: AccountType }[] = [
  { key: "efectivo", name: "Efectivo", type: "efectivo" },
  { key: "pse", name: "PSE", type: "banco" },
  { key: "tarjeta", name: "Tarjeta de crédito", type: "tarjeta_credito" },
];
const mismoNombre = (a: string, b: string) => normalize(a).trim() === normalize(b);
/** La cuenta que ya hace las veces de Efectivo, PSE o Tarjeta de crédito (mismo nombre, o la de tipo efectivo) */
const cuentaFija = (accounts: Account[], f: (typeof QUICK_FIJAS)[number]) =>
  accounts.find((a) => mismoNombre(a.name, f.name)) ?? (f.type === "efectivo" ? accounts.find((a) => a.type === "efectivo") : undefined);

type Errors = Record<string, string>;
const toInput = (n: number | null | undefined) => (n == null ? "" : formatAmountInput(String(Math.abs(n))));

/* ───────────── Movimiento ───────────── */
export function TransactionForm({
  open,
  onClose,
  record,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  record?: Transaction;
  defaults?: Partial<Transaction>;
}) {
  const { db, insert, update, mode } = useData();
  const init = { ...defaults, ...record };
  const [type, setType] = useState<TxType>(init.type ?? "gasto");
  const [description, setDescription] = useState(init.description ?? "");
  // Moneda de cada cuenta: las nuevas («Agregar Nequi», Efectivo…) siempre en pesos
  const monedaDeId = (v: string | null | undefined): Moneda => monedaCuenta(db.accounts.find((a) => a.id === v));
  const mOrigen0 = monedaDeId(init.account_id);
  const mDestino0 = init.type === "transferencia" ? monedaDeId(init.to_account_id) : null;
  const cruzada0 = !!mDestino0 && mDestino0 !== mOrigen0;
  // `amount` se escribe en la moneda de la cuenta de origen; en transferencias entre pesos y dólares, `llega` en la del destino
  const [amount, setAmount] = useState(
    mOrigen0 !== "COP" && init.original_amount != null ? montoATexto(init.original_amount, mOrigen0) : toInput(init.amount),
  );
  const [llega, setLlega] = useState(
    !cruzada0 ? "" : mOrigen0 === "COP" ? montoATexto(init.original_amount, mDestino0!) : toInput(init.amount),
  );
  const tasas = almacenMonedas.useValor().tasas;
  const [category, setCategory] = useState(init.category ?? "");
  const [accountId, setAccountId] = useState(init.account_id ?? db.accounts.find((a) => !a.archived)?.id ?? "");
  const [toAccountId, setToAccountId] = useState(init.to_account_id ?? "");
  const [date, setDate] = useState(init.date ?? todayISO());
  // Método de pago y estado ya no se piden: se conservan los de movimientos viejos y los nuevos quedan "completado".
  // Si un movimiento quedó pendiente, el formulario deja completarlo (si no, quedaría fuera del saldo para siempre).
  const method = init.payment_method ?? "";
  const [status, setStatus] = useState<TxStatus>(init.status ?? "completado");
  const eraPendiente = init.status === "pendiente";
  const [beneficiary, setBeneficiary] = useState<Beneficiary>(init.beneficiary ?? "para_mi");
  const [notes, setNotes] = useState(init.notes ?? "");
  const [masDetalles, setMasDetalles] = useState(!!init.notes || (!!init.beneficiary && init.beneficiary !== "para_mi"));
  const [errors, setErrors] = useState<Errors>({});
  // Proyecto (opcional, al final): el mismo movimiento se ve en Finanzas y en el proyecto
  const [projectId, setProjectId] = useState(init.project_id ?? "");
  // Fotos del recibo elegidas al crear: se guardan cuando el movimiento ya existe
  const [recibos, setRecibos] = useState<File[]>([]);
  const aprendidos = proyectosAprendidos(almacenCaptura.useValor());
  const sugerido = !projectId && type !== "transferencia" ? (() => {
    const id = aprendidos[palabraClave(description) ?? ""];
    return db.projects.find((p) => p.id === id) ?? null;
  })() : null;

  const categories = useMemo(() => {
    const kind = type === "ingreso" ? "ingreso" : "gasto";
    const base = kind === "ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const custom = db.transaction_categories.filter((c) => c.kind === kind).map((c) => c.name);
    return [...base, ...custom.filter((c) => !base.includes(c))];
  }, [type, db.transaction_categories]);

  const noAccounts = db.accounts.length === 0;
  const { toast } = useFeedback();
  const openForm = useForms();

  /** Abre «Nueva cuenta» y, al guardarla, vuelve a este movimiento con lo escrito y la cuenta elegida. */
  const addAccountAndReturn = () => {
    const draft: Partial<Transaction> = {
      type,
      description,
      amount: parseCOP(amount) ?? undefined,
      category: category || null,
      date,
      payment_method: method || null,
      status,
      beneficiary,
      notes: notes || null,
      project_id: projectId || null,
    };
    openForm({
      kind: "account",
      onCreated: (acc) => openForm({ kind: "transaction", defaults: { ...draft, account_id: acc.id } }),
    });
  };

  // Bancos sugeridos que aún no tienes como cuenta
  const suggestions = QUICK_BANKS.filter((id) => !db.accounts.some((a) => detectStoreInText(a.name, ["banco"])?.id === id));
  const fijas = QUICK_FIJAS.filter((f) => !cuentaFija(db.accounts, f));
  const accountIconFor = (v: string) => {
    if (v.startsWith("fija:")) {
      const f = QUICK_FIJAS.find((x) => x.key === v.slice(5));
      return f ? <AccountIcon account={f} /> : null;
    }
    if (v.startsWith("new:")) {
      const b = findStore(v.slice(4));
      return b ? <AccountIcon account={{ name: b.name, type: "banco" }} /> : null;
    }
    const a = db.accounts.find((x) => x.id === v);
    return a ? <AccountIcon account={a} /> : null;
  };
  /** Elegir «Agregar Nequi» solo marca la cuenta; se crea al guardar (si cancelas, no queda una cuenta suelta). */
  const pickAccount = (v: string, set: (id: string) => void) => set(v);
  // «Pago tarjeta» anotado como gasto: contaría las compras dos veces y la deuda no bajaría. Se ofrece pasarlo a transferencia.
  const tarjetaPagada = (() => {
    if (type !== "gasto" || record) return null;
    const tarjetas = cuentasParaElegir(db.accounts).filter((a) => a.type === "tarjeta_credito");
    const d = normalizar(description);
    if (!tarjetas.length || !esPagoDeTarjeta(d, tarjetas.map((a) => a.name))) return null;
    return tarjetas.find((a) => d.includes(normalizar(a.name).trim())) ?? tarjetas[0];
  })();
  const mOrigen = monedaDeId(accountId);
  const mDestino = type === "transferencia" && toAccountId ? monedaDeId(toAccountId) : null;
  const cruzada = !!mDestino && mDestino !== mOrigen;
  const errorMoneda = monedaDelMovimiento(mOrigen, mDestino).error;
  const elegirOrigen = (v: string) => {
    if (monedaDeId(v) !== mOrigen) setAmount("");
    pickAccount(v, setAccountId);
  };
  const elegirDestino = (v: string) => {
    if (monedaDeId(v) !== (mDestino ?? mOrigen)) setLlega("");
    pickAccount(v, setToAccountId);
  };
  const etiquetaCuenta = (a: Account) => (monedaCuenta(a) === "COP" ? a.name : `${a.name} · ${monedaCuenta(a)}`);
  const valorOrigen = parseMonto(amount, mOrigen);
  const sinTasa = !cruzada && mOrigen !== "COP" && !tasas[mOrigen];
  // Una vez pedida, la tasa queda a la vista: si no, desaparecería al escribir el primer número
  const [pidioTasa, setPidioTasa] = useState<Moneda | null>(null);
  if (sinTasa && pidioTasa !== mOrigen) setPidioTasa(mOrigen);
  const verTasa = !cruzada && mOrigen !== "COP" && (sinTasa || pidioTasa === mOrigen);
  const pistaValor =
    cruzada || mOrigen === "COP" || !valorOrigen ? undefined : tasas[mOrigen] ? `≈ ${formatCOP(aPesos(valorOrigen, mOrigen, tasas)!)}` : undefined;
  /** Al guardar: crea la cuenta nueva elegida (saldo inicial $0, se ajusta luego) y devuelve su id. */
  const resolveAccount = async (v: string) => {
    if (v.startsWith("fija:")) {
      const f = QUICK_FIJAS.find((x) => x.key === v.slice(5));
      if (!f) throw new Error("No se reconoció la cuenta elegida.");
      const existente = cuentaFija(db.accounts, f);
      if (existente) return existente.id;
      const row = await insert("accounts", { name: f.name, type: f.type, initial_balance: 0, currency: "COP" });
      toast(`Cuenta ${f.name} creada con saldo inicial $0. Ajústalo en Finanzas → Cuentas.`);
      return row.id;
    }
    if (!v.startsWith("new:")) return v;
    const bank = findStore(v.slice(4));
    if (!bank) throw new Error("No se reconoció el banco elegido.");
    const existente = db.accounts.find((a) => detectStoreInText(a.name, ["banco"])?.id === bank.id);
    if (existente) return existente.id;
    const row = await insert("accounts", {
      name: bank.name,
      type: BANK_PRESETS.find((b) => b.id === bank.id)?.type ?? "banco",
      initial_balance: 0,
      currency: "COP",
    });
    toast(`Cuenta ${bank.name} creada con saldo inicial $0. Ajústalo en Finanzas → Cuentas.`);
    return row.id;
  };
  const nuevaCuenta = [accountId, type === "transferencia" ? toAccountId : ""].find((v) => v.startsWith("new:") || v.startsWith("fija:"));
  const nombreNueva = nuevaCuenta?.startsWith("fija:") ? QUICK_FIJAS.find((x) => x.key === nuevaCuenta.slice(5))?.name : findStore(nuevaCuenta?.slice(4))?.name;
  const opcionesFijas = fijas.map((f) => (
    <option key={f.key} value={`fija:${f.key}`}>
      {f.name}
    </option>
  ));
  const submit = async () => {
    const e: Errors = {};
    const value = parseMonto(amount, mOrigen);
    // La descripción es opcional: si no se escribe, se usa la categoría (o «Transferencia»)
    const desc = description.trim() || (type === "transferencia" ? "Transferencia" : category);
    if (!value || value <= 0) e.amount = "Ingresa un valor mayor a 0.";
    if (!accountId) e.account = "Elige una cuenta.";
    if (type !== "transferencia" && !category) e.category = "Elige una categoría.";
    if (type === "transferencia") {
      if (!toAccountId) e.to = "Elige la cuenta destino.";
      else if (toAccountId === accountId) e.to = "La cuenta destino debe ser distinta.";
    }
    if (!date) e.date = "Elige una fecha.";
    if (errorMoneda) e.to = errorMoneda;
    // Pesos (lo que suman los totales) y, si hay otra moneda, lo que de verdad se movió en ella
    let pesos: number | null = value;
    let original: number | null = null;
    if (value && value > 0 && !errorMoneda) {
      if (cruzada) {
        const l = parseMonto(llega, mDestino!);
        if (!l || l <= 0) e.llega = "Ingresa cuánto llega.";
        else if (mOrigen === "COP") original = l;
        else {
          original = value;
          pesos = Math.round(l);
        }
      } else if (mOrigen !== "COP") {
        original = value;
        // Editando sin cambiar el valor: se conservan los pesos de ese día
        const igual = record && record.original_currency === mOrigen && record.original_amount === value;
        pesos = igual ? record.amount : aPesos(value, mOrigen, tasas);
        if (pesos === null) e.amount = `Escribe abajo cuánto vale 1 ${mOrigen} en pesos.`;
      }
      if (pesos !== null && pesos <= 0 && !e.amount && !e.llega) e.amount = "El valor es muy pequeño.";
    }
    setErrors(e);
    if (Object.keys(e).length) return false;

    const fromId = await resolveAccount(accountId);
    const toId = type === "transferencia" ? await resolveAccount(toAccountId) : null;
    if (toId && toId === fromId) {
      setErrors({ to: "La cuenta destino debe ser distinta." });
      return false;
    }
    const data = {
      type,
      description: desc,
      amount: pesos!,
      // Solo se mandan si hay otra moneda (o para limpiarlos): así las cuentas en pesos no dependen de estas columnas
      ...(original !== null
        ? { original_amount: original, original_currency: (mOrigen === "COP" ? mDestino : mOrigen) as "USD" | "EUR" }
        : record?.original_currency
          ? { original_amount: null, original_currency: null }
          : {}),
      category: type === "transferencia" ? null : category,
      account_id: fromId,
      to_account_id: toId,
      date,
      payment_method: type === "transferencia" ? "Transferencia" : method || null,
      status,
      beneficiary: type === "gasto" ? beneficiary : null,
      notes: notes.trim() || null,
      project_id: type === "transferencia" ? null : projectId || null,
    };
    // Aprendizaje: con dos asignaciones de la misma descripción, la captura y este formulario lo sugieren
    if (data.project_id && data.project_id !== (record?.project_id ?? null)) recordarProyecto(palabraClave(desc), data.project_id);
    if (record) {
      await update("transactions", record.id, data);
      return "Movimiento actualizado.";
    }
    const row = await insert("transactions", data);
    const fotos = recibos.length && mode !== "demo" ? await guardarRecibos(recibos, row.id, data.project_id) : 0;
    if (mode !== "demo" && fotos < recibos.length) toast("El movimiento quedó guardado, pero no se pudo guardar una foto del recibo.", "error");
    return type === "transferencia" ? "Transferencia registrada." : fotos ? "Movimiento registrado con su recibo." : "Movimiento registrado.";
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={record ? "Editar movimiento" : "Nuevo movimiento"}
      description="Los saldos de tus cuentas se recalculan automáticamente."
      onSubmit={submit}
    >
      {noAccounts ? (
        <div className="flex flex-col gap-3 rounded-[20px] bg-warn-fill px-4 py-3.5 text-[13.5px] text-[#0a0a0a] sm:flex-row sm:items-center">
          <p className="flex-1">Aún no tienes cuentas. Agrega una para registrar este movimiento.</p>
          <Button type="button" size="sm" variant="primary" className="self-start sm:self-auto" onClick={addAccountAndReturn}>
            <Plus size={15} /> Agregar cuenta
          </Button>
        </div>
      ) : null}
      <ChoiceGroup
        value={type}
        onChange={(v) => {
          setType(v);
          setCategory("");
          // Efectivo, PSE y Tarjeta de crédito solo se ofrecen en gastos
          if (v !== "gasto" && accountId.startsWith("fija:")) setAccountId(db.accounts.find((a) => !a.archived)?.id ?? "");
        }}
        options={[
          { value: "gasto", label: "Gasto" },
          { value: "ingreso", label: "Ingreso" },
          { value: "transferencia", label: "Transferencia" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Field label={cruzada ? `Sale (${mOrigen})` : `Valor (${mOrigen})`} error={errors.amount} hint={pistaValor}>
          {(id) => <MontoMoneda id={id} moneda={mOrigen} value={amount} onChange={setAmount} invalid={!!errors.amount} />}
        </Field>
        <Field label="Fecha" error={errors.date}>
          {(id) => <DatePicker id={id} clearable={false} value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
      </div>
      <Field label="Descripción (opcional)" error={errors.description}>
        {(id) => (
          <Input
            id={id}
            value={description}
            placeholder={type === "ingreso" ? "Ej. Pago proyecto web" : type === "gasto" ? "Ej. Mercado semanal" : "Ej. Paso a ahorros"}
            aria-invalid={!!errors.description || undefined}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      {type !== "transferencia" && detectStoreInText(description) ? (
        <div className="-mt-2 flex items-center gap-2 text-[12.5px] text-muted">
          <StoreLogo store={detectStoreInText(description)!} size={22} />
          Comercio reconocido: <span className="font-medium text-fg">{detectStoreInText(description)!.name}</span>
        </div>
      ) : null}
      {tarjetaPagada ? (
        <div className="-mt-1 flex flex-col gap-2 rounded-[16px] bg-bg-2 px-3.5 py-3 text-[13px] text-muted sm:flex-row sm:items-center">
          <p className="flex-1">
            ¿Es el pago de <span className="font-medium text-fg">{tarjetaPagada.name}</span>? Anótalo como transferencia: así baja su deuda y tus compras no se cuentan dos veces.
          </p>
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="self-start sm:self-auto"
            onClick={() => {
              setType("transferencia");
              setCategory("");
              setToAccountId(tarjetaPagada.id);
              if (accountId === tarjetaPagada.id) setAccountId(cuentasParaElegir(db.accounts).find((a) => a.type !== "tarjeta_credito")?.id ?? "");
            }}
          >
            Pasar a transferencia
          </Button>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Field label={type === "transferencia" ? "Desde la cuenta" : "Cuenta"} error={errors.account}>
          {(id) => (
            <Select id={id} value={accountId} onChange={(e) => elegirOrigen(e.target.value)} renderIcon={accountIconFor}>
              <option value="">Selecciona…</option>
              {cuentasParaElegir(db.accounts, accountId).map((a) => (
                <option key={a.id} value={a.id}>
                  {etiquetaCuenta(a)}
                </option>
              ))}
              {/* Efectivo, PSE y Tarjeta de crédito: solo para gastos */}
              {type === "gasto" ? opcionesFijas : null}
              {suggestions.map((b) => (
                <option key={b} value={`new:${b}`}>
                  {`Agregar ${findStore(b)?.name ?? b}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {type === "transferencia" ? (
          <Field label="Hacia la cuenta" error={errors.to}>
            {(id) => (
              <Select id={id} value={toAccountId} onChange={(e) => elegirDestino(e.target.value)} renderIcon={accountIconFor}>
                <option value="">Selecciona…</option>
                {cuentasParaElegir(db.accounts, toAccountId).map((a) => (
                  <option key={a.id} value={a.id}>
                    {etiquetaCuenta(a)}
                  </option>
                ))}
                {suggestions.map((b) => (
                  <option key={b} value={`new:${b}`}>
                    {`Agregar ${findStore(b)?.name ?? b}`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <Field label="Categoría" error={errors.category}>
            {(id) => (
              <Select id={id} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Selecciona…</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            )}
          </Field>
        )}
      </div>
      {cruzada && !errorMoneda ? (
        <Field
          label={`Llega a ${db.accounts.find((a) => a.id === toAccountId)?.name ?? "la cuenta"} (${mDestino})`}
          error={errors.llega}
          hint="Lo que de verdad llegó, con la tasa y la comisión de tu banco."
        >
          {(id) => <MontoMoneda id={id} moneda={mDestino!} value={llega} onChange={setLlega} invalid={!!errors.llega} />}
        </Field>
      ) : null}
      {verTasa ? <CampoTasa moneda={mOrigen as "USD" | "EUR"} hint="Se necesita para sumar este movimiento con tus pesos. Queda guardada para la próxima." /> : null}
      {eraPendiente ? (
        <Field label="Estado" hint="Los pendientes no suman a los saldos ni a los totales del mes.">
          {() => (
            <ChoiceGroup
              value={status}
              onChange={setStatus}
              options={[
                { value: "pendiente", label: "Pendiente" },
                { value: "completado", label: "Completado" },
              ]}
            />
          )}
        </Field>
      ) : null}
      {nuevaCuenta ? (
        <p className="-mt-2 text-[12.5px] text-muted">
          Al guardar se crea la cuenta {nombreNueva} con saldo inicial $0 (lo ajustas en Finanzas → Cuentas).
        </p>
      ) : null}
      {/* Lo que casi nunca se usa queda plegado para no hacer scroll */}
      <button
        type="button"
        onClick={() => setMasDetalles((v) => !v)}
        aria-expanded={masDetalles}
        className="focus-ring -mt-1 flex cursor-pointer items-center gap-1.5 self-start rounded-full px-1 py-1 text-[13.5px] font-medium text-muted hover:text-fg"
      >
        <ChevronDown size={16} className={cn("transition-transform", masDetalles && "rotate-180")} />
        {masDetalles ? "Menos detalles" : type === "gasto" ? "Más detalles (para quién, notas)" : "Más detalles (notas)"}
      </button>
      {masDetalles ? (
        <>
          {type === "gasto" ? (
            <Field label="¿Para quién es este gasto?" hint="Solo se usa para estadísticas; no genera alertas.">
              {() => <ChoiceGroup value={beneficiary} onChange={setBeneficiary} options={BENEFICIARIES} />}
            </Field>
          ) : null}
          <Field label="Notas (opcional)">
            {(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
        </>
      ) : null}
      {type !== "transferencia" && db.projects.length ? (
        <Field label="Proyecto (opcional)" hint={sugerido ? undefined : "Cuenta en el dinero del proyecto. Los saldos no cambian."}>
          {(id) => (
            <>
              <Select id={id} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Sin proyecto</option>
                {db.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              {sugerido ? (
                <button
                  type="button"
                  onClick={() => setProjectId(sugerido.id)}
                  className="focus-ring mt-1.5 cursor-pointer self-start rounded-full bg-bg-2 px-3 py-1.5 text-[12.5px] font-medium text-muted hover:text-fg"
                >
                  ¿Es de {sugerido.name}? Asignar
                </button>
              ) : null}
            </>
          )}
        </Field>
      ) : null}
      {type !== "transferencia" ? <CampoRecibo txId={record?.id} proyectoId={record?.project_id} pendientes={recibos} onPendientes={setRecibos} /> : null}
    </FormModal>
  );
}

/* ───────────── Cuenta ───────────── */
export function AccountForm({
  open,
  onClose,
  record,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  record?: Account;
  onCreated?: (account: Account) => void;
}) {
  const { db, insert, update } = useData();
  const [name, setName] = useState(record?.name ?? "");
  const [type, setType] = useState<AccountType>(record?.type ?? "banco");
  const [moneda, setMoneda] = useState<Moneda>(monedaCuenta(record));
  const [initial, setInitial] = useState(montoATexto(record?.initial_balance, monedaCuenta(record)));
  const [errors, setErrors] = useState<Errors>({});
  const isCard = type === "tarjeta_credito";
  const tasas = almacenMonedas.useValor().tasas;
  // Con movimientos, cambiar la moneda cambiaría lo que ya pasó: se deja fija
  const [sumaTotal, setSumaTotal] = useState(!record?.excluded_from_total);
  const [archivada, setArchivada] = useState(!!record?.archived);
  const conMovimientos = !!record && db.transactions.some((t) => t.account_id === record.id || t.to_account_id === record.id);

  const submit = async () => {
    const e: Errors = {};
    const value = initial ? parseMonto(initial, moneda) : 0;
    if (!name.trim()) e.name = "Ponle un nombre a la cuenta.";
    if (value === null || value < 0) e.initial = "Ingresa un valor válido.";
    setErrors(e);
    if (Object.keys(e).length) return false;
    // En tarjetas de crédito, el saldo inicial es deuda: se guarda en negativo.
    const initial_balance = isCard ? -Math.abs(value!) : value!;
    // Solo se mandan si están activas (o para quitarlas): así funciona aunque la nube aún no tenga esas columnas
    const banderas = {
      ...(archivada || record?.archived ? { archived: archivada } : {}),
      ...(!sumaTotal || record?.excluded_from_total ? { excluded_from_total: !sumaTotal } : {}),
    };
    const data = { name: name.trim(), type, initial_balance, currency: moneda, ...banderas };
    if (record) {
      await update("accounts", record.id, data);
      if (archivada !== !!record.archived) return archivada ? "Cuenta archivada. La encuentras al final de Cuentas." : "Cuenta activa otra vez.";
      return "Cuenta actualizada.";
    }
    const row = await insert("accounts", data);
    // Tras cerrar este formulario, se abre el siguiente (el cierre ocurre justo después del return).
    if (onCreated) setTimeout(() => onCreated(row), 0);
    return onCreated ? "Cuenta agregada. Sigue con tu movimiento." : "Cuenta agregada.";
  };

  const current = record ? saldoEnMoneda({ ...record, currency: moneda }, db.transactions, undefined, tasas) : null;
  const currentPesos = current !== null && moneda !== "COP" ? aPesos(current, moneda, tasas) : null;

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Editar cuenta" : "Nueva cuenta"} onSubmit={submit}>
      <Field label="Banco o billetera" hint="Elige uno para completar el nombre y el tipo, o escribe otro abajo.">
        {() => (
          <div className="grid grid-cols-3 gap-1.5 min-[460px]:grid-cols-4">
            {BANK_PRESETS.map((b) => {
              const bank = findStore(b.id);
              if (!bank) return null;
              const active = normalizeName(name) === normalizeName(bank.name);
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setName(bank.name);
                    setType(b.type);
                  }}
                  className={cn(
                    "focus-ring flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border px-1 py-2.5 transition-all duration-200",
                    active ? "border-fg bg-card" : "border-line bg-bg-2 hover:border-line-strong hover:bg-card",
                  )}
                >
                  <AccountIcon account={{ name: bank.name, type: b.type }} size={30} />
                  <span className={cn("max-w-full truncate px-0.5 text-[11.5px]", active ? "font-medium text-fg" : "text-muted")}>{bank.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </Field>
      <Field label="Nombre" error={errors.name}>
        {(id) => (
          <Input id={id} value={name} placeholder="Ej. Bancolombia, Nequi, Efectivo" onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <Field label="Tipo">
        {(id) => (
          <Select
            id={id}
            value={type}
            onChange={(e) => setType(e.target.value as AccountType)}
            renderIcon={(v) => <AccountIcon account={{ name: "", type: v as AccountType }} />}
          >
            {ACCOUNT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field
        label={isCard ? "Deuda actual de la tarjeta" : "Saldo inicial"}
        error={errors.initial}
        hint={isCard ? "Se registra como saldo negativo." : "El saldo actual se calcula con tus movimientos."}
      >
        {(id) => <MontoMoneda id={id} moneda={moneda} value={initial} onChange={setInitial} invalid={!!errors.initial} />}
      </Field>
      <Field label="Moneda" hint={conMovimientos ? "No se puede cambiar: la cuenta ya tiene movimientos." : moneda === "COP" ? "Para una cuenta en dólares o euros (Global66, Wise, una cuenta afuera)." : undefined}>
        {(id) => (
          <Select
            id={id}
            value={moneda}
            disabled={conMovimientos}
            onChange={(e) => {
              // Pesos y dólares se escriben distinto ("96.000" y "24,50"): el saldo se vuelve a escribir
              setMoneda(e.target.value as Moneda);
              setInitial("");
            }}
          >
            {MONEDAS.map((m) => (
              <option key={m} value={m}>
                {NOMBRE_MONEDA[m]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {moneda !== "COP" ? <CampoTasa moneda={moneda} /> : null}
      {current !== null ? (
        <p className="text-[12.5px] text-muted">
          Saldo actual calculado: <span className="num font-bold text-fg">{formatoMonto(current, moneda)}</span>
          {currentPesos !== null ? <span className="num"> · ≈ {formatCOP(currentPesos)}</span> : null}
        </p>
      ) : null}
      <div className="grid gap-2.5">
        <div className="flex items-center justify-between gap-3 rounded-[20px] bg-bg-2 p-4">
          <div>
            <p className="text-[14.5px] font-medium">Suma al dinero disponible</p>
            <p className="text-[13px] text-muted">Apágalo si es plata que guardas para otra persona o que no quieres contar.</p>
          </div>
          <Switch checked={sumaTotal && !archivada} onChange={setSumaTotal} disabled={archivada} label="Suma al dinero disponible" />
        </div>
        {record ? (
          <div className="flex items-center justify-between gap-3 rounded-[20px] bg-bg-2 p-4">
            <div>
              <p className="text-[14.5px] font-medium">Archivar cuenta</p>
              <p className="text-[13px] text-muted">
                {archivada && current
                  ? `Aún tiene ${formatoMonto(current, moneda)}: dejará de sumar. Sus movimientos se conservan.`
                  : "Para una cuenta que ya no usas: no sale al anotar ni suma. Sus movimientos se conservan."}
              </p>
            </div>
            <Switch checked={archivada} onChange={setArchivada} label="Archivar cuenta" />
          </div>
        ) : null}
      </div>
    </FormModal>
  );
}

/* ───────────── Meta de ahorro ───────────── */
export function SavingsGoalForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: SavingsGoal }) {
  const { db, insert, update } = useData();
  const [name, setName] = useState(record?.name ?? "");
  const [target, setTarget] = useState(toInput(record?.target_amount));
  const [current, setCurrent] = useState(toInput(record?.current_amount));
  const [date, setDate] = useState(record?.target_date ?? "");
  const [priority, setPriority] = useState<Priority>(record?.priority ?? "media");
  const [accountId, setAccountId] = useState(record?.account_id ?? "");
  const [description, setDescription] = useState(record?.description ?? "");
  const [imagen, setImagen] = useState(record?.image ?? "");
  const [errors, setErrors] = useState<Errors>({});

  const submit = async () => {
    const e: Errors = {};
    const t = parseCOP(target);
    const c = current ? parseCOP(current) : 0;
    if (!name.trim()) e.name = "Ponle un nombre al objetivo.";
    if (!t || t <= 0) e.target = "Ingresa el valor que quieres ahorrar.";
    if (c === null || c < 0) e.current = "Valor no válido.";
    setErrors(e);
    if (Object.keys(e).length) return false;
    const data = {
      name: name.trim(),
      target_amount: t!,
      current_amount: c!,
      target_date: date || null,
      priority,
      account_id: accountId || null,
      description: description.trim() || null,
      image: imagen || null,
    };
    if (record) {
      await update("savings_goals", record.id, data);
      return "Objetivo de ahorro actualizado.";
    }
    await insert("savings_goals", data);
    return "Objetivo de ahorro creado.";
  };

  return (
    <FormModal open={open} onClose={onClose} title={record ? "Editar objetivo de ahorro" : "Nuevo objetivo de ahorro"} onSubmit={submit}>
      <Field label="Nombre del objetivo" error={errors.name}>
        {(id) => <Input id={id} value={name} placeholder="Ej. Fondo de emergencia" onChange={(e) => setName(e.target.value)} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor deseado" error={errors.target}>
          {(id) => <AmountInput id={id} value={target} onChange={setTarget} invalid={!!errors.target} />}
        </Field>
        <Field label="Valor ahorrado hoy" error={errors.current}>
          {(id) => <AmountInput id={id} value={current} onChange={setCurrent} invalid={!!errors.current} />}
        </Field>
        <Field label="Fecha objetivo">
          {(id) => <DatePicker id={id} value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Cuenta asociada">
          {(id) => (
            <Select
              id={id}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              renderIcon={(v) => {
                const a = db.accounts.find((x) => x.id === v);
                return a ? <AccountIcon account={a} /> : null;
              }}
            >
              <option value="">Ninguna</option>
              {cuentasParaElegir(db.accounts, accountId).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Prioridad">{() => <ChoiceGroup value={priority} onChange={setPriority} options={PRIORITIES} />}</Field>
      <Field label="Descripción (opcional)">
        {(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      <CampoImagenMeta metaId={record?.id} valor={imagen} onChange={setImagen} />
    </FormModal>
  );
}

/* ───────────── Abono a meta ───────────── */
export function SavingsDepositForm({ open, onClose, record }: { open: boolean; onClose: () => void; record: SavingsGoal }) {
  const { update } = useData();
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"abono" | "retiro">("abono");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const v = parseCOP(amount);
    if (!v || v <= 0) {
      setError("Ingresa un valor mayor a 0.");
      return false;
    }
    const next = mode === "abono" ? record.current_amount + v : record.current_amount - v;
    if (next < 0) {
      setError("No puedes retirar más de lo ahorrado.");
      return false;
    }
    await update("savings_goals", record.id, { current_amount: next });
    return mode === "abono" ? `Abonaste ${formatCOP(v)} a ${record.name}.` : `Retiraste ${formatCOP(v)} de ${record.name}.`;
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={record.name}
      description={`Ahorrado: ${formatCOP(record.current_amount)} de ${formatCOP(record.target_amount)}`}
      onSubmit={submit}
      size="sm"
      submitLabel={mode === "abono" ? "Abonar" : "Retirar"}
    >
      <ChoiceGroup
        value={mode}
        onChange={setMode}
        options={[
          { value: "abono", label: "Abonar" },
          { value: "retiro", label: "Retirar" },
        ]}
      />
      <Field label="Valor" error={error}>
        {(id) => <AmountInput id={id} value={amount} onChange={setAmount} invalid={!!error} />}
      </Field>
    </FormModal>
  );
}

const normalizeName = (x: string) =>
  x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
