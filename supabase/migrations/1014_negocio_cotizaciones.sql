-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · N4 · De la cotización al cobro
-- Ejecutar después de 1013. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-ARQUITECTURA.md (§2 tablas, §3 RLS, N4). Las tablas ya existen desde 1001
-- (cotizaciones, cotizacion_items, proyectos_negocio, proyectos_finanzas, costos_miembro, tareas_negocio,
-- registros_horas) con su RLS. Aquí se agregan las reglas del servidor:
--
--  · Número consecutivo por negocio (COT-0001, COT-0002…), sin huecos por choques.
--  · Subtotal, IVA y total los calcula el servidor a partir de los ítems (nunca la app).
--  · Solo se edita en borrador. Estados: borrador → enviada → aprobada | rechazada (y de enviada o
--    rechazada se puede volver a borrador para corregir). «Aprobada» solo con aprobar_cotizacion().
--  · aprobar_cotizacion(): crea el proyecto con su presupuesto y, si se pide, los cobros
--    (anticipo y saldo, o el total) que entran a la cartera y a la caja proyectada.
--  · Horas: los minutos salen de inicio y fin cuando están los dos (cronómetro).
-- ═══════════════════════════════════════════════════════════════

create unique index if not exists cotizaciones_numero on negocio.cotizaciones (negocio_id, numero) where numero is not null;

-- ── Totales desde los ítems ──
create or replace function negocio.totales_cotizacion(p_cot uuid, p_incluye_iva boolean, p_iva_pct numeric)
returns table (subtotal bigint, iva bigint, total bigint)
language sql stable security definer set search_path = negocio as $$
  with s as (
    select coalesce(sum(round(i.cantidad * i.valor_unitario)), 0)::bigint as sub
    from negocio.cotizacion_items i where i.cotizacion_id = p_cot and i.deleted_at is null
  )
  select s.sub,
         case when p_incluye_iva then round(s.sub * p_iva_pct / 100)::bigint else 0 end,
         s.sub + case when p_incluye_iva then round(s.sub * p_iva_pct / 100)::bigint else 0 end
  from s
$$;

-- Antes de guardar la cotización: número, totales y reglas de estado
create or replace function negocio.antes_cotizacion() returns trigger
language plpgsql security definer set search_path = negocio as $$
declare t record;
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('cotizacion:' || new.negocio_id::text));
    new.numero := coalesce((select max(numero) from negocio.cotizaciones where negocio_id = new.negocio_id), 0) + 1;
    new.estado := 'borrador';
    new.proyecto_id := null;
    new.subtotal := 0; new.iva := 0; new.total := 0;
    return new;
  end if;
  new.numero := old.numero;
  -- Fuera de borrador no se cambia el contenido
  if old.estado <> 'borrador' and (
       new.cliente_id is distinct from old.cliente_id or new.moneda is distinct from old.moneda
       or new.incluye_iva is distinct from old.incluye_iva or new.iva_pct is distinct from old.iva_pct
       or new.validez_hasta is distinct from old.validez_hasta or new.condiciones is distinct from old.condiciones) then
    raise exception 'Una cotización enviada no se edita: vuélvela a borrador para corregirla.' using errcode = '42501';
  end if;
  if new.estado is distinct from old.estado then
    if new.estado = 'aprobada' and coalesce(current_setting('negocio.servidor', true), '') <> 'si' then
      raise exception 'Para aprobar usa «Aprobar»: crea el proyecto y sus cobros.' using errcode = '42501';
    end if;
    if old.estado = 'aprobada' then
      raise exception 'Una cotización aprobada ya es un proyecto y no cambia de estado.' using errcode = '42501';
    end if;
    if not ((old.estado = 'borrador' and new.estado in ('enviada','aprobada'))
         or (old.estado = 'enviada' and new.estado in ('borrador','aprobada','rechazada'))
         or (old.estado = 'rechazada' and new.estado = 'borrador')) then
      raise exception 'Ese cambio de estado no se puede hacer.' using errcode = '22023';
    end if;
  end if;
  if new.proyecto_id is distinct from old.proyecto_id and coalesce(current_setting('negocio.servidor', true), '') <> 'si' then
    new.proyecto_id := old.proyecto_id;
  end if;
  select * into t from negocio.totales_cotizacion(new.id, new.incluye_iva, new.iva_pct);
  new.subtotal := t.subtotal; new.iva := t.iva; new.total := t.total;
  return new;
end $$;
drop trigger if exists antes_cotizacion on negocio.cotizaciones;
create trigger antes_cotizacion before insert or update on negocio.cotizaciones for each row execute function negocio.antes_cotizacion();

