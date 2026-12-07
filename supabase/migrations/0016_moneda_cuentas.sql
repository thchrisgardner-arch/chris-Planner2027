-- ═══════════════════════════════════════════════════════════════
-- POKU POKU · Cuentas en dólares o euros
-- Ejecutar después de 0015. Se puede ejecutar más de una vez.
--
--  - accounts.currency: COP, USD o EUR. El saldo inicial queda en la moneda de la cuenta.
--  - transactions.amount sigue siempre en pesos (con la tasa del momento), así los totales no cambian.
--  - transactions.original_amount / original_currency: lo que realmente se movió en dólares o euros
--    (vacío en los movimientos que son solo en pesos).
-- ═══════════════════════════════════════════════════════════════

alter table public.accounts drop constraint if exists accounts_currency_valida;
alter table public.accounts add constraint accounts_currency_valida check (currency in ('COP', 'USD', 'EUR'));

alter table public.transactions add column if not exists original_amount numeric(14,2);
alter table public.transactions add column if not exists original_currency text;
alter table public.transactions drop constraint if exists transactions_original_valido;
alter table public.transactions add constraint transactions_original_valido check (
  (original_amount is null and original_currency is null)
  or (original_amount > 0 and original_currency in ('USD', 'EUR'))
);
