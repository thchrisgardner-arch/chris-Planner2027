-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · N2 · Cobros, pagos (total o abono) y QR de cobro
-- Ejecutar después de 1001. Se puede ejecutar más de una vez.
--
--  1. El estado del cobro lo calcula el SERVIDOR a partir de sus pagos (nunca llega calculado del
--     dispositivo): pendiente → abonado → pagado. «anulado» lo pone una persona y se respeta.
--  2. negocio.registrar_pago(): pago (total o abono) + su ingreso en movimientos, en una sola
--     transacción y con los permisos de quien lo llama (RLS normal: solo dueño y administradores).
--  3. Bucket privado «negocio» para el QR de cobro: carpeta = id del negocio.
--     Ven el QR quienes ven dinero; lo cambian dueño y administradores.
-- La app nunca mueve dinero: solo registra lo que la persona cuenta que recibió.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Estado del cobro según sus pagos ────────────────────────
create or replace function negocio.recalcular_cobro(p_cobro uuid)
returns void language plpgsql security definer set search_path = negocio as $$
declare pagado bigint; total bigint; actual text;
begin
  select monto, estado into total, actual from negocio.cobros where id = p_cobro;
  if actual is null or actual = 'anulado' then return; end if;
  select coalesce(sum(monto), 0) into pagado from negocio.pagos_cobro where cobro_id = p_cobro and deleted_at is null;
  -- Marca para que el disparador de estado deje pasar este cambio (lo hace el servidor)
  perform set_config('negocio.recalculando', '1', true);
  update negocio.cobros
     set estado = case when pagado >= total then 'pagado' when pagado > 0 then 'abonado' else 'pendiente' end
   where id = p_cobro
     and estado is distinct from (case when pagado >= total then 'pagado' when pagado > 0 then 'abonado' else 'pendiente' end);
  perform set_config('negocio.recalculando', '', true);
end $$;

create or replace function negocio.pagos_recalcular()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  perform negocio.recalcular_cobro(coalesce(new.cobro_id, old.cobro_id));
  if tg_op = 'UPDATE' and new.cobro_id is distinct from old.cobro_id then
    perform negocio.recalcular_cobro(old.cobro_id);
  end if;
  return null;
end $$;
drop trigger if exists recalcular on negocio.pagos_cobro;
create trigger recalcular after insert or update or delete on negocio.pagos_cobro
  for each row execute function negocio.pagos_recalcular();

-- Si cambia el monto del cobro, el estado se recalcula (y nadie lo fija a mano salvo «anulado»)
create or replace function negocio.cobro_estado_servidor()
returns trigger language plpgsql as $$
begin
  if current_setting('negocio.recalculando', true) = '1' then return new; end if;
  if new.estado = 'anulado' then return new; end if;
  -- Cualquier otro estado que llegue del dispositivo se ignora: lo decide recalcular_cobro()
  if tg_op = 'INSERT' or old.estado = 'anulado' then
    new.estado := 'pendiente';
  else
    new.estado := old.estado;
  end if;
  return new;
end $$;
drop trigger if exists estado_servidor on negocio.cobros;
create trigger estado_servidor before insert or update on negocio.cobros
  for each row execute function negocio.cobro_estado_servidor();

create or replace function negocio.cobro_tras_cambio()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  perform negocio.recalcular_cobro(new.id);
  return null;
end $$;
drop trigger if exists tras_cambio on negocio.cobros;
create trigger tras_cambio after insert or update of monto, estado on negocio.cobros
  for each row when (pg_trigger_depth() < 2) execute function negocio.cobro_tras_cambio();

-- ── 2. Registrar un pago (total o abono) con su ingreso ────────
-- Sin security definer: corre con los permisos de quien llama (RLS de cobros, pagos y movimientos).
create or replace function negocio.registrar_pago(p_cobro uuid, p_monto bigint, p_fecha date default current_date)
returns uuid language plpgsql set search_path = negocio as $$
declare c negocio.cobros; mov uuid; pago uuid; saldo bigint;
begin
  select * into c from negocio.cobros where id = p_cobro;
  if c.id is null then raise exception 'El cobro no existe' using errcode = 'P0002'; end if;
  if c.estado = 'anulado' then raise exception 'El cobro está anulado' using errcode = '22023'; end if;
  select c.monto - coalesce(sum(monto), 0) into saldo from negocio.pagos_cobro where cobro_id = p_cobro and deleted_at is null;
  if p_monto is null or p_monto <= 0 then raise exception 'El pago debe ser mayor a cero' using errcode = '22023'; end if;
  if p_monto > saldo then raise exception 'El pago es mayor a lo que falta por cobrar' using errcode = '22023'; end if;

  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha, cobro_id, proyecto_id, cliente_id)
  values (c.negocio_id, 'ingreso', 'Cobros', c.concepto, c.moneda, p_monto, coalesce(p_fecha, current_date), c.id, c.proyecto_id, c.cliente_id)
  returning id into mov;
  insert into negocio.pagos_cobro (negocio_id, cobro_id, monto, moneda, fecha, movimiento_id)
  values (c.negocio_id, c.id, p_monto, c.moneda, coalesce(p_fecha, current_date), mov)
  returning id into pago;
  return pago;
end $$;

-- Deshacer un pago (borra también su ingreso)
create or replace function negocio.deshacer_pago(p_pago uuid)
returns void language plpgsql set search_path = negocio as $$
declare mov uuid;
begin
  select movimiento_id into mov from negocio.pagos_cobro where id = p_pago;
  if not found then raise exception 'El pago no existe' using errcode = 'P0002'; end if;
  delete from negocio.pagos_cobro where id = p_pago;
  if mov is not null then delete from negocio.movimientos_negocio where id = mov; end if;
end $$;

-- ── 3. QR de cobro en Storage ──────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('negocio', 'negocio', false, 2097152)
on conflict (id) do nothing;

create or replace function negocio.carpeta_negocio(nombre text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(nombre))[1] ~ '^[0-9a-f-]{36}$' then (storage.foldername(nombre))[1]::uuid end
$$;

drop policy if exists "negocio: leer" on storage.objects;
create policy "negocio: leer" on storage.objects for select
  using (bucket_id = 'negocio' and negocio.ve_dinero(negocio.carpeta_negocio(name)));
drop policy if exists "negocio: subir" on storage.objects;
create policy "negocio: subir" on storage.objects for insert
  with check (bucket_id = 'negocio' and negocio.es_gestor(negocio.carpeta_negocio(name)));
drop policy if exists "negocio: cambiar" on storage.objects;
create policy "negocio: cambiar" on storage.objects for update
  using (bucket_id = 'negocio' and negocio.es_gestor(negocio.carpeta_negocio(name)));
drop policy if exists "negocio: borrar" on storage.objects;
create policy "negocio: borrar" on storage.objects for delete
  using (bucket_id = 'negocio' and negocio.es_gestor(negocio.carpeta_negocio(name)));

revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
