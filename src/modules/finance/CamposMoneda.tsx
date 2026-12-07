"use client";

/** Campos para cuentas en dólares o euros (ver lib/finanzas/monedaCuentas) */
import { AmountInput } from "@/components/ui/FormModal";
import { Field, Input } from "@/components/ui/Field";
import { escribirMonto, SIMBOLO } from "@/lib/finanzas/monedaCuentas";
import { almacenMonedas, type Moneda } from "@/lib/monedas";
import { formatAmountInput, parseCOP } from "@/utils/money";

export const NOMBRE_MONEDA: Record<Moneda, string> = { COP: "COP · pesos", USD: "USD · dólares", EUR: "EUR · euros" };

/** Valor en la moneda dada: pesos enteros como siempre; dólares y euros con centavos */
export function MontoMoneda({ id, value, onChange, moneda, invalid }: { id: string; value: string; onChange: (v: string) => void; moneda: Moneda; invalid?: boolean }) {
  if (moneda === "COP") return <AmountInput id={id} value={value} onChange={onChange} invalid={invalid} />;
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-dim">{SIMBOLO[moneda]}</span>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        className="num pl-12 text-[16px]"
        value={value}
        placeholder="0,00"
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(escribirMonto(e.target.value))}
      />
    </div>
  );
}

/** «1 USD en pesos»: la misma tasa de la wishlist, guardada en este dispositivo */
export function CampoTasa({ moneda, error, hint }: { moneda: Exclude<Moneda, "COP">; error?: string; hint?: string }) {
  const tasa = almacenMonedas.useValor().tasas[moneda];
  return (
    <Field label={`1 ${moneda} en pesos`} error={error} hint={hint ?? "La escribes tú; se usa para sumar esta cuenta con tus pesos."}>
      {(id) => (
        <AmountInput
          id={id}
          value={tasa ? formatAmountInput(String(tasa)) : ""}
          invalid={!!error}
          onChange={(v) => almacenMonedas.cambiar((d) => ({ ...d, tasas: { ...d.tasas, [moneda]: parseCOP(v) ?? undefined } }))}
        />
      )}
    </Field>
  );
}
