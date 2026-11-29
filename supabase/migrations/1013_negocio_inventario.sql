-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C5 · Inventario y proveedores
-- Ejecutar después de 1012. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-AMPLIACION-C.md (§1.2, §2, §3 y §4; decisión D1: inventario BÁSICO,
-- sin códigos de barras ni varias bodegas).
--
--  · productos: nombre, precio, unidad, mínimo y existencias. Las existencias las pone SOLO el servidor
--    a partir de movimientos_inventario (entrada, venta, ajuste, anulación), que solo se agregan.
--  · productos_costo: el costo va aparte para que el Miembro vendedor nunca lo reciba.
--  · venta_items y venta_items_costo: los productos de una venta y la foto del costo al vender.
--    Se crean con negocio.vender_con_productos(), que pone el precio del producto (el vendedor no lo cambia),
--    suma el total, registra la venta (con sus reglas de 1008 y 1012) y descuenta el inventario.
--  · anular_venta ahora también devuelve el inventario.
--  · proveedores y deudas_proveedor: al marcar pagada una deuda se crea el gasto «Pago a proveedor».
-- ═══════════════════════════════════════════════════════════════

-- ── Productos ──
create table if not exists negocio.productos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  precio bigint not null check (precio >= 0),
  unidad text not null default 'unidad' check (unidad in ('unidad','kg','libra','litro','metro','paquete','caja')),
  existencias numeric(12,2) not null default 0,
  minimo numeric(12,2) check (minimo is null or minimo >= 0),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists productos_negocio on negocio.productos (negocio_id, nombre);

