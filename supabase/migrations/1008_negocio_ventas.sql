-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · D1 · Ventas, locales y cajas
-- Ejecutar después de 1007. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-D.md (§3). Reemplaza a C4.
--
--  · locales y cajas: cada negocio arranca con «Local principal» y «Caja 1» (quien tiene un solo
--    punto no nota la diferencia).
--  · turnos_caja: abrir con base y cerrar con lo contado. El «esperado» lo calcula el servidor al
--    cerrar (base + ventas en efectivo + abonos de fiado en efectivo del turno) y el Miembro vendedor
--    nunca lo ve. Solo se abren y cierran con abrir_caja() y cerrar_caja().
--  · ventas: patrón G (como el fiado). Solo en una caja abierta. Cada venta crea su ingreso «Ventas»
--    por el NETO (menos la comisión del medio de pago según la tarifa) y el ingreso aparta el bolsillo.
--    No se editan ni se borran: dueño o admin las anulan con anular_venta().
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.locales (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  direccion text check (direccion is null or char_length(direccion) <= 160),
  horario text check (horario is null or char_length(horario) <= 120),
  activo boolean not null default true,
  orden integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists locales_negocio on negocio.locales (negocio_id);

create table if not exists negocio.cajas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  local_id uuid not null references negocio.locales (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 40),
  activa boolean not null default true,
  orden integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists cajas_local on negocio.cajas (local_id);

create table if not exists negocio.turnos_caja (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  caja_id uuid not null references negocio.cajas (id) on delete cascade,
  abierto_por uuid not null default auth.uid() references auth.users (id),
  abierto_en timestamptz not null default now(),
  base_efectivo bigint not null default 0 check (base_efectivo >= 0),
  cerrado_por uuid references auth.users (id),
  cerrado_en timestamptz,
  contado_efectivo bigint check (contado_efectivo is null or contado_efectivo >= 0),
  esperado_efectivo bigint,
  diferencia bigint generated always as (contado_efectivo - esperado_efectivo) stored,
  nota text check (nota is null or char_length(nota) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Una caja tiene a lo sumo un turno abierto
create unique index if not exists turno_abierto_por_caja on negocio.turnos_caja (caja_id) where cerrado_en is null;

create table if not exists negocio.ventas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  caja_id uuid not null references negocio.cajas (id),
  turno_id uuid references negocio.turnos_caja (id),
  vendida_en timestamptz not null default now(),
  monto bigint not null check (monto > 0),
  medio_pago text not null default 'efectivo' check (medio_pago in ('efectivo','nequi','breb','tarjeta','qr','link_pago','otro')),
  -- Tarifa usada para la comisión (clave de tarifas_medio_pago o de referencia.tarifas_medio_pago_ref)
  tarifa_clave text,
  plazo_acreditacion text not null default 'inmediato' check (plazo_acreditacion in ('inmediato','7_dias','14_dias')),
  comision bigint not null default 0,
  neto bigint not null default 0,
  cliente_id uuid references negocio.clientes (id),
  nota text check (nota is null or char_length(nota) <= 200),
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  anulada_en timestamptz,
  anulada_por uuid references auth.users (id),
  motivo_anulacion text,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ventas_negocio_fecha on negocio.ventas (negocio_id, vendida_en desc);
create index if not exists ventas_turno on negocio.ventas (turno_id);

-- El abono de fiado en efectivo puede quedar dentro de un turno (cuenta en el cuadre de la caja)
alter table negocio.abonos_fiado add column if not exists turno_id uuid references negocio.turnos_caja (id) on delete set null;

do $$
declare t text;
begin
  foreach t in array array['locales','cajas','turnos_caja','ventas'] loop
    execute format('drop trigger if exists tocar on negocio.%I', t);
    execute format('create trigger tocar before insert or update on negocio.%I for each row execute function negocio.tocar()', t);
    execute format('alter table negocio.%I enable row level security', t);
  end loop;
end $$;
drop trigger if exists mismo_negocio on negocio.cajas;
create trigger mismo_negocio before insert or update on negocio.cajas for each row execute function negocio.mismo_negocio('local_id:locales');
drop trigger if exists mismo_negocio on negocio.turnos_caja;
create trigger mismo_negocio before insert or update on negocio.turnos_caja for each row execute function negocio.mismo_negocio('caja_id:cajas');
drop trigger if exists mismo_negocio on negocio.ventas;
create trigger mismo_negocio before insert or update on negocio.ventas for each row execute function negocio.mismo_negocio('caja_id:cajas', 'cliente_id:clientes');

-- ── Local y caja iniciales ──
create or replace function negocio.local_inicial(p_negocio uuid) returns void
language plpgsql security definer set search_path = negocio as $$
declare l uuid;
begin
  if exists (select 1 from negocio.locales where negocio_id = p_negocio) then return; end if;
  insert into negocio.locales (negocio_id, nombre) values (p_negocio, 'Local principal') returning id into l;
  insert into negocio.cajas (negocio_id, local_id, nombre) values (p_negocio, l, 'Caja 1');
end $$;

create or replace function negocio.tras_crear_negocio()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  perform negocio.local_inicial(new.id);
  return null;
end $$;
drop trigger if exists local_inicial on negocio.negocios;
create trigger local_inicial after insert on negocio.negocios for each row execute function negocio.tras_crear_negocio();

-- Los negocios que ya existen también reciben su local y su caja
do $$
declare n uuid;
begin
  for n in select id from negocio.negocios loop perform negocio.local_inicial(n); end loop;
end $$;

-- ── Protección: turnos y ventas solo cambian por las funciones del servidor ──
create or replace function negocio.proteger_venta()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('negocio.servidor', true), '') = 'si' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' and not exists (select 1 from negocio.negocios where id = old.negocio_id) then return old; end if;
  raise exception 'Una venta o un turno de caja no se edita ni se borra: se anula o se cierra (y queda registrado).' using errcode = '42501';
end $$;
drop trigger if exists proteger on negocio.ventas;
create trigger proteger before update or delete on negocio.ventas for each row execute function negocio.proteger_venta();
drop trigger if exists proteger on negocio.turnos_caja;
create trigger proteger before update or delete on negocio.turnos_caja for each row execute function negocio.proteger_venta();

-- ── Comisión de una venta según la tarifa del negocio (o la de referencia) ──
create or replace function negocio.comision_venta(p_negocio uuid, p_clave text, p_monto bigint, p_fecha date)
returns bigint language plpgsql stable security definer set search_path = negocio, referencia as $$
declare pct numeric; fijo bigint; con_iva boolean; ret numeric; iva numeric; c numeric;
begin
  if p_clave is null then return 0; end if;
  select t.pct, t.fijo, t.iva_sobre_comision, t.retencion_pct into pct, fijo, con_iva, ret
  from negocio.tarifas_medio_pago t where t.negocio_id = p_negocio and t.clave = p_clave and t.deleted_at is null;
  if pct is null then
    select t.pct, t.fijo, t.iva_sobre_comision, t.retencion_pct into pct, fijo, con_iva, ret
    from referencia.tarifas_medio_pago_ref t where t.clave = p_clave;
  end if;
  if pct is null then return 0; end if;
  c := p_monto * pct / 100 + fijo;
  iva := case when con_iva then c * coalesce((select valor from referencia.parametros_legales
           where clave = 'iva_general_pct' and vigente_desde <= p_fecha and (vigente_hasta is null or vigente_hasta >= p_fecha)
           order by vigente_desde desc limit 1), 0) / 100 else 0 end;
  return round(c) + round(iva) + round(p_monto * coalesce(ret, 0) / 100);
end $$;

-- ── Al vender: permiso, caja abierta, comisión, neto e ingreso ──
create or replace function negocio.antes_de_vender()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare t uuid; caja negocio.cajas; fecha date; mov uuid; nombre_local text;
begin
  if auth.uid() is not null and not negocio.puede_vender(new.negocio_id) then
    raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501';
  end if;
  select * into caja from negocio.cajas where id = new.caja_id and negocio_id = new.negocio_id and deleted_at is null;
  if caja.id is null or not caja.activa then raise exception 'Esa caja no existe o está desactivada.' using errcode = '22023'; end if;
  select id into t from negocio.turnos_caja where caja_id = caja.id and cerrado_en is null;
  if t is null then raise exception 'La caja está cerrada. Ábrela para vender.' using errcode = '22023'; end if;
  select nombre into nombre_local from negocio.locales where id = caja.local_id;
  new.turno_id := t;
  new.vendida_en := coalesce(new.vendida_en, now());
  new.anulada_en := null; new.anulada_por := null; new.motivo_anulacion := null;
  fecha := (new.vendida_en at time zone 'America/Bogota')::date;
  new.comision := least(new.monto, negocio.comision_venta(new.negocio_id, new.tarifa_clave, new.monto, fecha));
  new.neto := new.monto - new.comision;
  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha, cliente_id)
  values (new.negocio_id, 'ingreso', 'Ventas', format('Venta · %s · %s', nombre_local, caja.nombre), 'COP', new.neto, fecha, new.cliente_id)
  returning id into mov;
  new.movimiento_id := mov;
  return new;
end $$;
drop trigger if exists antes_de_vender on negocio.ventas;
create trigger antes_de_vender before insert on negocio.ventas for each row execute function negocio.antes_de_vender();

-- El abono en efectivo, si llega con turno, debe ser de un turno abierto de este negocio
create or replace function negocio.turno_del_abono()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  if new.turno_id is null then return new; end if;
  if not exists (select 1 from negocio.turnos_caja where id = new.turno_id and negocio_id = new.negocio_id and cerrado_en is null) then
    raise exception 'Ese turno de caja no está abierto.' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists turno_del_abono on negocio.abonos_fiado;
create trigger turno_del_abono before insert on negocio.abonos_fiado for each row execute function negocio.turno_del_abono();

-- ── Abrir y cerrar caja ──
create or replace function negocio.abrir_caja(p_caja uuid, p_base bigint default 0) returns uuid
language plpgsql security definer set search_path = negocio as $$
declare caja negocio.cajas; nuevo uuid;
begin
  select * into caja from negocio.cajas where id = p_caja and deleted_at is null;
  if caja.id is null then raise exception 'Esa caja no existe.' using errcode = 'P0002'; end if;
  if not negocio.puede_vender(caja.negocio_id) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  if not caja.activa then raise exception 'Esa caja está desactivada.' using errcode = '22023'; end if;
  if coalesce(p_base, 0) < 0 then raise exception 'La base no puede ser negativa.' using errcode = '22023'; end if;
  if exists (select 1 from negocio.turnos_caja where caja_id = caja.id and cerrado_en is null) then
    raise exception 'Esa caja ya está abierta.' using errcode = '22023';
  end if;
  insert into negocio.turnos_caja (negocio_id, caja_id, base_efectivo) values (caja.negocio_id, caja.id, coalesce(p_base, 0)) returning id into nuevo;
  return nuevo;
end $$;

-- Cierra el turno: el servidor calcula el esperado. Devuelve la diferencia solo a dueño y admin.
create or replace function negocio.cerrar_caja(p_turno uuid, p_contado bigint, p_nota text default null) returns bigint
language plpgsql security definer set search_path = negocio as $$
declare tu negocio.turnos_caja; esperado bigint;
begin
  select * into tu from negocio.turnos_caja where id = p_turno for update;
  if tu.id is null then raise exception 'Ese turno no existe.' using errcode = 'P0002'; end if;
  if not negocio.puede_vender(tu.negocio_id) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  if tu.cerrado_en is not null then raise exception 'Esa caja ya está cerrada.' using errcode = '22023'; end if;
  if p_contado is null or p_contado < 0 then raise exception 'Escribe cuánto efectivo contaste.' using errcode = '22023'; end if;
  esperado := tu.base_efectivo
    + coalesce((select sum(v.monto) from negocio.ventas v where v.turno_id = tu.id and v.medio_pago = 'efectivo' and v.anulada_en is null), 0)
    + coalesce((select sum(a.monto) from negocio.abonos_fiado a where a.turno_id = tu.id and a.medio_pago = 'efectivo' and a.anulado_en is null), 0);
  perform set_config('negocio.servidor', 'si', true);
  update negocio.turnos_caja set cerrado_en = now(), cerrado_por = auth.uid(), contado_efectivo = p_contado, esperado_efectivo = esperado, nota = nullif(btrim(p_nota), '')
  where id = tu.id;
  perform set_config('negocio.servidor', '', true);
  return case when negocio.es_gestor(tu.negocio_id) then p_contado - esperado else null end;
end $$;

-- ── Anular una venta (solo dueño o admin; queda quién, cuándo y por qué) ──
create or replace function negocio.anular_venta(p_venta uuid, p_motivo text) returns void
language plpgsql security definer set search_path = negocio as $$
declare v negocio.ventas;
begin
  select * into v from negocio.ventas where id = p_venta;
  if v.id is null then raise exception 'La venta no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(v.negocio_id), false) then raise exception 'Solo el dueño o un administrador pueden anular.' using errcode = '42501'; end if;
  if v.anulada_en is not null then raise exception 'Esta venta ya está anulada.' using errcode = '22023'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Escribe por qué la anulas.' using errcode = '22023'; end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.ventas set anulada_en = now(), anulada_por = auth.uid(), motivo_anulacion = btrim(p_motivo), movimiento_id = null where id = v.id;
  if v.movimiento_id is not null then delete from negocio.movimientos_negocio where id = v.movimiento_id; end if;
  perform set_config('negocio.servidor', '', true);
end $$;

-- ── Para el mostrador: cajas y su turno abierto, SIN el esperado ──
create or replace function negocio.cajas_para_vender(p_negocio uuid)
returns table (caja_id uuid, caja_nombre text, local_id uuid, local_nombre text, turno_id uuid, abierto_en timestamptz, abierto_por_mi boolean, base_efectivo bigint)
language sql stable security definer set search_path = negocio as $$
  select c.id, c.nombre, l.id, l.nombre, t.id, t.abierto_en, t.abierto_por = auth.uid(), t.base_efectivo
  from negocio.cajas c
  join negocio.locales l on l.id = c.local_id
  left join negocio.turnos_caja t on t.caja_id = c.id and t.cerrado_en is null
  where c.negocio_id = p_negocio and c.activa and c.deleted_at is null and l.activo and l.deleted_at is null
    and negocio.puede_vender(p_negocio)
  order by l.orden, l.nombre, c.orden, c.nombre
$$;

-- ── RLS ──
-- Locales y cajas: los ven quienes manejan dinero o venden; los editan dueño y admin
do $$
declare t text;
begin
  foreach t in array array['locales','cajas'] loop
    execute format('drop policy if exists leer on negocio.%I', t);
    execute format('create policy leer on negocio.%I for select using (coalesce(negocio.ve_dinero(negocio_id), false) or negocio.puede_vender(negocio_id))', t);
    execute format('drop policy if exists gestores on negocio.%I', t);
    execute format('create policy gestores on negocio.%I for all using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id))', t);
  end loop;
end $$;
-- Turnos: solo dueño, admin y contador los leen (con el esperado). Se abren y cierran por RPC.
drop policy if exists leer on negocio.turnos_caja;
create policy leer on negocio.turnos_caja for select using (coalesce(negocio.ve_dinero(negocio_id), false));
-- Ventas: patrón G
drop policy if exists mostrador_crear on negocio.ventas;
create policy mostrador_crear on negocio.ventas for insert with check (negocio.puede_vender(negocio_id) and creado_por = auth.uid());
drop policy if exists mostrador_leer on negocio.ventas;
create policy mostrador_leer on negocio.ventas for select using (
  coalesce(negocio.ve_dinero(negocio_id), false)
  or (negocio.puede_vender(negocio_id) and creado_por = auth.uid()
      and (created_at at time zone 'America/Bogota')::date = negocio.hoy()));

grant select, insert, update, delete on negocio.locales, negocio.cajas to authenticated;
grant select on negocio.turnos_caja to authenticated;
revoke insert, update, delete on negocio.turnos_caja from authenticated;
grant select, insert on negocio.ventas to authenticated;
revoke update, delete on negocio.ventas from authenticated;
revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
