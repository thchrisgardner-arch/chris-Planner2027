-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C3 · Fiado y ventas a cuotas
-- Ejecutar después de 1006. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-C.md (§1.3, §1.6 patrón G).
--
--  · clientes.tope_fiado: lo máximo que se le fía a un cliente (lo ponen dueño o admin).
--  · fiados: lo que un cliente debe, en N cuotas (semanal, quincenal, mensual) o «cuando pueda».
--  · abonos_fiado: SOLO SE AGREGAN. Cada abono crea su ingreso «Abonos de fiado» (y el ingreso aparta
--    el bolsillo de impuestos, 1003). El fiado en sí no es ingreso hasta que llega la plata.
--  · Nadie edita ni borra fiados o abonos: dueño o admin los ANULAN (anular_fiado, anular_abono) y
--    queda quién, cuándo y por qué.
--  · Patrón G (venta de mostrador): crean gestores y el Miembro con «Puede registrar ventas», siempre
--    a su nombre. Leen gestores y contador; el Miembro vendedor solo lo suyo de HOY (hora de Colombia).
--    Para elegir cliente o fiado sin ver dinero usa clientes_para_venta() y fiados_para_abono().
-- ═══════════════════════════════════════════════════════════════

alter table negocio.clientes add column if not exists tope_fiado bigint;
alter table negocio.clientes drop constraint if exists clientes_tope_fiado_check;
alter table negocio.clientes add constraint clientes_tope_fiado_check check (tope_fiado is null or tope_fiado >= 0);

create table if not exists negocio.fiados (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  cliente_id uuid not null references negocio.clientes (id),
  concepto text not null default 'Fiado' check (char_length(btrim(concepto)) between 1 and 120),
  total bigint not null check (total > 0),
  num_cuotas integer check (num_cuotas is null or num_cuotas between 1 and 104),
  frecuencia text not null check (frecuencia in ('semanal','quincenal','mensual','libre')),
  -- Fecha de la primera cuota
  fecha_inicio date not null default negocio.hoy(),
  estado text not null default 'abierto' check (estado in ('abierto','pagado','anulado')),
  anulado_en timestamptz,
  anulado_por uuid references auth.users (id),
  motivo_anulacion text,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint fiado_cuotas_o_libre check ((frecuencia = 'libre') = (num_cuotas is null))
);
create index if not exists fiados_negocio on negocio.fiados (negocio_id, estado);
create index if not exists fiados_cliente on negocio.fiados (cliente_id);

create table if not exists negocio.abonos_fiado (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  fiado_id uuid not null references negocio.fiados (id) on delete cascade,
  monto bigint not null check (monto > 0),
  fecha date not null default negocio.hoy(),
  medio_pago text not null default 'efectivo' check (medio_pago in ('efectivo','nequi','breb','tarjeta','qr','link_pago','otro')),
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  anulado_en timestamptz,
  anulado_por uuid references auth.users (id),
  motivo_anulacion text,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists abonos_fiado_fiado on negocio.abonos_fiado (fiado_id);

drop trigger if exists tocar on negocio.fiados;
create trigger tocar before insert or update on negocio.fiados for each row execute function negocio.tocar();
drop trigger if exists tocar on negocio.abonos_fiado;
create trigger tocar before insert or update on negocio.abonos_fiado for each row execute function negocio.tocar();
drop trigger if exists mismo_negocio on negocio.fiados;
create trigger mismo_negocio before insert or update on negocio.fiados for each row execute function negocio.mismo_negocio('cliente_id:clientes');
drop trigger if exists mismo_negocio on negocio.abonos_fiado;
create trigger mismo_negocio before insert or update on negocio.abonos_fiado for each row execute function negocio.mismo_negocio('fiado_id:fiados');

-- Saldo vigente de un fiado (total − abonos no anulados)
create or replace function negocio.saldo_fiado(p_fiado uuid) returns bigint
language sql stable security definer set search_path = negocio as $$
  select f.total - coalesce((select sum(a.monto) from negocio.abonos_fiado a where a.fiado_id = f.id and a.anulado_en is null), 0)
  from negocio.fiados f where f.id = p_fiado
$$;

-- ── Protección: no se edita ni se borra; solo las funciones del servidor tocan estas filas ──
create or replace function negocio.proteger_fiado()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('negocio.servidor', true), '') = 'si' then
    return coalesce(new, old);
  end if;
  -- Al borrar el negocio entero (cascada) sí se van
  if tg_op = 'DELETE' and not exists (select 1 from negocio.negocios where id = old.negocio_id) then
    return old;
  end if;
  raise exception 'Un fiado o un abono no se edita ni se borra: se anula (y queda registrado).' using errcode = '42501';
