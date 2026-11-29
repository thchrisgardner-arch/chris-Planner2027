/** Tipos del espacio Negocio (esquema `negocio` de Supabase). Nada de aquí se mezcla con Personal. */

export type Rol = "dueno" | "admin" | "miembro" | "contador";
export type RolInvitable = Exclude<Rol, "dueno">;

export const ROL_NOMBRE: Record<Rol, string> = {
  dueno: "Dueño",
  admin: "Administrador",
  miembro: "Miembro",
  contador: "Contador",
};

export const ROL_DESCRIPCION: Record<RolInvitable, string> = {
  admin: "Maneja todo el negocio menos borrarlo.",
  miembro: "Ve sus tareas, sus proyectos y sus horas. No ve dinero.",
  contador: "Solo lectura de movimientos, cobros e impuestos, por un tiempo.",
};

export type TipoNegocio = "agencia" | "estudio" | "consultoria" | "tecnico" | "creador" | "otro";

export const TIPO_NEGOCIO: { id: TipoNegocio; nombre: string }[] = [
  { id: "agencia", nombre: "Agencia" },
  { id: "estudio", nombre: "Estudio" },
  { id: "consultoria", nombre: "Consultoría" },
  { id: "tecnico", nombre: "Servicio técnico" },
  { id: "creador", nombre: "Creador de contenido" },
  { id: "otro", nombre: "Otro" },
];

export interface Negocio {
  id: string;
  nombre: string;
  tipo: TipoNegocio;
  moneda_base: string;
  llave_breb: string | null;
  dueno_id: string;
  ocultar_sueldo_admins: boolean;
  tratamiento_aceptado_en: string;
  tratamiento_version: string;
  created_at: string;
}

export interface Miembro {
  id: string;
  negocio_id: string;
  user_id: string;
  rol: Rol;
  nombre_visible: string | null;
  activo: boolean;
  unido_en: string;
}

export interface Invitacion {
  id: string;
  negocio_id: string;
  rol: RolInvitable;
  correo: string | null;
  vence_en: string;
  contador_vence_en: string | null;
  aceptada_en: string | null;
  revocada_en: string | null;
  created_at: string;
}

export interface ResumenNegocio {
  id: string;
  nombre: string;
  rol: Rol;
}

export interface Sesion {
  userId: string;
  email: string | null;
}

export interface VistaInvitacion {
  negocio_nombre: string;
  rol: RolInvitable;
  vigente: boolean;
  motivo: "revocada" | "usada" | "vencida" | null;
}

/** Lo que el espacio Negocio carga al abrir un negocio */
export interface DatosNegocio {
  negocio: Negocio;
  yo: Miembro;
  miembros: Miembro[];
  /** Solo dueño y administradores las reciben */
  invitaciones: Invitacion[];
}

export interface OpcionesInvitacion {
  correo?: string | null;
  /** Obligatorio para el rol contador */
  contadorVence?: string | null;
}
