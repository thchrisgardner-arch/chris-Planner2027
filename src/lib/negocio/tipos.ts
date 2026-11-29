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

export type TipoNegocio = "agencia" | "estudio" | "consultoria" | "tecnico" | "creador" | "tienda" | "comidas" | "catalogo" | "artesanias" | "otro";

export const TIPO_NEGOCIO: { id: TipoNegocio; nombre: string }[] = [
  { id: "agencia", nombre: "Agencia" },
  { id: "estudio", nombre: "Estudio" },
  { id: "consultoria", nombre: "Consultoría" },
  { id: "tecnico", nombre: "Servicio técnico" },
  { id: "creador", nombre: "Creador de contenido" },
  { id: "tienda", nombre: "Tienda o miscelánea" },
  { id: "comidas", nombre: "Comidas" },
  { id: "catalogo", nombre: "Ventas por catálogo" },
  { id: "artesanias", nombre: "Artesanías y accesorios" },
  { id: "otro", nombre: "Otro" },
];

/* ───────── C1 · ¿Qué vendes? y módulos ───────── */

export type TipoVenta = "productos" | "servicios" | "ambos";

/** Módulos que se pueden encender o apagar (lo demás está siempre encendido) */
export type Modulo = "herramientas" | "fiado" | "caja_dia" | "inventario" | "servicios" | "temporada";
export type ModulosActivos = Record<Modulo, boolean>;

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
  tipo_venta: TipoVenta;
  modulos_activos: ModulosActivos;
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
  /** Miembro de mostrador que puede registrar ventas (lo activan dueño o admin) */
  puede_vender: boolean;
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
  tipo_venta: TipoVenta;
  modulos_activos: ModulosActivos;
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
  /** Caja, bolsillo de impuestos y fechas tributarias (mismos roles que la cartera) */
  finanzas: Finanzas | null;
  /** Fiados y abonos (C3): solo para quienes ven dinero */
  fiado: DatosFiado | null;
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
  /** Lo máximo que se le fía (centavos COP). null: sin tope. Solo lo ven y ponen dueño y admin. */
  tope_fiado?: number | null;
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

/* ───────── N3 · Caja, impuestos y sueldo del dueño ───────── */

export type Recurrencia = "mensual" | "quincenal" | "semanal" | "anual";

export const RECURRENCIA_NOMBRE: Record<Recurrencia, string> = {
  mensual: "Cada mes",
  quincenal: "Cada 15 días",
  semanal: "Cada semana",
  anual: "Cada año",
};

/** Movimiento del negocio. Con es_fijo, es una PLANTILLA que se repite desde `fecha` según `recurrencia`. */
export interface Movimiento {
  id: string;
  negocio_id: string;
  tipo: "ingreso" | "gasto";
  categoria: string;
  descripcion: string | null;
  moneda: string;
  monto: number;
  monto_cop: number | null;
  fecha: string;
  cobro_id: string | null;
  es_fijo: boolean;
  recurrencia: Recurrencia | null;
  created_at: string;
}

export interface Caja {
  saldo_base: number;
  fecha_base: string;
  updated_at: string;
}

export type Regimen = "simple" | "ordinario" | "no_responsable" | "otro";

export const REGIMEN_NOMBRE: Record<Regimen, string> = {
  simple: "Régimen Simple (RST)",
  ordinario: "Régimen ordinario",
  no_responsable: "Persona natural no responsable de IVA",
  otro: "Otro",
};

export interface ConfigImpuestos {
  porcentaje_apartar: number;
  regimen: Regimen | null;
}

export interface ApartadoBolsillo {
  id: string;
  movimiento_id: string;
  porcentaje: number;
  monto_apartado: number;
  fecha: string;
}

export interface FechaTributaria {
  id: string;
  anio: number;
  nombre: string;
  fecha: string;
  descripcion: string | null;
  origen: "plantilla" | "manual";
  recordar_dias_antes: number;
}

/** Caja e impuestos: solo para quienes ven dinero (dueño, administradores, contador) */
export interface Finanzas {
  movimientos: Movimiento[];
  caja: Caja | null;
  config: ConfigImpuestos;
  bolsillo: ApartadoBolsillo[];
  fechas: FechaTributaria[];
}

