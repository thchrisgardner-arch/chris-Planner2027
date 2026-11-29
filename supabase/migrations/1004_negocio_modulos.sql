-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C1 · Tipo de negocio, módulos, «Puede registrar ventas» y parámetros legales
-- Ejecutar después de 1003. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-C.md (§1).
--
-- IMPORTANTE: exponer también el esquema nuevo a la API:
--   Supabase → Project Settings → API → Exposed schemas → agregar «referencia» (junto a «negocio») → Save.
--
--  1. negocios.tipo_venta (productos · servicios · ambos) y negocios.modulos_activos (jsonb).
--  2. miembros.puede_vender: el Miembro de mostrador puede registrar ventas (lo activan dueño o admin).
--  3. Esquema `referencia`, global: parámetros legales con vigencia por fechas y su fuente,
--     tarifas de referencia de los medios de pago y plantillas de temporada.
--     Lo lee cualquiera (también sin sesión, para las calculadoras de la web);
--     lo escribe solo un admin de plataforma (referencia.admins_plataforma, se agrega a mano con SQL).
--  Los valores van en 1005 (datos), no aquí.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Tipo de negocio y módulos ───────────────────────────────
-- Claves de módulos que se pueden encender o apagar. Lo demás (Inicio, Clientes, Cobros, Caja,
-- Impuestos, Equipo, Mi negocio) está siempre encendido.
create or replace function negocio.modulos_por_tipo(t text) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'herramientas', true,
    'fiado', true,
    'caja_dia', t in ('productos','ambos'),
    'inventario', t in ('productos','ambos'),
    'servicios', t in ('servicios','ambos'),
    'temporada', true)
$$;