-- Ítems: solo en borrador; cada cambio recalcula los totales
create or replace function negocio.antes_item_cotizacion() returns trigger
language plpgsql security definer set search_path = negocio as $$
declare est text;
begin
  select estado into est from negocio.cotizaciones where id = coalesce(new.cotizacion_id, old.cotizacion_id);
  if est is null then return coalesce(new, old); end if; -- se está borrando la cotización
  if est <> 'borrador' then
    raise exception 'Una cotización enviada no se edita: vuélvela a borrador para corregirla.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.cotizacion_id <> old.cotizacion_id then
    raise exception 'Un ítem no se pasa a otra cotización.' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists antes_item on negocio.cotizacion_items;
create trigger antes_item before insert or update or delete on negocio.cotizacion_items for each row execute function negocio.antes_item_cotizacion();

create or replace function negocio.tras_item_cotizacion() returns trigger
language plpgsql security definer set search_path = negocio as $$
begin
  -- Tocar la cotización dispara antes_cotizacion, que recalcula los totales
  update negocio.cotizaciones set updated_at = now() where id = coalesce(new.cotizacion_id, old.cotizacion_id);
  return null;
end $$;
drop trigger if exists tras_item on negocio.cotizacion_items;
create trigger tras_item after insert or update or delete on negocio.cotizacion_items for each row execute function negocio.tras_item_cotizacion();

-- ── Aprobar: proyecto con presupuesto y, si se pide, cobros ──
-- p_anticipo_pct: null = sin cobros · 100 = un cobro por el total · 1–99 = anticipo + saldo
create or replace function negocio.aprobar_cotizacion(
  p_cot uuid, p_nombre text, p_anticipo_pct numeric default null, p_vence_anticipo date default null, p_vence_saldo date default null)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare c negocio.cotizaciones; proy uuid; anticipo bigint; num text;
begin
  select * into c from negocio.cotizaciones where id = p_cot and deleted_at is null for update;
  if c.id is null then raise exception 'Esa cotización no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(c.negocio_id), false) then raise exception 'Solo el dueño o un administrador aprueban cotizaciones.' using errcode = '42501'; end if;
  if c.estado not in ('borrador','enviada') then raise exception 'Solo se aprueba una cotización en borrador o enviada.' using errcode = '22023'; end if;
  if c.total <= 0 then raise exception 'La cotización no tiene valor: agrega al menos un ítem.' using errcode = '22023'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Ponle nombre al proyecto.' using errcode = '22023'; end if;
  if p_anticipo_pct is not null and (p_anticipo_pct <= 0 or p_anticipo_pct > 100) then raise exception 'El anticipo va de 1 %% a 100 %%.' using errcode = '22023'; end if;
  num := 'COT-' || lpad(c.numero::text, 4, '0');
  insert into negocio.proyectos_negocio (negocio_id, cliente_id, nombre, estado, fecha_inicio, cotizacion_id)
  values (c.negocio_id, c.cliente_id, btrim(p_nombre), 'activo', negocio.hoy(), c.id) returning id into proy;
  insert into negocio.proyectos_finanzas (proyecto_id, negocio_id, presupuesto, moneda) values (proy, c.negocio_id, c.total, c.moneda);
  if p_anticipo_pct is not null then
    anticipo := round(c.total * p_anticipo_pct / 100);
    insert into negocio.cobros (negocio_id, cliente_id, proyecto_id, cotizacion_id, concepto, moneda, monto, vence_en)
    values (c.negocio_id, c.cliente_id, proy, c.id,
            case when p_anticipo_pct = 100 then format('%s · %s', btrim(p_nombre), num) else format('Anticipo %s %% · %s · %s', p_anticipo_pct, btrim(p_nombre), num) end,
            c.moneda, anticipo, p_vence_anticipo);
    if anticipo < c.total then
      insert into negocio.cobros (negocio_id, cliente_id, proyecto_id, cotizacion_id, concepto, moneda, monto, vence_en)
      values (c.negocio_id, c.cliente_id, proy, c.id, format('Saldo · %s · %s', btrim(p_nombre), num), c.moneda, c.total - anticipo, p_vence_saldo);
    end if;
  end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.cotizaciones set estado = 'aprobada', proyecto_id = proy where id = c.id;
  perform set_config('negocio.servidor', '', true);
  return proy;
end $$;

-- ── Horas: con inicio y fin, los minutos salen de ahí ──
create or replace function negocio.antes_horas() returns trigger
language plpgsql as $$
begin
  if new.inicio is not null and new.fin is not null then
    if new.fin <= new.inicio then raise exception 'La hora de fin debe ser después del inicio.' using errcode = '22023'; end if;
    new.minutos := greatest(1, round(extract(epoch from (new.fin - new.inicio)) / 60))::int;
  end if;
  if new.fin is not null and new.fin > now() + interval '5 minutes' then
    raise exception 'No se registran horas en el futuro.' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists antes_horas on negocio.registros_horas;
create trigger antes_horas before insert or update on negocio.registros_horas for each row execute function negocio.antes_horas();

grant execute on all functions in schema negocio to authenticated;
