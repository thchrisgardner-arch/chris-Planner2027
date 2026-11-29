-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · D2 · Cómo te pagan y Cobrar por link
-- Ejecutar después de 1008. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-D.md (§1, §3; decisión E3).
--
--  · medios_cobro: cómo le pagan al negocio (llave Bre-B, Nequi, Daviplata y sus links de Mercado Pago,
--    Wompi o Bold). Los ponen dueño y admin. Poku Poku solo los MUESTRA: la plata va directo al negocio.
--  · links_cobro: un link para cobrar (concepto, monto, vencimiento). El token se guarda (lo leen solo
--    quienes ven dinero) para poder volver a copiarlo y compartirlo: a diferencia de una invitación, el
--    link no da acceso a nada, solo muestra lo mínimo para pagar. Se marca pagado a mano (el ingreso «Cobros por link» lo crea el servidor) o se anula.
--  · referencia.ver_link_cobro(token): lo único que ve quien abre el link, SIN sesión: nombre del negocio,
--    concepto, monto, vencimiento, estado y los medios de pago activos. Nada más del negocio.
--    Vive en el esquema `referencia` (ya expuesto y con acceso anónimo) para que `negocio` siga cerrado
--    a quien no tiene sesión.
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.medios_cobro (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  tipo text not null check (tipo in ('breb','nequi','daviplata','mercadopago','wompi','bold','otro')),
  valor text not null check (char_length(btrim(valor)) between 1 and 300),
  etiqueta text check (etiqueta is null or char_length(etiqueta) <= 60),
  orden integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Los links de las pasarelas deben ser https (nunca un enlace raro en la página pública)
  constraint medio_link_https check (tipo not in ('mercadopago','wompi','bold') or valor ~ '^https://[^\s]+$')
);
create index if not exists medios_cobro_negocio on negocio.medios_cobro (negocio_id, orden);

