-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C2 · Caja de herramientas
-- Ejecutar después de 1005. Se puede ejecutar más de una vez.
--
--  1. negocio.tarifas_medio_pago: las tarifas de medios de pago que el negocio corrige sobre las de
--     referencia (referencia.tarifas_medio_pago_ref). Leen gestores y contador; escriben gestores.
--  2. negocio.calculos_guardados: el «Guardar en mi negocio» de las calculadoras (precio de un
--     producto, punto de equilibrio…). Solo gestores (patrón B: son costos y márgenes).
-- Dinero en centavos (bigint), como el resto del esquema.
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.tarifas_medio_pago (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  clave text not null check (clave ~ '^[a-z0-9_]{2,40}$'),
  medio text not null check (medio in ('efectivo','nequi','breb','tarjeta','qr','link_pago','otro')),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  pct numeric(6,3) not null default 0 check (pct >= 0 and pct < 100),
  fijo bigint not null default 0 check (fijo >= 0),
  iva_sobre_comision boolean not null default false,
  retencion_pct numeric(6,3) not null default 0 check (retencion_pct >= 0 and retencion_pct < 100),
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (negocio_id, clave)
);

create table if not exists negocio.calculos_guardados (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  calculadora text not null check (calculadora in (
    'precio','margen','equilibrio','medio_pago','independiente','costo_empleado','recargos','liquidacion','facturacion','credito')),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 120),
  entradas jsonb not null check (jsonb_typeof(entradas) = 'object'),
  resultado jsonb not null check (jsonb_typeof(resultado) = 'object'),
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists calculos_guardados_negocio on negocio.calculos_guardados (negocio_id, calculadora, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['tarifas_medio_pago','calculos_guardados'] loop
    execute format('drop trigger if exists tocar on negocio.%I', t);
    execute format('create trigger tocar before insert or update on negocio.%I for each row execute function negocio.tocar()', t);
    execute format('alter table negocio.%I enable row level security', t);
  end loop;
end $$;

-- Tarifas: leen gestores y contador; escriben gestores (patrón A)
drop policy if exists dinero_leer on negocio.tarifas_medio_pago;
create policy dinero_leer on negocio.tarifas_medio_pago for select using (negocio.ve_dinero(negocio_id));
drop policy if exists dinero_escribir on negocio.tarifas_medio_pago;
create policy dinero_escribir on negocio.tarifas_medio_pago for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));

-- Cálculos guardados: solo gestores (patrón B)
drop policy if exists gestores on negocio.calculos_guardados;
create policy gestores on negocio.calculos_guardados for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));

grant select, insert, update, delete on negocio.tarifas_medio_pago, negocio.calculos_guardados to authenticated;
