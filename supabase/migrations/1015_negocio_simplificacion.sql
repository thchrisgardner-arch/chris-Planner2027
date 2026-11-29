-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · Simplificación (Parte 1)
-- Ejecutar después de 1014. Se puede ejecutar más de una vez.
-- Plan: docs/negocio/PLAN-SIMPLIFICACION.md (puntos 2 y 6).
--
--  · Se quitan Recargar y Transferir (demo): sale el módulo `pagos_demo` y su historial
--    `simulaciones_pago`. Los reemplaza el módulo Pagos (Parte 2), que solo planea pagos.
--  · Módulo nuevo `varios_locales` (apagado por defecto): con él aparecen Locales y cajas, los filtros
--    por local, caja y vendedor, y las asignaciones de cada vendedor. Los negocios que ya tienen más de
--    un local o más de una caja quedan con el módulo encendido, para no esconderles nada.
-- ═══════════════════════════════════════════════════════════════

create or replace function negocio.modulos_por_tipo(t text) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'herramientas', true,
    'fiado', true,
    'caja_dia', t in ('productos','ambos'),
    'inventario', t in ('productos','ambos'),
    'servicios', t in ('servicios','ambos'),
    'temporada', true,
    'varios_locales', false)
$$;

-- Primero se limpian los datos y después se cambia la regla (si no, el check rechazaría la limpieza)
alter table negocio.negocios drop constraint if exists negocios_modulos_validos;

update negocio.negocios n set modulos_activos = (n.modulos_activos - 'pagos_demo')
  || jsonb_build_object('varios_locales',
       coalesce((n.modulos_activos->>'varios_locales')::boolean,
                (select count(*) from negocio.locales l where l.negocio_id = n.id and l.deleted_at is null) > 1
                or (select count(*) from negocio.cajas c where c.negocio_id = n.id and c.deleted_at is null) > 1));

create or replace function negocio.modulos_validos(m jsonb) returns boolean
language sql immutable as $$
  select jsonb_typeof(m) = 'object'
    and not exists (
      select 1 from jsonb_each(m) e
      where e.key not in ('herramientas','fiado','caja_dia','inventario','servicios','temporada','varios_locales')
         or jsonb_typeof(e.value) <> 'boolean')
$$;

alter table negocio.negocios add constraint negocios_modulos_validos check (negocio.modulos_validos(modulos_activos));

-- Fuera Recargar y Transferir
drop table if exists negocio.simulaciones_pago;
drop function if exists negocio.proteger_simulacion();

grant execute on all functions in schema negocio to authenticated;