create table if not exists negocio.links_cobro (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  token text not null unique check (char_length(token) >= 32),
  concepto text not null check (char_length(btrim(concepto)) between 1 and 120),
  monto bigint not null check (monto > 0),
  cliente_id uuid references negocio.clientes (id),
  vence_en date,
  estado text not null default 'activo' check (estado in ('activo','pagado','anulado')),
  pagado_en timestamptz,
  medio_pago text check (medio_pago is null or medio_pago in ('efectivo','nequi','breb','tarjeta','qr','link_pago','otro')),
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  anulado_en timestamptz,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists links_cobro_negocio on negocio.links_cobro (negocio_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['medios_cobro','links_cobro'] loop
    execute format('drop trigger if exists tocar on negocio.%I', t);
    execute format('create trigger tocar before insert or update on negocio.%I for each row execute function negocio.tocar()', t);
    execute format('alter table negocio.%I enable row level security', t);
  end loop;
end $$;
drop trigger if exists mismo_negocio on negocio.links_cobro;
create trigger mismo_negocio before insert or update on negocio.links_cobro for each row execute function negocio.mismo_negocio('cliente_id:clientes');
-- Los links solo cambian por las funciones del servidor (crear, marcar pagado, anular)
drop trigger if exists proteger on negocio.links_cobro;
create trigger proteger before update or delete on negocio.links_cobro for each row execute function negocio.proteger_venta();

-- ── Crear un link: devuelve el token ──
create or replace function negocio.crear_link_cobro(p_negocio uuid, p_concepto text, p_monto bigint, p_cliente uuid default null, p_vence date default null)
returns text language plpgsql security definer set search_path = negocio as $$
declare token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not coalesce(negocio.es_gestor(p_negocio), false) then raise exception 'Solo el dueño o un administrador crean links de cobro.' using errcode = '42501'; end if;
  if coalesce(p_monto, 0) <= 0 then raise exception 'El link debe ser por un valor mayor a cero.' using errcode = '22023'; end if;
  if p_vence is not null and p_vence < negocio.hoy() then raise exception 'El vencimiento no puede ser antes de hoy.' using errcode = '22023'; end if;
  insert into negocio.links_cobro (negocio_id, token, concepto, monto, cliente_id, vence_en)
  values (p_negocio, token, btrim(p_concepto), p_monto, p_cliente, p_vence);
  return token;
end $$;

-- ── Marcar pagado: crea el ingreso «Cobros por link» ──
create or replace function negocio.marcar_link_pagado(p_link uuid, p_medio text default 'otro') returns void
language plpgsql security definer set search_path = negocio as $$
declare l negocio.links_cobro; mov uuid;
begin
  select * into l from negocio.links_cobro where id = p_link for update;
  if l.id is null then raise exception 'El link no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(l.negocio_id), false) then raise exception 'Solo el dueño o un administrador marcan un link como pagado.' using errcode = '42501'; end if;
  if l.estado <> 'activo' then raise exception 'Este link ya está pagado o anulado.' using errcode = '22023'; end if;
  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha, cliente_id)
  values (l.negocio_id, 'ingreso', 'Cobros por link', l.concepto, 'COP', l.monto, negocio.hoy(), l.cliente_id)
  returning id into mov;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.links_cobro set estado = 'pagado', pagado_en = now(), medio_pago = coalesce(p_medio, 'otro'), movimiento_id = mov where id = l.id;
  perform set_config('negocio.servidor', '', true);
end $$;

create or replace function negocio.anular_link_cobro(p_link uuid) returns void
language plpgsql security definer set search_path = negocio as $$
declare l negocio.links_cobro;
begin
  select * into l from negocio.links_cobro where id = p_link for update;
  if l.id is null then raise exception 'El link no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(l.negocio_id), false) then raise exception 'Solo el dueño o un administrador anulan un link.' using errcode = '42501'; end if;
  if l.estado <> 'activo' then raise exception 'Este link ya está pagado o anulado.' using errcode = '22023'; end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.links_cobro set estado = 'anulado', anulado_en = now() where id = l.id;
  perform set_config('negocio.servidor', '', true);
end $$;

-- ── Página pública del link: lo mínimo, sin sesión ──
create or replace function referencia.ver_link_cobro(p_token text)
returns table (negocio_nombre text, concepto text, monto bigint, vence_en date, estado text, medios jsonb)
language plpgsql stable security definer set search_path = negocio, referencia as $$
declare l negocio.links_cobro; n negocio.negocios; est text; ms jsonb;
begin
  select * into l from negocio.links_cobro where token = p_token;
  if l.id is null then return; end if;
  select * into n from negocio.negocios where id = l.negocio_id and deleted_at is null;
  if n.id is null then return; end if;
  est := case when l.estado <> 'activo' then l.estado
              when l.vence_en is not null and l.vence_en < (now() at time zone 'America/Bogota')::date then 'vencido'
              else 'activo' end;
  -- Solo si se puede pagar, se muestran los medios (activos, en su orden). La llave Bre-B del negocio va primero si no está en la lista.
  if est = 'activo' then
    select coalesce(jsonb_agg(jsonb_build_object('tipo', m.tipo, 'valor', m.valor, 'etiqueta', m.etiqueta) order by m.orden, m.created_at), '[]'::jsonb)
      into ms from negocio.medios_cobro m where m.negocio_id = n.id and m.activo and m.deleted_at is null;
    if n.llave_breb is not null and not exists (select 1 from jsonb_array_elements(ms) e where e ->> 'tipo' = 'breb') then
      ms := jsonb_build_array(jsonb_build_object('tipo', 'breb', 'valor', n.llave_breb, 'etiqueta', null)) || ms;
    end if;
  else
    ms := '[]'::jsonb;
  end if;
  return query select n.nombre, l.concepto, l.monto, l.vence_en, est, ms;
end $$;

-- ── RLS ──
-- Medios de cobro: leen quienes ven dinero; escriben dueño y admin
drop policy if exists dinero_leer on negocio.medios_cobro;
create policy dinero_leer on negocio.medios_cobro for select using (coalesce(negocio.ve_dinero(negocio_id), false));
drop policy if exists gestores on negocio.medios_cobro;
create policy gestores on negocio.medios_cobro for all using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));
-- Links: leen quienes ven dinero; se crean, pagan y anulan por funciones
drop policy if exists dinero_leer on negocio.links_cobro;
create policy dinero_leer on negocio.links_cobro for select using (coalesce(negocio.ve_dinero(negocio_id), false));

grant select, insert, update, delete on negocio.medios_cobro to authenticated;
grant select on negocio.links_cobro to authenticated;
revoke insert, update, delete on negocio.links_cobro from authenticated;
revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
revoke execute on function referencia.ver_link_cobro(text) from public;
grant execute on function referencia.ver_link_cobro(text) to anon, authenticated;
