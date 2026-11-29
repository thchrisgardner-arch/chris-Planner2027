/**
 * Negocio en Supabase. Usa el MISMO proyecto que la sincronización de Personal, pero solo el
 * esquema `negocio` (decisión P5). La sesión de Negocio no enciende la sincronización de Personal.
 */
import { getSupabase } from "@/lib/supabase";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import { puede } from "./permisos";
import { normalizarModulos } from "./modulos";
import type { ApartadoBolsillo, Caja, Cartera, Cliente, Cobro, ConfigImpuestos, DatosNegocio, FechaTributaria, Finanzas, Movimiento, Invitacion, Miembro, Negocio, PagoCobro, ParametroLegal, CalculoGuardado, TarifaNegocio, AbonoFiado, DatosFiado, Fiado, OpcionCliente, OpcionFiado, CajaVenta, CajaParaVender, DatosVentas, Local, TurnoCaja, Venta, DatosCobrar, LinkCobro, MedioCobro, RecordatorioCobro, ResumenNegocio, Asignacion, DatosPagos, Empleado, PagoNomina, Cotizacion, CotizacionItem, DatosProyectos, FinanzasProyecto, Proyecto, RegistroHoras, Tarea, DatosInventario, DeudaProveedor, MovimientoInventario, Producto, ProductoParaVender, Proveedor, VentaItem, VistaInvitacion } from "./tipos";

const BUCKET = "negocio";
const rutaQr = (negocioId: string) => `${negocioId}/qr-cobro`;

/** Clientes, cobros, pagos y recordatorios (la RLS solo los entrega a quien ve dinero) */
async function cargarCartera(negocio: Negocio): Promise<Cartera> {
  const s = await db();
  const id = negocio.id;
  const [clientes, cobros, pagos, recordatorios] = await Promise.all([
    s.from("clientes").select("id, negocio_id, nombre, whatsapp, correo, tipo_documento, documento, notas, tope_fiado, created_at").eq("negocio_id", id).is("deleted_at", null).order("nombre"),
    s.from("cobros").select("id, negocio_id, cliente_id, proyecto_id, cotizacion_id, concepto, moneda, monto, vence_en, estado, created_at").eq("negocio_id", id).is("deleted_at", null).order("vence_en"),
    s.from("pagos_cobro").select("id, cobro_id, monto, moneda, fecha, created_at").eq("negocio_id", id).is("deleted_at", null).order("fecha"),
    s.from("recordatorios_cobro").select("id, cobro_id, tono, programado_para, mensaje, estado, enviado_en").eq("negocio_id", id).is("deleted_at", null),
  ]);
  let qrUrl: string | null = null;
  if (negocio.qr_cobro_path) {
    const { data } = await (await getSupabase()).storage.from(BUCKET).createSignedUrl(negocio.qr_cobro_path, 3600);
    qrUrl = data?.signedUrl ?? null;
  }
  // bigint llega como número (montos < 2^53)
  const num = <T extends { monto: number | string }>(filas: T[]) => filas.map((f) => ({ ...f, monto: Number(f.monto) }));
  return {
    clientes: exigir<Cliente[]>(clientes).map((c) => ({ ...c, tope_fiado: c.tope_fiado === null || c.tope_fiado === undefined ? null : Number(c.tope_fiado) })),
    cobros: num(exigir<Cobro[]>(cobros)),
    pagos: num(exigir<PagoCobro[]>(pagos)),
    recordatorios: exigir<RecordatorioCobro[]>(recordatorios),
    qrUrl,
  };
}

/** Movimientos, caja, bolsillo y fechas tributarias (la RLS esconde «Sueldo del dueño» si toca) */
async function cargarFinanzas(negocioId: string): Promise<Finanzas> {
  const s = await db();
  const [movs, caja, config, bolsillo, fechas] = await Promise.all([
    s.from("movimientos_negocio").select("id, negocio_id, tipo, categoria, descripcion, moneda, monto, monto_cop, fecha, cobro_id, es_fijo, recurrencia, created_at").eq("negocio_id", negocioId).is("deleted_at", null).order("fecha", { ascending: false }),
    s.from("caja").select("saldo_base, fecha_base, updated_at").eq("negocio_id", negocioId).maybeSingle(),
    s.from("config_impuestos").select("porcentaje_apartar, regimen").eq("negocio_id", negocioId).maybeSingle(),
    s.from("bolsillo_impuestos").select("id, movimiento_id, porcentaje, monto_apartado, fecha").eq("negocio_id", negocioId).is("deleted_at", null),
    s.from("fechas_tributarias").select("id, anio, nombre, fecha, descripcion, origen, recordar_dias_antes").eq("negocio_id", negocioId).is("deleted_at", null).order("fecha"),
  ]);
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const c = exigir<Caja | null>(caja);
  const cfg = exigir<ConfigImpuestos | null>(config);
  return {
    movimientos: exigir<Movimiento[]>(movs).map((m) => ({ ...m, monto: Number(m.monto), monto_cop: n(m.monto_cop) })),
    caja: c ? { ...c, saldo_base: Number(c.saldo_base) } : null,
    config: { porcentaje_apartar: Number(cfg?.porcentaje_apartar ?? 0), regimen: cfg?.regimen ?? null },
    bolsillo: exigir<ApartadoBolsillo[]>(bolsillo).map((b) => ({ ...b, monto_apartado: Number(b.monto_apartado), porcentaje: Number(b.porcentaje) })),
    fechas: exigir<FechaTributaria[]>(fechas),
  };
}