create table if not exists negocio.productos_costo (
  producto_id uuid primary key references negocio.productos (id) on delete cascade,
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  costo bigint not null check (costo >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists negocio.proveedores (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  whatsapp text check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  notas text check (notas is null or char_length(notas) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists negocio.movimientos_inventario (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  producto_id uuid not null references negocio.productos (id) on delete cascade,
  tipo text not null check (tipo in ('entrada','venta','ajuste','anulacion')),
  -- Positiva suma, negativa resta (la venta resta; la anulación devuelve)
  cantidad numeric(12,2) not null check (cantidad <> 0),
  venta_id uuid references negocio.ventas (id) on delete set null,
  proveedor_id uuid references negocio.proveedores (id) on delete set null,
  nota text check (nota is null or char_length(nota) <= 200),
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  -- Desde la app solo entradas (suman) y ajustes; ventas y anulaciones las crea el servidor
  constraint signo_movimiento check ((tipo = 'entrada' and cantidad > 0) or (tipo = 'venta' and cantidad < 0) or (tipo = 'anulacion' and cantidad > 0) or tipo = 'ajuste')
);
create index if not exists movimientos_inventario_producto on negocio.movimientos_inventario (producto_id, created_at desc);

create table if not exists negocio.venta_items (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  venta_id uuid not null references negocio.ventas (id) on delete cascade,
  producto_id uuid not null references negocio.productos (id),
  nombre text not null,
  cantidad numeric(10,2) not null check (cantidad > 0),
  precio_unitario bigint not null check (precio_unitario >= 0),
  created_at timestamptz not null default now()
);
create index if not exists venta_items_venta on negocio.venta_items (venta_id);

create table if not exists negocio.venta_items_costo (
  venta_item_id uuid primary key references negocio.venta_items (id) on delete cascade,
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  costo_unitario bigint not null check (costo_unitario >= 0)
);

create table if not exists negocio.deudas_proveedor (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  proveedor_id uuid not null references negocio.proveedores (id) on delete cascade,
  concepto text not null check (char_length(btrim(concepto)) between 1 and 120),
  monto bigint not null check (monto > 0),
  vence_en date,
  pagado_en date,
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deudas_proveedor_negocio on negocio.deudas_proveedor (negocio_id, pagado_en, vence_en);

-- ── Disparadores comunes ──
do $$
declare t text;
begin
  foreach t in array array['productos','proveedores','deudas_proveedor'] loop
    execute format('drop trigger if exists tocar on negocio.%I', t);
    execute format('create trigger tocar before insert or update on negocio.%I for each row execute function negocio.tocar()', t);
  end loop;
  foreach t in array array['productos','productos_costo','proveedores','movimientos_inventario','venta_items','venta_items_costo','deudas_proveedor'] loop
    execute format('alter table negocio.%I enable row level security', t);
  end loop;
end $$;
drop trigger if exists mismo_negocio on negocio.productos_costo;
create trigger mismo_negocio before insert or update on negocio.productos_costo for each row execute function negocio.mismo_negocio('producto_id:productos');
drop trigger if exists mismo_negocio on negocio.movimientos_inventario;
create trigger mismo_negocio before insert on negocio.movimientos_inventario for each row execute function negocio.mismo_negocio('producto_id:productos', 'proveedor_id:proveedores');
drop trigger if exists mismo_negocio on negocio.deudas_proveedor;
create trigger mismo_negocio before insert or update on negocio.deudas_proveedor for each row execute function negocio.mismo_negocio('proveedor_id:proveedores');

-- Las existencias solo las cambia el servidor; un producto nuevo arranca en 0 (lo inicial entra como «entrada»)
create or replace function negocio.proteger_existencias() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('negocio.servidor', true), '') = 'si' then return new; end if;
  if tg_op = 'INSERT' then new.existencias := 0; return new; end if;
  if new.existencias is distinct from old.existencias then
    raise exception 'Las existencias cambian con entradas, ventas y ajustes, no a mano.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists proteger_existencias on negocio.productos;
create trigger proteger_existencias before insert or update on negocio.productos for each row execute function negocio.proteger_existencias();

-- Los movimientos de inventario solo se agregan; venta y anulación solo desde el servidor
create or replace function negocio.antes_mov_inventario() returns trigger
language plpgsql as $$
begin
  if tg_op <> 'INSERT' then
    if tg_op = 'DELETE' and not exists (select 1 from negocio.productos where id = old.producto_id) then return old; end if;
    raise exception 'Un movimiento de inventario no se edita ni se borra: haz un ajuste.' using errcode = '42501';
  end if;
  if new.tipo in ('venta','anulacion') and coalesce(current_setting('negocio.servidor', true), '') <> 'si' then
    raise exception 'Las ventas descuentan el inventario solas.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists antes_mov_inventario on negocio.movimientos_inventario;
create trigger antes_mov_inventario before insert or update or delete on negocio.movimientos_inventario for each row execute function negocio.antes_mov_inventario();

create or replace function negocio.tras_mov_inventario() returns trigger
language plpgsql security definer set search_path = negocio as $$
declare antes text := coalesce(current_setting('negocio.servidor', true), '');
begin
  perform set_config('negocio.servidor', 'si', true);
  update negocio.productos set existencias = existencias + new.cantidad where id = new.producto_id;
  -- Devuelve la bandera como estaba (puede venir de vender_con_productos o anular_venta)
  perform set_config('negocio.servidor', antes, true);
  return new;
end $$;
drop trigger if exists tras_mov_inventario on negocio.movimientos_inventario;
create trigger tras_mov_inventario after insert on negocio.movimientos_inventario for each row execute function negocio.tras_mov_inventario();

-- Los ítems de venta y su costo solo los crea el servidor (vender_con_productos)
create or replace function negocio.proteger_items() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('negocio.servidor', true), '') = 'si' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' and not exists (select 1 from negocio.negocios where id = old.negocio_id) then return old; end if;
  raise exception 'Los productos de una venta se registran al vender y no se editan.' using errcode = '42501';
end $$;
drop trigger if exists proteger on negocio.venta_items;
create trigger proteger before insert or update or delete on negocio.venta_items for each row execute function negocio.proteger_items();
drop trigger if exists proteger on negocio.venta_items_costo;
create trigger proteger before insert or update or delete on negocio.venta_items_costo for each row execute function negocio.proteger_items();

-- Una deuda pagada no se edita; el pago y su gasto solo los pone el servidor
create or replace function negocio.proteger_deuda_proveedor() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('negocio.servidor', true), '') = 'si' then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then new.pagado_en := null; new.movimiento_id := null; return new; end if;
  if tg_op = 'DELETE' then
    if old.pagado_en is not null then raise exception 'Una deuda pagada no se borra: deshaz el pago primero.' using errcode = '42501'; end if;
    return old;
  end if;
  if old.pagado_en is not null or new.pagado_en is distinct from old.pagado_en or new.movimiento_id is distinct from old.movimiento_id then
    raise exception 'Para pagar o deshacer el pago usa los botones de la deuda.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists proteger on negocio.deudas_proveedor;
create trigger proteger before insert or update or delete on negocio.deudas_proveedor for each row execute function negocio.proteger_deuda_proveedor();

-- ── Vender con productos: precio del producto, total, venta e inventario en un solo paso ──
create or replace function negocio.vender_con_productos(
  p_negocio uuid, p_caja uuid, p_items jsonb, p_medio text default 'efectivo', p_tarifa text default null,
  p_cliente uuid default null, p_nota text default null)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare it jsonb; pr negocio.productos; cant numeric; total bigint := 0; venta uuid; item uuid; costo bigint;
begin
  if not negocio.puede_vender(p_negocio) then raise exception 'Sin permiso para registrar ventas en este negocio' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Agrega entre 1 y 50 productos.' using errcode = '22023';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from negocio.productos where id = (it->>'producto_id')::uuid and negocio_id = p_negocio and deleted_at is null and activo;
    if pr.id is null then raise exception 'Uno de los productos ya no está disponible.' using errcode = '22023'; end if;
    cant := (it->>'cantidad')::numeric;
    if cant is null or cant <= 0 or cant > 100000 then raise exception 'Revisa las cantidades.' using errcode = '22023'; end if;
    total := total + round(pr.precio * cant);
  end loop;
  if total <= 0 then raise exception 'La venta debe ser por un valor mayor a cero.' using errcode = '22023'; end if;
  -- La venta pasa por las reglas de siempre (caja abierta, caja que le toca, comisión, ingreso)
  insert into negocio.ventas (negocio_id, caja_id, monto, medio_pago, tarifa_clave, cliente_id, nota)
  values (p_negocio, p_caja, total, coalesce(p_medio, 'efectivo'), p_tarifa, p_cliente, nullif(btrim(p_nota), ''))
  returning id into venta;
  perform set_config('negocio.servidor', 'si', true);
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from negocio.productos where id = (it->>'producto_id')::uuid;
    cant := (it->>'cantidad')::numeric;
    insert into negocio.venta_items (negocio_id, venta_id, producto_id, nombre, cantidad, precio_unitario)
    values (p_negocio, venta, pr.id, pr.nombre, cant, pr.precio) returning id into item;
    select c.costo into costo from negocio.productos_costo c where c.producto_id = pr.id;
    if costo is not null then insert into negocio.venta_items_costo (venta_item_id, negocio_id, costo_unitario) values (item, p_negocio, costo); end if;
    insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad, venta_id)
    values (p_negocio, pr.id, 'venta', -cant, venta);
  end loop;
  perform set_config('negocio.servidor', '', true);
  return venta;
end $$;

-- ── Anular una venta: además devuelve el inventario ──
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
  insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad, venta_id, nota)
  select i.negocio_id, i.producto_id, 'anulacion', i.cantidad, v.id, 'Venta anulada'
  from negocio.venta_items i where i.venta_id = v.id;
  perform set_config('negocio.servidor', '', true);
