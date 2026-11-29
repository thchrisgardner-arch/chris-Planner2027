-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · Perfil del equipo: foto, cargo, tiempo en el negocio y edad
-- Ejecutar después de 1009. Se puede ejecutar más de una vez.
--
--  · miembros: foto_path (Storage), cargo y fecha_ingreso (de ahí sale «1 año y 3 meses en el equipo»).
--    Cargo y fecha de ingreso los ponen dueño o admin; la foto, ellos o la propia persona.
--  · perfiles_miembro: la fecha de nacimiento (de ahí sale la edad). Es un dato personal (Ley 1581):
--    va en una tabla aparte para que solo la vean dueño, admin y la propia persona (no todo el equipo).
--  · Storage: las fotos van en <negocio>/equipo/<miembro>.jpg. Las ve todo el equipo (no el contador);
--    las suben dueño y admin, o cada quien la suya.
-- ═══════════════════════════════════════════════════════════════

alter table negocio.miembros add column if not exists foto_path text;
alter table negocio.miembros add column if not exists cargo text;
alter table negocio.miembros add column if not exists fecha_ingreso date;
alter table negocio.miembros drop constraint if exists miembros_cargo_check;
alter table negocio.miembros add constraint miembros_cargo_check check (cargo is null or char_length(btrim(cargo)) between 1 and 60);
alter table negocio.miembros drop constraint if exists miembros_fecha_ingreso_check;
alter table negocio.miembros add constraint miembros_fecha_ingreso_check check (fecha_ingreso is null or fecha_ingreso between date '1950-01-01' and date '2100-01-01');

create table if not exists negocio.perfiles_miembro (
  miembro_id uuid primary key references negocio.miembros (id) on delete cascade,
  negocio_id uuid not null references negocio.negocios (id) on delete cascade,
  fecha_nacimiento date check (fecha_nacimiento is null or fecha_nacimiento between date '1900-01-01' and current_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists tocar on negocio.perfiles_miembro;
create trigger tocar before insert or update on negocio.perfiles_miembro for each row execute function negocio.tocar();
drop trigger if exists mismo_negocio on negocio.perfiles_miembro;
create trigger mismo_negocio before insert or update on negocio.perfiles_miembro for each row execute function negocio.mismo_negocio('miembro_id:miembros');
alter table negocio.perfiles_miembro enable row level security;

-- ¿Es el miembro de la sesión? (para «cada quien lo suyo»)
create or replace function negocio.es_yo(p_miembro uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select exists (select 1 from negocio.miembros where id = p_miembro and user_id = auth.uid() and activo and deleted_at is null)
$$;

drop policy if exists gestor_o_yo on negocio.perfiles_miembro;
create policy gestor_o_yo on negocio.perfiles_miembro for all
  using (coalesce(negocio.es_gestor(negocio_id), false) or negocio.es_yo(miembro_id))
  with check (coalesce(negocio.es_gestor(negocio_id), false) or negocio.es_yo(miembro_id));
grant select, insert, update, delete on negocio.perfiles_miembro to authenticated;

-- Igual que en 1004, más: cargo y fecha de ingreso solo los cambia dueño o admin
create or replace function negocio.proteger_miembros()
returns trigger language plpgsql security definer set search_path = negocio as $$
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    if old.rol = 'dueno' and exists (select 1 from negocio.negocios where id = old.negocio_id) then raise exception 'No se puede quitar al dueño del negocio' using errcode = '42501'; end if;
    return old;
  end if;
  if new.negocio_id <> old.negocio_id or new.user_id <> old.user_id then
    raise exception 'No se puede mover un miembro de negocio' using errcode = '42501';
  end if;
  if new.puede_vender <> old.puede_vender and not negocio.es_gestor(old.negocio_id) then
    raise exception 'Solo el dueño o un administrador cambian quién registra ventas' using errcode = '42501';
  end if;
  if (new.cargo is distinct from old.cargo or new.fecha_ingreso is distinct from old.fecha_ingreso) and not negocio.es_gestor(old.negocio_id) then
    raise exception 'Solo el dueño o un administrador cambian el cargo y la fecha de ingreso' using errcode = '42501';
  end if;
  if old.rol = 'dueno' then
    -- La fila del dueño solo la edita el dueño (nombre, foto, cargo, fecha de ingreso) y sigue siendo dueño
    if old.user_id <> auth.uid() or new.rol <> 'dueno' or not new.activo or new.deleted_at is not null then
      raise exception 'Solo el dueño puede editar su perfil, y sigue siendo dueño' using errcode = '42501';
    end if;
  elsif new.rol = 'dueno' then
    raise exception 'No se puede asignar el rol de dueño' using errcode = '42501';
  elsif old.user_id = auth.uid() and new.rol <> old.rol then
    raise exception 'No puedes cambiar tu propio rol' using errcode = '42501';
  end if;
  return new;
end $$;

-- ── Fotos del equipo en Storage: <negocio>/equipo/<miembro>.jpg ──
create or replace function negocio.foto_de(nombre text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(nombre))[2] = 'equipo' and split_part(storage.filename(nombre), '.', 1) ~ '^[0-9a-f-]{36}$'
              then split_part(storage.filename(nombre), '.', 1)::uuid end
$$;

-- La lectura general del bucket (1002: QR de cobro, para quien ve dinero) ya no incluye la carpeta del equipo
drop policy if exists "negocio: leer" on storage.objects;
create policy "negocio: leer" on storage.objects for select
  using (bucket_id = 'negocio' and coalesce((storage.foldername(name))[2], '') <> 'equipo'
         and negocio.ve_dinero(negocio.carpeta_negocio(name)));
drop policy if exists "negocio equipo: leer" on storage.objects;
create policy "negocio equipo: leer" on storage.objects for select
  using (bucket_id = 'negocio' and (storage.foldername(name))[2] = 'equipo'
         and coalesce(negocio.mi_rol(negocio.carpeta_negocio(name)) in ('dueno','admin','miembro'), false));
drop policy if exists "negocio equipo: subir" on storage.objects;
create policy "negocio equipo: subir" on storage.objects for insert
  with check (bucket_id = 'negocio' and negocio.foto_de(name) is not null
              and (coalesce(negocio.es_gestor(negocio.carpeta_negocio(name)), false) or negocio.es_yo(negocio.foto_de(name))));
drop policy if exists "negocio equipo: cambiar" on storage.objects;
create policy "negocio equipo: cambiar" on storage.objects for update
  using (bucket_id = 'negocio' and negocio.foto_de(name) is not null
         and (coalesce(negocio.es_gestor(negocio.carpeta_negocio(name)), false) or negocio.es_yo(negocio.foto_de(name))));
drop policy if exists "negocio equipo: borrar" on storage.objects;
create policy "negocio equipo: borrar" on storage.objects for delete
  using (bucket_id = 'negocio' and negocio.foto_de(name) is not null
         and (coalesce(negocio.es_gestor(negocio.carpeta_negocio(name)), false) or negocio.es_yo(negocio.foto_de(name))));

revoke execute on all functions in schema negocio from public, anon;
grant execute on all functions in schema negocio to authenticated;