end $$;
drop trigger if exists proteger on negocio.fiados;
create trigger proteger before update or delete on negocio.fiados for each row execute function negocio.proteger_fiado();
drop trigger if exists proteger on negocio.abonos_fiado;
create trigger proteger before update or delete on negocio.abonos_fiado for each row execute function negocio.proteger_fiado();

-- ── Al crear un fiado: siempre abierto, a nombre de quien lo crea y dentro del tope del cliente ──
create or replace function negocio.antes_de_fiar()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare tope bigint; debe bigint;
begin
  -- Primero el permiso (antes de mirar nada del cliente: no se le da información a quien no es del negocio)
  if auth.uid() is not null and not negocio.puede_vender(new.negocio_id) then
    raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501';
  end if;
  new.estado := 'abierto';
  new.anulado_en := null; new.anulado_por := null; new.motivo_anulacion := null;
  select c.tope_fiado into tope from negocio.clientes c where c.id = new.cliente_id and c.negocio_id = new.negocio_id and c.deleted_at is null;
  if not found then raise exception 'El cliente no existe.' using errcode = 'P0002'; end if;
  if tope is not null then
    select coalesce(sum(negocio.saldo_fiado(f.id)), 0) into debe
    from negocio.fiados f where f.cliente_id = new.cliente_id and f.estado = 'abierto';
    if debe + new.total > tope then
      -- Sin cifras: el Miembro vendedor no ve lo que debe el cliente
      raise exception 'Este fiado pasa el tope que tiene este cliente. Pídele al dueño o a un administrador que lo autorice.' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists antes_de_fiar on negocio.fiados;
create trigger antes_de_fiar before insert on negocio.fiados for each row execute function negocio.antes_de_fiar();

-- ── Al abonar: el fiado debe estar abierto y el abono no puede pasar el saldo. Crea el ingreso. ──
create or replace function negocio.antes_de_abonar()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare f negocio.fiados; nombre text; mov uuid;
begin
  if auth.uid() is not null and not negocio.puede_vender(new.negocio_id) then
    raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501';
  end if;
  select * into f from negocio.fiados where id = new.fiado_id and negocio_id = new.negocio_id for update;
  if f.id is null then raise exception 'El fiado no existe.' using errcode = 'P0002'; end if;
  if f.estado <> 'abierto' then raise exception 'Este fiado ya está pagado o anulado.' using errcode = '22023'; end if;
  if new.monto > negocio.saldo_fiado(f.id) then raise exception 'El abono es mayor a lo que falta por pagar.' using errcode = '22023'; end if;
  new.anulado_en := null; new.anulado_por := null; new.motivo_anulacion := null;
  select c.nombre into nombre from negocio.clientes c where c.id = f.cliente_id;
  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha, cliente_id)
  values (new.negocio_id, 'ingreso', 'Abonos de fiado', format('Abono de %s · %s', nombre, f.concepto), 'COP', new.monto, new.fecha, f.cliente_id)
  returning id into mov;
  new.movimiento_id := mov;
  return new;
end $$;
drop trigger if exists antes_de_abonar on negocio.abonos_fiado;
create trigger antes_de_abonar before insert on negocio.abonos_fiado for each row execute function negocio.antes_de_abonar();

-- El estado del fiado sale de sus abonos (lo pone el servidor)
create or replace function negocio.recalcular_fiado(p_fiado uuid) returns void
language plpgsql security definer set search_path = negocio as $$
begin
  perform set_config('negocio.servidor', 'si', true);
  update negocio.fiados set estado = case when negocio.saldo_fiado(id) <= 0 then 'pagado' else 'abierto' end
  where id = p_fiado and estado <> 'anulado';
  perform set_config('negocio.servidor', '', true);
end $$;

create or replace function negocio.tras_abonar()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  perform negocio.recalcular_fiado(new.fiado_id);
  return null;
end $$;
drop trigger if exists tras_abonar on negocio.abonos_fiado;
create trigger tras_abonar after insert on negocio.abonos_fiado for each row execute function negocio.tras_abonar();