end $$;

-- ── Pagar una deuda con proveedor: crea el gasto «Pago a proveedor» (o lo deshace) ──
create or replace function negocio.pagar_deuda_proveedor(p_deuda uuid, p_fecha date default null) returns void
language plpgsql security definer set search_path = negocio as $$
declare d negocio.deudas_proveedor; nombre text; mov uuid;
begin
  select * into d from negocio.deudas_proveedor where id = p_deuda for update;
  if d.id is null then raise exception 'Esa deuda no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(d.negocio_id), false) then raise exception 'Solo el dueño o un administrador registran pagos a proveedores.' using errcode = '42501'; end if;
  if d.pagado_en is not null then raise exception 'Esa deuda ya está pagada.' using errcode = '22023'; end if;
  select p.nombre into nombre from negocio.proveedores p where p.id = d.proveedor_id;
  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha)
  values (d.negocio_id, 'gasto', 'Pago a proveedor', format('%s · %s', nombre, d.concepto), 'COP', d.monto, coalesce(p_fecha, negocio.hoy()))
  returning id into mov;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.deudas_proveedor set pagado_en = coalesce(p_fecha, negocio.hoy()), movimiento_id = mov where id = d.id;
  perform set_config('negocio.servidor', '', true);
end $$;

create or replace function negocio.deshacer_pago_proveedor(p_deuda uuid) returns void
language plpgsql security definer set search_path = negocio as $$
declare d negocio.deudas_proveedor;
begin
  select * into d from negocio.deudas_proveedor where id = p_deuda for update;
  if d.id is null then raise exception 'Esa deuda no existe.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(d.negocio_id), false) then raise exception 'Solo el dueño o un administrador registran pagos a proveedores.' using errcode = '42501'; end if;
  if d.pagado_en is null then return; end if;
  perform set_config('negocio.servidor', 'si', true);
  update negocio.deudas_proveedor set pagado_en = null, movimiento_id = null where id = d.id;
  if d.movimiento_id is not null then delete from negocio.movimientos_negocio where id = d.movimiento_id; end if;
  perform set_config('negocio.servidor', '', true);
