-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · N1 · Esquema `negocio` con sus tablas y reglas de acceso (RLS)
-- Ejecutar en Supabase → SQL Editor después de 0001–0013. Se puede ejecutar más de una vez.
--
-- IMPORTANTE: después de ejecutarla, exponer el esquema a la API:
--   Supabase → Project Settings → API → Exposed schemas → agregar «negocio» → Save.
-- (Sin eso, la app recibe «The schema must be one of the following: public…».)
--
-- Separación de espacios: TODO lo del negocio vive en el esquema `negocio`. Nada de aquí lee ni
-- escribe en `public` (lo personal), y nada de `public` referencia este esquema.
--
-- Reglas (ver docs/negocio/PLAN-ARQUITECTURA.md §2 y §3):
--   dueno     todo, incluido borrar el negocio y ocultar su sueldo a los administradores
--   admin     todo menos borrar el negocio, tocar al dueño o ver «Sueldo del dueño» si está oculto
--   miembro   sus tareas, proyectos donde participa y sus horas. Nunca dinero.
--   contador  solo lectura de dinero (movimientos, cobros, impuestos), mientras su acceso esté vigente
-- Dinero en bigint, en unidades menores de la moneda (centavos). Nunca float.
-- ═══════════════════════════════════════════════════════════════

create schema if not exists negocio;

-- ── Utilidades ─────────────────────────────────────────────────
create or replace function negocio.tocar()
returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, clock_timestamp());
  else
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

create or replace function negocio.correo_sesion() returns text
language sql stable as $$
  select lower(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email', ''))
$$;

-- ── Tablas ─────────────────────────────────────────────────────
create table if not exists negocio.negocios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  tipo text not null default 'otro'
    check (tipo in ('agencia','estudio','consultoria','tecnico','creador','otro')),
  moneda_base char(3) not null default 'COP',
  logo_path text,
  color_marca text check (color_marca is null or color_marca ~ '^#[0-9a-fA-F]{6}$'),
  llave_breb text check (llave_breb is null or char_length(llave_breb) <= 120),
  qr_cobro_path text,
  dueno_id uuid not null references auth.users (id),
  ocultar_sueldo_admins boolean not null default true,
  tratamiento_aceptado_en timestamptz not null,
  tratamiento_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.miembros (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('dueno','admin','miembro','contador')),
  nombre_visible text check (nombre_visible is null or char_length(nombre_visible) <= 60),
  activo boolean not null default true,
  unido_en timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (negocio_id, user_id)
);
create unique index if not exists miembros_un_dueno on negocio.miembros (negocio_id) where rol = 'dueno';
create index if not exists miembros_usuario on negocio.miembros (user_id);

