-- ═══════════════════════════════════════════════════════════════
-- POKU POKU · Cuentas archivadas y cuentas que no suman al total
-- Ejecutar después de 0016. Se puede ejecutar más de una vez.
--
--  - accounts.archived: la cuenta ya no se usa. No sale al elegir cuenta ni suma al total;
--    sus movimientos se conservan (los gastos del mes siguen contando).
--  - accounts.excluded_from_total: la cuenta sigue en uso pero no suma al «Dinero disponible».
-- ═══════════════════════════════════════════════════════════════

alter table public.accounts add column if not exists archived boolean not null default false;
alter table public.accounts add column if not exists excluded_from_total boolean not null default false;
