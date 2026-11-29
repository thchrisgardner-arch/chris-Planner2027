/**
 * Contrato de datos del espacio Negocio. Dos implementaciones:
 *  - nube  (adaptadorNube.ts): Supabase, esquema `negocio`, con sesión obligatoria
 *  - demo  (demo.ts): «Estudio Ejemplo» en memoria (?demo=1&espacio=negocio). No toca nada real.
 * Nunca lee ni escribe los almacenes de Personal (lifeos:*).
 */
import type {
  Cobro,
  NuevaFecha,
  NuevoMovimiento,
  Regimen,
  DatosNegocio,
  NuevoCliente,
  NuevoCobro,
  TonoRecordatorio,
  Negocio,
  NuevoParametro,
  CalculoGuardado,
  NuevoCalculo,
  TarifaNegocio,
  MedioPago,
  Local,
  MostradorVentas,
  NuevoLinkCobro,
  CambiosPerfil,
  NuevaAsignacion,
  NuevoProducto,
  NuevoMovimientoInventario,
  NuevoProveedor,
  NuevaDeudaProveedor,
  ProductoParaVender,
  VentaConProductos,
  AprobarCotizacion,
  EstadoCotizacion,
  EstadoTarea,
  FinanzasProyecto,
  NuevaCotizacion,
  NuevoItemCotizacion,
  NuevoProyecto,
  NuevaTarea,
  NuevoRegistroHoras,
  NuevoEmpleado,
  NuevoMedioCobro,
  NuevaVenta,
  NuevoLocal,
  Mostrador,
  NuevoAbono,
  NuevoFiado,
  OpcionesInvitacion,
  ParametroLegal,
  ResumenNegocio,
  Rol,
  RolInvitable,
  Sesion,
  TipoNegocio,
  TipoVenta,
  VistaInvitacion,
} from "./tipos";

export type ModoNegocio = "nube" | "demo";

export interface AdaptadorNegocio {
  modo: ModoNegocio;
  sesion(): Promise<Sesion | null>;
  misNegocios(): Promise<ResumenNegocio[]>;
  crearNegocio(nombre: string, tipo: TipoNegocio, tratamientoVersion: string, tipoVenta: TipoVenta): Promise<string>;
  cargar(negocioId: string): Promise<DatosNegocio>;
  actualizarNegocio(negocioId: string, cambio: Partial<Pick<Negocio, "nombre" | "tipo" | "llave_breb" | "ocultar_sueldo_admins" | "tipo_venta" | "modulos_activos">>): Promise<void>;
  borrarNegocio(negocioId: string): Promise<void>;
  /** Devuelve el token (solo esta vez: en la base queda su hash) */
  crearInvitacion(negocioId: string, rol: RolInvitable, opciones?: OpcionesInvitacion): Promise<string>;
  revocarInvitacion(invitacionId: string): Promise<void>;
  verInvitacion(token: string): Promise<VistaInvitacion | null>;
  aceptarInvitacion(token: string, nombre?: string): Promise<string>;
  cambiarRol(miembroId: string, rol: RolInvitable): Promise<void>;
  quitarMiembro(miembroId: string): Promise<void>;
  cambiarMiNombre(miembroId: string, nombre: string): Promise<void>;
  /** «Puede registrar ventas» (solo dueño o admin; la base lo protege) */
  cambiarPuedeVender(miembroId: string, valor: boolean): Promise<void>;
  cerrarSesion(): Promise<void>;

