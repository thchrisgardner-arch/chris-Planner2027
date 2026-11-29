-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · N3 · Caja y bolsillo de impuestos
-- Ejecutar después de 1002. Se puede ejecutar más de una vez.
--
--  1. negocio.caja: el saldo que la persona tiene hoy en las cuentas del negocio (punto de partida
--     de la caja proyectada). Lo actualiza cuando quiera; la app suma y resta desde esa fecha.
--  2. Bolsillo de impuestos automático: cada ingreso en COP aparta el porcentaje configurado
--     (config_impuestos.porcentaje_apartar). Es un bolsillo VIRTUAL: no mueve dinero.
--     El porcentaje nuevo aplica de ahí en adelante (lo ya apartado no cambia).
-- Las fechas tributarias viven en fechas_tributarias (1001): las pone cada negocio, nada quemado.
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.caja (
  negocio_id uuid primary key references negocio.negocios (id) on delete cascade,
  saldo_base bigint not null default 0,
  fecha_base date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
drop trigger if exists tocar on negocio.caja;
create trigger tocar before insert or update on negocio.caja for each row execute function negocio.tocar();
alter table negocio.caja enable row level security;
drop policy if exists dinero_leer on negocio.caja;
create policy dinero_leer on negocio.caja for select using (negocio.ve_dinero(negocio_id));
drop policy if exists dinero_escribir on negocio.caja;
create policy dinero_escribir on negocio.caja for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));
grant select, insert, update, delete on negocio.caja to authenticated;

-- ── Bolsillo de impuestos: apartar de cada ingreso ─────────────
create or replace function negocio.apartar_impuestos()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare pct numeric; base bigint;
begin
  if tg_op = 'UPDATE' then
    delete from negocio.bolsillo_impuestos where movimiento_id = new.id;
  end if;
  if new.tipo <> 'ingreso' or new.es_fijo or new.deleted_at is not null then return null; end if;
  base := case when new.moneda = 'COP' then new.monto else new.monto_cop end;
  if base is null or base <= 0 then return null; end if;
  -- En una edición se respeta el porcentaje con el que se apartó la primera vez
  select porcentaje_apartar into pct from negocio.config_impuestos where negocio_id = new.negocio_id;
  if coalesce(pct, 0) <= 0 then return null; end if;
  insert into negocio.bolsillo_impuestos (negocio_id, movimiento_id, porcentaje, monto_apartado, fecha)
  values (new.negocio_id, new.id, pct, round(base * pct / 100), new.fecha);
  return null;
end $$;
drop trigger if exists apartar on negocio.movimientos_negocio;
create trigger apartar after insert or update of monto, monto_cop, tipo, moneda, es_fijo, fecha, deleted_at on negocio.movimientos_negocio
  for each row execute function negocio.apartar_impuestos();

revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
