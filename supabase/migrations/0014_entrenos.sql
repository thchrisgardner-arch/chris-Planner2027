-- ═══════════════════════════════════════════════════════════════
-- Poku Poku · Entrenamiento: «Fui», «No fui» y «Pausa»
-- Ejecutar después de 0013. Se puede ejecutar más de una vez.
--
--  - user_state.clave admite «entrenos» (lifeos:entrenos): los días «No fui» / «Pausa» con su
--    motivo y el detalle de cada entrenamiento se sincronizan como los demás documentos.
--    «Fui» sigue siendo el registro del hábito (habit_logs): no cambia ninguna tabla.
-- ═══════════════════════════════════════════════════════════════

alter table public.user_state drop constraint if exists user_state_clave_check;
alter table public.user_state add constraint user_state_clave_check check (clave in (
  'asistentes','progreso','closet','pagos-fijos','enfoque','animo-usuario','animo-historial',
  'conexiones','salud','espacio','captura','tutorial','onboarding',
  'documentos','vistas','presupuestos','entrenos'
));
