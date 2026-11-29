-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · Parte 2 · Pagos (etapa 1: PLANEAR, no mover dinero)
-- Ejecutar después de 1015. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-SIMPLIFICACION.md (Parte 2).
--
-- Poku Poku NO recibe, guarda ni mueve dinero. Aquí solo se planea: a quién, cuánto y cuándo.
-- La llave Bre-B o la cuenta se guardan como DATO DE REFERENCIA (para copiarla o exportar el lote);
-- nunca se usan para pagar desde la app. «Marcar como pagado» crea el gasto en movimientos.
--
--  · empleados: nómina del mes (salario, pago neto y costo calculados con la calculadora
--    «Costo real de un empleado», frecuencia y día de pago). Los salarios son privados: solo dueño,
--    admin y contador los ven.
--  · pagos_nomina: lo que ya se pagó (por período: mes, quincena o prima). Solo con marcar_pago_nomina().
--  · proveedores: llave Bre-B y cuenta como referencia.
-- ═══════════════════════════════════════════════════════════════

create table if not exists negocio.empleados (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  cargo text check (cargo is null or char_length(cargo) <= 60),
  salario bigint not null check (salario > 0),
  -- Auxilio de transporte del mes (0 si gana más de 2 SMLMV): cuenta para la prima
  auxilio bigint not null default 0 check (auxilio >= 0),
  -- Lo que le llega en cada pago (salario + auxilio − aportes del trabajador, dividido si es quincenal)
  pago_neto bigint not null check (pago_neto > 0),
  -- Lo que le cuesta al negocio al mes (con prestaciones y aportes)
  costo_mensual bigint not null check (costo_mensual > 0),
  frecuencia text not null default 'mensual' check (frecuencia in ('mensual','quincenal')),
  -- Día del mes en que se paga (mensual). Quincenal: el 15 y el último día.
  dia_pago smallint not null default 30 check (dia_pago between 1 and 31),
  arl_clase smallint not null default 1 check (arl_clase between 1 and 5),
  exonerado boolean not null default false,
  -- Solo referencia: «Nequi 300 123 4567» o «Bancolombia ahorros 123…»
  referencia_pago text check (referencia_pago is null or char_length(referencia_pago) <= 120),
  miembro_id uuid references negocio.miembros (id) on delete set null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table negocio.empleados add column if not exists auxilio bigint not null default 0 check (auxilio >= 0);
create index if not exists empleados_negocio on negocio.empleados (negocio_id, nombre);

create table if not exists negocio.pagos_nomina (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  empleado_id uuid not null references negocio.empleados (id) on delete cascade,
  -- «2026-11» (mensual) · «2026-11-1» / «2026-11-2» (quincenas) · «prima-2026-1» / «prima-2026-2»
  periodo text not null check (periodo ~ '^(\d{4}-\d{2}(-[12])?|prima-\d{4}-[12])$'),
  concepto text not null check (char_length(concepto) between 1 and 120),
  monto bigint not null check (monto > 0),
  pagado_en date not null,
  movimiento_id uuid references negocio.movimientos_negocio (id) on delete set null,
  creado_por uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  unique (empleado_id, periodo)
);

alter table negocio.proveedores add column if not exists llave_breb text check (llave_breb is null or char_length(llave_breb) <= 80);
alter table negocio.proveedores add column if not exists cuenta_banco text check (cuenta_banco is null or char_length(cuenta_banco) <= 120);

drop trigger if exists tocar on negocio.empleados;
create trigger tocar before insert or update on negocio.empleados for each row execute function negocio.tocar();
drop trigger if exists mismo_negocio on negocio.empleados;
create trigger mismo_negocio before insert or update on negocio.empleados for each row execute function negocio.mismo_negocio('miembro_id:miembros');
alter table negocio.empleados enable row level security;
alter table negocio.pagos_nomina enable row level security;

-- ── Marcar pagado: crea el gasto «Nómina» (Poku Poku no paga: lo anota) ──
create or replace function negocio.marcar_pago_nomina(p_empleado uuid, p_periodo text, p_concepto text, p_monto bigint, p_fecha date default null)
returns uuid language plpgsql security definer set search_path = negocio as $$
declare e negocio.empleados; mov uuid; pago uuid;
begin
  select * into e from negocio.empleados where id = p_empleado and deleted_at is null;
  if e.id is null then raise exception 'Esa persona no está en la nómina.' using errcode = 'P0002'; end if;
  if not coalesce(negocio.es_gestor(e.negocio_id), false) then raise exception 'Solo el dueño o un administrador registran pagos de nómina.' using errcode = '42501'; end if;
  if coalesce(p_monto, 0) <= 0 then raise exception 'El pago debe ser mayor a cero.' using errcode = '22023'; end if;
  if exists (select 1 from negocio.pagos_nomina where empleado_id = e.id and periodo = p_periodo) then
    raise exception 'Ese pago ya está marcado.' using errcode = '22023';
  end if;
  insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, descripcion, moneda, monto, fecha)
  values (e.negocio_id, 'gasto', 'Nómina', format('%s · %s', e.nombre, btrim(p_concepto)), 'COP', p_monto, coalesce(p_fecha, negocio.hoy()))
  returning id into mov;
  insert into negocio.pagos_nomina (negocio_id, empleado_id, periodo, concepto, monto, pagado_en, movimiento_id)
  values (e.negocio_id, e.id, p_periodo, btrim(p_concepto), p_monto, coalesce(p_fecha, negocio.hoy()), mov)
  returning id into pago;
  return pago;
end $$;

create or replace function negocio.deshacer_pago_nomina(p_pago uuid) returns void
language plpgsql security definer set search_path = negocio as $$
declare p negocio.pagos_nomina;
begin
  select * into p from negocio.pagos_nomina where id = p_pago;
  if p.id is null then return; end if;
  if not coalesce(negocio.es_gestor(p.negocio_id), false) then raise exception 'Solo el dueño o un administrador registran pagos de nómina.' using errcode = '42501'; end if;
  delete from negocio.pagos_nomina where id = p.id;
  if p.movimiento_id is not null then delete from negocio.movimientos_negocio where id = p.movimiento_id; end if;
end $$;

-- ── RLS: gestores escriben la nómina; quien ve dinero (dueño, admin, contador) la lee ──
drop policy if exists leer on negocio.empleados;
create policy leer on negocio.empleados for select using (coalesce(negocio.ve_dinero(negocio_id), false));
drop policy if exists gestores on negocio.empleados;
create policy gestores on negocio.empleados for all using (coalesce(negocio.es_gestor(negocio_id), false)) with check (coalesce(negocio.es_gestor(negocio_id), false));
drop policy if exists leer on negocio.pagos_nomina;
create policy leer on negocio.pagos_nomina for select using (coalesce(negocio.ve_dinero(negocio_id), false));

grant select, insert, update, delete on negocio.empleados to authenticated;
grant select on negocio.pagos_nomina to authenticated;
revoke insert, update, delete on negocio.pagos_nomina from authenticated;
grant execute on all functions in schema negocio to authenticated;
