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
  /** Ruta del QR de cobro en Storage (bucket «negocio») */
  qr_cobro_path: string | null;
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
  /** Clientes y cobros: solo para quienes ven dinero (dueño, administradores, contador) */
  cartera: Cartera | null;
}

export interface OpcionesInvitacion {
  correo?: string | null;
  /** Obligatorio para el rol contador */
  contadorVence?: string | null;
}

/* ───────── N2 · Clientes y cobros ───────── */

export type TipoDocumento = "nit" | "cc" | "ce" | "pasaporte" | "otro";

export const TIPO_DOCUMENTO: { id: TipoDocumento; nombre: string }[] = [
  { id: "nit", nombre: "NIT" },
  { id: "cc", nombre: "Cédula" },
  { id: "ce", nombre: "Cédula de extranjería" },
  { id: "pasaporte", nombre: "Pasaporte" },
  { id: "otro", nombre: "Otro" },
];

export interface Cliente {
  id: string;
  negocio_id: string;
  nombre: string;
  /** E.164: +573001234567 */
  whatsapp: string | null;
  correo: string | null;
  tipo_documento: TipoDocumento | null;
  documento: string | null;
  notas: string | null;
  created_at: string;
}

export type EstadoCobro = "pendiente" | "abonado" | "pagado" | "anulado";

/** Montos en unidades menores (centavos) de su moneda */
export interface Cobro {
  id: string;
  negocio_id: string;
  cliente_id: string | null;
  concepto: string;
  moneda: string;
  monto: number;
  vence_en: string | null;
  estado: EstadoCobro;
  created_at: string;
}

export interface PagoCobro {
  id: string;
  cobro_id: string;
  monto: number;
  moneda: string;
  fecha: string;
  created_at: string;
}

export type TonoRecordatorio = "amable" | "recordatorio" | "firme";

export interface RecordatorioCobro {
  id: string;
  cobro_id: string;
  tono: TonoRecordatorio;
  programado_para: string;
  mensaje: string;
  estado: "propuesto" | "enviado" | "descartado";
  enviado_en: string | null;
}

/** Lo que ven dueño, administradores y contador */
export interface Cartera {
  clientes: Cliente[];
  cobros: Cobro[];
  pagos: PagoCobro[];
  recordatorios: RecordatorioCobro[];
  /** URL temporal para mostrar el QR de cobro (si el dueño lo subió) */
  qrUrl: string | null;
}

export type NuevoCliente = Pick<Cliente, "nombre" | "whatsapp" | "correo" | "tipo_documento" | "documento" | "notas">;
export type NuevoCobro = Pick<Cobro, "cliente_id" | "concepto" | "moneda" | "monto" | "vence_en">;