create or replace function negocio.modulos_validos(m jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(m) = 'object'
    and not exists (
      select 1 from jsonb_each(m) e
      where e.key not in ('herramientas','fiado','caja_dia','inventario','servicios','temporada')
         or jsonb_typeof(e.value) <> 'boolean')
$$;

alter table negocio.negocios add column if not exists tipo_venta text not null default 'servicios';
alter table negocio.negocios add column if not exists modulos_activos jsonb;
update negocio.negocios set modulos_activos = negocio.modulos_por_tipo(tipo_venta) where modulos_activos is null;
alter table negocio.negocios alter column modulos_activos set default negocio.modulos_por_tipo('servicios');
alter table negocio.negocios alter column modulos_activos set not null;

alter table negocio.negocios drop constraint if exists negocios_tipo_venta_check;
alter table negocio.negocios add constraint negocios_tipo_venta_check
  check (tipo_venta in ('productos','servicios','ambos'));
alter table negocio.negocios drop constraint if exists negocios_modulos_validos;
alter table negocio.negocios add constraint negocios_modulos_validos
  check (negocio.modulos_validos(modulos_activos));
-- El rubro gana tipos de comercio
alter table negocio.negocios drop constraint if exists negocios_tipo_check;
alter table negocio.negocios add constraint negocios_tipo_check
  check (tipo in ('agencia','estudio','consultoria','tecnico','creador','tienda','comidas','catalogo','artesanias','otro'));

-- Crear negocio: ahora pregunta también «¿Qué vendes?» (los módulos salen del tipo)
drop function if exists negocio.crear_negocio(text, text, text);
create or replace function negocio.crear_negocio(p_nombre text, p_tipo text, p_tratamiento_version text, p_tipo_venta text default 'servicios')
returns uuid language plpgsql security definer set search_path = negocio as $$
declare nuevo uuid; yo uuid := auth.uid(); tv text := coalesce(p_tipo_venta, 'servicios');
begin
  if yo is null then raise exception 'Necesitas iniciar sesión' using errcode = '42501'; end if;
  if coalesce(btrim(p_tratamiento_version), '') = '' then
    raise exception 'Debes aceptar el tratamiento de datos' using errcode = '22023';
  end if;
  insert into negocio.negocios (nombre, tipo, tipo_venta, modulos_activos, dueno_id, tratamiento_aceptado_en, tratamiento_version)
  values (btrim(p_nombre), coalesce(p_tipo, 'otro'), tv, negocio.modulos_por_tipo(tv), yo, now(), p_tratamiento_version)
  returning id into nuevo;
  insert into negocio.miembros (negocio_id, user_id, rol) values (nuevo, yo, 'dueno');
  insert into negocio.config_impuestos (negocio_id) values (nuevo);
  return nuevo;
end $$;

-- ── 2. «Puede registrar ventas» ────────────────────────────────
alter table negocio.miembros add column if not exists puede_vender boolean not null default false;

-- Igual que en 1001, más: solo un gestor cambia «Puede registrar ventas» (nadie se lo activa solo)
create or replace function negocio.proteger_miembros()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    -- Al borrar el negocio entero (solo lo puede hacer el dueño) la cascada sí se lleva su fila
    if old.rol = 'dueno' and exists (select 1 from negocio.negocios where id = old.negocio_id) then raise exception 'No se puede quitar al dueño del negocio' using errcode = '42501'; end if;
    return old;
  end if;
  if new.negocio_id <> old.negocio_id or new.user_id <> old.user_id then
    raise exception 'No se puede mover un miembro de negocio' using errcode = '42501';
  end if;
  if new.puede_vender <> old.puede_vender and not negocio.es_gestor(old.negocio_id) then
    raise exception 'Solo el dueño o un administrador cambian quién registra ventas' using errcode = '42501';
  end if;
  if old.rol = 'dueno' then
    if old.user_id <> auth.uid() or new.rol <> 'dueno' or not new.activo or new.deleted_at is not null then
      raise exception 'Solo el dueño puede editar su nombre, y sigue siendo dueño' using errcode = '42501';
    end if;
  elsif new.rol = 'dueno' then
    raise exception 'No se puede asignar el rol de dueño' using errcode = '42501';
  elsif old.user_id = auth.uid() and new.rol <> old.rol then
    raise exception 'No puedes cambiar tu propio rol' using errcode = '42501';
  end if;
  return new;
end $$;

-- ¿Puede registrar ventas en este negocio? (gestores siempre; Miembro solo con el permiso)
create or replace function negocio.puede_vender(n uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select coalesce(negocio.es_gestor(n), false) or exists (
    select 1 from negocio.miembros m
    where m.negocio_id = n and m.user_id = auth.uid() and m.activo and m.deleted_at is null
      and m.rol = 'miembro' and m.puede_vender)
$$;

-- Fecha de hoy en Colombia (para «sus ventas de hoy»)
create or replace function negocio.hoy() returns date
language sql stable as $$ select (now() at time zone 'America/Bogota')::date $$;

-- mis_negocios devuelve además el tipo y los módulos (para el selector y la navegación)
drop function if exists negocio.mis_negocios();
create or replace function negocio.mis_negocios()
returns table (id uuid, nombre text, rol text, tipo_venta text, modulos_activos jsonb)
language sql stable security definer set search_path = negocio as $$
  select n.id, n.nombre, negocio.mi_rol(n.id), n.tipo_venta, n.modulos_activos
  from negocio.negocios n join negocio.miembros m on m.negocio_id = n.id
  where m.user_id = auth.uid() and n.deleted_at is null and negocio.mi_rol(n.id) is not null
  order by n.created_at
$$;

revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;

-- ── 3. Esquema `referencia` (global) ───────────────────────────
create schema if not exists referencia;

create table if not exists referencia.admins_plataforma (
  user_id uuid primary key references auth.users (id) on delete cascade,
  agregado_en timestamptz not null default now()
);

create or replace function referencia.es_admin_plataforma() returns boolean
language sql stable security definer set search_path = referencia as $$
  select auth.uid() is not null and exists (select 1 from referencia.admins_plataforma where user_id = auth.uid())
$$;

create or replace function referencia.tocar()
returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then new.created_at := coalesce(new.created_at, clock_timestamp());
  else new.created_at := old.created_at; end if;
  return new;
end $$;

-- Valores legales con vigencia por fechas (un valor puede cambiar a mitad de año) y su fuente
create table if not exists referencia.parametros_legales (
  id uuid primary key default gen_random_uuid(),
  clave text not null check (clave ~ '^[a-z0-9_]{2,60}$'),
  vigente_desde date not null,
  vigente_hasta date,
  valor numeric not null,
  unidad text not null check (unidad in ('cop','pct','uvt','smlmv','horas','dias','factor','hora')),
  descripcion text not null check (char_length(btrim(descripcion)) between 1 and 200),
  fuente_nombre text not null check (char_length(btrim(fuente_nombre)) between 1 and 300),
  fuente_url text check (fuente_url is null or fuente_url ~ '^https://'),
  fuente_fecha date,
  verificado_en date,
  notas text check (notas is null or char_length(notas) <= 600),
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clave, vigente_desde),
  check (vigente_hasta is null or vigente_hasta >= vigente_desde)
);

-- Dos vigencias de la misma clave no se pueden cruzar
create or replace function referencia.sin_cruce_vigencias()
returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from referencia.parametros_legales p
    where p.clave = new.clave and p.id <> new.id
      and p.vigente_desde <> new.vigente_desde   -- la misma fecha la resuelve el «unique» (on conflict)
      and p.vigente_desde <= coalesce(new.vigente_hasta, 'infinity'::date)
      and new.vigente_desde <= coalesce(p.vigente_hasta, 'infinity'::date)) then
    raise exception 'La vigencia de «%» se cruza con otra. Cierra la anterior (vigente hasta) antes de agregar la nueva.', new.clave
      using errcode = '23P01';
  end if;
  return new;
