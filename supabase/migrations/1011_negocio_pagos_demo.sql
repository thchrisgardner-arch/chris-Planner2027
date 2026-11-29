-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · D4 · Recargar y Transferir (DEMO)
-- Ejecutar después de 1010. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-D.md (§0 E1 y E2, §3 y §4).
--
-- Regla de base: Poku Poku NUNCA mueve dinero. Recargar y Transferir son simulaciones completas
-- (mismo flujo, confirmación y comprobante) marcadas como demo en cada paso.
--
--  · Módulo nuevo `pagos_demo`, encendido por defecto en todos los negocios.
--  · simulaciones_pago: historial de demo (no es dinero). Solo lo ven y lo escriben dueño y admin.
--    No toca caja, ventas ni impuestos. Lo único que se puede cambiar después es `movimiento_id`,
--    cuando el negocio decide «Anotar como gasto en mi caja» (eso es contabilidad, no un movimiento).
-- ═══════════════════════════════════════════════════════════════

-- ── Módulo pagos_demo ──
create or replace function negocio.modulos_por_tipo(t text) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'herramientas', true,
    'fiado', true,
    'caja_dia', t in ('productos','ambos'),
    'inventario', t in ('productos','ambos'),
    'servicios', t in ('servicios','ambos'),
    'temporada', true,
    'pagos_demo', true)
$$;

create or replace function negocio.modulos_validos(m jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(m) = 'object'
    and not exists (
      select 1 from jsonb_each(m) e
      where e.key not in ('herramientas','fiado','caja_dia','inventario','servicios','temporada','pagos_demo')
         or jsonb_typeof(e.value) <> 'boolean')
$$;

-- Los negocios que ya existen lo reciben encendido (sin tocar lo que ya tenían)
update negocio.negocios set modulos_activos = modulos_activos || '{"pagos_demo": true}'::jsonb
where not (modulos_activos ? 'pagos_demo');

-- ── Historial de demo ──
create table if not exists negocio.simulaciones_pago (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  tipo text not null check (tipo in ('recarga','transferencia')),
  referencia text not null default ('DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  monto bigint not null check (monto > 0 and monto <= 1000000000),
  -- Destino y detalle (operador, llave, banco…). Pequeño a propósito: no es un expediente.
  datos jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) <= 2048),
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);
create index if not exists simulaciones_pago_negocio on negocio.simulaciones_pago (negocio_id, created_at desc);
alter table negocio.simulaciones_pago enable row level security;

-- Después de creada, solo se puede enlazar (o soltar) el gasto anotado; lo demás no cambia
create or replace function negocio.proteger_simulacion() returns trigger
language plpgsql as $$
begin
  if (new.negocio_id, new.tipo, new.referencia, new.monto, new.datos, new.creado_por, new.created_at)
     is distinct from (old.negocio_id, old.tipo, old.referencia, old.monto, old.datos, old.creado_por, old.created_at) then
    raise exception 'Una simulación no se edita; solo se puede anotar como gasto.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists proteger on negocio.simulaciones_pago;
create trigger proteger before update on negocio.simulaciones_pago for each row execute function negocio.proteger_simulacion();
drop trigger if exists mismo_negocio on negocio.simulaciones_pago;
create trigger mismo_negocio before insert or update on negocio.simulaciones_pago for each row execute function negocio.mismo_negocio('movimiento_id:movimientos_negocio');

drop policy if exists gestores on negocio.simulaciones_pago;
create policy gestores on negocio.simulaciones_pago for all
  using (coalesce(negocio.es_gestor(negocio_id), false))
  with check (coalesce(negocio.es_gestor(negocio_id), false) and creado_por = auth.uid());

grant select, insert, update, delete on negocio.simulaciones_pago to authenticated;
grant execute on all functions in schema negocio to authenticated;