export type NuevoMovimiento = Pick<Movimiento, "tipo" | "categoria" | "descripcion" | "moneda" | "monto" | "fecha" | "es_fijo" | "recurrencia">;
export type NuevaFecha = Pick<FechaTributaria, "anio" | "nombre" | "fecha" | "descripcion" | "origen" | "recordar_dias_antes">;

/* ───────── C1 · Parámetros legales (esquema referencia, global) ───────── */

export type UnidadParametro = "cop" | "pct" | "uvt" | "smlmv" | "horas" | "dias" | "factor" | "hora";

/** Valor legal con vigencia por fechas y su fuente. Los «cop» van en pesos (no centavos). */
export interface ParametroLegal {
  id: string;
  clave: string;
  vigente_desde: string;
  vigente_hasta: string | null;
  valor: number;
  unidad: UnidadParametro;
  descripcion: string;
  fuente_nombre: string;
  fuente_url: string | null;
  fuente_fecha: string | null;
  verificado_en: string | null;
  notas: string | null;
}

export type NuevoParametro = Omit<ParametroLegal, "id">;

/* ───────── C2 · Caja de herramientas ───────── */

export type Calculadora = "precio" | "margen" | "equilibrio" | "medio_pago" | "independiente" | "costo_empleado" | "recargos" | "liquidacion" | "facturacion" | "credito";

export interface CalculoGuardado {
  id: string;
  negocio_id: string;
  calculadora: Calculadora;
  nombre: string;
  entradas: Record<string, unknown>;
  resultado: Record<string, unknown>;
  created_at: string;
}

export type NuevoCalculo = Pick<CalculoGuardado, "calculadora" | "nombre" | "entradas" | "resultado">;

export type MedioPago = "efectivo" | "nequi" | "breb" | "tarjeta" | "qr" | "link_pago" | "otro";

/** Tarifa de un medio de pago: la de referencia o la que el negocio corrigió (propia). Montos en PESOS. */
export interface TarifaNegocio {
  clave: string;
  medio: MedioPago;
  nombre: string;
  pct: number;
  fijo: number;
  iva_sobre_comision: boolean;
  retencion_pct: number;
  fecha_referencia: string;
  fuente: string;
  /** El negocio la corrigió (si no, es la de referencia) */
  propia: boolean;
}

/* ───────── C3 · Fiado y ventas a cuotas ───────── */

export type FrecuenciaFiado = "semanal" | "quincenal" | "mensual" | "libre";

/** Montos en centavos COP */
export interface Fiado {
  id: string;
  negocio_id: string;
  cliente_id: string;
  concepto: string;
  total: number;
  /** null = «cuando pueda» */
  num_cuotas: number | null;
  frecuencia: FrecuenciaFiado;
  /** Fecha de la primera cuota */
  fecha_inicio: string;
  estado: "abierto" | "pagado" | "anulado";
  anulado_en: string | null;
  motivo_anulacion: string | null;
  creado_por: string;
  created_at: string;
}

export interface AbonoFiado {
  id: string;
  negocio_id: string;
  fiado_id: string;
  monto: number;
  fecha: string;
  medio_pago: MedioPago;
  anulado_en: string | null;
  motivo_anulacion: string | null;
  creado_por: string;
  created_at: string;
}

export interface DatosFiado {
  fiados: Fiado[];
  abonos: AbonoFiado[];
}

export type NuevoFiado = Pick<Fiado, "cliente_id" | "concepto" | "total" | "num_cuotas" | "frecuencia" | "fecha_inicio">;
export type NuevoAbono = Pick<AbonoFiado, "fiado_id" | "monto" | "medio_pago"> & { fecha?: string };

/** Lo que ve el mostrador para elegir (sin montos) */
export interface OpcionCliente {
  id: string;
  nombre: string;
}

export interface OpcionFiado {
  id: string;
  cliente_id: string;
  cliente_nombre: string;
  concepto: string;
}

/** Lo que el Miembro vendedor puede ver: nombres para elegir y SUS registros de HOY */
export interface Mostrador {
  clientes: OpcionCliente[];
  fiadosAbiertos: OpcionFiado[];
  misFiadosHoy: Fiado[];
  misAbonosHoy: AbonoFiado[];
}