create table if not exists negocio.invitaciones (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  rol text not null check (rol in ('admin','miembro','contador')),
  correo text check (correo is null or correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash text not null unique,
  vence_en timestamptz not null default now() + interval '7 days',
  contador_vence_en timestamptz,
  aceptada_por uuid references auth.users (id),
  aceptada_en timestamptz,
  revocada_en timestamptz,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint invitacion_contador_con_vencimiento check (rol <> 'contador' or contador_vence_en is not null)
);

create table if not exists negocio.accesos_contador (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  correo text,
  vence_en timestamptz not null,
  revocado_en timestamptz,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.clientes (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 120),
  whatsapp text check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{6,14}$'),
  correo text,
  tipo_documento text check (tipo_documento is null or tipo_documento in ('nit','cc','ce','pasaporte','otro')),
  documento text,
  notas text,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cliente_id uuid references negocio.clientes (id) on delete set null,
  numero integer,
  estado text not null default 'borrador' check (estado in ('borrador','enviada','aprobada','rechazada')),
  moneda char(3) not null default 'COP',
  incluye_iva boolean not null default false,
  iva_pct numeric(5,2) not null default 19 check (iva_pct between 0 and 100),
  validez_hasta date,
  condiciones text,
  subtotal bigint not null default 0,
  iva bigint not null default 0,
  total bigint not null default 0,
  proyecto_id uuid,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.cotizacion_items (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cotizacion_id uuid not null references negocio.cotizaciones (id) on delete cascade,
  descripcion text not null,
  cantidad numeric(10,2) not null default 1 check (cantidad > 0),
  valor_unitario bigint not null check (valor_unitario >= 0),
  orden integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.proyectos_negocio (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cliente_id uuid references negocio.clientes (id) on delete set null,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 120),
  estado text not null default 'activo' check (estado in ('activo','pausado','terminado')),
  fecha_inicio date,
  fecha_fin date,
  cotizacion_id uuid references negocio.cotizaciones (id) on delete set null,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
do $$ begin
  alter table negocio.cotizaciones
    add constraint cotizaciones_proyecto_fk foreign key (proyecto_id) references negocio.proyectos_negocio (id) on delete set null;
exception when duplicate_object then null; end $$;

-- Dinero del proyecto, aparte para que el miembro vea el proyecto sin ver plata
create table if not exists negocio.proyectos_finanzas (
  proyecto_id uuid primary key references negocio.proyectos_negocio (id) on delete cascade,
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  presupuesto bigint check (presupuesto is null or presupuesto >= 0),
  moneda char(3) not null default 'COP',
  tarifa_hora bigint check (tarifa_hora is null or tarifa_hora >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.costos_miembro (
  miembro_id uuid primary key references negocio.miembros (id) on delete cascade,
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  costo_hora bigint not null check (costo_hora >= 0),
  moneda char(3) not null default 'COP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.tareas_negocio (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  proyecto_id uuid references negocio.proyectos_negocio (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 200),
  responsable_id uuid references negocio.miembros (id) on delete set null,
  vence_en date,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_curso','hecha')),
  orden integer not null default 0,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.registros_horas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  miembro_id uuid not null references negocio.miembros (id) on delete cascade,
  proyecto_id uuid references negocio.proyectos_negocio (id) on delete set null,
  inicio timestamptz,
  fin timestamptz,
  minutos integer not null check (minutos > 0 and minutos <= 1440),
  nota text,
  origen text not null default 'manual' check (origen in ('cronometro','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.cobros (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cliente_id uuid references negocio.clientes (id) on delete set null,
  proyecto_id uuid references negocio.proyectos_negocio (id) on delete set null,
  cotizacion_id uuid references negocio.cotizaciones (id) on delete set null,
  concepto text not null,
  moneda char(3) not null default 'COP',
  monto bigint not null check (monto > 0),
  vence_en date,
  estado text not null default 'pendiente' check (estado in ('pendiente','abonado','pagado','anulado')),
  tasa_usada numeric(14,4),
  monto_cop_recibido bigint,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.movimientos_negocio (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  tipo text not null check (tipo in ('ingreso','gasto')),
  categoria text not null,
  descripcion text,
  moneda char(3) not null default 'COP',
  monto bigint not null check (monto > 0),
  tasa_usada numeric(14,4),
  monto_cop bigint,
  fecha date not null default current_date,
  cobro_id uuid references negocio.cobros (id) on delete set null,
  proyecto_id uuid references negocio.proyectos_negocio (id) on delete set null,
  cliente_id uuid references negocio.clientes (id) on delete set null,
  es_fijo boolean not null default false,
  recurrencia text check (recurrencia is null or recurrencia in ('mensual','quincenal','semanal','anual')),
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.pagos_cobro (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cobro_id uuid not null references negocio.cobros (id) on delete cascade,
  monto bigint not null check (monto > 0),
  moneda char(3) not null default 'COP',
  tasa_usada numeric(14,4),
  monto_cop bigint,
  fecha date not null default current_date,
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  creado_por uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.recordatorios_cobro (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cobro_id uuid not null references negocio.cobros (id) on delete cascade,
  tono text not null check (tono in ('amable','recordatorio','firme')),
  programado_para date not null,
  mensaje text not null,
  estado text not null default 'propuesto' check (estado in ('propuesto','enviado','descartado')),
  enviado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.bolsillo_impuestos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  movimiento_id uuid not null references negocio.movimientos_negocio (id) on delete cascade,
  porcentaje numeric(5,2) not null check (porcentaje between 0 and 100),
  monto_apartado bigint not null check (monto_apartado >= 0),
  fecha date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.config_impuestos (
  negocio_id uuid primary key references negocio.negocios (id) on delete cascade,
  porcentaje_apartar numeric(5,2) not null default 0 check (porcentaje_apartar between 0 and 100),
  regimen text check (regimen is null or regimen in ('simple','ordinario','no_responsable','otro')),
  nota text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.fechas_tributarias (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  anio integer not null check (anio between 2000 and 2100),
  nombre text not null,
  fecha date not null,
  descripcion text,
  origen text not null default 'manual' check (origen in ('plantilla','manual')),
  recordar_dias_antes integer not null default 5 check (recordar_dias_antes between 0 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.tasas_cambio (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  fecha date not null,
  moneda char(3) not null,
  tasa numeric(14,4) not null check (tasa > 0),
  fuente text not null default 'manual' check (fuente in ('trm','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (negocio_id, fecha, moneda)
);

create table if not exists negocio.resumen_semanal (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  semana date not null,
  contenido jsonb not null default '{}'::jsonb,
  mensajes_propuestos jsonb not null default '[]'::jsonb,
  generado_en timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (negocio_id, semana)
);

create table if not exists negocio.checkins (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  miembro_id uuid not null references negocio.miembros (id) on delete cascade,
  fecha date not null default current_date,
  estado text not null check (estado in ('bien','regular','atascado')),
  nota text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (miembro_id, fecha)
);

create table if not exists negocio.logros_equipo (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  clave text not null,
  ganado_en timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (negocio_id, clave)
);

-- ── Marcas de tiempo e índices de sincronización ───────────────
do $$
declare t text;
begin
  foreach t in array array[
    'negocios','miembros','invitaciones','accesos_contador','clientes','cotizaciones','cotizacion_items',
    'proyectos_negocio','proyectos_finanzas','costos_miembro','tareas_negocio','registros_horas','cobros',
    'movimientos_negocio','pagos_cobro','recordatorios_cobro','bolsillo_impuestos','config_impuestos',
    'fechas_tributarias','tasas_cambio','resumen_semanal','checkins','logros_equipo'
  ] loop
    execute format('drop trigger if exists tocar on negocio.%I', t);
    execute format('create trigger tocar before insert or update on negocio.%I for each row execute function negocio.tocar()', t);
    execute format('alter table negocio.%I enable row level security', t);
    if t <> 'negocios' then
      execute format('create index if not exists %I on negocio.%I (negocio_id, updated_at)', t || '_sync_idx', t);
    end if;
  end loop;
end $$;

-- ── Funciones de rol (security definer: no dependen de la RLS de miembros) ──
create or replace function negocio.mi_rol(n uuid) returns text
language sql stable security definer set search_path = negocio, public as $$
  select m.rol from negocio.miembros m
  where m.negocio_id = n and m.user_id = auth.uid() and m.activo and m.deleted_at is null
    and (m.rol <> 'contador' or exists (
      select 1 from negocio.accesos_contador a
      where a.negocio_id = n and a.user_id = auth.uid() and a.deleted_at is null
        and a.revocado_en is null and a.vence_en > now()))
$$;

create or replace function negocio.es_gestor(n uuid) returns boolean
language sql stable as $$ select coalesce(negocio.mi_rol(n) in ('dueno','admin'), false) $$;

create or replace function negocio.ve_dinero(n uuid) returns boolean
language sql stable as $$ select coalesce(negocio.mi_rol(n) in ('dueno','admin','contador'), false) $$;

create or replace function negocio.mi_miembro_id(n uuid) returns uuid
language sql stable security definer set search_path = negocio as $$
  select id from negocio.miembros
  where negocio_id = n and user_id = auth.uid() and activo and deleted_at is null
$$;

-- Tiene una tarea asignada en el proyecto (para registrar horas o crear tareas ahí)
create or replace function negocio.asignado_a(p uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select exists (
    select 1 from negocio.tareas_negocio t join negocio.proyectos_negocio pr on pr.id = t.proyecto_id
    where t.proyecto_id = p and t.deleted_at is null
      and t.responsable_id = negocio.mi_miembro_id(pr.negocio_id))
$$;

-- Participa en el proyecto: tarea asignada u horas registradas
create or replace function negocio.participa_en(p uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select negocio.asignado_a(p) or exists (
    select 1 from negocio.registros_horas h join negocio.proyectos_negocio pr on pr.id = h.proyecto_id
    where h.proyecto_id = p and h.deleted_at is null
      and h.miembro_id = negocio.mi_miembro_id(pr.negocio_id))
$$;

-- ¿Puede ver un movimiento? «Sueldo del dueño» con la opción de ocultar: solo dueño y contador
create or replace function negocio.ve_movimiento(n uuid, cat text) returns boolean
language sql stable security definer set search_path = negocio as $$
  select case
    when cat is distinct from 'Sueldo del dueño' then negocio.ve_dinero(n)
    when coalesce((select ocultar_sueldo_admins from negocio.negocios where id = n), true)
      then coalesce(negocio.mi_rol(n) in ('dueno','contador'), false)
    else negocio.ve_dinero(n)
  end
$$;

-- ── Integridad: toda referencia debe ser del mismo negocio ─────
-- Argumentos: pares 'columna:tabla'. security definer para ver la fila aunque la RLS la oculte.
create or replace function negocio.mismo_negocio()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare
  par text; col text; tabla text; ref uuid; dueno_ref uuid; fila jsonb := to_jsonb(new);
  llave text;
begin
  foreach par in array tg_argv loop
    col := split_part(par, ':', 1);
    tabla := split_part(par, ':', 2);
    ref := (fila ->> col)::uuid;
    continue when ref is null;
    llave := case tabla when 'proyectos_finanzas' then 'proyecto_id' when 'costos_miembro' then 'miembro_id' else 'id' end;
    execute format('select negocio_id from negocio.%I where %I = $1', tabla, llave) into dueno_ref using ref;
    if dueno_ref is distinct from new.negocio_id then
      raise exception 'La referencia % no pertenece a este negocio', col using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

do $$
declare r record;
begin
  for r in select * from (values
    ('cotizaciones', array['cliente_id:clientes','proyecto_id:proyectos_negocio']),
    ('cotizacion_items', array['cotizacion_id:cotizaciones']),
    ('proyectos_negocio', array['cliente_id:clientes','cotizacion_id:cotizaciones']),
    ('proyectos_finanzas', array['proyecto_id:proyectos_negocio']),
    ('costos_miembro', array['miembro_id:miembros']),
    ('tareas_negocio', array['proyecto_id:proyectos_negocio','responsable_id:miembros']),
    ('registros_horas', array['miembro_id:miembros','proyecto_id:proyectos_negocio']),
    ('cobros', array['cliente_id:clientes','proyecto_id:proyectos_negocio','cotizacion_id:cotizaciones']),
    ('movimientos_negocio', array['cobro_id:cobros','proyecto_id:proyectos_negocio','cliente_id:clientes']),
    ('pagos_cobro', array['cobro_id:cobros','movimiento_id:movimientos_negocio']),
    ('recordatorios_cobro', array['cobro_id:cobros']),
    ('bolsillo_impuestos', array['movimiento_id:movimientos_negocio']),
    ('checkins', array['miembro_id:miembros'])
  ) as x(tabla, pares) loop
    execute format('drop trigger if exists mismo_negocio on negocio.%I', r.tabla);
    execute format('create trigger mismo_negocio before insert or update on negocio.%I for each row execute function negocio.mismo_negocio(%s)',
      r.tabla, (select string_agg(quote_literal(p), ',') from unnest(r.pares) p));
  end loop;
end $$;

-- ── Protecciones de roles ──────────────────────────────────────
-- Nadie se vuelve dueño por edición; la fila del dueño solo la toca el dueño (y solo su nombre);
-- un admin no puede cambiarse su propio rol. Las funciones del servidor (sin sesión) pasan.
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
drop trigger if exists proteger on negocio.miembros;
create trigger proteger before update or delete on negocio.miembros
  for each row execute function negocio.proteger_miembros();

-- Campos del negocio que solo el dueño puede cambiar
create or replace function negocio.proteger_negocio()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  if auth.uid() is null then return new; end if;
  if new.dueno_id <> old.dueno_id then
    raise exception 'El dueño del negocio no se puede cambiar' using errcode = '42501';
  end if;
  if (new.ocultar_sueldo_admins <> old.ocultar_sueldo_admins
      or new.tratamiento_aceptado_en <> old.tratamiento_aceptado_en
      or new.tratamiento_version <> old.tratamiento_version
      or new.deleted_at is distinct from old.deleted_at)
     and old.dueno_id <> auth.uid() then
    raise exception 'Solo el dueño puede cambiar esta opción' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists proteger on negocio.negocios;
create trigger proteger before update on negocio.negocios
  for each row execute function negocio.proteger_negocio();

-- El miembro solo cambia estado y orden de sus tareas (no reasigna, no mueve, no renombra)
create or replace function negocio.proteger_tareas()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  if auth.uid() is null or negocio.es_gestor(old.negocio_id) then return new; end if;
  if new.responsable_id is distinct from old.responsable_id
     or new.proyecto_id is distinct from old.proyecto_id
     or new.titulo is distinct from old.titulo
     or new.vence_en is distinct from old.vence_en
     or new.negocio_id <> old.negocio_id then
    raise exception 'Solo puedes cambiar el estado de tus tareas' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists proteger on negocio.tareas_negocio;
create trigger proteger before update on negocio.tareas_negocio
  for each row execute function negocio.proteger_tareas();

-- ── Políticas RLS ──────────────────────────────────────────────
-- negocios: lo ven sus miembros vigentes; editan gestores; borra solo el dueño.
-- Crear: solo con negocio.crear_negocio() (crea también la fila del dueño).
drop policy if exists negocios_leer on negocio.negocios;
create policy negocios_leer on negocio.negocios for select using (negocio.mi_rol(id) is not null);
drop policy if exists negocios_editar on negocio.negocios;
create policy negocios_editar on negocio.negocios for update
  using (negocio.es_gestor(id)) with check (negocio.es_gestor(id));
drop policy if exists negocios_borrar on negocio.negocios;
create policy negocios_borrar on negocio.negocios for delete using (dueno_id = auth.uid());

-- miembros: el equipo (no el contador) ve la lista; cada quien ve su fila; gestores editan.
-- Entrar al negocio: solo con negocio.aceptar_invitacion().
drop policy if exists miembros_leer on negocio.miembros;
create policy miembros_leer on negocio.miembros for select using (
  user_id = auth.uid() or coalesce(negocio.mi_rol(negocio_id) in ('dueno','admin','miembro'), false));
drop policy if exists miembros_editar on negocio.miembros;
create policy miembros_editar on negocio.miembros for update
  using (negocio.es_gestor(negocio_id) or user_id = auth.uid())
  with check (negocio.es_gestor(negocio_id) or user_id = auth.uid());  -- el cambio de rol propio lo bloquea proteger_miembros()
drop policy if exists miembros_borrar on negocio.miembros;
create policy miembros_borrar on negocio.miembros for delete using (negocio.es_gestor(negocio_id));

-- Solo gestores
do $$
declare t text;
begin
  foreach t in array array[
    'invitaciones','cotizaciones','cotizacion_items','proyectos_finanzas','costos_miembro',
    'recordatorios_cobro','resumen_semanal'
  ] loop
    execute format('drop policy if exists gestores on negocio.%I', t);
    execute format('create policy gestores on negocio.%I for all using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id))', t);
  end loop;
end $$;

-- Dinero: leen gestores y contador; escriben gestores
do $$
declare t text;
begin
  foreach t in array array['clientes','cobros','pagos_cobro','config_impuestos','fechas_tributarias','tasas_cambio'] loop
    execute format('drop policy if exists dinero_leer on negocio.%I', t);
    execute format('create policy dinero_leer on negocio.%I for select using (negocio.ve_dinero(negocio_id))', t);
    execute format('drop policy if exists dinero_crear on negocio.%I', t);
    execute format('create policy dinero_crear on negocio.%I for insert with check (negocio.es_gestor(negocio_id))', t);
    execute format('drop policy if exists dinero_editar on negocio.%I', t);
    execute format('create policy dinero_editar on negocio.%I for update using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id))', t);
    execute format('drop policy if exists dinero_borrar on negocio.%I', t);
    execute format('create policy dinero_borrar on negocio.%I for delete using (negocio.es_gestor(negocio_id))', t);
  end loop;
end $$;

-- Movimientos, con «Sueldo del dueño» oculto a los administradores si el dueño lo pide
drop policy if exists mov_leer on negocio.movimientos_negocio;
create policy mov_leer on negocio.movimientos_negocio for select
  using (negocio.ve_movimiento(negocio_id, categoria));
drop policy if exists mov_escribir on negocio.movimientos_negocio;
create policy mov_escribir on negocio.movimientos_negocio for all
  using (negocio.es_gestor(negocio_id) and negocio.ve_movimiento(negocio_id, categoria))
  with check (negocio.es_gestor(negocio_id) and negocio.ve_movimiento(negocio_id, categoria));

-- Bolsillo de impuestos: como el dinero, y oculto si su movimiento está oculto
drop policy if exists bolsillo_leer on negocio.bolsillo_impuestos;
create policy bolsillo_leer on negocio.bolsillo_impuestos for select using (
  negocio.ve_dinero(negocio_id)
  and exists (select 1 from negocio.movimientos_negocio m where m.id = bolsillo_impuestos.movimiento_id));
drop policy if exists bolsillo_escribir on negocio.bolsillo_impuestos;
create policy bolsillo_escribir on negocio.bolsillo_impuestos for all
  using (negocio.es_gestor(negocio_id)
    and exists (select 1 from negocio.movimientos_negocio m where m.id = bolsillo_impuestos.movimiento_id))
  with check (negocio.es_gestor(negocio_id)
    and exists (select 1 from negocio.movimientos_negocio m where m.id = bolsillo_impuestos.movimiento_id));

-- Acceso del contador: gestores todo; el contador ve el suyo
drop policy if exists accesos_gestores on negocio.accesos_contador;
create policy accesos_gestores on negocio.accesos_contador for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));
drop policy if exists accesos_propio on negocio.accesos_contador;
create policy accesos_propio on negocio.accesos_contador for select using (user_id = auth.uid());

-- Proyectos: gestores todo; el miembro ve donde tiene tareas u horas
drop policy if exists proy_leer on negocio.proyectos_negocio;
create policy proy_leer on negocio.proyectos_negocio for select using (
  negocio.es_gestor(negocio_id) or (negocio.mi_rol(negocio_id) = 'miembro' and negocio.participa_en(id)));
drop policy if exists proy_escribir on negocio.proyectos_negocio;
create policy proy_escribir on negocio.proyectos_negocio for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));

-- Tareas: gestores todo; el miembro lee y edita las suyas sin reasignarlas
drop policy if exists tareas_leer on negocio.tareas_negocio;
create policy tareas_leer on negocio.tareas_negocio for select using (
  negocio.es_gestor(negocio_id)
  or (negocio.mi_rol(negocio_id) = 'miembro' and responsable_id = negocio.mi_miembro_id(negocio_id)));
drop policy if exists tareas_crear on negocio.tareas_negocio;
create policy tareas_crear on negocio.tareas_negocio for insert with check (
  negocio.es_gestor(negocio_id)
  or (negocio.mi_rol(negocio_id) = 'miembro' and responsable_id = negocio.mi_miembro_id(negocio_id)
      and (proyecto_id is null or negocio.asignado_a(proyecto_id))));
drop policy if exists tareas_editar_propias on negocio.tareas_negocio;
create policy tareas_editar_propias on negocio.tareas_negocio for update
  using (negocio.es_gestor(negocio_id)
    or (negocio.mi_rol(negocio_id) = 'miembro' and responsable_id = negocio.mi_miembro_id(negocio_id)))
  with check (negocio.es_gestor(negocio_id)
    or (negocio.mi_rol(negocio_id) = 'miembro' and responsable_id = negocio.mi_miembro_id(negocio_id)));
drop policy if exists tareas_borrar on negocio.tareas_negocio;
create policy tareas_borrar on negocio.tareas_negocio for delete using (negocio.es_gestor(negocio_id));

-- Horas: cada quien las suyas (en proyectos donde tiene tareas); gestores todas
drop policy if exists horas_leer on negocio.registros_horas;
create policy horas_leer on negocio.registros_horas for select using (
  negocio.es_gestor(negocio_id)
  or (negocio.mi_rol(negocio_id) = 'miembro' and miembro_id = negocio.mi_miembro_id(negocio_id)));
drop policy if exists horas_escribir on negocio.registros_horas;
create policy horas_escribir on negocio.registros_horas for all
  using (negocio.es_gestor(negocio_id)
    or (negocio.mi_rol(negocio_id) = 'miembro' and miembro_id = negocio.mi_miembro_id(negocio_id)))
  with check (negocio.es_gestor(negocio_id)
    or (negocio.mi_rol(negocio_id) = 'miembro' and miembro_id = negocio.mi_miembro_id(negocio_id)
        and (proyecto_id is null or negocio.asignado_a(proyecto_id))));

-- Check-in: cada quien el suyo
drop policy if exists checkin_propio on negocio.checkins;
create policy checkin_propio on negocio.checkins for all
  using (miembro_id = negocio.mi_miembro_id(negocio_id))
  with check (miembro_id = negocio.mi_miembro_id(negocio_id));

-- Logros del equipo: los ve el equipo; los escriben gestores
drop policy if exists logros_leer on negocio.logros_equipo;
create policy logros_leer on negocio.logros_equipo for select
  using (coalesce(negocio.mi_rol(negocio_id) in ('dueno','admin','miembro'), false));
drop policy if exists logros_escribir on negocio.logros_equipo;
create policy logros_escribir on negocio.logros_equipo for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));

-- Clientes para el miembro: solo id y nombre de los clientes de sus proyectos.
-- Vista sin security_invoker (corre como su dueño) con el filtro explícito.
create or replace view negocio.clientes_basicos as
  select c.id, c.negocio_id, c.nombre from negocio.clientes c
  where c.deleted_at is null and (
    negocio.ve_dinero(c.negocio_id) or exists (
      select 1 from negocio.proyectos_negocio p
      where p.cliente_id = c.id and p.deleted_at is null and negocio.participa_en(p.id)));

-- ── Funciones públicas (RPC) ───────────────────────────────────
-- Crea el negocio y deja a quien lo crea como dueño. Exige aceptar el tratamiento de datos.
create or replace function negocio.crear_negocio(p_nombre text, p_tipo text, p_tratamiento_version text)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare nuevo uuid; yo uuid := auth.uid();
begin
  if yo is null then raise exception 'Necesitas iniciar sesión' using errcode = '42501'; end if;
  if coalesce(btrim(p_tratamiento_version), '') = '' then
    raise exception 'Debes aceptar el tratamiento de datos' using errcode = '22023';
  end if;
  insert into negocio.negocios (nombre, tipo, dueno_id, tratamiento_aceptado_en, tratamiento_version)
  values (btrim(p_nombre), coalesce(p_tipo, 'otro'), yo, now(), p_tratamiento_version)
  returning id into nuevo;
  insert into negocio.miembros (negocio_id, user_id, rol) values (nuevo, yo, 'dueno');
  insert into negocio.config_impuestos (negocio_id) values (nuevo);
  return nuevo;
end $$;

-- Crea una invitación y devuelve el token (solo esta vez: en la base queda su hash)
create or replace function negocio.crear_invitacion(p_negocio uuid, p_rol text, p_correo text default null, p_contador_vence timestamptz default null)
returns text language plpgsql security definer set search_path = negocio as $$
declare token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not negocio.es_gestor(p_negocio) then raise exception 'Sin permiso para invitar' using errcode = '42501'; end if;
  if p_rol not in ('admin','miembro','contador') then raise exception 'Rol inválido' using errcode = '22023'; end if;
  insert into negocio.invitaciones (negocio_id, rol, correo, token_hash, contador_vence_en)
  values (p_negocio, p_rol, nullif(lower(btrim(p_correo)), ''), encode(sha256(convert_to(token, 'UTF8')), 'hex'), p_contador_vence);
  return token;
end $$;

-- Lo que ve quien abre el enlace antes de aceptar
create or replace function negocio.ver_invitacion(p_token text)
returns table (negocio_nombre text, rol text, vigente boolean, motivo text)
language sql stable security definer set search_path = negocio as $$
  select n.nombre, i.rol,
    (i.aceptada_en is null and i.revocada_en is null and i.vence_en > now()),
    case when i.revocada_en is not null then 'revocada'
         when i.aceptada_en is not null then 'usada'
         when i.vence_en <= now() then 'vencida'
         else null end
  from negocio.invitaciones i join negocio.negocios n on n.id = i.negocio_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and auth.uid() is not null
$$;

-- Acepta la invitación: valida, crea (o reactiva) la membresía y, si es contador, su acceso vigente
create or replace function negocio.aceptar_invitacion(p_token text, p_nombre text default null)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare inv negocio.invitaciones; yo uuid := auth.uid(); actual text;
begin
  if yo is null then raise exception 'Necesitas iniciar sesión' using errcode = '42501'; end if;
  select * into inv from negocio.invitaciones
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if inv.id is null then raise exception 'La invitación no existe' using errcode = 'P0002'; end if;
  if inv.revocada_en is not null then raise exception 'La invitación fue revocada' using errcode = '22023'; end if;
  if inv.aceptada_en is not null then raise exception 'La invitación ya se usó' using errcode = '22023'; end if;
  if inv.vence_en <= now() then raise exception 'La invitación venció' using errcode = '22023'; end if;
  if inv.correo is not null and inv.correo <> negocio.correo_sesion() then
    raise exception 'Esta invitación es para otro correo' using errcode = '42501';
  end if;

  select rol into actual from negocio.miembros where negocio_id = inv.negocio_id and user_id = yo;
  if actual = 'dueno' then raise exception 'Ya eres el dueño de este negocio' using errcode = '22023'; end if;
  if actual is null then
    insert into negocio.miembros (negocio_id, user_id, rol, nombre_visible)
    values (inv.negocio_id, yo, inv.rol, nullif(btrim(p_nombre), ''));
  else
    update negocio.miembros set rol = inv.rol, activo = true, deleted_at = null,
      nombre_visible = coalesce(nullif(btrim(p_nombre), ''), nombre_visible)
    where negocio_id = inv.negocio_id and user_id = yo;
  end if;
  if inv.rol = 'contador' then
    insert into negocio.accesos_contador (negocio_id, user_id, correo, vence_en, creado_por)
    values (inv.negocio_id, yo, negocio.correo_sesion(), inv.contador_vence_en, inv.creado_por);
  end if;
  update negocio.invitaciones set aceptada_por = yo, aceptada_en = now() where id = inv.id;
  return inv.negocio_id;
end $$;

-- Mis negocios (para el selector de espacios)
create or replace function negocio.mis_negocios()
returns table (id uuid, nombre text, rol text)
language sql stable security definer set search_path = negocio as $$
  select n.id, n.nombre, negocio.mi_rol(n.id)
  from negocio.negocios n join negocio.miembros m on m.negocio_id = n.id
  where m.user_id = auth.uid() and n.deleted_at is null and negocio.mi_rol(n.id) is not null
  order by n.created_at
$$;

-- ── Permisos de la API ─────────────────────────────────────────
-- Las funciones de rol corren como su dueño; la función pública de cada una queda cerrada a anon.
revoke all on schema negocio from public, anon;
grant usage on schema negocio to authenticated;
grant select, insert, update, delete on all tables in schema negocio to authenticated;
revoke insert on negocio.negocios from authenticated;   -- solo con crear_negocio()
revoke insert on negocio.miembros from authenticated;   -- solo con aceptar_invitacion()
revoke insert, update, delete on negocio.clientes_basicos from authenticated;  -- la vista es solo para leer
revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