const COLS_FIADO = "id, negocio_id, cliente_id, concepto, total, num_cuotas, frecuencia, fecha_inicio, estado, anulado_en, motivo_anulacion, creado_por, created_at";
const COLS_ABONO = "id, negocio_id, fiado_id, monto, fecha, medio_pago, anulado_en, motivo_anulacion, creado_por, created_at";
const numFiado = (f: Fiado): Fiado => ({ ...f, total: Number(f.total) });
const numAbono = (a: AbonoFiado): AbonoFiado => ({ ...a, monto: Number(a.monto) });

/** Fiados y abonos (la RLS los entrega completos solo a quien ve dinero) */
async function cargarFiado(negocioId: string): Promise<DatosFiado> {
  const s = await db();
  const [fiados, abonos] = await Promise.all([
    s.from("fiados").select(COLS_FIADO).eq("negocio_id", negocioId).neq("estado", "anulado").order("created_at"),
    s.from("abonos_fiado").select(COLS_ABONO).eq("negocio_id", negocioId).order("fecha"),
  ]);
  return { fiados: exigir<Fiado[]>(fiados).map(numFiado), abonos: exigir<AbonoFiado[]>(abonos).map(numAbono) };
}

const COLS_VENTA = "id, negocio_id, caja_id, turno_id, vendida_en, monto, medio_pago, tarifa_clave, plazo_acreditacion, comision, neto, cliente_id, nota, anulada_en, motivo_anulacion, creado_por, created_at";
const numVenta = (v: Venta): Venta => ({ ...v, monto: Number(v.monto), comision: Number(v.comision), neto: Number(v.neto) });
const numOpc = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Locales, cajas, turnos (con el cuadre) y ventas de los últimos 90 días: solo quien ve dinero */
async function cargarVentas(negocioId: string): Promise<DatosVentas> {
  const s = await db();
  const desde = new Date(Date.now() - 90 * 864e5).toISOString();
  const [locales, cajas, turnos, ventas, asignaciones, items] = await Promise.all([
    s.from("locales").select("id, negocio_id, nombre, direccion, horario, activo, orden").eq("negocio_id", negocioId).is("deleted_at", null),
    s.from("cajas").select("id, negocio_id, local_id, nombre, activa, orden").eq("negocio_id", negocioId).is("deleted_at", null),
    s.from("turnos_caja").select("id, negocio_id, caja_id, abierto_por, abierto_en, base_efectivo, cerrado_por, cerrado_en, contado_efectivo, esperado_efectivo, diferencia, nota").eq("negocio_id", negocioId).gte("abierto_en", desde).order("abierto_en", { ascending: false }),
    s.from("ventas").select(COLS_VENTA).eq("negocio_id", negocioId).gte("vendida_en", desde).order("vendida_en", { ascending: false }),
    s.from("asignaciones").select("id, negocio_id, miembro_id, local_id, caja_id").eq("negocio_id", negocioId),
    s.from("venta_items").select("id, venta_id, producto_id, nombre, cantidad, precio_unitario").eq("negocio_id", negocioId).gte("created_at", desde),
  ]);
  return {
    locales: exigir<Local[]>(locales),
    cajas: exigir<CajaVenta[]>(cajas),
    turnos: exigir<TurnoCaja[]>(turnos).map((t) => ({ ...t, base_efectivo: Number(t.base_efectivo), contado_efectivo: numOpc(t.contado_efectivo), esperado_efectivo: numOpc(t.esperado_efectivo), diferencia: numOpc(t.diferencia) })),
    ventas: exigir<Venta[]>(ventas).map(numVenta),
    asignaciones: exigir<Asignacion[]>(asignaciones),
    items: exigir<VentaItem[]>(items).map((i) => ({ ...i, cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario) })),
  };
}

/** C5 · Productos (con su costo), movimientos, proveedores y deudas */
async function cargarInventario(negocioId: string): Promise<DatosInventario> {
  const s = await db();
  const [productos, costos, movimientos, proveedores, deudas] = await Promise.all([
    s.from("productos").select("id, negocio_id, nombre, precio, unidad, existencias, minimo, activo").eq("negocio_id", negocioId).is("deleted_at", null).order("nombre"),
    s.from("productos_costo").select("producto_id, costo").eq("negocio_id", negocioId),
    s.from("movimientos_inventario").select("id, negocio_id, producto_id, tipo, cantidad, venta_id, proveedor_id, nota, creado_por, created_at").eq("negocio_id", negocioId).order("created_at", { ascending: false }).limit(200),
    s.from("proveedores").select("id, negocio_id, nombre, whatsapp, notas, llave_breb, cuenta_banco").eq("negocio_id", negocioId).is("deleted_at", null).order("nombre"),
    s.from("deudas_proveedor").select("id, negocio_id, proveedor_id, concepto, monto, vence_en, pagado_en, movimiento_id, created_at").eq("negocio_id", negocioId).order("vence_en", { ascending: true, nullsFirst: false }),
  ]);
  const costoDe = new Map(exigir<{ producto_id: string; costo: number }[]>(costos).map((c) => [c.producto_id, Number(c.costo)]));
  return {
    productos: exigir<Omit<Producto, "costo">[]>(productos).map((p) => ({ ...p, precio: Number(p.precio), existencias: Number(p.existencias), minimo: numOpc(p.minimo), costo: costoDe.get(p.id) ?? null })),
    movimientos: exigir<MovimientoInventario[]>(movimientos).map((m) => ({ ...m, cantidad: Number(m.cantidad) })),
    proveedores: exigir<Proveedor[]>(proveedores),
    deudas: exigir<DeudaProveedor[]>(deudas).map((d) => ({ ...d, monto: Number(d.monto) })),
  };
}

