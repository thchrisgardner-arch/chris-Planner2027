-- ═══════════════════════════════════════════════════════════════
-- Poku Poku · Permisos de la API para las tablas personales
-- Ejecutar después de 0018. Se puede ejecutar más de una vez.
--
--  Los proyectos de Supabase creados desde 2026 traen apagado «Automatically expose new tables»:
--  las tablas nuevas de `public` no dan permisos a los usuarios que inician sesión y la app recibe
--  «permission denied». Aquí se dan de forma explícita al rol `authenticated` (nunca a `anon`).
--  Las políticas RLS de 0001 en adelante siguen decidiendo qué filas ve cada persona: solo las suyas.
-- ═══════════════════════════════════════════════════════════════

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Funciones: no hace falta nada nuevo (sync_purgar ya se da en 0004; las demás son de disparadores)

-- Lo que se cree después en `public` (migraciones futuras) también queda disponible
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
