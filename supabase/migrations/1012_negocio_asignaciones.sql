-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · D5 · Colaboradores por local
-- Ejecutar después de 1011. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-D.md (§1 «Colaboradores», §3 asignaciones).
--
--  · asignaciones: a qué local o caja va cada vendedor. Con `caja_id` vacío, sirve cualquier caja del local.
--  · Regla: quien NO tiene asignaciones vende en cualquier caja (así un negocio de un solo punto no
--    tiene que configurar nada). Quien tiene al menos una, solo abre, vende, recibe abonos y cierra
--    en las cajas que le tocan. Dueño y admin siempre pueden en todas.
--  · Lo hacen cumplir el servidor (abrir_caja, cerrar_caja, al vender, al abonar en un turno) y
--    cajas_para_vender, que solo le muestra al vendedor sus cajas.
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.asignaciones (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  miembro_id uuid not null references negocio.miembros (id) on delete cascade,
  local_id uuid not null references negocio.locales (id) on delete cascade,
  caja_id uuid references negocio.cajas (id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists asignaciones_unica on negocio.asignaciones (miembro_id, local_id, coalesce(caja_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists asignaciones_negocio on negocio.asignaciones (negocio_id, miembro_id);
alter table negocio.asignaciones enable row level security;

drop trigger if exists mismo_negocio on negocio.asignaciones;
create trigger mismo_negocio before insert or update on negocio.asignaciones for each row
  execute function negocio.mismo_negocio('miembro_id:miembros', 'local_id:locales', 'caja_id:cajas');

-- La caja debe ser del local elegido
create or replace function negocio.caja_del_local() returns trigger
language plpgsql as $$
begin
  if new.caja_id is not null and not exists (select 1 from negocio.cajas where id = new.caja_id and local_id = new.local_id) then
    raise exception 'Esa caja no es de ese local.' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists caja_del_local on negocio.asignaciones;
create trigger caja_del_local before insert or update on negocio.asignaciones for each row execute function negocio.caja_del_local();

-- ¿Puedo usar esta caja? Gestores siempre; sin asignaciones, cualquiera; con asignaciones, solo las suyas.
create or replace function negocio.caja_permitida(p_caja uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  with c as (select id, negocio_id, local_id from negocio.cajas where id = p_caja),
       yo as (select m.id from negocio.miembros m join c on m.negocio_id = c.negocio_id where m.user_id = auth.uid() and m.activo and m.deleted_at is null)
  select coalesce((select negocio.es_gestor(c.negocio_id) from c), false)
    or (exists (select 1 from yo)
        and (not exists (select 1 from negocio.asignaciones a where a.miembro_id in (select id from yo))
             or exists (select 1 from negocio.asignaciones a, c
                        where a.miembro_id in (select id from yo) and a.local_id = c.local_id and (a.caja_id is null or a.caja_id = c.id))))
$$;

-- ── Al vender: además, la caja debe tocarle ──
create or replace function negocio.antes_de_vender()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare t uuid; caja negocio.cajas; fecha date; mov uuid; nombre_local text;
begin
  if auth.uid() is not null and not negocio.puede_vender(new.negocio_id) then
    raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501';
  end if;
  select * into caja from negocio.cajas where id = new.caja_id and negocio_id = new.negocio_id and deleted_at is null;
  if caja.id is null or not caja.activa then raise exception 'Esa caja no existe o está desactivada.' using errcode = '22023'; end if;
  if auth.uid() is not null and not negocio.caja_permitida(caja.id) then
    raise exception 'Esa caja no te toca. Pídele al dueño que te la asigne.' using errcode = '42501';
  end if;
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

-- ── Abono en efectivo dentro de un turno: el turno debe estar abierto y la caja tocarle ──
create or replace function negocio.turno_del_abono()
returns trigger language plpgsql security definer set search_path = negocio as $$
declare tu negocio.turnos_caja;
begin
  if new.turno_id is null then return new; end if;
  select * into tu from negocio.turnos_caja where id = new.turno_id and negocio_id = new.negocio_id and cerrado_en is null;
  if tu.id is null then raise exception 'Ese turno de caja no está abierto.' using errcode = '22023'; end if;
  if auth.uid() is not null and not negocio.caja_permitida(tu.caja_id) then
    raise exception 'Esa caja no te toca. Pídele al dueño que te la asigne.' using errcode = '42501';
  end if;
  return new;
end $$;

-- ── Abrir y cerrar: solo en las cajas que le tocan ──
create or replace function negocio.abrir_caja(p_caja uuid, p_base bigint default 0) returns uuid
language plpgsql security definer set search_path = negocio as $$
declare caja negocio.cajas; nuevo uuid;
begin
  select * into caja from negocio.cajas where id = p_caja and deleted_at is null;
  if caja.id is null then raise exception 'Esa caja no existe.' using errcode = 'P0002'; end if;
  if not negocio.puede_vender(caja.negocio_id) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  if not negocio.caja_permitida(caja.id) then raise exception 'Esa caja no te toca. Pídele al dueño que te la asigne.' using errcode = '42501'; end if;
  if not caja.activa then raise exception 'Esa caja está desactivada.' using errcode = '22023'; end if;
  if coalesce(p_base, 0) < 0 then raise exception 'La base no puede ser negativa.' using errcode = '22023'; end if;
  if exists (select 1 from negocio.turnos_caja where caja_id = caja.id and cerrado_en is null) then
    raise exception 'Esa caja ya está abierta.' using errcode = '22023';
  end if;
  insert into negocio.turnos_caja (negocio_id, caja_id, base_efectivo) values (caja.negocio_id, caja.id, coalesce(p_base, 0)) returning id into nuevo;
  return nuevo;
end $$;

create or replace function negocio.cerrar_caja(p_turno uuid, p_contado bigint, p_nota text default null) returns bigint
language plpgsql security definer set search_path = negocio as $$
declare tu negocio.turnos_caja; esperado bigint;
begin
  select * into tu from negocio.turnos_caja where id = p_turno for update;
  if tu.id is null then raise exception 'Ese turno no existe.' using errcode = 'P0002'; end if;
  if not negocio.puede_vender(tu.negocio_id) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  if not negocio.caja_permitida(tu.caja_id) then raise exception 'Esa caja no te toca. Pídele al dueño que te la asigne.' using errcode = '42501'; end if;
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

-- ── Mostrador: solo las cajas que le tocan ──
create or replace function negocio.cajas_para_vender(p_negocio uuid)
returns table (caja_id uuid, caja_nombre text, local_id uuid, local_nombre text, turno_id uuid, abierto_en timestamptz, abierto_por_mi boolean, base_efectivo bigint)
language sql stable security definer set search_path = negocio as $$
  select c.id, c.nombre, l.id, l.nombre, t.id, t.abierto_en, t.abierto_por = auth.uid(), t.base_efectivo
  from negocio.cajas c
  join negocio.locales l on l.id = c.local_id
  left join negocio.turnos_caja t on t.caja_id = c.id and t.cerrado_en is null
  where c.negocio_id = p_negocio and c.activa and c.deleted_at is null and l.activo and l.deleted_at is null
    and negocio.puede_vender(p_negocio)
    and negocio.caja_permitida(c.id)
  order by l.orden, l.nombre, c.orden, c.nombre
$$;

-- ── RLS: dueño y admin asignan; quienes ven dinero leen todo; cada quien lee las suyas ──
drop policy if exists gestores on negocio.asignaciones;
create policy gestores on negocio.asignaciones for all
  using (coalesce(negocio.es_gestor(negocio_id), false))
  with check (coalesce(negocio.es_gestor(negocio_id), false));
drop policy if exists leer on negocio.asignaciones;
create policy leer on negocio.asignaciones for select
  using (coalesce(negocio.ve_dinero(negocio_id), false) or negocio.es_yo(miembro_id));

grant select, insert, update, delete on negocio.asignaciones to authenticated;
grant execute on all functions in schema negocio to authenticated;