end $$;

-- ── RLS ──
-- Productos: gestores escriben; quien ve dinero o vende los lee (sin costo)
drop policy if exists leer on negocio.productos;
create policy leer on negocio.productos for select using (coalesce(negocio.ve_dinero(negocio_id), false) or negocio.puede_vender(negocio_id));
drop policy if exists gestores on negocio.productos;
create policy gestores on negocio.productos for all using (coalesce(negocio.es_gestor(negocio_id), false)) with check (coalesce(negocio.es_gestor(negocio_id), false));
-- Costos, proveedores y deudas (patrones B y A): gestores escriben; quien ve dinero lee
do $$
declare t text;
begin
  foreach t in array array['productos_costo','proveedores','deudas_proveedor'] loop
    execute format('drop policy if exists leer on negocio.%I', t);
    execute format('create policy leer on negocio.%I for select using (coalesce(negocio.ve_dinero(negocio_id), false))', t);
    execute format('drop policy if exists gestores on negocio.%I', t);
    execute format('create policy gestores on negocio.%I for all using (coalesce(negocio.es_gestor(negocio_id), false)) with check (coalesce(negocio.es_gestor(negocio_id), false))', t);
  end loop;
end $$;
-- Movimientos de inventario: gestores agregan entradas y ajustes a su nombre; quien ve dinero lee
drop policy if exists leer on negocio.movimientos_inventario;
create policy leer on negocio.movimientos_inventario for select using (coalesce(negocio.ve_dinero(negocio_id), false));
drop policy if exists gestores_crear on negocio.movimientos_inventario;
create policy gestores_crear on negocio.movimientos_inventario for insert
  with check (coalesce(negocio.es_gestor(negocio_id), false) and creado_por = auth.uid());
-- Ítems: como su venta (patrón G); el costo, solo quien ve dinero
drop policy if exists leer on negocio.venta_items;
create policy leer on negocio.venta_items for select using (
  coalesce(negocio.ve_dinero(negocio_id), false)
  or exists (select 1 from negocio.ventas v where v.id = venta_id and v.creado_por = auth.uid()
             and negocio.puede_vender(v.negocio_id) and (v.created_at at time zone 'America/Bogota')::date = negocio.hoy()));
drop policy if exists leer on negocio.venta_items_costo;
create policy leer on negocio.venta_items_costo for select using (coalesce(negocio.ve_dinero(negocio_id), false));

grant select, insert, update, delete on negocio.productos, negocio.productos_costo, negocio.proveedores, negocio.deudas_proveedor to authenticated;
grant select, insert on negocio.movimientos_inventario to authenticated;
grant select on negocio.venta_items, negocio.venta_items_costo to authenticated;
grant execute on all functions in schema negocio to authenticated;