-- ── Anular (solo dueño o admin; queda quién, cuándo y por qué) ──
create or replace function negocio.anular_abono(p_abono uuid, p_motivo text) returns void
language plpgsql security definer set search_path = negocio as $$
declare a negocio.abonos_fiado;
begin
  select * into a from negocio.abonos_fiado where id = p_abono;
  if a.id is null then raise exception 'El abono no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(a.negocio_id), false) then raise exception 'Solo el dueño o un administrador pueden anular.' using errcode = '42501'; end if;
  if a.anulado_en is not null then raise exception 'Este abono ya está anulado.' using errcode = '22023'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Escribe por qué lo anulas.' using errcode = '22023'; end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.abonos_fiado set anulado_en = now(), anulado_por = auth.uid(), motivo_anulacion = btrim(p_motivo), movimiento_id = null where id = a.id;
  if a.movimiento_id is not null then delete from negocio.movimientos_negocio where id = a.movimiento_id; end if;
  perform set_config('negocio.servidor', '', true);
  perform negocio.recalcular_fiado(a.fiado_id);
end $$;

create or replace function negocio.anular_fiado(p_fiado uuid, p_motivo text) returns void
language plpgsql security definer set search_path = negocio as $$
declare f negocio.fiados;
begin
  select * into f from negocio.fiados where id = p_fiado;
  if f.id is null then raise exception 'El fiado no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(f.negocio_id), false) then raise exception 'Solo el dueño o un administrador pueden anular.' using errcode = '42501'; end if;
  if f.estado = 'anulado' then raise exception 'Este fiado ya está anulado.' using errcode = '22023'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Escribe por qué lo anulas.' using errcode = '22023'; end if;
  if exists (select 1 from negocio.abonos_fiado where fiado_id = f.id and anulado_en is null) then
    raise exception 'Este fiado tiene abonos. Anula primero los abonos que fueron un error.' using errcode = '22023';
  end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.fiados set estado = 'anulado', anulado_en = now(), anulado_por = auth.uid(), motivo_anulacion = btrim(p_motivo) where id = f.id;
  perform set_config('negocio.servidor', '', true);
end $$;

-- ── Para el mostrador: elegir cliente o fiado SIN ver dinero ──
create or replace function negocio.clientes_para_venta(p_negocio uuid)
returns table (id uuid, nombre text)
language sql stable security definer set search_path = negocio as $$
  select c.id, c.nombre from negocio.clientes c
  where c.negocio_id = p_negocio and c.deleted_at is null and negocio.puede_vender(p_negocio)
  order by c.nombre
$$;

create or replace function negocio.fiados_para_abono(p_negocio uuid)
returns table (id uuid, cliente_id uuid, cliente_nombre text, concepto text)
language sql stable security definer set search_path = negocio as $$
  select f.id, c.id, c.nombre, f.concepto
  from negocio.fiados f join negocio.clientes c on c.id = f.cliente_id
  where f.negocio_id = p_negocio and f.estado = 'abierto' and negocio.puede_vender(p_negocio)
  order by c.nombre, f.created_at
$$;

create or replace function negocio.crear_cliente_rapido(p_negocio uuid, p_nombre text, p_whatsapp text default null)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare nuevo uuid;
begin
  if not negocio.puede_vender(p_negocio) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  insert into negocio.clientes (negocio_id, nombre, whatsapp, creado_por)
  values (p_negocio, btrim(p_nombre), nullif(btrim(p_whatsapp), ''), auth.uid())
  returning id into nuevo;
  return nuevo;
end $$;

-- ── RLS (patrón G) ──
alter table negocio.fiados enable row level security;
alter table negocio.abonos_fiado enable row level security;
do $$
declare t text;
begin
  foreach t in array array['fiados','abonos_fiado'] loop
    execute format('drop policy if exists mostrador_crear on negocio.%I', t);
    execute format('create policy mostrador_crear on negocio.%I for insert with check (negocio.puede_vender(negocio_id) and creado_por = auth.uid())', t);
    execute format('drop policy if exists mostrador_leer on negocio.%I', t);
    execute format($p$create policy mostrador_leer on negocio.%I for select using (
      coalesce(negocio.ve_dinero(negocio_id), false)
      or (negocio.puede_vender(negocio_id) and creado_por = auth.uid()
          and (created_at at time zone 'America/Bogota')::date = negocio.hoy()))$p$, t);
    -- Sin políticas de update ni delete: se anula con anular_fiado / anular_abono
  end loop;
end $$;

grant select, insert on negocio.fiados, negocio.abonos_fiado to authenticated;
revoke update, delete on negocio.fiados, negocio.abonos_fiado from authenticated;
revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