  /* ── N2 · Clientes y cobros (RLS: escriben dueño y administradores) ── */
  crearCliente(negocioId: string, datos: NuevoCliente): Promise<string>;
  actualizarCliente(clienteId: string, datos: Partial<NuevoCliente>): Promise<void>;
  borrarCliente(clienteId: string): Promise<void>;
  crearCobro(negocioId: string, datos: NuevoCobro): Promise<string>;
  actualizarCobro(cobroId: string, datos: Partial<NuevoCobro> & { estado?: Extract<Cobro["estado"], "anulado" | "pendiente"> }): Promise<void>;
  borrarCobro(cobroId: string): Promise<void>;
  /** Pago total o abono: crea el pago y su ingreso; el estado lo recalcula el servidor */
  registrarPago(cobroId: string, monto: number, fecha?: string): Promise<void>;
  deshacerPago(pagoId: string): Promise<void>;
  /** La persona abrió WhatsApp con el recordatorio (enviado) o lo descartó */
  marcarRecordatorio(negocioId: string, cobroId: string, tono: TonoRecordatorio, mensaje: string, estado: "enviado" | "descartado", fecha: string): Promise<void>;
  subirQr(negocioId: string, archivo: Blob): Promise<void>;
  quitarQr(negocioId: string): Promise<void>;

  /* ── N3 · Caja, movimientos e impuestos (RLS: escriben dueño y administradores) ── */
  guardarSaldo(negocioId: string, saldo: number, fecha: string): Promise<void>;
  crearMovimiento(negocioId: string, datos: NuevoMovimiento): Promise<string>;
  actualizarMovimiento(movimientoId: string, datos: Partial<NuevoMovimiento>): Promise<void>;
  borrarMovimiento(movimientoId: string): Promise<void>;
  guardarConfigImpuestos(negocioId: string, porcentaje: number, regimen: Regimen | null): Promise<void>;
  crearFechas(negocioId: string, fechas: NuevaFecha[]): Promise<void>;
  actualizarFecha(fechaId: string, datos: Partial<NuevaFecha>): Promise<void>;
  borrarFecha(fechaId: string): Promise<void>;

  /* ── C1 · Parámetros legales (esquema referencia: lo lee cualquiera; lo escribe solo un admin de plataforma) ── */
  parametrosLegales(): Promise<ParametroLegal[]>;
  soyAdminPlataforma(): Promise<boolean>;
  guardarParametro(id: string | null, datos: NuevoParametro): Promise<void>;
  borrarParametro(id: string): Promise<void>;

  /* ── C2 · Caja de herramientas ── */
  /** Tarifas de referencia con las correcciones del negocio encima (sin negocio o sin permiso: solo referencia) */
  tarifasMedioPago(negocioId: string | null): Promise<TarifaNegocio[]>;
  /** Guarda la corrección del negocio sobre una tarifa (gestores) */
  guardarTarifa(negocioId: string, tarifa: Omit<TarifaNegocio, "propia" | "fecha_referencia" | "fuente">): Promise<void>;
  /** Vuelve a la tarifa de referencia */
  quitarTarifa(negocioId: string, clave: string): Promise<void>;
  calculosGuardados(negocioId: string): Promise<CalculoGuardado[]>;
  guardarCalculo(negocioId: string, datos: NuevoCalculo): Promise<string>;
  borrarCalculo(calculoId: string): Promise<void>;

  /* ── C3 · Fiado (RLS patrón G: crean gestores y el Miembro vendedor; nadie edita, gestores anulan) ── */
  crearFiado(negocioId: string, datos: NuevoFiado): Promise<string>;
  registrarAbono(negocioId: string, datos: NuevoAbono): Promise<string>;
  anularFiado(fiadoId: string, motivo: string): Promise<void>;
  anularAbono(abonoId: string, motivo: string): Promise<void>;
  /** Cliente rápido desde el mostrador (nombre y WhatsApp) */
  crearClienteRapido(negocioId: string, nombre: string, whatsapp: string | null): Promise<string>;
  /** Lo que ve el mostrador: nombres para elegir y lo suyo de hoy */
  mostrador(negocioId: string): Promise<Mostrador>;
  /** Tope de fiado del cliente, en centavos (null: sin tope). Solo dueño y admin. */
  cambiarTopeFiado(clienteId: string, tope: number | null): Promise<void>;

