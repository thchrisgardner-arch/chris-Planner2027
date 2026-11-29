/**
 * Permisos por rol en la interfaz. Son un ESPEJO de la RLS (supabase/migrations/1001): la base de
 * datos es la que de verdad protege; esto solo decide qué se muestra. Si cambias uno, cambia el otro.
 */
import type { Miembro, Rol } from "./tipos";

export type Accion =
  | "ver_dinero" // cobros, movimientos, cartera, impuestos
  | "editar_dinero"
  | "ver_equipo" // lista de miembros
  | "gestionar_equipo" // invitar, cambiar roles, quitar
  | "editar_negocio" // nombre, tipo, llave Bre-B
  | "ocultar_sueldo" // «Ocultar mi sueldo a los administradores»
  | "borrar_negocio"
  | "ver_rentabilidad"
  | "ver_configuracion";

const MATRIZ: Record<Accion, Rol[]> = {
  ver_dinero: ["dueno", "admin", "contador"],
  editar_dinero: ["dueno", "admin"],
  ver_equipo: ["dueno", "admin", "miembro"],
  gestionar_equipo: ["dueno", "admin"],
  editar_negocio: ["dueno", "admin"],
  ocultar_sueldo: ["dueno"],
  borrar_negocio: ["dueno"],
  ver_rentabilidad: ["dueno", "admin"],
  ver_configuracion: ["dueno", "admin"],
};

export function puede(rol: Rol | null | undefined, accion: Accion): boolean {
  return !!rol && MATRIZ[accion].includes(rol);
}

/** Roles que cada rol puede asignar al invitar o editar (nunca «dueño») */
export function rolesAsignables(rol: Rol | null | undefined): Exclude<Rol, "dueno">[] {
  return puede(rol, "gestionar_equipo") ? ["admin", "miembro", "contador"] : [];
}

/** ¿Puede registrar ventas? Espejo de negocio.puede_vender (1004): gestores siempre; el Miembro solo con el permiso */
export function puedeVender(m: Pick<Miembro, "rol" | "puede_vender" | "activo"> | null | undefined): boolean {
  if (!m || !m.activo) return false;
  return m.rol === "dueno" || m.rol === "admin" || (m.rol === "miembro" && m.puede_vender);
}