end $$;
drop trigger if exists sin_cruce on referencia.parametros_legales;
create trigger sin_cruce before insert or update on referencia.parametros_legales
  for each row execute function referencia.sin_cruce_vigencias();
drop trigger if exists tocar on referencia.parametros_legales;
create trigger tocar before insert or update on referencia.parametros_legales
  for each row execute function referencia.tocar();

-- Valor vigente en una fecha. Si falta, error claro: ningún cálculo sigue con un valor inventado.
create or replace function referencia.parametro(p_clave text, p_fecha date default current_date)
returns numeric language plpgsql stable as $$
declare v numeric;
begin
  select valor into v from referencia.parametros_legales
  where clave = p_clave and vigente_desde <= p_fecha and (vigente_hasta is null or vigente_hasta >= p_fecha)
  order by vigente_desde desc limit 1;
  if v is null then
    raise exception 'Falta el valor vigente de «%» para el %. Avísale al equipo de Poku Poku.', p_clave, to_char(p_fecha, 'DD/MM/YYYY')
      using errcode = 'P0002';
  end if;
  return v;
end $$;

-- Tarifas de referencia de los medios de pago (no son legales: cambian seguido, cada negocio las corrige)
create table if not exists referencia.tarifas_medio_pago_ref (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique check (clave ~ '^[a-z0-9_]{2,40}$'),
  medio text not null check (medio in ('efectivo','nequi','breb','tarjeta','qr','link_pago','otro')),
  nombre text not null,
  pct numeric(6,3) not null default 0 check (pct >= 0 and pct < 100),
  fijo bigint not null default 0 check (fijo >= 0),           -- en centavos COP
  iva_sobre_comision boolean not null default false,
  retencion_pct numeric(6,3) not null default 0 check (retencion_pct >= 0 and retencion_pct < 100),  -- retefuente, reteIVA…
  fecha_referencia date not null,
  fuente text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists tocar on referencia.tarifas_medio_pago_ref;
create trigger tocar before insert or update on referencia.tarifas_medio_pago_ref
  for each row execute function referencia.tocar();

-- Temporadas del año (las fechas de cada año las pone cada negocio en C6: aquí solo la regla)
create table if not exists referencia.temporadas_plantilla (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique check (clave ~ '^[a-z_]{2,40}$'),
  nombre text not null,
  descripcion text not null,
  regla_fecha text not null,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists tocar on referencia.temporadas_plantilla;
create trigger tocar before insert or update on referencia.temporadas_plantilla
  for each row execute function referencia.tocar();

-- RLS: lectura pública; escritura solo admins de plataforma (patrón I)
do $$
declare t text;
begin
  foreach t in array array['parametros_legales','tarifas_medio_pago_ref','temporadas_plantilla'] loop
    execute format('alter table referencia.%I enable row level security', t);
    execute format('drop policy if exists leer on referencia.%I', t);
    execute format('create policy leer on referencia.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists escribir on referencia.%I', t);
    execute format('create policy escribir on referencia.%I for all to authenticated
      using (referencia.es_admin_plataforma()) with check (referencia.es_admin_plataforma())', t);
  end loop;
end $$;
alter table referencia.admins_plataforma enable row level security;
drop policy if exists yo on referencia.admins_plataforma;
create policy yo on referencia.admins_plataforma for select to authenticated using (user_id = auth.uid());

revoke all on schema referencia from public;
grant usage on schema referencia to anon, authenticated;
revoke all on all tables in schema referencia from public, anon, authenticated;
grant select on referencia.parametros_legales, referencia.tarifas_medio_pago_ref, referencia.temporadas_plantilla to anon, authenticated;
grant insert, update, delete on referencia.parametros_legales, referencia.tarifas_medio_pago_ref, referencia.temporadas_plantilla to authenticated;
grant select on referencia.admins_plataforma to authenticated;   -- solo ve su propia fila (para saber si es admin)
revoke execute on all functions in schema referencia from public;
grant execute on function referencia.parametro(text, date) to anon, authenticated;
grant execute on function referencia.es_admin_plataforma() to authenticated;