  /* ── D1 · Ventas, locales y cajas (ventas: patrón G; turnos solo por RPC) ── */
  crearLocal(negocioId: string, datos: NuevoLocal): Promise<string>;
  actualizarLocal(localId: string, datos: Partial<NuevoLocal & Pick<Local, "activo">>): Promise<void>;
  crearCaja(negocioId: string, localId: string, nombre: string): Promise<string>;
  actualizarCaja(cajaId: string, datos: { nombre?: string; activa?: boolean }): Promise<void>;
  /** Abre la caja con una base en efectivo; devuelve el turno */
  abrirCaja(cajaId: string, base: number): Promise<string>;
  /** Cierra el turno con lo contado. Devuelve la diferencia solo a dueño y admin (al vendedor, null). */
  cerrarCaja(turnoId: string, contado: number, nota?: string | null): Promise<number | null>;
  registrarVenta(negocioId: string, datos: NuevaVenta): Promise<string>;
  anularVenta(ventaId: string, motivo: string): Promise<void>;
  /** Para vender: cajas (abiertas o no, sin el esperado) y mis ventas de hoy */
  mostradorVentas(negocioId: string): Promise<MostradorVentas>;

  /* ── D2 · Cómo te pagan y Cobrar por link (escriben dueño y admin) ── */
  guardarMedioCobro(negocioId: string, medioId: string | null, datos: NuevoMedioCobro): Promise<void>;
  borrarMedioCobro(medioId: string): Promise<void>;
  /** Devuelve el token del link (la URL es /pagar/<token>) */
  crearLinkCobro(negocioId: string, datos: NuevoLinkCobro): Promise<string>;
  marcarLinkPagado(linkId: string, medio: MedioPago): Promise<void>;
  anularLinkCobro(linkId: string): Promise<void>;

  /* ── Perfil del equipo (1010): cargo e ingreso los ponen dueño o admin; foto y nacimiento, también la persona ── */
  actualizarPerfil(negocioId: string, miembroId: string, cambios: CambiosPerfil): Promise<void>;
  subirFotoMiembro(negocioId: string, miembroId: string, foto: Blob): Promise<void>;
  quitarFotoMiembro(negocioId: string, miembroId: string): Promise<void>;

  /* ── D5 · Colaboradores por local (1012): reemplaza las asignaciones de una persona. Lista vacía = todas las cajas ── */
  guardarAsignaciones(negocioId: string, miembroId: string, lista: NuevaAsignacion[]): Promise<void>;

  /* ── C5 · Inventario y proveedores (1013). Las existencias las pone el servidor ── */
  /** Crea o edita un producto (y su costo). Con existencias iniciales, registra una entrada. Devuelve el id */
  guardarProducto(negocioId: string, productoId: string | null, datos: NuevoProducto, existenciasIniciales?: number): Promise<string>;
  registrarMovimientoInventario(negocioId: string, datos: NuevoMovimientoInventario): Promise<void>;
  /** Productos activos para vender (sin costo): gestores y Miembro vendedor */
  productosParaVender(negocioId: string): Promise<ProductoParaVender[]>;
  /** Venta con productos: el precio y el total los pone el servidor; descuenta el inventario */
  venderConProductos(negocioId: string, datos: VentaConProductos): Promise<string>;
  guardarProveedor(negocioId: string, proveedorId: string | null, datos: NuevoProveedor): Promise<string>;
  borrarProveedor(proveedorId: string): Promise<void>;
  guardarDeudaProveedor(negocioId: string, deudaId: string | null, datos: NuevaDeudaProveedor): Promise<string>;
  borrarDeudaProveedor(deudaId: string): Promise<void>;
  /** Crea el gasto «Pago a proveedor» */
  pagarDeudaProveedor(deudaId: string, fecha?: string): Promise<void>;
  deshacerPagoProveedor(deudaId: string): Promise<void>;