/** N4 · Proyectos, tareas y horas para todos los que participan; cotizaciones, finanzas y costos solo para gestores (la RLS filtra igual) */
async function cargarProyectos(negocioId: string, gestor: boolean): Promise<DatosProyectos> {
  const s = await db();
  const desde = new Date(Date.now() - 90 * 864e5).toISOString();
  const [proyectos, tareas, horas] = await Promise.all([
    s.from("proyectos_negocio").select("id, negocio_id, cliente_id, nombre, estado, fecha_inicio, fecha_fin, cotizacion_id, created_at").eq("negocio_id", negocioId).is("deleted_at", null).order("created_at", { ascending: false }),
    s.from("tareas_negocio").select("id, negocio_id, proyecto_id, titulo, responsable_id, vence_en, estado, orden").eq("negocio_id", negocioId).is("deleted_at", null).order("orden"),
    s.from("registros_horas").select("id, negocio_id, miembro_id, proyecto_id, inicio, fin, minutos, nota, origen, created_at").eq("negocio_id", negocioId).is("deleted_at", null).gte("created_at", desde).order("created_at", { ascending: false }),
  ]);
  const base = { proyectos: exigir<Proyecto[]>(proyectos), tareas: exigir<Tarea[]>(tareas), horas: exigir<RegistroHoras[]>(horas) };
  if (!gestor) return { ...base, cotizaciones: [], items: [], finanzas: [], costos: [] };
  const [cotizaciones, items, finanzas, costos] = await Promise.all([
    s.from("cotizaciones").select("id, negocio_id, cliente_id, numero, estado, moneda, incluye_iva, iva_pct, validez_hasta, condiciones, subtotal, iva, total, proyecto_id, created_at").eq("negocio_id", negocioId).is("deleted_at", null).order("numero", { ascending: false }),
    s.from("cotizacion_items").select("id, cotizacion_id, descripcion, cantidad, valor_unitario, orden").eq("negocio_id", negocioId).is("deleted_at", null).order("orden"),
    s.from("proyectos_finanzas").select("proyecto_id, presupuesto, moneda, tarifa_hora").eq("negocio_id", negocioId),
    s.from("costos_miembro").select("miembro_id, costo_hora").eq("negocio_id", negocioId),
  ]);
  return {
    ...base,
    cotizaciones: exigir<Cotizacion[]>(cotizaciones).map((c) => ({ ...c, iva_pct: Number(c.iva_pct), subtotal: Number(c.subtotal), iva: Number(c.iva), total: Number(c.total) })),
    items: exigir<CotizacionItem[]>(items).map((i) => ({ ...i, cantidad: Number(i.cantidad), valor_unitario: Number(i.valor_unitario) })),
    finanzas: exigir<FinanzasProyecto[]>(finanzas).map((f) => ({ ...f, presupuesto: numOpc(f.presupuesto), tarifa_hora: numOpc(f.tarifa_hora) })),
    costos: exigir<{ miembro_id: string; costo_hora: number }[]>(costos).map((c) => ({ ...c, costo_hora: Number(c.costo_hora) })),
  };
}

/** Pagos · la nómina y lo ya pagado (últimos 13 meses) */
async function cargarPagos(negocioId: string): Promise<DatosPagos> {
  const s = await db();
  const desde = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
  const [empleados, pagos] = await Promise.all([
    s.from("empleados").select("id, negocio_id, nombre, cargo, salario, auxilio, pago_neto, costo_mensual, frecuencia, dia_pago, arl_clase, exonerado, referencia_pago, miembro_id, activo").eq("negocio_id", negocioId).is("deleted_at", null).order("nombre"),
    s.from("pagos_nomina").select("id, empleado_id, periodo, concepto, monto, pagado_en, movimiento_id").eq("negocio_id", negocioId).gte("pagado_en", desde),
  ]);
  return {
    empleados: exigir<Empleado[]>(empleados).map((e) => ({ ...e, salario: Number(e.salario), auxilio: Number(e.auxilio), pago_neto: Number(e.pago_neto), costo_mensual: Number(e.costo_mensual) })),
    pagos: exigir<PagoNomina[]>(pagos).map((p) => ({ ...p, monto: Number(p.monto) })),
  };
}

/** Cómo te pagan y links de cobro (los últimos 200) */
async function cargarCobrar(negocioId: string): Promise<DatosCobrar> {
  const s = await db();
  const [medios, links] = await Promise.all([
    s.from("medios_cobro").select("id, negocio_id, tipo, valor, etiqueta, orden, activo").eq("negocio_id", negocioId).is("deleted_at", null).order("orden"),
    s.from("links_cobro").select("id, negocio_id, token, concepto, monto, cliente_id, vence_en, estado, pagado_en, medio_pago, anulado_en, creado_por, created_at").eq("negocio_id", negocioId).order("created_at", { ascending: false }).limit(200),
  ]);
  return { medios: exigir<MedioCobro[]>(medios), links: exigir<LinkCobro[]>(links).map((l) => ({ ...l, monto: Number(l.monto) })) };
}

/**
 * Suma al equipo su perfil: la fecha de nacimiento (la RLS solo la entrega a dueño, admin y la propia
 * persona) y una URL temporal de la foto (las fotos las ve el equipo, no el contador).
 */
async function conPerfil(negocioId: string, miembros: Miembro[], verFotos: boolean): Promise<Miembro[]> {
  const perfiles = await (await db()).from("perfiles_miembro").select("miembro_id, fecha_nacimiento").eq("negocio_id", negocioId);
  const nacimiento = new Map(((perfiles.data ?? []) as { miembro_id: string; fecha_nacimiento: string | null }[]).map((p) => [p.miembro_id, p.fecha_nacimiento]));
  const conFoto = verFotos ? miembros.filter((m) => m.foto_path) : [];
  const urls = new Map<string, string>();
  if (conFoto.length) {
    const { data } = await (await getSupabase()).storage.from(BUCKET).createSignedUrls(conFoto.map((m) => m.foto_path!), 3600);
    for (const u of data ?? []) if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl);
  }
  return miembros.map((m) => ({ ...m, fecha_nacimiento: nacimiento.get(m.id) ?? null, foto_url: m.foto_path ? (urls.get(m.foto_path) ?? null) : null }));
}

