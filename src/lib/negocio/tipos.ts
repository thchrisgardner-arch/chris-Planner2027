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
export type Modulo = "herramientas" | "fiado" | "caja_dia" | "inventario" | "servicios" | "temporada" | "varios_locales";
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
  /* ── Perfil (1010) ── */
  /** Ruta de la foto en Storage (<negocio>/equipo/<miembro>.jpg) */
  foto_path?: string | null;
  /** URL temporal para mostrar la foto (la arma el adaptador) */
  foto_url?: string | null;
  cargo?: string | null;
  /** De aquí sale el tiempo en el equipo (si no hay, se usa la fecha en que entró a la app) */
  fecha_ingreso?: string | null;
  /** Solo la reciben dueño, admin y la propia persona (perfiles_miembro, RLS) */
  fecha_nacimiento?: string | null;
}

export interface CambiosPerfil {
  cargo?: string | null;
  fecha_ingreso?: string | null;
  fecha_nacimiento?: string | null;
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
  /** Locales, cajas, turnos y ventas (D1): solo para quienes ven dinero */
  ventas: DatosVentas | null;
  /** Cómo te pagan y links de cobro (D2): solo para quienes ven dinero */
  cobrar: DatosCobrar | null;
  /** Productos, existencias, proveedores y deudas (C5): quienes ven dinero, con el módulo encendido */
  inventario?: DatosInventario | null;
  /** Cotizaciones, proyectos, tareas y horas (N4): dueño, admin y Miembro (sin plata), con el módulo encendido */
  proyectos?: DatosProyectos | null;
  /** Nómina y pagos hechos (Parte 2): quienes ven dinero */
  pagos?: DatosPagos | null;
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
  /** N4: el proyecto y la cotización de donde salió (si salió de una) */
  proyecto_id?: string | null;
  cotizacion_id?: string | null;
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
  /** Turno de caja en el que entró (si fue en efectivo en el mostrador) */
  turno_id?: string | null;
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
export type NuevoAbono = Pick<AbonoFiado, "fiado_id" | "monto" | "medio_pago"> & {
  fecha?: string;
  /** Turno de caja abierto, si el abono en efectivo entra a una caja (cuenta en su cuadre) */
  turno_id?: string | null;
};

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

/* ───────── D1 · Ventas, locales y cajas ───────── */

export type PlazoAcreditacion = "inmediato" | "7_dias" | "14_dias";

export interface Local {
  id: string;
  negocio_id: string;
  nombre: string;
  direccion: string | null;
  horario: string | null;
  activo: boolean;
  orden: number;
}

export interface CajaVenta {
  id: string;
  negocio_id: string;
  local_id: string;
  nombre: string;
  activa: boolean;
  orden: number;
}

/** Montos en centavos COP. El esperado y la diferencia los pone el servidor al cerrar. */
export interface TurnoCaja {
  id: string;
  negocio_id: string;
  caja_id: string;
  abierto_por: string;
  abierto_en: string;
  base_efectivo: number;
  cerrado_por: string | null;
  cerrado_en: string | null;
  contado_efectivo: number | null;
  esperado_efectivo: number | null;
  diferencia: number | null;
  nota: string | null;
}

export interface Venta {
  id: string;
  negocio_id: string;
  caja_id: string;
  turno_id: string | null;
  vendida_en: string;
  monto: number;
  medio_pago: MedioPago;
  tarifa_clave: string | null;
  plazo_acreditacion: PlazoAcreditacion;
  /** Comisión + IVA de la comisión + retenciones (la calcula el servidor) */
  comision: number;
  neto: number;
  cliente_id: string | null;
  nota: string | null;
  anulada_en: string | null;
  motivo_anulacion: string | null;
  creado_por: string;
  created_at: string;
}

export interface DatosVentas {
  locales: Local[];
  cajas: CajaVenta[];
  turnos: TurnoCaja[];
  /** Últimos 90 días */
  ventas: Venta[];
  /** D5: a qué local o caja va cada vendedor (sin asignaciones, vende en cualquiera) */
  asignaciones: Asignacion[];
  /** C5: productos de cada venta (si se vendió con productos) */
  items?: VentaItem[];
}

/** D5 · Con caja_id vacío, sirve cualquier caja del local */
export interface Asignacion {
  id: string;
  negocio_id: string;
  miembro_id: string;
  local_id: string;
  caja_id: string | null;
}

export type NuevaAsignacion = Pick<Asignacion, "local_id" | "caja_id">;

export interface NuevaVenta {
  caja_id: string;
  monto: number;
  medio_pago: MedioPago;
  tarifa_clave?: string | null;
  cliente_id?: string | null;
  nota?: string | null;
}

export type NuevoLocal = Pick<Local, "nombre" | "direccion" | "horario">;

/** Lo que ve el mostrador de cada caja: si está abierta, SIN el esperado */
export interface CajaParaVender {
  caja_id: string;
  caja_nombre: string;
  local_id: string;
  local_nombre: string;
  turno_id: string | null;
  abierto_en: string | null;
  abierto_por_mi: boolean | null;
  base_efectivo: number | null;
}

export interface MostradorVentas {
  cajas: CajaParaVender[];
  misVentasHoy: Venta[];
}

/* ───────── D2 · Cómo te pagan y Cobrar por link ───────── */

export type TipoMedioCobro = "breb" | "nequi" | "daviplata" | "mercadopago" | "wompi" | "bold" | "otro";

export interface MedioCobro {
  id: string;
  negocio_id: string;
  tipo: TipoMedioCobro;
  /** Llave, número o link (https) */
  valor: string;
  etiqueta: string | null;
  orden: number;
  activo: boolean;
}

export type NuevoMedioCobro = Pick<MedioCobro, "tipo" | "valor" | "etiqueta" | "activo">;

export type EstadoLink = "activo" | "pagado" | "anulado";

/** Montos en centavos COP */
export interface LinkCobro {
  id: string;
  negocio_id: string;
  token: string;
  concepto: string;
  monto: number;
  cliente_id: string | null;
  vence_en: string | null;
  estado: EstadoLink;
  pagado_en: string | null;
  medio_pago: MedioPago | null;
  anulado_en: string | null;
  creado_por: string;
  created_at: string;
}

export type NuevoLinkCobro = Pick<LinkCobro, "concepto" | "monto" | "cliente_id" | "vence_en">;

export interface DatosCobrar {
  medios: MedioCobro[];
  links: LinkCobro[];
}

/** Lo que ve quien abre el link (sin sesión) */
export interface VistaLinkCobro {
  negocio_nombre: string;
  concepto: string;
  monto: number;
  vence_en: string | null;
  estado: EstadoLink | "vencido";
  medios: { tipo: TipoMedioCobro; valor: string; etiqueta: string | null }[];
}

/* ───────── C5 · Inventario y proveedores ───────── */

export type UnidadProducto = "unidad" | "kg" | "libra" | "litro" | "metro" | "paquete" | "caja";

export interface Producto {
  id: string;
  negocio_id: string;
  nombre: string;
  /** Centavos COP por unidad */
  precio: number;
  unidad: UnidadProducto;
  /** Las pone el servidor (entradas, ventas, ajustes) */
  existencias: number;
  minimo: number | null;
  activo: boolean;
  /** Solo dueño, admin y contador (tabla aparte); null si no se ha puesto */
  costo: number | null;
}

export type NuevoProducto = Pick<Producto, "nombre" | "precio" | "unidad" | "minimo" | "activo" | "costo">;

/** Lo que ve quien vende: sin costo */
export type ProductoParaVender = Pick<Producto, "id" | "nombre" | "precio" | "unidad" | "existencias">;

export interface MovimientoInventario {
  id: string;
  negocio_id: string;
  producto_id: string;
  tipo: "entrada" | "venta" | "ajuste" | "anulacion";
  cantidad: number;
  venta_id: string | null;
  proveedor_id: string | null;
  nota: string | null;
  creado_por: string;
  created_at: string;
}

export type NuevoMovimientoInventario = Pick<MovimientoInventario, "producto_id" | "cantidad" | "proveedor_id" | "nota"> & { tipo: "entrada" | "ajuste" };

export interface Proveedor {
  id: string;
  negocio_id: string;
  nombre: string;
  /** E.164 (+57…) */
  whatsapp: string | null;
  notas: string | null;
  /** Referencias de pago (solo como dato: Poku Poku no paga) */
  llave_breb?: string | null;
  cuenta_banco?: string | null;
}

export type NuevoProveedor = Pick<Proveedor, "nombre" | "whatsapp" | "notas" | "llave_breb" | "cuenta_banco">;

export interface DeudaProveedor {
  id: string;
  negocio_id: string;
  proveedor_id: string;
  concepto: string;
  monto: number;
  vence_en: string | null;
  pagado_en: string | null;
  movimiento_id: string | null;
  created_at: string;
}

export type NuevaDeudaProveedor = Pick<DeudaProveedor, "proveedor_id" | "concepto" | "monto" | "vence_en">;

export interface VentaItem {
  id: string;
  venta_id: string;
  producto_id: string;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
}

/** Solo para quienes ven dinero y con el módulo de inventario encendido */
export interface DatosInventario {
  productos: Producto[];
  /** Los últimos 200 */
  movimientos: MovimientoInventario[];
  proveedores: Proveedor[];
  deudas: DeudaProveedor[];
}

export interface VentaConProductos {
  caja_id: string;
  items: { producto_id: string; cantidad: number }[];
  medio_pago: MedioPago;
  tarifa_clave?: string | null;
  cliente_id?: string | null;
  nota?: string | null;
}

/* ───────── N4 · De la cotización al cobro ───────── */

export type EstadoCotizacion = "borrador" | "enviada" | "aprobada" | "rechazada";

/** Subtotal, IVA y total los pone el servidor a partir de los ítems */
export interface Cotizacion {
  id: string;
  negocio_id: string;
  cliente_id: string | null;
  numero: number;
  estado: EstadoCotizacion;
  moneda: string;
  /** Si se le suma IVA al subtotal */
  incluye_iva: boolean;
  iva_pct: number;
  validez_hasta: string | null;
  condiciones: string | null;
  subtotal: number;
  iva: number;
  total: number;
  proyecto_id: string | null;
  created_at: string;
}

export interface CotizacionItem {
  id: string;
  cotizacion_id: string;
  descripcion: string;
  cantidad: number;
  valor_unitario: number;
  orden: number;
}

export type NuevaCotizacion = Pick<Cotizacion, "cliente_id" | "incluye_iva" | "iva_pct" | "validez_hasta" | "condiciones">;
export type NuevoItemCotizacion = Pick<CotizacionItem, "descripcion" | "cantidad" | "valor_unitario">;

export interface AprobarCotizacion {
  nombre: string;
  /** null: sin cobros · 100: un cobro por el total · 1–99: anticipo y saldo */
  anticipo_pct: number | null;
  vence_anticipo: string | null;
  vence_saldo: string | null;
}

export type EstadoProyecto = "activo" | "pausado" | "terminado";

/** Sin dinero: lo puede ver el Miembro que participa */
export interface Proyecto {
  id: string;
  negocio_id: string;
  cliente_id: string | null;
  nombre: string;
  estado: EstadoProyecto;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  cotizacion_id: string | null;
  created_at: string;
}

export type NuevoProyecto = Pick<Proyecto, "cliente_id" | "nombre" | "estado" | "fecha_inicio" | "fecha_fin">;

/** Solo dueño y admin */
export interface FinanzasProyecto {
  proyecto_id: string;
  presupuesto: number | null;
  moneda: string;
  tarifa_hora: number | null;
}

export type EstadoTarea = "pendiente" | "en_curso" | "hecha";

export interface Tarea {
  id: string;
  negocio_id: string;
  proyecto_id: string | null;
  titulo: string;
  responsable_id: string | null;
  vence_en: string | null;
  estado: EstadoTarea;
  orden: number;
}

export type NuevaTarea = Pick<Tarea, "proyecto_id" | "titulo" | "responsable_id" | "vence_en">;

export interface RegistroHoras {
  id: string;
  negocio_id: string;
  miembro_id: string;
  proyecto_id: string | null;
  inicio: string | null;
  fin: string | null;
  minutos: number;
  nota: string | null;
  origen: "cronometro" | "manual";
  created_at: string;
}

export type NuevoRegistroHoras = Pick<RegistroHoras, "miembro_id" | "proyecto_id" | "inicio" | "fin" | "minutos" | "nota" | "origen">;

/** Con el módulo «Cotizaciones y proyectos». Lo de plata (cotizaciones, finanzas, costos) solo llega a dueño y admin. */
export interface DatosProyectos {
  cotizaciones: Cotizacion[];
  items: CotizacionItem[];
  proyectos: Proyecto[];
  finanzas: FinanzasProyecto[];
  tareas: Tarea[];
  /** Los últimos 90 días (el Miembro: solo las suyas) */
  horas: RegistroHoras[];
  /** Costo por hora de cada persona (centavos COP) */
  costos: { miembro_id: string; costo_hora: number }[];
}

/* ───────── Pagos (Parte 2): planear la nómina y los pagos. Poku Poku no mueve dinero ───────── */

export interface Empleado {
  id: string;
  negocio_id: string;
  nombre: string;
  cargo: string | null;
  /** Centavos COP al mes */
  salario: number;
  auxilio: number;
  /** Lo que le llega en cada pago */
  pago_neto: number;
  /** Lo que le cuesta al negocio al mes */
  costo_mensual: number;
  frecuencia: "mensual" | "quincenal";
  dia_pago: number;
  arl_clase: 1 | 2 | 3 | 4 | 5;
  exonerado: boolean;
  /** Solo referencia (llave o cuenta): nunca se usa para pagar desde la app */
  referencia_pago: string | null;
  miembro_id: string | null;
  activo: boolean;
}

export type NuevoEmpleado = Omit<Empleado, "id" | "negocio_id">;

export interface PagoNomina {
  id: string;
  empleado_id: string;
  periodo: string;
  concepto: string;
  monto: number;
  pagado_en: string;
  movimiento_id: string | null;
}

/** Solo dueño, admin y contador (salarios privados) */
export interface DatosPagos {
  empleados: Empleado[];
  pagos: PagoNomina[];
}