  /* ── N4 · De la cotización al cobro (1014). Totales, número y aprobación los pone el servidor ── */
  /** Crea o reemplaza (en borrador) la cotización con sus ítems. Devuelve el id */
  guardarCotizacion(negocioId: string, cotizacionId: string | null, datos: NuevaCotizacion, items: NuevoItemCotizacion[]): Promise<string>;
  cambiarEstadoCotizacion(cotizacionId: string, estado: Exclude<EstadoCotizacion, "aprobada">): Promise<void>;
  /** Crea el proyecto con su presupuesto y, si se pide, los cobros. Devuelve el id del proyecto */
  aprobarCotizacion(cotizacionId: string, datos: AprobarCotizacion): Promise<string>;
  borrarCotizacion(cotizacionId: string): Promise<void>;
  guardarProyecto(negocioId: string, proyectoId: string | null, datos: NuevoProyecto, finanzas?: Pick<FinanzasProyecto, "presupuesto" | "tarifa_hora"> | null): Promise<string>;
  guardarTarea(negocioId: string, tareaId: string | null, datos: NuevaTarea): Promise<string>;
  cambiarEstadoTarea(tareaId: string, estado: EstadoTarea): Promise<void>;
  borrarTarea(tareaId: string): Promise<void>;
  registrarHoras(negocioId: string, datos: NuevoRegistroHoras): Promise<string>;
  borrarHoras(registroId: string): Promise<void>;
  /** Costo por hora de una persona (null: quitarlo). Solo dueño y admin */
  guardarCostoMiembro(negocioId: string, miembroId: string, costoHora: number | null): Promise<void>;

  /* ── Pagos (1016): planear, nunca mover dinero. Gestionan dueño y admin; el contador lee ── */
  guardarEmpleado(negocioId: string, empleadoId: string | null, datos: NuevoEmpleado): Promise<string>;
  /** Sale de la nómina (no se borra su historial de pagos) */
  quitarEmpleado(empleadoId: string): Promise<void>;
  /** Crea el gasto «Nómina» y deja el pago marcado para ese período */
  marcarPagoNomina(empleadoId: string, periodo: string, concepto: string, monto: number, fecha?: string): Promise<string>;
  deshacerPagoNomina(pagoId: string): Promise<void>;
}

/** Error de permisos o de reglas del negocio, con un mensaje listo para mostrar */
export class ErrorNegocio extends Error {}

/** Traduce los errores de Postgres/Supabase a frases cortas y sin culpa */
export function mensajeDeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
  if (/row-level security|permission denied|42501/i.test(msg)) return "No tienes permiso para hacer esto en este negocio.";
  if (/schema must be one of/i.test(msg)) return "Falta exponer los esquemas «negocio» y «referencia» en Supabase (ver README).";
  if (/cargo y la fecha de ingreso|editar su perfil/i.test(msg)) return msg.replace(/^.*?(Solo)/, "$1") + ".";
  if (/link de cobro|valor mayor a cero|vencimiento no puede|ya está pagado o anulado|link no existe/i.test(msg)) return msg;
  if (/caja está cerrada|ya está abierta|ya está cerrada|caja no existe|desactivada|ya está anulada|por qué la anulas|efectivo contaste|turno de caja no está abierto|base no puede/i.test(msg)) return msg;
  if (/pasa el tope|no se edita ni se borra|mayor a lo que falta|ya está pagado o anulado|Anula primero|por qué lo anulas|Sin permiso para registrar ventas/i.test(msg)) return msg;
  if (/se cruza con otra|Falta el valor vigente/i.test(msg)) return msg.replace(/^.*?(La vigencia|Falta el valor)/, "$1");
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Sin conexión. Inténtalo de nuevo en un momento.";
  return msg || "Algo salió mal. Inténtalo de nuevo.";
}

export const ROLES_INVITABLES: RolInvitable[] = ["admin", "miembro", "contador"];
export const esRolInvitable = (r: Rol): r is RolInvitable => r !== "dueno";
