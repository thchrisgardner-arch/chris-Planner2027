-- ═══════════════════════════════════════════════════════════════
-- Poku Poku · Pendientes (notas sin fecha ni proyecto)
-- Ejecutar después de 0014. Se puede ejecutar más de una vez.
--
--  - user_state.clave admite «pendientes» (lifeos:pendientes): las notas, sus avisos y lo
--    borrado se sincronizan como los demás documentos. No se crea ninguna tabla.
-- ═══════════════════════════════════════════════════════════════

alter table public.user_state drop constraint if exists user_state_clave_check;
alter table public.user_state add constraint user_state_clave_check check (clave in (
  'asistentes','progreso','closet','pagos-fijos','enfoque','animo-usuario','animo-historial',
  'conexiones','salud','espacio','captura','tutorial','onboarding',
  'documentos','vistas','presupuestos','entrenos','pendientes'
));