const rutaFoto = (negocioId: string, miembroId: string) => `${negocioId}/equipo/${miembroId}.jpg`;

async function db() {
  return (await getSupabase()).schema("negocio");
}

/** Esquema global de referencia (parámetros legales): solo lectura salvo para admins de plataforma */
async function ref() {
  return (await getSupabase()).schema("referencia");
}

function exigir<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new ErrorNegocio(r.error.message);
  return r.data as T;
}

export const adaptadorNube: AdaptadorNegocio = {
  modo: "nube",

  async sesion() {
    const { data } = await (await getSupabase()).auth.getSession();
    const u = data.session?.user;
    return u ? { userId: u.id, email: u.email ?? null } : null;
  },

  async misNegocios() {
    const lista = exigir<ResumenNegocio[]>(await (await db()).rpc("mis_negocios")) ?? [];
    return lista.map((n) => ({ ...n, modulos_activos: normalizarModulos(n.modulos_activos, n.tipo_venta ?? "servicios") }));
  },

  async crearNegocio(nombre, tipo, tratamientoVersion, tipoVenta) {
    return exigir<string>(await (await db()).rpc("crear_negocio", { p_nombre: nombre, p_tipo: tipo, p_tratamiento_version: tratamientoVersion, p_tipo_venta: tipoVenta }));
  },

  async cargar(negocioId): Promise<DatosNegocio> {
    const s = await db();
    const sesion = await this.sesion();
    if (!sesion) throw new ErrorNegocio("AUTH_REQUIRED");
    const fila = exigir<Negocio>(await s.from("negocios").select("*").eq("id", negocioId).single());
    const negocio: Negocio = { ...fila, tipo_venta: fila.tipo_venta ?? "servicios", modulos_activos: normalizarModulos(fila.modulos_activos, fila.tipo_venta ?? "servicios") };
    const miembrosBase = exigir<Miembro[]>(await s.from("miembros").select("*").eq("negocio_id", negocioId).is("deleted_at", null).order("unido_en"));
    const yoBase = miembrosBase.find((m) => m.user_id === sesion.userId);
    if (!yoBase) throw new ErrorNegocio("No eres parte de este negocio.");
    const miembros = await conPerfil(negocioId, miembrosBase, yoBase.rol !== "contador");
    const yo = miembros.find((m) => m.id === yoBase.id)!;
    // La RLS solo entrega invitaciones a dueño y administradores; a los demás les llega una lista vacía
    const invitaciones = exigir<Invitacion[]>(
      await s.from("invitaciones").select("id, negocio_id, rol, correo, vence_en, contador_vence_en, aceptada_en, revocada_en, created_at").eq("negocio_id", negocioId).order("created_at", { ascending: false }),
    );
    const dinero = puede(yo.rol, "ver_dinero");
    const [cartera, finanzas, fiado, ventas, cobrar] = dinero
      ? await Promise.all([cargarCartera(negocio), cargarFinanzas(negocio.id), cargarFiado(negocio.id), cargarVentas(negocio.id), cargarCobrar(negocio.id)])
      : [null, null, null, null, null];
    const inventario = dinero && negocio.modulos_activos.inventario ? await cargarInventario(negocio.id) : null;
    const proyectos = negocio.modulos_activos.servicios && yo.rol !== "contador" ? await cargarProyectos(negocio.id, puede(yo.rol, "editar_dinero")) : null;
    const pagos = dinero ? await cargarPagos(negocio.id) : null;
    return { negocio, yo, miembros: miembros.filter((m) => m.activo), invitaciones, cartera, finanzas, fiado, ventas, cobrar, inventario, proyectos, pagos };
  },

  async actualizarNegocio(negocioId, cambio) {
    exigir(await (await db()).from("negocios").update(cambio).eq("id", negocioId));
  },

  async borrarNegocio(negocioId) {
    exigir(await (await db()).from("negocios").delete().eq("id", negocioId));
  },

  async crearInvitacion(negocioId, rol, opciones = {}) {
    return exigir<string>(
      await (await db()).rpc("crear_invitacion", {
        p_negocio: negocioId,
        p_rol: rol,
        p_correo: opciones.correo || null,
        p_contador_vence: opciones.contadorVence || null,
      }),
    );
  },

  async revocarInvitacion(invitacionId) {
    exigir(await (await db()).from("invitaciones").update({ revocada_en: new Date().toISOString() }).eq("id", invitacionId));
  },

  async verInvitacion(token) {
    const filas = exigir<VistaInvitacion[]>(await (await db()).rpc("ver_invitacion", { p_token: token }));
    return filas?.[0] ?? null;
  },

  async aceptarInvitacion(token, nombre) {
    return exigir<string>(await (await db()).rpc("aceptar_invitacion", { p_token: token, p_nombre: nombre ?? null }));
  },

  async cambiarRol(miembroId, rol) {
    exigir(await (await db()).from("miembros").update({ rol }).eq("id", miembroId));
  },

  async quitarMiembro(miembroId) {
    exigir(await (await db()).from("miembros").update({ activo: false }).eq("id", miembroId));
  },

  async cambiarMiNombre(miembroId, nombre) {
    exigir(await (await db()).from("miembros").update({ nombre_visible: nombre.trim() || null }).eq("id", miembroId));
  },

  async cambiarPuedeVender(miembroId, valor) {
    exigir(await (await db()).from("miembros").update({ puede_vender: valor }).eq("id", miembroId));
  },

  async cerrarSesion() {
    await (await getSupabase()).auth.signOut();
  },

  /* ── N2 ── */
  async crearCliente(negocioId, datos) {
    const r = exigir<{ id: string }>(await (await db()).from("clientes").insert({ ...datos, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async actualizarCliente(clienteId, datos) {
    exigir(await (await db()).from("clientes").update(datos).eq("id", clienteId));
  },

  async borrarCliente(clienteId) {
    // Borrado suave: sus cobros quedan (sin cliente) para no perder la historia del dinero
    exigir(await (await db()).from("clientes").update({ deleted_at: new Date().toISOString() }).eq("id", clienteId));
  },

  async crearCobro(negocioId, datos) {
    const r = exigir<{ id: string }>(await (await db()).from("cobros").insert({ ...datos, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async actualizarCobro(cobroId, datos) {
    exigir(await (await db()).from("cobros").update(datos).eq("id", cobroId));
  },

  async borrarCobro(cobroId) {
    exigir(await (await db()).from("cobros").update({ deleted_at: new Date().toISOString() }).eq("id", cobroId));
  },

  async registrarPago(cobroId, monto, fecha) {
    exigir(await (await db()).rpc("registrar_pago", { p_cobro: cobroId, p_monto: monto, ...(fecha ? { p_fecha: fecha } : {}) }));
  },

  async deshacerPago(pagoId) {
    exigir(await (await db()).rpc("deshacer_pago", { p_pago: pagoId }));
  },

  async marcarRecordatorio(negocioId, cobroId, tono, mensaje, estado, fecha) {
    exigir(
      await (await db()).from("recordatorios_cobro").insert({
        negocio_id: negocioId,
        cobro_id: cobroId,
        tono,
        mensaje,
        estado,
        programado_para: fecha,
        enviado_en: estado === "enviado" ? new Date().toISOString() : null,
      }),
    );
  },

  async subirQr(negocioId, archivo) {
    const ruta = rutaQr(negocioId);
    const { error } = await (await getSupabase()).storage.from(BUCKET).upload(ruta, archivo, { upsert: true, contentType: archivo.type || "image/png" });
    if (error) throw new ErrorNegocio(error.message);
    exigir(await (await db()).from("negocios").update({ qr_cobro_path: ruta }).eq("id", negocioId));
  },

  async quitarQr(negocioId) {
    await (await getSupabase()).storage.from(BUCKET).remove([rutaQr(negocioId)]);
    exigir(await (await db()).from("negocios").update({ qr_cobro_path: null }).eq("id", negocioId));
  },

  /* ── N3 ── */
  async guardarSaldo(negocioId, saldo, fecha) {
    exigir(await (await db()).from("caja").upsert({ negocio_id: negocioId, saldo_base: saldo, fecha_base: fecha }));
  },

  async crearMovimiento(negocioId, datos) {
    const r = exigir<{ id: string }>(await (await db()).from("movimientos_negocio").insert({ ...datos, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async actualizarMovimiento(movimientoId, datos) {
    exigir(await (await db()).from("movimientos_negocio").update(datos).eq("id", movimientoId));
  },

  async borrarMovimiento(movimientoId) {
    exigir(await (await db()).from("movimientos_negocio").delete().eq("id", movimientoId));
  },

  async guardarConfigImpuestos(negocioId, porcentaje, regimen) {
    exigir(await (await db()).from("config_impuestos").upsert({ negocio_id: negocioId, porcentaje_apartar: porcentaje, regimen }));
  },

  async crearFechas(negocioId, fechas) {
    if (!fechas.length) return;
    exigir(await (await db()).from("fechas_tributarias").insert(fechas.map((f) => ({ ...f, negocio_id: negocioId }))));
  },

  async actualizarFecha(fechaId, datos) {
    exigir(await (await db()).from("fechas_tributarias").update(datos).eq("id", fechaId));
  },

  async borrarFecha(fechaId) {
    exigir(await (await db()).from("fechas_tributarias").delete().eq("id", fechaId));
  },

  /* ── C1 ── */
  async parametrosLegales() {
    const filas = exigir<ParametroLegal[]>(await (await ref()).from("parametros_legales").select("id, clave, vigente_desde, vigente_hasta, valor, unidad, descripcion, fuente_nombre, fuente_url, fuente_fecha, verificado_en, notas").order("clave").order("vigente_desde"));
    return filas.map((f) => ({ ...f, valor: Number(f.valor) }));
  },

  async soyAdminPlataforma() {
    const r = await (await ref()).rpc("es_admin_plataforma");
    return !r.error && r.data === true;
  },

  async guardarParametro(id, datos) {
    const t = (await ref()).from("parametros_legales");
    exigir(id ? await t.update(datos).eq("id", id) : await t.insert(datos));
  },

  async borrarParametro(id) {
    exigir(await (await ref()).from("parametros_legales").delete().eq("id", id));
  },

  /* ── C2 ── */
  async tarifasMedioPago(negocioId) {
    const filasRef = exigir<Omit<TarifaNegocio, "propia">[]>(await (await ref()).from("tarifas_medio_pago_ref").select("clave, medio, nombre, pct, fijo, iva_sobre_comision, retencion_pct, fecha_referencia, fuente").order("nombre"));
    const base: TarifaNegocio[] = filasRef.map((t) => ({ ...t, pct: Number(t.pct), fijo: Number(t.fijo) / 100, retencion_pct: Number(t.retencion_pct), propia: false }));
    if (!negocioId) return base;
    // La RLS solo entrega las propias a quien ve dinero; a los demás les llega una lista vacía
    const r = await (await db()).from("tarifas_medio_pago").select("clave, medio, nombre, pct, fijo, iva_sobre_comision, retencion_pct, updated_at").eq("negocio_id", negocioId).is("deleted_at", null);
    const propias = (r.data ?? []) as { clave: string; medio: TarifaNegocio["medio"]; nombre: string; pct: number; fijo: number; iva_sobre_comision: boolean; retencion_pct: number; updated_at: string }[];
    const porClave = new Map(base.map((t) => [t.clave, t]));
    for (const p of propias) {
      porClave.set(p.clave, { clave: p.clave, medio: p.medio, nombre: p.nombre, pct: Number(p.pct), fijo: Number(p.fijo) / 100, iva_sobre_comision: p.iva_sobre_comision, retencion_pct: Number(p.retencion_pct), fecha_referencia: p.updated_at.slice(0, 10), fuente: "Corregida por tu negocio", propia: true });
    }
    return [...porClave.values()];
  },

  async guardarTarifa(negocioId, t) {
    exigir(await (await db()).from("tarifas_medio_pago").upsert({ negocio_id: negocioId, clave: t.clave, medio: t.medio, nombre: t.nombre, pct: t.pct, fijo: Math.round(t.fijo * 100), iva_sobre_comision: t.iva_sobre_comision, retencion_pct: t.retencion_pct, deleted_at: null }, { onConflict: "negocio_id,clave" }));
  },

  async quitarTarifa(negocioId, clave) {
    exigir(await (await db()).from("tarifas_medio_pago").delete().eq("negocio_id", negocioId).eq("clave", clave));
  },

  async calculosGuardados(negocioId) {
    return exigir<CalculoGuardado[]>(await (await db()).from("calculos_guardados").select("id, negocio_id, calculadora, nombre, entradas, resultado, created_at").eq("negocio_id", negocioId).is("deleted_at", null).order("created_at", { ascending: false }));
  },

  async guardarCalculo(negocioId, datos) {
    const r = exigir<{ id: string }>(await (await db()).from("calculos_guardados").insert({ ...datos, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async borrarCalculo(calculoId) {
    exigir(await (await db()).from("calculos_guardados").delete().eq("id", calculoId));
  },

  /* ── C3 ── */
  async crearFiado(negocioId, d) {
    const r = exigir<{ id: string }>(await (await db()).from("fiados").insert({ ...d, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async registrarAbono(negocioId, d) {
    const r = exigir<{ id: string }>(await (await db()).from("abonos_fiado").insert({ ...d, negocio_id: negocioId }).select("id").single());
    return r.id;
  },

  async anularFiado(fiadoId, motivo) {
    exigir(await (await db()).rpc("anular_fiado", { p_fiado: fiadoId, p_motivo: motivo }));
  },

  async anularAbono(abonoId, motivo) {
    exigir(await (await db()).rpc("anular_abono", { p_abono: abonoId, p_motivo: motivo }));
  },

  async crearClienteRapido(negocioId, nombre, whatsapp) {
    return exigir<string>(await (await db()).rpc("crear_cliente_rapido", { p_negocio: negocioId, p_nombre: nombre, p_whatsapp: whatsapp }));
  },

  async mostrador(negocioId) {
    const s = await db();
    const sesion = await this.sesion();
    const [clientes, abiertos, fiados, abonos] = await Promise.all([
      s.rpc("clientes_para_venta", { p_negocio: negocioId }),
      s.rpc("fiados_para_abono", { p_negocio: negocioId }),
      s.from("fiados").select(COLS_FIADO).eq("negocio_id", negocioId).eq("creado_por", sesion?.userId ?? "").order("created_at", { ascending: false }),
      s.from("abonos_fiado").select(COLS_ABONO).eq("negocio_id", negocioId).eq("creado_por", sesion?.userId ?? "").order("created_at", { ascending: false }),
    ]);
    // Para dueño y admin la RLS entrega todo lo suyo; el mostrador muestra solo lo de hoy
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
    const deHoy = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso)) === hoy;
    return {
      clientes: exigir<OpcionCliente[]>(clientes) ?? [],
      fiadosAbiertos: exigir<OpcionFiado[]>(abiertos) ?? [],
      misFiadosHoy: exigir<Fiado[]>(fiados).map(numFiado).filter((f) => deHoy(f.created_at)),
      misAbonosHoy: exigir<AbonoFiado[]>(abonos).map(numAbono).filter((a) => deHoy(a.created_at)),
    };
  },

  async cambiarTopeFiado(clienteId, tope) {
    exigir(await (await db()).from("clientes").update({ tope_fiado: tope }).eq("id", clienteId));
  },

  /* ── D1 ── */
  async crearLocal(negocioId, d) {
    return exigir<{ id: string }>(await (await db()).from("locales").insert({ ...d, negocio_id: negocioId }).select("id").single()).id;
  },

  async actualizarLocal(localId, d) {
    exigir(await (await db()).from("locales").update(d).eq("id", localId));
  },

  async crearCaja(negocioId, localId, nombre) {
    return exigir<{ id: string }>(await (await db()).from("cajas").insert({ negocio_id: negocioId, local_id: localId, nombre }).select("id").single()).id;
  },

  async actualizarCaja(cajaId, d) {
    exigir(await (await db()).from("cajas").update(d).eq("id", cajaId));
  },

  async abrirCaja(cajaId, base) {
    return exigir<string>(await (await db()).rpc("abrir_caja", { p_caja: cajaId, p_base: base }));
  },

  async cerrarCaja(turnoId, contado, nota) {
    const d = exigir<number | string | null>(await (await db()).rpc("cerrar_caja", { p_turno: turnoId, p_contado: contado, p_nota: nota ?? null }));
    return d === null ? null : Number(d);
  },

  async registrarVenta(negocioId, d) {
    return exigir<{ id: string }>(await (await db()).from("ventas").insert({ ...d, negocio_id: negocioId }).select("id").single()).id;
  },

  async anularVenta(ventaId, motivo) {
    exigir(await (await db()).rpc("anular_venta", { p_venta: ventaId, p_motivo: motivo }));
  },

  async mostradorVentas(negocioId) {
    const s = await db();
    const sesion = await this.sesion();
    const [cajas, ventas] = await Promise.all([
      s.rpc("cajas_para_vender", { p_negocio: negocioId }),
      s.from("ventas").select(COLS_VENTA).eq("negocio_id", negocioId).eq("creado_por", sesion?.userId ?? "").order("vendida_en", { ascending: false }).limit(200),
    ]);
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
    const deHoy = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso)) === hoy;
    return {
      cajas: (exigir<CajaParaVender[]>(cajas) ?? []).map((c) => ({ ...c, base_efectivo: numOpc(c.base_efectivo) })),
      misVentasHoy: exigir<Venta[]>(ventas).map(numVenta).filter((v) => deHoy(v.created_at)),
    };
  },

  /* ── D2 ── */
  async guardarMedioCobro(negocioId, medioId, d) {
    const t = (await db()).from("medios_cobro");
    if (medioId) exigir(await t.update(d).eq("id", medioId));
    else {
      const orden = exigir<{ orden: number }[]>(await (await db()).from("medios_cobro").select("orden").eq("negocio_id", negocioId).is("deleted_at", null)).reduce((m, x) => Math.max(m, x.orden + 1), 0);
      exigir(await t.insert({ ...d, negocio_id: negocioId, orden }));
    }
  },

  async borrarMedioCobro(medioId) {
    exigir(await (await db()).from("medios_cobro").delete().eq("id", medioId));
  },

  async crearLinkCobro(negocioId, d) {
    return exigir<string>(await (await db()).rpc("crear_link_cobro", { p_negocio: negocioId, p_concepto: d.concepto, p_monto: d.monto, p_cliente: d.cliente_id, p_vence: d.vence_en }));
  },

  async marcarLinkPagado(linkId, medio) {
    exigir(await (await db()).rpc("marcar_link_pagado", { p_link: linkId, p_medio: medio }));
  },

  async anularLinkCobro(linkId) {
    exigir(await (await db()).rpc("anular_link_cobro", { p_link: linkId }));
  },

  /* ── Perfil del equipo ── */
  async actualizarPerfil(negocioId, miembroId, c) {
    const s = await db();
    const enMiembro: Record<string, unknown> = {};
    if ("cargo" in c) enMiembro.cargo = c.cargo?.trim() || null;
    if ("fecha_ingreso" in c) enMiembro.fecha_ingreso = c.fecha_ingreso || null;
    if (Object.keys(enMiembro).length) exigir(await s.from("miembros").update(enMiembro).eq("id", miembroId));
    if ("fecha_nacimiento" in c) exigir(await s.from("perfiles_miembro").upsert({ miembro_id: miembroId, negocio_id: negocioId, fecha_nacimiento: c.fecha_nacimiento || null }, { onConflict: "miembro_id" }));
  },

  async subirFotoMiembro(negocioId, miembroId, foto) {
    const ruta = rutaFoto(negocioId, miembroId);
    const { error } = await (await getSupabase()).storage.from(BUCKET).upload(ruta, foto, { upsert: true, contentType: "image/jpeg" });
    if (error) throw new ErrorNegocio(error.message);
    exigir(await (await db()).from("miembros").update({ foto_path: ruta }).eq("id", miembroId));
  },

  async quitarFotoMiembro(negocioId, miembroId) {
    await (await getSupabase()).storage.from(BUCKET).remove([rutaFoto(negocioId, miembroId)]);
    exigir(await (await db()).from("miembros").update({ foto_path: null }).eq("id", miembroId));
  },

  /* ── D5 ── */
  async guardarAsignaciones(negocioId, miembroId, lista) {
    const s = await db();
    exigir(await s.from("asignaciones").delete().eq("negocio_id", negocioId).eq("miembro_id", miembroId));
    if (lista.length) exigir(await s.from("asignaciones").insert(lista.map((x) => ({ ...x, negocio_id: negocioId, miembro_id: miembroId }))));
  },

  /* ── C5 ── */
  async guardarProducto(negocioId, productoId, datos, existenciasIniciales) {
    const s = await db();
    const { costo, ...prod } = datos;
    let id = productoId;
    if (id) exigir(await s.from("productos").update(prod).eq("id", id));
    else id = exigir<{ id: string }>(await s.from("productos").insert({ ...prod, negocio_id: negocioId }).select("id").single()).id;
    if (costo === null) exigir(await s.from("productos_costo").delete().eq("producto_id", id));
    else exigir(await s.from("productos_costo").upsert({ producto_id: id, negocio_id: negocioId, costo }));
    if (!productoId && existenciasIniciales && existenciasIniciales > 0) {
      await adaptadorNube.registrarMovimientoInventario(negocioId, { producto_id: id, tipo: "entrada", cantidad: existenciasIniciales, proveedor_id: null, nota: "Existencias iniciales" });
    }
    return id;
  },

  async registrarMovimientoInventario(negocioId, d) {
    exigir(await (await db()).from("movimientos_inventario").insert({ ...d, negocio_id: negocioId }));
  },

  async productosParaVender(negocioId) {
    const r = exigir<ProductoParaVender[]>(await (await db()).from("productos").select("id, nombre, precio, unidad, existencias").eq("negocio_id", negocioId).eq("activo", true).is("deleted_at", null).order("nombre"));
    return r.map((p) => ({ ...p, precio: Number(p.precio), existencias: Number(p.existencias) }));
  },

  async venderConProductos(negocioId, d) {
    return exigir<string>(
      await (await db()).rpc("vender_con_productos", { p_negocio: negocioId, p_caja: d.caja_id, p_items: d.items, p_medio: d.medio_pago, p_tarifa: d.tarifa_clave ?? null, p_cliente: d.cliente_id ?? null, p_nota: d.nota ?? null }),
    );
  },

  async guardarProveedor(negocioId, proveedorId, datos) {
    const s = await db();
    if (proveedorId) {
      exigir(await s.from("proveedores").update(datos).eq("id", proveedorId));
      return proveedorId;
    }
    return exigir<{ id: string }>(await s.from("proveedores").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
  },

  async borrarProveedor(proveedorId) {
    exigir(await (await db()).from("proveedores").update({ deleted_at: new Date().toISOString() }).eq("id", proveedorId));
  },

  async guardarDeudaProveedor(negocioId, deudaId, datos) {
    const s = await db();
    if (deudaId) {
      exigir(await s.from("deudas_proveedor").update(datos).eq("id", deudaId));
      return deudaId;
    }
    return exigir<{ id: string }>(await s.from("deudas_proveedor").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
  },

  async borrarDeudaProveedor(deudaId) {
    exigir(await (await db()).from("deudas_proveedor").delete().eq("id", deudaId));
  },

  async pagarDeudaProveedor(deudaId, fecha) {
    exigir(await (await db()).rpc("pagar_deuda_proveedor", { p_deuda: deudaId, p_fecha: fecha ?? null }));
  },

  async deshacerPagoProveedor(deudaId) {
    exigir(await (await db()).rpc("deshacer_pago_proveedor", { p_deuda: deudaId }));
  },

  /* ── N4 ── */
  async guardarCotizacion(negocioId, cotizacionId, datos, items) {
    const s = await db();
    let id = cotizacionId;
    if (id) exigir(await s.from("cotizaciones").update(datos).eq("id", id));
    else id = exigir<{ id: string }>(await s.from("cotizaciones").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
    exigir(await s.from("cotizacion_items").delete().eq("cotizacion_id", id));
    if (items.length) exigir(await s.from("cotizacion_items").insert(items.map((it, orden) => ({ ...it, orden, cotizacion_id: id, negocio_id: negocioId }))));
    return id;
  },

  async cambiarEstadoCotizacion(cotizacionId, estado) {
    exigir(await (await db()).from("cotizaciones").update({ estado }).eq("id", cotizacionId));
  },

  async aprobarCotizacion(cotizacionId, d) {
    return exigir<string>(
      await (await db()).rpc("aprobar_cotizacion", { p_cot: cotizacionId, p_nombre: d.nombre, p_anticipo_pct: d.anticipo_pct, p_vence_anticipo: d.vence_anticipo, p_vence_saldo: d.vence_saldo }),
    );
  },

  async borrarCotizacion(cotizacionId) {
    exigir(await (await db()).from("cotizaciones").update({ deleted_at: new Date().toISOString() }).eq("id", cotizacionId));
  },

  async guardarProyecto(negocioId, proyectoId, datos, finanzas) {
    const s = await db();
    let id = proyectoId;
    if (id) exigir(await s.from("proyectos_negocio").update(datos).eq("id", id));
    else id = exigir<{ id: string }>(await s.from("proyectos_negocio").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
    if (finanzas) exigir(await s.from("proyectos_finanzas").upsert({ proyecto_id: id, negocio_id: negocioId, ...finanzas }));
    return id;
  },

  async guardarTarea(negocioId, tareaId, datos) {
    const s = await db();
    if (tareaId) {
      exigir(await s.from("tareas_negocio").update(datos).eq("id", tareaId));
      return tareaId;
    }
    return exigir<{ id: string }>(await s.from("tareas_negocio").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
  },

  async cambiarEstadoTarea(tareaId, estado) {
    exigir(await (await db()).from("tareas_negocio").update({ estado }).eq("id", tareaId));
  },

  async borrarTarea(tareaId) {
    exigir(await (await db()).from("tareas_negocio").delete().eq("id", tareaId));
  },

  async registrarHoras(negocioId, d) {
    return exigir<{ id: string }>(await (await db()).from("registros_horas").insert({ ...d, negocio_id: negocioId }).select("id").single()).id;
  },

  async borrarHoras(registroId) {
    exigir(await (await db()).from("registros_horas").delete().eq("id", registroId));
  },

  /* ── Pagos ── */
  async guardarEmpleado(negocioId, empleadoId, datos) {
    const s = await db();
    if (empleadoId) {
      exigir(await s.from("empleados").update(datos).eq("id", empleadoId));
      return empleadoId;
    }
    return exigir<{ id: string }>(await s.from("empleados").insert({ ...datos, negocio_id: negocioId }).select("id").single()).id;
  },

  async quitarEmpleado(empleadoId) {
    exigir(await (await db()).from("empleados").update({ activo: false, deleted_at: new Date().toISOString() }).eq("id", empleadoId));
  },

  async marcarPagoNomina(empleadoId, periodo, concepto, monto, fecha) {
    return exigir<string>(await (await db()).rpc("marcar_pago_nomina", { p_empleado: empleadoId, p_periodo: periodo, p_concepto: concepto, p_monto: monto, p_fecha: fecha ?? null }));
  },

  async deshacerPagoNomina(pagoId) {
    exigir(await (await db()).rpc("deshacer_pago_nomina", { p_pago: pagoId }));
  },

  async guardarCostoMiembro(negocioId, miembroId, costoHora) {
    const s = await db();
    if (costoHora === null) exigir(await s.from("costos_miembro").delete().eq("miembro_id", miembroId));
    else exigir(await s.from("costos_miembro").upsert({ miembro_id: miembroId, negocio_id: negocioId, costo_hora: costoHora }));
  },
};
