-- ═══════════════════════════════════════════════════════════════
-- Poku Poku · «Mi rutina» y «Mi libro» entre dispositivos
-- Ejecutar después de 0017. Se puede ejecutar más de una vez.
--
--  - user_state.clave admite «mi-rutina» (lifeos:mi-rutina: la rutina de gimnasio organizada a mano)
--    y «lectura» (lifeos:lectura: el libro actual, sus páginas tachadas y los libros leídos).
--    Se sincronizan como los demás documentos. No se crea ninguna tabla.
-- ═══════════════════════════════════════════════════════════════

alter table public.user_state drop constraint if exists user_state_clave_check;
alter table public.user_state add constraint user_state_clave_check check (clave in (
  'asistentes','progreso','closet','pagos-fijos','enfoque','animo-usuario','animo-historial',
  'conexiones','salud','espacio','captura','tutorial','onboarding',
  'documentos','vistas','presupuestos','entrenos','pendientes',
  'mi-rutina','lectura'
));
