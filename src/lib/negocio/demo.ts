/**
 * Modo demo del negocio (?demo=1&espacio=negocio): dos negocios en memoria, «Estudio Ejemplo»
 * (servicios) y «Tienda Doña Rosa» (miscelánea en Barranquilla, productos), con selector de negocio.
 * No toca Supabase, ni localStorage de Personal, ni pide login. Se reinicia al recargar.
 * «Ver como» permite recorrer la app con cada rol para probar los permisos.
 */
import { addDays, todayISO } from "@/utils/dates";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import { puede, puedeVender } from "./permisos";
import { CATEGORIA_SUELDO } from "./caja";
import { modulosPorTipo } from "./modulos";
import datosReferencia from "../../../supabase/datos/parametros-legales.json";
import { codificarLinkDemo } from "./cobrar";
import { cajaPermitida } from "./ventas";
import { numeroCotizacion, totalesCotizacion } from "./proyectos";
import { CLAVES_COSTO_EMPLEADO } from "@/lib/calculadoras/costoEmpleado";
import { parametrosEnFecha } from "@/lib/calculadoras/parametros";
import { calcularPagoEmpleado, fechasPagoEmpleado } from "./pagos";
import type { DatosPagos, Empleado, DatosProyectos, Cotizacion, DatosInventario, Producto, DatosCobrar, LinkCobro, MedioCobro, CajaVenta, DatosVentas, Local, TurnoCaja, Venta, AbonoFiado, DatosFiado, Fiado, CalculoGuardado, TarifaNegocio, Cartera, Cliente, Cobro, DatosNegocio, Finanzas, Movimiento, Invitacion, Miembro, Negocio, NuevoParametro, ParametroLegal, Rol, RolInvitable } from "./tipos";

const CLAVE_ROL = "poku:negocio-demo-rol";
export const DEMO_NEGOCIO_ID = "demo-estudio";
export const DEMO_TIENDA_ID = "demo-tienda";

export interface PersonaDemo {
  rol: Rol;
  userId: string;
  nombre: string;
  puede_vender?: boolean;
  cargo?: string;
  /** Días desde que entró */
  antiguedad?: number;
  nacimiento?: string;
}

/** Personas de cada negocio del demo: una por rol, para recorrer la app con «Ver como» */
export const DEMO_PERSONAS_POR_NEGOCIO: Record<string, PersonaDemo[]> = {
  [DEMO_NEGOCIO_ID]: [
    { rol: "dueno", userId: "demo-ana", nombre: "Ana", cargo: "Directora creativa", antiguedad: 1460, nacimiento: "1988-04-12" },
    { rol: "admin", userId: "demo-leo", nombre: "Leo", cargo: "Productor", antiguedad: 640, nacimiento: "1992-09-03" },
    { rol: "miembro", userId: "demo-sofi", nombre: "Sofi", cargo: "Diseñadora junior", antiguedad: 260, nacimiento: "2001-01-20" },
    { rol: "contador", userId: "demo-camilo", nombre: "Camilo", cargo: "Contador externo", antiguedad: 120 },
  ],
  [DEMO_TIENDA_ID]: [
    { rol: "dueno", userId: "demo-rosa", nombre: "Rosa", cargo: "Dueña", antiguedad: 4380, nacimiento: "1973-07-25" },
    { rol: "admin", userId: "demo-marta", nombre: "Marta", cargo: "Administradora", antiguedad: 1100, nacimiento: "1996-02-14" },
    { rol: "miembro", userId: "demo-yeison", nombre: "Yeison", puede_vender: true, cargo: "Vendedor de mostrador", antiguedad: 75, nacimiento: "2003-10-08" },
    { rol: "contador", userId: "demo-camilo", nombre: "Camilo", cargo: "Contador externo", antiguedad: 120 },
  ],
};

/** Personas del Estudio Ejemplo (compatibilidad) */
export const DEMO_PERSONAS = DEMO_PERSONAS_POR_NEGOCIO[DEMO_NEGOCIO_ID];

/** Negocio del demo que está abierto (lo fija cargar()) */
let actual: string | null = null;

export function negocioDemo(): string {
  return actual ?? DEMO_NEGOCIO_ID;
}

/** Personas del negocio abierto (para «Ver como») */
export function personasDemo(): PersonaDemo[] {
  return DEMO_PERSONAS_POR_NEGOCIO[negocioDemo()];
}

export function rolDemo(): Rol {
  if (typeof window === "undefined") return "dueno";
  const v = window.sessionStorage.getItem(CLAVE_ROL);
  return v === "admin" || v === "miembro" || v === "contador" ? v : "dueno";
}

export function cambiarRolDemo(rol: Rol) {
  window.sessionStorage.setItem(CLAVE_ROL, rol);
}

/** Cartera del demo: cinco clientes y un cobro en cada estado del semáforo */
function carteraEjemplo(hoy: string, negocioId = DEMO_NEGOCIO_ID): Cartera {
  const creado = `${addDays(hoy, -60)}T15:00:00.000Z`;
  const cliente = (id: string, nombre: string, whatsapp: string, extra: Partial<Cliente> = {}): Cliente => ({
    id,
    negocio_id: negocioId,
    nombre,
    whatsapp,
    correo: null,
    tipo_documento: null,
    documento: null,
    notas: null,
    created_at: creado,
    ...extra,
  });
  const cobro = (id: string, cliente_id: string, concepto: string, monto: number, dias: number, moneda = "COP"): Cobro => ({
    id,
    negocio_id: negocioId,
    cliente_id,
    concepto,
    moneda,
    monto,
    vence_en: addDays(hoy, dias),
    estado: "pendiente",
    created_at: creado,
  });
  return {
    clientes: [
      cliente("c1", "Café La Loma", "+573001112233", { correo: "hola@cafelaloma.co", tipo_documento: "nit", documento: "901234567-1" }),
      cliente("c2", "Ferretería Norte", "+573002223344"),
      cliente("c3", "Clínica Sonrisa", "+573003334455", { notas: "Pagan los viernes." }),
      cliente("c4", "Tienda Mora", "+573004445566"),
      cliente("c5", "Studio US", "+13055550123", { correo: "billing@studious.com" }),
    ],
    cobros: [
      { ...cobro("k1", "c1", "el plan mensual de redes", 85_000_000, 20) },
      cobro("k2", "c2", "el catálogo impreso", 120_000_000, 4),
      cobro("k3", "c3", "el rediseño de marca", 240_000_000, -12),
      { ...cobro("k4", "c4", "la tienda en línea", 310_000_000, -45), estado: "abonado" },
      cobro("k5", "c5", "la landing page", 90_000, 10, "USD"),
      { ...cobro("k6", "c1", "las fotos del menú", 45_000_000, -30), estado: "pagado" },
    ],
    pagos: [
      { id: "p1", cobro_id: "k4", monto: 100_000_000, moneda: "COP", fecha: addDays(hoy, -20), created_at: creado },
      { id: "p2", cobro_id: "k6", monto: 45_000_000, moneda: "COP", fecha: addDays(hoy, -28), created_at: creado },
    ],
    recordatorios: [
      // Ya se le escribió a Tienda Mora con el tono «recordatorio»: ahora toca el firme
      { id: "r1", cobro_id: "k4", tono: "recordatorio", programado_para: addDays(hoy, -42), mensaje: "", estado: "enviado", enviado_en: `${addDays(hoy, -42)}T15:00:00.000Z` },
    ],
    qrUrl: null,
  };
}

/** Caja del demo: arma una alerta real («te faltan … para la nómina si Tienda Mora no paga») */
function finanzasEjemplo(hoy: string): Finanzas {
  const mov = (id: string, p: Partial<Movimiento>): Movimiento => ({
    id,
    negocio_id: DEMO_NEGOCIO_ID,
    tipo: "gasto",
    categoria: "Otros gastos",
    descripcion: null,
    moneda: "COP",
    monto: 0,
    monto_cop: null,
    fecha: hoy,
    cobro_id: null,
    es_fijo: false,
    recurrencia: null,
    created_at: `${addDays(hoy, -30)}T15:00:00.000Z`,
    ...p,
  });
  const anio = Number(hoy.slice(0, 4));
  return {
    caja: { saldo_base: 420_000_000, fecha_base: addDays(hoy, -3), updated_at: `${addDays(hoy, -3)}T15:00:00.000Z` },
    config: { porcentaje_apartar: 15, regimen: "simple" },
    movimientos: [
      mov("f2", { categoria: "Arriendo", descripcion: "Arriendo de la oficina", monto: 120_000_000, fecha: addDays(hoy, 5), es_fijo: true, recurrencia: "mensual" }),
      mov("f3", { categoria: "Software", descripcion: "Software de diseño", monto: 25_000_000, fecha: addDays(hoy, 9), es_fijo: true, recurrencia: "mensual" }),
      mov("f4", { tipo: "ingreso", categoria: "Mensualidades", descripcion: "Mensualidades de clientes", monto: 750_000_000, fecha: addDays(hoy, 20), es_fijo: true, recurrencia: "mensual" }),
      mov("m1", { tipo: "ingreso", categoria: "Cobros", descripcion: "la tienda en línea", monto: 100_000_000, fecha: addDays(hoy, -20), cobro_id: "k4" }),
      mov("m2", { tipo: "ingreso", categoria: "Cobros", descripcion: "las fotos del menú", monto: 45_000_000, fecha: addDays(hoy, -28), cobro_id: "k6" }),
      mov("m3", { categoria: CATEGORIA_SUELDO, descripcion: "Sueldo de noviembre", monto: 200_000_000, fecha: addDays(hoy, -25) }),
    ],
    bolsillo: [
      { id: "b1", movimiento_id: "m1", porcentaje: 15, monto_apartado: 15_000_000, fecha: addDays(hoy, -20) },
      { id: "b2", movimiento_id: "m2", porcentaje: 15, monto_apartado: 6_750_000, fecha: addDays(hoy, -28) },
    ],
    fechas: [
      { id: "t1", anio, nombre: "Anticipo bimestral Régimen Simple (6.º bimestre)", fecha: addDays(hoy, 4), descripcion: "Revisa el día exacto con el calendario DIAN de tu NIT.", origen: "plantilla", recordar_dias_antes: 5 },
      { id: "t2", anio: anio + 1, nombre: "Declaración anual del Régimen Simple", fecha: addDays(hoy, 140), descripcion: null, origen: "plantilla", recordar_dias_antes: 10 },
    ],
  };
}

/** Tienda Doña Rosa: clientes de barrio y la caja de una miscelánea (el fiado y la caja del día llegan en C3 y C4) */
function carteraTienda(hoy: string): Cartera {
  const creado = `${addDays(hoy, -40)}T15:00:00.000Z`;
  const cliente = (id: string, nombre: string, whatsapp: string | null, notas: string | null = null): Cliente => ({
    id,
    negocio_id: DEMO_TIENDA_ID,
    nombre,
    whatsapp,
    correo: null,
    tipo_documento: null,
    documento: null,
    notas,
    created_at: creado,
  });
  return {
    clientes: [
      { ...cliente("tc1", "Don Carlos", "+573011234567", "Vecino de la esquina. Paga los sábados."), tope_fiado: 20_000_000 },
      cliente("tc2", "Señora Luz", "+573021234567"),
      cliente("tc3", "Colegio San Roque", "+573051234567", "Pedido de útiles para el regreso a clases."),
      cliente("tc4", "Doña Ana", "+573041234567", "Compra el mercado de la quincena."),
    ],
    cobros: [
      { id: "tk1", negocio_id: DEMO_TIENDA_ID, cliente_id: "tc3", concepto: "el pedido de útiles", moneda: "COP", monto: 68_000_000, vence_en: addDays(hoy, 6), estado: "pendiente", created_at: creado },
    ],
    pagos: [],
    recordatorios: [],
    qrUrl: null,
  };
}

/** Fiados de la tienda: Don Carlos atrasado, Señora Luz «cuando pueda» y Doña Ana al día */
function fiadoTienda(hoy: string): DatosFiado {
  const fiado = (id: string, p: Partial<Fiado>): Fiado => ({
    id,
    negocio_id: DEMO_TIENDA_ID,
    cliente_id: "tc1",
    concepto: "Mercado",
    total: 0,
    num_cuotas: null,
    frecuencia: "libre",
    fecha_inicio: hoy,
    estado: "abierto",
    anulado_en: null,
    motivo_anulacion: null,
    creado_por: "demo-rosa",
    created_at: `${addDays(hoy, -20)}T15:00:00.000Z`,
    ...p,
  });
  const abono = (id: string, fiado_id: string, monto: number, fecha: string, por = "demo-rosa"): AbonoFiado => ({
    id,
    negocio_id: DEMO_TIENDA_ID,
    fiado_id,
    monto,
    fecha,
    medio_pago: "efectivo",
    anulado_en: null,
    motivo_anulacion: null,
    creado_por: por,
    created_at: `${fecha}T16:00:00.000Z`,
  });
  return {
    fiados: [
      // 4 cuotas semanales de $45.000: van 2 pagas y la tercera venció hace 5 días
      fiado("fi1", { cliente_id: "tc1", concepto: "Mercado del mes", total: 18_000_000, num_cuotas: 4, frecuencia: "semanal", fecha_inicio: addDays(hoy, -19) }),
      fiado("fi2", { cliente_id: "tc2", concepto: "Útiles del colegio", total: 3_500_000, frecuencia: "libre", created_at: `${addDays(hoy, -10)}T15:00:00.000Z` }),
      fiado("fi3", { cliente_id: "tc4", concepto: "Mercado de la quincena", total: 6_000_000, num_cuotas: 3, frecuencia: "quincenal", fecha_inicio: addDays(hoy, 6), creado_por: "demo-yeison", created_at: `${addDays(hoy, -2)}T15:00:00.000Z` }),
    ],
    abonos: [abono("ab1", "fi1", 4_500_000, addDays(hoy, -19)), abono("ab2", "fi1", 4_500_000, addDays(hoy, -12)), abono("ab3", "fi2", 1_000_000, addDays(hoy, -3), "demo-yeison")],
  };
}

/** Hora de hoy (o de otro día) en Colombia, como instante ISO */
function aLas(fecha: string, hora: string): string {
  return new Date(`${fecha}T${hora}:00-05:00`).toISOString();
}

/**
 * Ventas de la tienda: «Local principal» (Caja 1 abierta hoy por Yeison, Caja 2) y «Puesto del Carnaval».
 * Ayer la Caja 1 cerró con $2.000 de menos.
 */
function ventasTienda(hoy: string): DatosVentas {
  const ayer = addDays(hoy, -1);
  const locales: Local[] = [
    { id: "lo1", negocio_id: DEMO_TIENDA_ID, nombre: "Local principal", direccion: "Cra. 43 #70-15, Barranquilla", horario: "Lunes a sábado, 7 a. m. a 9 p. m.", activo: true, orden: 0 },
    { id: "lo2", negocio_id: DEMO_TIENDA_ID, nombre: "Puesto del Carnaval", direccion: "Vía 40, palco 12", horario: "Solo en Carnaval", activo: true, orden: 1 },
  ];
  const cajas: CajaVenta[] = [
    { id: "ca1", negocio_id: DEMO_TIENDA_ID, local_id: "lo1", nombre: "Caja 1", activa: true, orden: 0 },
    { id: "ca2", negocio_id: DEMO_TIENDA_ID, local_id: "lo1", nombre: "Caja 2", activa: true, orden: 1 },
    { id: "ca3", negocio_id: DEMO_TIENDA_ID, local_id: "lo2", nombre: "Caja del puesto", activa: true, orden: 0 },
  ];
  const turnos: TurnoCaja[] = [
    { id: "tu1", negocio_id: DEMO_TIENDA_ID, caja_id: "ca1", abierto_por: "demo-yeison", abierto_en: aLas(hoy, "07:05"), base_efectivo: 5_000_000, cerrado_por: null, cerrado_en: null, contado_efectivo: null, esperado_efectivo: null, diferencia: null, nota: null },
    { id: "tu0", negocio_id: DEMO_TIENDA_ID, caja_id: "ca1", abierto_por: "demo-yeison", abierto_en: aLas(ayer, "07:00"), base_efectivo: 5_000_000, cerrado_por: "demo-yeison", cerrado_en: aLas(ayer, "21:10"), contado_efectivo: 39_800_000, esperado_efectivo: 40_000_000, diferencia: -200_000, nota: "Faltó el cambio de un billete" },
  ];
  const v = (id: string, p: Partial<Venta>): Venta => ({
    id,
    negocio_id: DEMO_TIENDA_ID,
    caja_id: "ca1",
    turno_id: "tu1",
    vendida_en: aLas(hoy, "08:00"),
    monto: 0,
    medio_pago: "efectivo",
    tarifa_clave: null,
    plazo_acreditacion: "inmediato",
    comision: 0,
    neto: 0,
    cliente_id: null,
    nota: null,
    anulada_en: null,
    motivo_anulacion: null,
    creado_por: "demo-yeison",
    created_at: aLas(hoy, "08:00"),
    ...p,
  });
  const ef = (id: string, monto: number, fecha: string, hora: string, p: Partial<Venta> = {}) => v(id, { monto, neto: monto, vendida_en: aLas(fecha, hora), created_at: aLas(fecha, hora), turno_id: fecha === hoy ? "tu1" : "tu0", ...p });
  return {
    locales,
    cajas,
    turnos,
    ventas: [
      ef("ve1", 1_250_000, hoy, "07:40"),
      ef("ve2", 3_800_000, hoy, "08:15"),
      ef("ve3", 6_000_000, hoy, "09:02", { medio_pago: "nequi" }),
      ef("ve4", 2_400_000, hoy, "10:30"),
      // Con datáfono: 2,69 % + $300 + IVA de la comisión + retención 1,5 %
      ef("ve5", 9_500_000, hoy, "11:45", { medio_pago: "tarjeta", tarifa_clave: "datafono_bold", comision: 482_305, neto: 9_017_695, creado_por: "demo-rosa" }),
      ef("ve6", 1_800_000, hoy, "12:20", { anulada_en: aLas(hoy, "12:30"), motivo_anulacion: "Se marcó dos veces" }),
      ef("ve7", 4_500_000, hoy, "13:10", { medio_pago: "breb" }),
      ef("va1", 12_000_000, ayer, "09:00"),
      ef("va2", 8_000_000, ayer, "12:00", { medio_pago: "nequi" }),
      ef("va3", 15_000_000, ayer, "18:30"),
      ef("va4", 8_000_000, ayer, "20:00"),
      // Semanas anteriores (para comparar hoy y los últimos 7 días)
      ef("vs1", 21_000_000, addDays(hoy, -7), "12:00", { turno_id: null }),
      ef("vs2", 9_500_000, addDays(hoy, -7), "17:30", { turno_id: null, medio_pago: "nequi" }),
      ef("vs3", 26_000_000, addDays(hoy, -3), "12:00", { turno_id: null }),
      ef("vs4", 30_000_000, addDays(hoy, -5), "12:00", { turno_id: null }),
      ef("vs5", 44_000_000, addDays(hoy, -9), "12:00", { turno_id: null }),
      ef("vs6", 38_000_000, addDays(hoy, -11), "12:00", { turno_id: null }),
      ef("vs7", 52_000_000, addDays(hoy, -13), "12:00", { turno_id: null }),
      // Más historia (para las gráficas: la semana completa, el rango por día y las franjas horarias)
      ...([
        [-2, 31_000_000, "17:40", "efectivo"], [-2, 9_000_000, "19:30", "nequi"],
        [-4, 18_500_000, "10:15", "efectivo"], [-4, 6_000_000, "16:00", "breb"],
        [-6, 14_000_000, "08:30", "efectivo"], [-6, 5_500_000, "13:00", "nequi"],
        [-8, 22_000_000, "11:00", "efectivo"], [-10, 27_000_000, "18:00", "efectivo"], [-12, 16_000_000, "09:30", "nequi"],
        [-14, 41_000_000, "12:30", "efectivo"], [-14, 12_000_000, "19:45", "tarjeta"], [-15, 19_000_000, "17:00", "efectivo"],
        [-16, 35_000_000, "18:20", "efectivo"], [-17, 24_000_000, "10:00", "nequi"], [-18, 28_000_000, "16:40", "efectivo"],
        [-19, 15_000_000, "09:10", "efectivo"], [-20, 13_000_000, "12:15", "breb"], [-21, 47_000_000, "13:30", "efectivo"],
        [-22, 21_000_000, "11:20", "efectivo"], [-23, 33_000_000, "18:50", "nequi"], [-24, 26_000_000, "17:15", "efectivo"],
        [-25, 17_000_000, "08:45", "efectivo"], [-26, 20_000_000, "15:30", "tarjeta"], [-27, 12_000_000, "10:40", "efectivo"],
      ] as const).map(([d, monto, hora, medio], i) => ef(`vh${i + 1}`, monto, addDays(hoy, d), hora, { turno_id: null, medio_pago: medio })),
    ],
    // Yeison vende en el Local principal (cualquiera de sus dos cajas); el puesto del Carnaval no le toca
    asignaciones: [{ id: "as1", negocio_id: DEMO_TIENDA_ID, miembro_id: `m-${DEMO_TIENDA_ID}-demo-yeison`, local_id: "lo1", caja_id: null }],
  };
}

/** Cómo te pagan y links de cobro del demo. Los tokens llevan sus datos (el link se abre en otra pestaña). */
function cobrarDemo(id: string, nombre: string, hoy: string): DatosCobrar {
  const tienda = id === DEMO_TIENDA_ID;
  const medios: MedioCobro[] = tienda
    ? [
        { id: `${id}-mc1`, negocio_id: id, tipo: "breb", valor: "3011234567", etiqueta: "Llave de Rosa", orden: 0, activo: true },
        { id: `${id}-mc2`, negocio_id: id, tipo: "nequi", valor: "3011234567", etiqueta: null, orden: 1, activo: true },
        { id: `${id}-mc3`, negocio_id: id, tipo: "mercadopago", valor: "https://link.mercadopago.com.co/tiendadonarosa", etiqueta: "Tarjeta o PSE", orden: 2, activo: true },
      ]
    : [{ id: `${id}-mc1`, negocio_id: id, tipo: "breb", valor: "@estudioejemplo", etiqueta: null, orden: 0, activo: true }];
  const vistaMedios = medios.filter((m) => m.activo).map((m) => ({ tipo: m.tipo, valor: m.valor, etiqueta: m.etiqueta }));
  const link = (lid: string, p: Partial<LinkCobro>): LinkCobro => {
    const base: LinkCobro = { id: lid, negocio_id: id, token: "", concepto: "", monto: 0, cliente_id: null, vence_en: null, estado: "activo", pagado_en: null, medio_pago: null, anulado_en: null, creado_por: tienda ? "demo-rosa" : "demo-ana", created_at: `${addDays(hoy, -3)}T15:00:00.000Z`, ...p };
    return { ...base, token: codificarLinkDemo({ negocio_nombre: nombre, concepto: base.concepto, monto: base.monto, vence_en: base.vence_en, estado: base.estado, medios: base.estado === "activo" ? vistaMedios : [] }) };
  };
  return {
    medios,
    links: tienda
      ? [
          link(`${id}-li1`, { concepto: "el pedido de útiles", monto: 68_000_000, cliente_id: "tc3", vence_en: addDays(hoy, 6) }),
          link(`${id}-li2`, { concepto: "las anchetas de Navidad", monto: 24_000_000, cliente_id: "tc4", estado: "pagado", pagado_en: `${addDays(hoy, -1)}T18:00:00.000Z`, medio_pago: "nequi", created_at: `${addDays(hoy, -5)}T15:00:00.000Z` }),
        ]
      : [link(`${id}-li1`, { concepto: "el anticipo del rediseño", monto: 120_000_000, cliente_id: "c3", vence_en: addDays(hoy, 10) })],
  };
}

function ventasEstudio(id: string): DatosVentas {
  return {
    locales: [{ id: `${id}-lo`, negocio_id: id, nombre: "Local principal", direccion: null, horario: null, activo: true, orden: 0 }],
    cajas: [{ id: `${id}-ca`, negocio_id: id, local_id: `${id}-lo`, nombre: "Caja 1", activa: true, orden: 0 }],
    turnos: [],
    ventas: [],
    asignaciones: [],
  };
}

function finanzasTienda(hoy: string): Finanzas {
  const mov = (id: string, p: Partial<Movimiento>): Movimiento => ({
    id,
    negocio_id: DEMO_TIENDA_ID,
    tipo: "gasto",
    categoria: "Otros gastos",
    descripcion: null,
    moneda: "COP",
    monto: 0,
    monto_cop: null,
    fecha: hoy,
    cobro_id: null,
    es_fijo: false,
    recurrencia: null,
    created_at: `${addDays(hoy, -20)}T15:00:00.000Z`,
    ...p,
  });
  return {
    caja: { saldo_base: 180_000_000, fecha_base: addDays(hoy, -1), updated_at: `${addDays(hoy, -1)}T15:00:00.000Z` },
    config: { porcentaje_apartar: 5, regimen: "simple" },
    movimientos: [
      mov("tf1", { categoria: "Arriendo", descripcion: "Arriendo del local", monto: 90_000_000, fecha: addDays(hoy, 3), es_fijo: true, recurrencia: "mensual" }),
      mov("tf2", { categoria: "Servicios públicos", descripcion: "Luz y agua", monto: 25_000_000, fecha: addDays(hoy, 12), es_fijo: true, recurrencia: "mensual" }),
      mov("tf4", { categoria: "Mercancía", descripcion: "Pedido al distribuidor", monto: 120_000_000, fecha: addDays(hoy, 5), es_fijo: true, recurrencia: "quincenal" }),
      mov("tf5", { tipo: "ingreso", categoria: "Ventas", descripcion: "Ventas de mostrador (promedio)", monto: 160_000_000, fecha: addDays(hoy, 7), es_fijo: true, recurrencia: "semanal" }),
    ],
    bolsillo: [],
    fechas: [],
  };
}

type EstadoDemo = ReturnType<typeof crearEstado>;

function crearEstado(id: string) {
  const hoy = todayISO();
  const ahora = new Date().toISOString();
  const tienda = id === DEMO_TIENDA_ID;
  const personas = DEMO_PERSONAS_POR_NEGOCIO[id];
  const negocio: Negocio = {
    id,
    nombre: tienda ? "Tienda Doña Rosa" : "Estudio Ejemplo",
    tipo: tienda ? "tienda" : "estudio",
    moneda_base: "COP",
    llave_breb: tienda ? "3011234567" : "@estudioejemplo",
    qr_cobro_path: null,
    dueno_id: personas[0].userId,
    ocultar_sueldo_admins: true,
    tipo_venta: tienda ? "productos" : "servicios",
    // La tienda vende en dos puntos (local y puesto del Carnaval): «Varios locales» encendido
    modulos_activos: tienda ? { ...modulosPorTipo("productos"), varios_locales: true } : modulosPorTipo("servicios"),
    tratamiento_aceptado_en: ahora,
    tratamiento_version: "demo",
    // El negocio existe antes de que entrara cualquier persona del equipo
    created_at: `${addDays(hoy, -(Math.max(...personas.map((p) => p.antiguedad ?? 0)) + 30))}T15:00:00.000Z`,
  };
  const miembros: Miembro[] = personas.map((p, i) => ({
    id: `m-${id}-${p.userId}`,
    negocio_id: id,
    user_id: p.userId,
    rol: p.rol,
    nombre_visible: p.nombre,
    activo: true,
    puede_vender: !!p.puede_vender,
    unido_en: `${addDays(hoy, -120 + i * 20)}T15:00:00.000Z`,
    cargo: p.cargo ?? null,
    fecha_ingreso: p.antiguedad ? addDays(hoy, -p.antiguedad) : null,
    fecha_nacimiento: p.nacimiento ?? null,
    foto_path: null,
    foto_url: null,
  }));
  const tarifas: TarifaNegocio[] = [];
  const calculos: CalculoGuardado[] = tienda
    ? [
        {
          id: "calc-1",
          negocio_id: id,
          calculadora: "precio",
          nombre: "Arroz Diana 500 g",
          entradas: { costo: 2_300, margenPct: 20, comisionPct: 0, ivaPct: 0 },
          resultado: { precioSinIva: 2_875, iva: 0, precioConIva: 2_875, ganancia: 575, comision: 0, precioSugerido: 2_900 },
          created_at: `${addDays(hoy, -6)}T15:00:00.000Z`,
        },
      ]
    : [];
  if (tienda) return { negocio, miembros, invitaciones: [] as Invitacion[], cartera: carteraTienda(hoy), finanzas: finanzasTienda(hoy), tarifas, calculos, fiado: fiadoTienda(hoy), ventas: ventasTienda(hoy), cobrar: cobrarDemo(id, "Tienda Doña Rosa", hoy), inventario: inventarioTienda(id, hoy), pagos: pagosDemo(id, hoy, true), proyectos: { cotizaciones: [], items: [], proyectos: [], finanzas: [], tareas: [], horas: [], costos: [] } as DatosProyectos, borrado: false };
  const invitaciones: Invitacion[] = [
    {
      id: "inv-1",
      negocio_id: id,
      rol: "miembro",
      correo: null,
      vence_en: `${addDays(hoy, 5)}T23:59:00.000Z`,
      contador_vence_en: null,
      aceptada_en: null,
      revocada_en: null,
      created_at: `${addDays(hoy, -2)}T14:00:00.000Z`,
    },
  ];
  return { negocio, miembros, invitaciones, cartera: carteraEjemplo(hoy, id), finanzas: finanzasEjemplo(hoy), tarifas, calculos, fiado: { fiados: [], abonos: [] } as DatosFiado, ventas: ventasEstudio(id), cobrar: cobrarDemo(id, "Estudio Ejemplo", hoy), inventario: { productos: [], movimientos: [], proveedores: [], deudas: [] } as DatosInventario, pagos: pagosDemo(id, hoy, false), proyectos: proyectosEstudio(id, hoy), borrado: false };
}

function estadosIniciales(): Record<string, EstadoDemo> {
  return { [DEMO_NEGOCIO_ID]: crearEstado(DEMO_NEGOCIO_ID), [DEMO_TIENDA_ID]: crearEstado(DEMO_TIENDA_ID) };
}

let estados = estadosIniciales();
let estado: EstadoDemo = estados[DEMO_NEGOCIO_ID];
let secuencia = 0;

/** Abre un negocio del demo. Al cambiar de negocio se vuelve a ver como su dueña. */
function usar(id: string) {
  const destino = estados[id] ? id : DEMO_NEGOCIO_ID;
  if (actual !== null && actual !== destino) cambiarRolDemo("dueno");
  actual = destino;
  estado = estados[destino];
}

function yo(): Miembro {
  const p = personasDemo().find((x) => x.rol === rolDemo())!;
  return estado.miembros.find((m) => m.user_id === p.userId)!;
}

/* Parámetros legales del demo: copia de supabase/datos/parametros-legales.json (la misma fuente de la migración 1005) */
export const FECHA_COPIA_PARAMETROS: string = datosReferencia.verificado_en;
function parametrosIniciales(): ParametroLegal[] {
  return datosReferencia.parametros.map((p, i) => ({
    ...p,
    id: `par-${i}`,
    unidad: p.unidad as ParametroLegal["unidad"],
    fuente_fecha: p.verificado_en ?? datosReferencia.verificado_en,
    verificado_en: p.verificado_en ?? datosReferencia.verificado_en,
  }));
}
let parametros = parametrosIniciales();

/** Como el disparador de 1004: dos vigencias de la misma clave no se cruzan */
function validarParametro(id: string | null, d: NuevoParametro) {
  if (!d.clave.trim() || !d.descripcion.trim() || !d.fuente_nombre.trim()) throw new ErrorNegocio("Completa la clave, la descripción y la fuente.");
  if (!/^[a-z0-9_]{2,60}$/.test(d.clave)) throw new ErrorNegocio("La clave va en minúsculas, sin espacios ni tildes (ej. smlmv).");
  if (d.vigente_hasta && d.vigente_hasta < d.vigente_desde) throw new ErrorNegocio("«Vigente hasta» no puede ser antes de «vigente desde».");
  const cruza = parametros.some(
    (p) => p.id !== id && p.clave === d.clave && p.vigente_desde <= (d.vigente_hasta ?? "9999-12-31") && d.vigente_desde <= (p.vigente_hasta ?? "9999-12-31"),
  );
  if (cruza) throw new ErrorNegocio(`La vigencia de «${d.clave}» se cruza con otra. Cierra la anterior (vigente hasta) antes de agregar la nueva.`);
}

function exigir(accion: Parameters<typeof puede>[1]) {
  if (!puede(yo().rol, accion)) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
}

export const adaptadorDemo: AdaptadorNegocio = {
  modo: "demo",

  async sesion() {
    const p = personasDemo().find((x) => x.rol === rolDemo())!;
    return { userId: p.userId, email: `${p.nombre.toLowerCase()}@ejemplo.co` };
  },

  async misNegocios() {
    return Object.values(estados)
      .filter((e) => !e.borrado)
      .map((e) => ({
        id: e.negocio.id,
        nombre: e.negocio.nombre,
        rol: e.negocio.id === negocioDemo() ? rolDemo() : ("dueno" as Rol),
        tipo_venta: e.negocio.tipo_venta,
        modulos_activos: { ...e.negocio.modulos_activos },
      }));
  },

  async crearNegocio(nombre, tipo, _version, tipoVenta) {
    // En el demo se «crea» reemplazando el ejemplo del mismo tipo, para poder probar la pantalla
    const id = tipoVenta === "productos" ? DEMO_TIENDA_ID : DEMO_NEGOCIO_ID;
    estados[id] = crearEstado(id);
    estados[id].negocio = { ...estados[id].negocio, nombre: nombre.trim(), tipo, tipo_venta: tipoVenta, modulos_activos: modulosPorTipo(tipoVenta) };
    usar(id);
    cambiarRolDemo("dueno");
    return id;
  },

  async cargar(negocioId): Promise<DatosNegocio> {
    usar(negocioId);
    if (estado.borrado) throw new ErrorNegocio("Este negocio ya no existe.");
    const r = yo().rol;
    return {
      negocio: { ...estado.negocio },
      yo: { ...yo() },
      // Como la RLS: el contador no ve el equipo; las invitaciones solo las ven dueño y admin
      miembros: (r === "contador" ? [yo()] : estado.miembros.filter((m) => m.activo)).map((m) => ({
        ...m,
        fecha_nacimiento: puede(r, "gestionar_equipo") || m.id === yo().id ? (m.fecha_nacimiento ?? null) : null,
        foto_url: r === "contador" ? null : (m.foto_url ?? null),
      })),
      invitaciones: puede(r, "gestionar_equipo") ? estado.invitaciones.map((i) => ({ ...i })) : [],
      // Como la RLS: la cartera solo para quien ve dinero; los recordatorios, solo dueño y admin
      cartera: puede(r, "ver_dinero")
        ? {
            ...structuredClone(estado.cartera),
            recordatorios: puede(r, "editar_dinero") ? structuredClone(estado.cartera.recordatorios) : [],
          }
        : null,
      // Como la RLS: «Sueldo del dueño» oculto a los administradores si la dueña lo pide
      finanzas: puede(r, "ver_dinero")
        ? (() => {
            const f = structuredClone(estado.finanzas);
            if (r === "admin" && estado.negocio.ocultar_sueldo_admins) f.movimientos = f.movimientos.filter((m) => m.categoria !== CATEGORIA_SUELDO);
            return f;
          })()
        : null,
      fiado: puede(r, "ver_dinero") ? structuredClone(estado.fiado) : null,
      ventas: puede(r, "ver_dinero") ? structuredClone(estado.ventas) : null,
      cobrar: puede(r, "ver_dinero") ? structuredClone(estado.cobrar) : null,
      inventario: puede(r, "ver_dinero") && estado.negocio.modulos_activos.inventario ? structuredClone(estado.inventario) : null,
      proyectos: estado.negocio.modulos_activos.servicios && r !== "contador" ? vistaProyectos() : null,
      pagos: puede(r, "ver_dinero") ? structuredClone(estado.pagos) : null,
    };
  },

  async actualizarNegocio(_id, cambio) {
    if ("ocultar_sueldo_admins" in cambio) exigir("ocultar_sueldo");
    else exigir("editar_negocio");
    estado.negocio = { ...estado.negocio, ...cambio };
  },

  async borrarNegocio() {
    exigir("borrar_negocio");
    estado.borrado = true;
  },

  async crearInvitacion(_id, rol, opciones = {}) {
    exigir("gestionar_equipo");
    if (rol === "contador" && !opciones.contadorVence) throw new ErrorNegocio("Elige hasta cuándo tendrá acceso el contador.");
    // El token lleva el rol: así el enlace del demo se puede abrir aunque la página se recargue
    const token = `demo-${rol}-${(++secuencia).toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    estado.invitaciones.unshift({
      id: `inv-${token}`,
      negocio_id: estado.negocio.id,
      rol,
      correo: opciones.correo || null,
      vence_en: new Date(Date.now() + 7 * 864e5).toISOString(),
      contador_vence_en: opciones.contadorVence || null,
      aceptada_en: null,
      revocada_en: null,
      created_at: new Date().toISOString(),
    });
    return token;
  },

  async revocarInvitacion(id) {
    exigir("gestionar_equipo");
    estado.invitaciones = estado.invitaciones.map((i) => (i.id === id ? { ...i, revocada_en: new Date().toISOString() } : i));
  },

  async verInvitacion(token) {
    const inv = estado.invitaciones.find((i) => i.id === `inv-${token}`);
    if (!inv) {
      const rol = /^demo-(admin|miembro|contador)-/.exec(token)?.[1] as RolInvitable | undefined;
      return rol ? { negocio_nombre: estado.negocio.nombre, rol, vigente: true, motivo: null } : null;
    }
    const motivo = inv.revocada_en ? "revocada" : inv.aceptada_en ? "usada" : null;
    return { negocio_nombre: estado.negocio.nombre, rol: inv.rol, vigente: !motivo, motivo };
  },

  async aceptarInvitacion(token) {
    const inv = estado.invitaciones.find((i) => i.id === `inv-${token}`);
    if (inv && (inv.revocada_en || inv.aceptada_en)) throw new ErrorNegocio("Esta invitación ya no sirve.");
    if (!inv && !/^demo-(admin|miembro|contador)-/.test(token)) throw new ErrorNegocio("Esta invitación ya no sirve.");
    if (inv) inv.aceptada_en = new Date().toISOString();
    // En el demo se entra viendo el rol de la invitación
    const rol = (inv?.rol ?? /^demo-(admin|miembro|contador)-/.exec(token)![1]) as RolInvitable;
    cambiarRolDemo(rol);
    return estado.negocio.id;
  },

  async cambiarRol(miembroId, rol) {
    exigir("gestionar_equipo");
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m || m.rol === "dueno") throw new ErrorNegocio("No se puede cambiar el rol del dueño.");
    if (m.id === yo().id) throw new ErrorNegocio("No puedes cambiar tu propio rol.");
    m.rol = rol;
  },

  async quitarMiembro(miembroId) {
    exigir("gestionar_equipo");
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m || m.rol === "dueno") throw new ErrorNegocio("No se puede quitar al dueño del negocio.");
    m.activo = false;
  },

  async cambiarPuedeVender(miembroId, valor) {
    exigir("gestionar_equipo");
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m || m.rol !== "miembro") throw new ErrorNegocio("Solo los miembros necesitan este permiso: dueño y administradores ya pueden vender.");
    m.puede_vender = valor;
  },

  async cambiarMiNombre(miembroId, nombre) {
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (m && m.id === yo().id) m.nombre_visible = nombre.trim() || null;
  },

  async cerrarSesion() {
    /* en el demo no hay sesión */
  },

  /* ── N2 ── (mismas reglas que la base: escriben dueño y administradores) */
  async crearCliente(_id, datos) {
    exigir("editar_dinero");
    const id = `c-${++secuencia}`;
    estado.cartera.clientes.push({ ...datos, id, negocio_id: estado.negocio.id, created_at: new Date().toISOString() });
    return id;
  },

  async actualizarCliente(clienteId, datos) {
    exigir("editar_dinero");
    estado.cartera.clientes = estado.cartera.clientes.map((c) => (c.id === clienteId ? { ...c, ...datos } : c));
  },

  async borrarCliente(clienteId) {
    exigir("editar_dinero");
    estado.cartera.clientes = estado.cartera.clientes.filter((c) => c.id !== clienteId);
    estado.cartera.cobros = estado.cartera.cobros.map((k) => (k.cliente_id === clienteId ? { ...k, cliente_id: null } : k));
  },

  async crearCobro(_id, datos) {
    exigir("editar_dinero");
    const id = `k-${++secuencia}`;
    estado.cartera.cobros.push({ ...datos, id, negocio_id: estado.negocio.id, estado: "pendiente", created_at: new Date().toISOString() });
    return id;
  },

  async actualizarCobro(cobroId, datos) {
    exigir("editar_dinero");
    estado.cartera.cobros = estado.cartera.cobros.map((k) => (k.id === cobroId ? { ...k, ...datos } : k));
    recalcular(cobroId);
  },

  async borrarCobro(cobroId) {
    exigir("editar_dinero");
    estado.cartera.cobros = estado.cartera.cobros.filter((k) => k.id !== cobroId);
  },

  async registrarPago(cobroId, monto, fecha) {
    exigir("editar_dinero");
    const k = estado.cartera.cobros.find((x) => x.id === cobroId);
    if (!k) throw new ErrorNegocio("El cobro no existe.");
    if (k.estado === "anulado") throw new ErrorNegocio("El cobro está anulado.");
    const pagado = estado.cartera.pagos.filter((p) => p.cobro_id === cobroId).reduce((s, p) => s + p.monto, 0);
    if (monto <= 0) throw new ErrorNegocio("El pago debe ser mayor a cero.");
    if (monto > k.monto - pagado) throw new ErrorNegocio("El pago es mayor a lo que falta por cobrar.");
    const pagoId = `p-${++secuencia}`;
    const fechaPago = fecha ?? todayISO();
    estado.cartera.pagos.push({ id: pagoId, cobro_id: cobroId, monto, moneda: k.moneda, fecha: fechaPago, created_at: new Date().toISOString() });
    // Como el servidor: el pago crea su ingreso y el ingreso aparta el bolsillo
    const movId = `m-${pagoId}`;
    agregarMovimiento({ id: movId, tipo: "ingreso", categoria: "Cobros", descripcion: k.concepto, moneda: k.moneda, monto, fecha: fechaPago, cobro_id: cobroId, es_fijo: false, recurrencia: null });
    movimientoDePago.set(pagoId, movId);
    recalcular(cobroId);
  },

  async deshacerPago(pagoId) {
    exigir("editar_dinero");
    const p = estado.cartera.pagos.find((x) => x.id === pagoId);
    estado.cartera.pagos = estado.cartera.pagos.filter((x) => x.id !== pagoId);
    const movId = movimientoDePago.get(pagoId);
    if (movId) quitarMovimiento(movId);
    if (p) recalcular(p.cobro_id);
  },

  async marcarRecordatorio(_id, cobroId, tono, mensaje, est, fecha) {
    exigir("editar_dinero");
    estado.cartera.recordatorios.push({ id: `r-${++secuencia}`, cobro_id: cobroId, tono, mensaje, estado: est, programado_para: fecha, enviado_en: est === "enviado" ? new Date().toISOString() : null });
  },

  async subirQr(_id, archivo) {
    exigir("editar_negocio");
    estado.cartera.qrUrl = await new Promise<string>((ok, mal) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => mal(new ErrorNegocio("No se pudo leer la imagen."));
      r.readAsDataURL(archivo);
    });
    estado.negocio.qr_cobro_path = "demo/qr";
  },

  async quitarQr() {
    exigir("editar_negocio");
    estado.cartera.qrUrl = null;
    estado.negocio.qr_cobro_path = null;
  },

  /* ── N3 ── */
  async guardarSaldo(_id, saldo, fecha) {
    exigir("editar_dinero");
    estado.finanzas.caja = { saldo_base: saldo, fecha_base: fecha, updated_at: new Date().toISOString() };
  },

  async crearMovimiento(_id, datos) {
    exigir("editar_dinero");
    if (datos.categoria === CATEGORIA_SUELDO && rolDemo() === "admin" && estado.negocio.ocultar_sueldo_admins) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    const id = `m-${++secuencia}`;
    agregarMovimiento({ ...datos, id, cobro_id: null });
    return id;
  },

  async actualizarMovimiento(movimientoId, datos) {
    exigir("editar_dinero");
    const m = estado.finanzas.movimientos.find((x) => x.id === movimientoId);
    if (!m) return;
    quitarMovimiento(movimientoId);
    agregarMovimiento({ ...m, ...datos });
  },

  async borrarMovimiento(movimientoId) {
    exigir("editar_dinero");
    quitarMovimiento(movimientoId);
  },

  async guardarConfigImpuestos(_id, porcentaje, regimen) {
    exigir("editar_dinero");
    estado.finanzas.config = { porcentaje_apartar: porcentaje, regimen };
  },

  async crearFechas(_id, fechas) {
    exigir("editar_dinero");
    for (const f of fechas) estado.finanzas.fechas.push({ ...f, id: `t-${++secuencia}` });
  },

  async actualizarFecha(fechaId, datos) {
    exigir("editar_dinero");
    estado.finanzas.fechas = estado.finanzas.fechas.map((f) => (f.id === fechaId ? { ...f, ...datos } : f));
  },

  async borrarFecha(fechaId) {
    exigir("editar_dinero");
    estado.finanzas.fechas = estado.finanzas.fechas.filter((f) => f.id !== fechaId);
  },

  /* ── C1 ── En el demo, la dueña hace de admin de plataforma (los cambios no se guardan) */
  async parametrosLegales() {
    return parametros.map((p) => ({ ...p }));
  },

  async soyAdminPlataforma() {
    return rolDemo() === "dueno";
  },

  async guardarParametro(id, datos) {
    if (rolDemo() !== "dueno") throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    validarParametro(id, datos);
    if (id) parametros = parametros.map((p) => (p.id === id ? { ...datos, id } : p));
    else parametros.push({ ...datos, id: `par-n${++secuencia}` });
  },

  async borrarParametro(id) {
    if (rolDemo() !== "dueno") throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    parametros = parametros.filter((p) => p.id !== id);
  },

  /* ── C2 ── (como la RLS: tarifas propias las leen quienes ven dinero; los cálculos, solo gestores) */
  async tarifasMedioPago(negocioId) {
    const base: TarifaNegocio[] = datosReferencia.tarifas_medio_pago.map((t) => ({ ...t, medio: t.medio as TarifaNegocio["medio"], propia: false }));
    if (!negocioId || !puede(yo().rol, "ver_dinero")) return base;
    const porClave = new Map(base.map((t) => [t.clave, t]));
    for (const t of estado.tarifas) porClave.set(t.clave, { ...t });
    return [...porClave.values()];
  },

  async guardarTarifa(_id, t) {
    exigir("editar_dinero");
    estado.tarifas = [...estado.tarifas.filter((x) => x.clave !== t.clave), { ...t, propia: true, fecha_referencia: todayISO(), fuente: "Corregida por tu negocio" }];
  },

  async quitarTarifa(_id, clave) {
    exigir("editar_dinero");
    estado.tarifas = estado.tarifas.filter((x) => x.clave !== clave);
  },

  async calculosGuardados() {
    return puede(yo().rol, "editar_dinero") ? structuredClone(estado.calculos) : [];
  },

  async guardarCalculo(_id, datos) {
    exigir("editar_dinero");
    const id = `calc-${++secuencia}`;
    estado.calculos.unshift({ ...structuredClone(datos), id, negocio_id: estado.negocio.id, created_at: new Date().toISOString() });
    return id;
  },

  async borrarCalculo(calculoId) {
    exigir("editar_dinero");
    estado.calculos = estado.calculos.filter((c) => c.id !== calculoId);
  },

  /* ── C3 ── (como la RLS de 1007: crean gestores y el Miembro vendedor; nadie edita; gestores anulan) */
  async crearFiado(_id, d) {
    exigirVender();
    const cliente = estado.cartera.clientes.find((c) => c.id === d.cliente_id);
    if (!cliente) throw new ErrorNegocio("El cliente no existe.");
    if (d.frecuencia === "libre" ? d.num_cuotas !== null : !d.num_cuotas) throw new ErrorNegocio("Elige en cuántas cuotas o «cuando pueda».");
    if (d.total <= 0) throw new ErrorNegocio("El fiado debe ser mayor a cero.");
    if (cliente.tope_fiado !== null && cliente.tope_fiado !== undefined) {
      const debe = estado.fiado.fiados.filter((x) => x.cliente_id === cliente.id && x.estado === "abierto").reduce((t, x) => t + saldoFiadoDemo(x.id), 0);
      if (debe + d.total > cliente.tope_fiado) throw new ErrorNegocio("Este fiado pasa el tope que tiene este cliente. Pídele al dueño o a un administrador que lo autorice.");
    }
    const id = `fi-${++secuencia}`;
    estado.fiado.fiados.push({ ...d, id, negocio_id: estado.negocio.id, estado: "abierto", anulado_en: null, motivo_anulacion: null, creado_por: yo().user_id, created_at: new Date().toISOString() });
    return id;
  },

  async registrarAbono(_id, d) {
    exigirVender();
    const fi = estado.fiado.fiados.find((x) => x.id === d.fiado_id);
    if (!fi) throw new ErrorNegocio("El fiado no existe.");
    if (fi.estado !== "abierto") throw new ErrorNegocio("Este fiado ya está pagado o anulado.");
    if (d.monto <= 0) throw new ErrorNegocio("El abono debe ser mayor a cero.");
    if (d.monto > saldoFiadoDemo(fi.id)) throw new ErrorNegocio("El abono es mayor a lo que falta por pagar.");
    const id = `ab-${++secuencia}`;
    const fecha = d.fecha ?? todayISO();
    const turnoAbono = d.turno_id ? estado.ventas.turnos.find((x) => x.id === d.turno_id && !x.cerrado_en) : null;
    if (d.turno_id && !turnoAbono) throw new ErrorNegocio("Ese turno de caja no está abierto.");
    if (turnoAbono) exigirCaja(turnoAbono.caja_id);
    estado.fiado.abonos.push({ id, negocio_id: estado.negocio.id, fiado_id: fi.id, monto: d.monto, fecha, medio_pago: d.medio_pago, turno_id: d.turno_id ?? null, anulado_en: null, motivo_anulacion: null, creado_por: yo().user_id, created_at: new Date().toISOString() });
    // Como el servidor: el abono crea su ingreso «Abonos de fiado» (y el ingreso aparta el bolsillo)
    const cliente = estado.cartera.clientes.find((c) => c.id === fi.cliente_id);
    const movId = `m-${id}`;
    agregarMovimiento({ id: movId, tipo: "ingreso", categoria: "Abonos de fiado", descripcion: `Abono de ${cliente?.nombre ?? "cliente"} · ${fi.concepto}`, moneda: "COP", monto: d.monto, fecha, cobro_id: null, es_fijo: false, recurrencia: null });
    movimientoDeAbono.set(id, movId);
    fi.estado = saldoFiadoDemo(fi.id) <= 0 ? "pagado" : "abierto";
    return id;
  },

  async anularFiado(fiadoId, motivo) {
    exigir("editar_dinero");
    const fi = estado.fiado.fiados.find((x) => x.id === fiadoId);
    if (!fi) throw new ErrorNegocio("El fiado no existe.");
    if (!motivo.trim()) throw new ErrorNegocio("Escribe por qué lo anulas.");
    if (estado.fiado.abonos.some((a) => a.fiado_id === fiadoId && !a.anulado_en)) throw new ErrorNegocio("Este fiado tiene abonos. Anula primero los abonos que fueron un error.");
    fi.estado = "anulado";
    fi.anulado_en = new Date().toISOString();
    fi.motivo_anulacion = motivo.trim();
  },

  async anularAbono(abonoId, motivo) {
    exigir("editar_dinero");
    const a = estado.fiado.abonos.find((x) => x.id === abonoId);
    if (!a) throw new ErrorNegocio("El abono no existe.");
    if (a.anulado_en) throw new ErrorNegocio("Este abono ya está anulado.");
    if (!motivo.trim()) throw new ErrorNegocio("Escribe por qué lo anulas.");
    a.anulado_en = new Date().toISOString();
    a.motivo_anulacion = motivo.trim();
    const movId = movimientoDeAbono.get(abonoId);
    if (movId) quitarMovimiento(movId);
    const fi = estado.fiado.fiados.find((x) => x.id === a.fiado_id);
    if (fi && fi.estado !== "anulado") fi.estado = saldoFiadoDemo(fi.id) <= 0 ? "pagado" : "abierto";
  },

  async crearClienteRapido(_id, nombre, whatsapp) {
    exigirVender();
    if (!nombre.trim()) throw new ErrorNegocio("Escribe el nombre del cliente.");
    const id = `c-${++secuencia}`;
    estado.cartera.clientes.push({ id, negocio_id: estado.negocio.id, nombre: nombre.trim(), whatsapp, correo: null, tipo_documento: null, documento: null, notas: null, tope_fiado: null, created_at: new Date().toISOString() });
    return id;
  },

  async mostrador() {
    exigirVender();
    const quien = yo().user_id;
    const hoy = todayISO();
    const deHoy = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso)) === hoy;
    const nombres = new Map(estado.cartera.clientes.map((c) => [c.id, c.nombre]));
    return {
      clientes: estado.cartera.clientes.map((c) => ({ id: c.id, nombre: c.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      fiadosAbiertos: estado.fiado.fiados.filter((x) => x.estado === "abierto").map((x) => ({ id: x.id, cliente_id: x.cliente_id, cliente_nombre: nombres.get(x.cliente_id) ?? "Cliente", concepto: x.concepto })),
      misFiadosHoy: structuredClone(estado.fiado.fiados.filter((x) => x.creado_por === quien && deHoy(x.created_at))),
      misAbonosHoy: structuredClone(estado.fiado.abonos.filter((x) => x.creado_por === quien && deHoy(x.created_at))),
    };
  },

  async cambiarTopeFiado(clienteId, tope) {
    exigir("editar_dinero");
    estado.cartera.clientes = estado.cartera.clientes.map((c) => (c.id === clienteId ? { ...c, tope_fiado: tope } : c));
  },

  /* ── D1 ── (como 1008: ventas solo en caja abierta, comisión y neto, el esperado lo calcula el «servidor») */
  async crearLocal(_id, datos) {
    exigir("editar_negocio");
    const id = `lo-${++secuencia}`;
    estado.ventas.locales.push({ ...datos, id, negocio_id: estado.negocio.id, activo: true, orden: estado.ventas.locales.length });
    return id;
  },

  async actualizarLocal(localId, datos) {
    exigir("editar_negocio");
    estado.ventas.locales = estado.ventas.locales.map((l) => (l.id === localId ? { ...l, ...datos } : l));
  },

  async crearCaja(_id, localId, nombre) {
    exigir("editar_negocio");
    const id = `ca-${++secuencia}`;
    estado.ventas.cajas.push({ id, negocio_id: estado.negocio.id, local_id: localId, nombre: nombre.trim(), activa: true, orden: estado.ventas.cajas.filter((c) => c.local_id === localId).length });
    return id;
  },

  async actualizarCaja(cajaId, datos) {
    exigir("editar_negocio");
    estado.ventas.cajas = estado.ventas.cajas.map((c) => (c.id === cajaId ? { ...c, ...datos } : c));
  },

  async abrirCaja(cajaId, base) {
    exigirVender();
    const caja = estado.ventas.cajas.find((c) => c.id === cajaId);
    if (!caja) throw new ErrorNegocio("Esa caja no existe.");
    exigirCaja(caja.id);
    if (!caja.activa) throw new ErrorNegocio("Esa caja está desactivada.");
    if (base < 0) throw new ErrorNegocio("La base no puede ser negativa.");
    if (estado.ventas.turnos.some((x) => x.caja_id === cajaId && !x.cerrado_en)) throw new ErrorNegocio("Esa caja ya está abierta.");
    const id = `tu-${++secuencia}`;
    estado.ventas.turnos.unshift({ id, negocio_id: estado.negocio.id, caja_id: cajaId, abierto_por: yo().user_id, abierto_en: new Date().toISOString(), base_efectivo: base, cerrado_por: null, cerrado_en: null, contado_efectivo: null, esperado_efectivo: null, diferencia: null, nota: null });
    return id;
  },

  async cerrarCaja(turnoId, contado, nota) {
    exigirVender();
    const tu = estado.ventas.turnos.find((x) => x.id === turnoId);
    if (!tu) throw new ErrorNegocio("Ese turno no existe.");
    exigirCaja(tu.caja_id);
    if (tu.cerrado_en) throw new ErrorNegocio("Esa caja ya está cerrada.");
    if (!(contado >= 0)) throw new ErrorNegocio("Escribe cuánto efectivo contaste.");
    const esperado =
      tu.base_efectivo +
      estado.ventas.ventas.filter((v) => v.turno_id === tu.id && v.medio_pago === "efectivo" && !v.anulada_en).reduce((s, v) => s + v.monto, 0) +
      estado.fiado.abonos.filter((a) => a.turno_id === tu.id && a.medio_pago === "efectivo" && !a.anulado_en).reduce((s, a) => s + a.monto, 0);
    Object.assign(tu, { cerrado_en: new Date().toISOString(), cerrado_por: yo().user_id, contado_efectivo: contado, esperado_efectivo: esperado, diferencia: contado - esperado, nota: nota?.trim() || null });
    return puede(yo().rol, "editar_dinero") ? contado - esperado : null;
  },

  async registrarVenta(_id, datos) {
    exigirVender();
    const caja = estado.ventas.cajas.find((c) => c.id === datos.caja_id);
    if (!caja || !caja.activa) throw new ErrorNegocio("Esa caja no existe o está desactivada.");
    exigirCaja(caja.id);
    const turno = estado.ventas.turnos.find((x) => x.caja_id === caja.id && !x.cerrado_en);
    if (!turno) throw new ErrorNegocio("La caja está cerrada. Ábrela para vender.");
    if (!(datos.monto > 0)) throw new ErrorNegocio("Escribe el valor de la venta.");
    const comision = Math.min(datos.monto, comisionDemo(datos.tarifa_clave ?? null, datos.monto));
    const ahora = new Date().toISOString();
    const id = `ve-${++secuencia}`;
    estado.ventas.ventas.unshift({ id, negocio_id: estado.negocio.id, caja_id: caja.id, turno_id: turno.id, vendida_en: ahora, monto: datos.monto, medio_pago: datos.medio_pago, tarifa_clave: datos.tarifa_clave ?? null, plazo_acreditacion: "inmediato", comision, neto: datos.monto - comision, cliente_id: datos.cliente_id ?? null, nota: datos.nota ?? null, anulada_en: null, motivo_anulacion: null, creado_por: yo().user_id, created_at: ahora });
    // Como el servidor: cada venta crea su ingreso «Ventas» por el neto (y el ingreso aparta el bolsillo)
    const local = estado.ventas.locales.find((l) => l.id === caja.local_id);
    const movId = `m-${id}`;
    agregarMovimiento({ id: movId, tipo: "ingreso", categoria: "Ventas", descripcion: `Venta · ${local?.nombre ?? "Local"} · ${caja.nombre}`, moneda: "COP", monto: datos.monto - comision, fecha: todayISO(), cobro_id: null, es_fijo: false, recurrencia: null });
    movimientoDeVenta.set(id, movId);
    return id;
  },

  async anularVenta(ventaId, motivo) {
    exigir("editar_dinero");
    const v = estado.ventas.ventas.find((x) => x.id === ventaId);
    if (!v) throw new ErrorNegocio("La venta no existe.");
    if (v.anulada_en) throw new ErrorNegocio("Esta venta ya está anulada.");
    if (!motivo.trim()) throw new ErrorNegocio("Escribe por qué la anulas.");
    v.anulada_en = new Date().toISOString();
    v.motivo_anulacion = motivo.trim();
    const movId = movimientoDeVenta.get(ventaId);
    if (movId) quitarMovimiento(movId);
    // Como 1013: si se vendió con productos, vuelven al inventario
    for (const it of (estado.ventas.items ?? []).filter((i) => i.venta_id === ventaId)) moverInventario(it.producto_id, "anulacion", it.cantidad, { venta_id: ventaId, nota: "Venta anulada" });
  },

  async mostradorVentas() {
    exigirVender();
    const permitida = (c: CajaVenta) => puede(yo().rol, "editar_dinero") || cajaPermitida(estado.ventas.asignaciones, yo().id, c);
    const quien = yo().user_id;
    const hoy = todayISO();
    const deHoy = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso)) === hoy;
    const { locales, cajas, turnos, ventas } = estado.ventas;
    return {
      cajas: cajas
        .filter((c) => c.activa && permitida(c))
        .map((c) => {
          const tu = turnos.find((x) => x.caja_id === c.id && !x.cerrado_en);
          const l = locales.find((x) => x.id === c.local_id)!;
          return { caja_id: c.id, caja_nombre: c.nombre, local_id: l.id, local_nombre: l.nombre, turno_id: tu?.id ?? null, abierto_en: tu?.abierto_en ?? null, abierto_por_mi: tu ? tu.abierto_por === quien : null, base_efectivo: tu?.base_efectivo ?? null };
        }),
      misVentasHoy: structuredClone(ventas.filter((v) => v.creado_por === quien && deHoy(v.created_at))),
    };
  },

  /* ── D2 ── */
  async guardarMedioCobro(_id, medioId, datos) {
    exigir("editar_dinero");
    if (medioId) estado.cobrar.medios = estado.cobrar.medios.map((m) => (m.id === medioId ? { ...m, ...datos } : m));
    else estado.cobrar.medios.push({ ...datos, id: `mc-${++secuencia}`, negocio_id: estado.negocio.id, orden: estado.cobrar.medios.length });
  },

  async borrarMedioCobro(medioId) {
    exigir("editar_dinero");
    estado.cobrar.medios = estado.cobrar.medios.filter((m) => m.id !== medioId);
  },

  async crearLinkCobro(_id, datos) {
    exigir("editar_dinero");
    if (!(datos.monto > 0)) throw new ErrorNegocio("El link debe ser por un valor mayor a cero.");
    if (datos.vence_en && datos.vence_en < todayISO()) throw new ErrorNegocio("El vencimiento no puede ser antes de hoy.");
    const medios = estado.cobrar.medios.filter((m) => m.activo).map((m) => ({ tipo: m.tipo, valor: m.valor, etiqueta: m.etiqueta }));
    if (estado.negocio.llave_breb && !medios.some((m) => m.tipo === "breb")) medios.unshift({ tipo: "breb", valor: estado.negocio.llave_breb, etiqueta: null });
    const token = codificarLinkDemo({ negocio_nombre: estado.negocio.nombre, concepto: datos.concepto, monto: datos.monto, vence_en: datos.vence_en, estado: "activo", medios });
    estado.cobrar.links.unshift({ ...datos, id: `li-${++secuencia}`, negocio_id: estado.negocio.id, token, estado: "activo", pagado_en: null, medio_pago: null, anulado_en: null, creado_por: yo().user_id, created_at: new Date().toISOString() });
    return token;
  },

  async marcarLinkPagado(linkId, medio) {
    exigir("editar_dinero");
    const l = estado.cobrar.links.find((x) => x.id === linkId);
    if (!l) throw new ErrorNegocio("El link no existe.");
    if (l.estado !== "activo") throw new ErrorNegocio("Este link ya está pagado o anulado.");
    Object.assign(l, { estado: "pagado", pagado_en: new Date().toISOString(), medio_pago: medio });
    // Como el servidor: el pago crea su ingreso «Cobros por link»
    agregarMovimiento({ id: `m-${l.id}`, tipo: "ingreso", categoria: "Cobros por link", descripcion: l.concepto, moneda: "COP", monto: l.monto, fecha: todayISO(), cobro_id: null, es_fijo: false, recurrencia: null });
  },

  async anularLinkCobro(linkId) {
    exigir("editar_dinero");
    const l = estado.cobrar.links.find((x) => x.id === linkId);
    if (!l) throw new ErrorNegocio("El link no existe.");
    if (l.estado !== "activo") throw new ErrorNegocio("Este link ya está pagado o anulado.");
    Object.assign(l, { estado: "anulado", anulado_en: new Date().toISOString() });
  },

  /* ── Perfil del equipo (como 1010) ── */
  async actualizarPerfil(_id, miembroId, c) {
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m) throw new ErrorNegocio("Esa persona no está en el equipo.");
    const gestor = puede(yo().rol, "gestionar_equipo");
    const esYo = m.id === yo().id;
    if (m.rol === "dueno" && !esYo) throw new ErrorNegocio("Solo el dueño puede editar su perfil, y sigue siendo dueño.");
    if (("cargo" in c || "fecha_ingreso" in c) && !gestor) throw new ErrorNegocio("Solo el dueño o un administrador cambian el cargo y la fecha de ingreso.");
    if ("fecha_nacimiento" in c && !gestor && !esYo) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    if (c.fecha_nacimiento && c.fecha_nacimiento > todayISO()) throw new ErrorNegocio("La fecha de nacimiento no puede ser en el futuro.");
    if ("cargo" in c) m.cargo = c.cargo?.trim() || null;
    if ("fecha_ingreso" in c) m.fecha_ingreso = c.fecha_ingreso || null;
    if ("fecha_nacimiento" in c) m.fecha_nacimiento = c.fecha_nacimiento || null;
  },

  async subirFotoMiembro(_id, miembroId, foto) {
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m) throw new ErrorNegocio("Esa persona no está en el equipo.");
    if (!puede(yo().rol, "gestionar_equipo") && m.id !== yo().id) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    m.foto_url = await new Promise<string>((ok, mal) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => mal(new ErrorNegocio("No se pudo leer la foto."));
      r.readAsDataURL(foto);
    });
    m.foto_path = `demo/equipo/${m.id}.jpg`;
  },

  async quitarFotoMiembro(_id, miembroId) {
    const m = estado.miembros.find((x) => x.id === miembroId);
    if (!m) return;
    if (!puede(yo().rol, "gestionar_equipo") && m.id !== yo().id) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    m.foto_url = null;
    m.foto_path = null;
  },

  /* ── C5 (como la RLS de 1013: escriben dueño y admin; las existencias solo cambian con movimientos) ── */
  async guardarProducto(_id, productoId, datos, existenciasIniciales) {
    exigir("editar_dinero");
    if (!datos.nombre.trim()) throw new ErrorNegocio("Escribe el nombre del producto.");
    if (datos.precio < 0 || (datos.costo !== null && datos.costo < 0)) throw new ErrorNegocio("Los valores no pueden ser negativos.");
    const inv = estado.inventario;
    if (productoId) {
      const p = inv.productos.find((x) => x.id === productoId);
      if (!p) throw new ErrorNegocio("Ese producto no existe.");
      Object.assign(p, { ...datos, nombre: datos.nombre.trim() });
      return productoId;
    }
    const id = `pr-${++secuencia}`;
    inv.productos.push({ ...datos, nombre: datos.nombre.trim(), id, negocio_id: estado.negocio.id, existencias: 0 });
    inv.productos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    if (existenciasIniciales && existenciasIniciales > 0) moverInventario(id, "entrada", existenciasIniciales, { nota: "Existencias iniciales" });
    return id;
  },

  async registrarMovimientoInventario(_id, d) {
    exigir("editar_dinero");
    if (!d.cantidad || (d.tipo === "entrada" && d.cantidad < 0)) throw new ErrorNegocio("Revisa la cantidad.");
    moverInventario(d.producto_id, d.tipo, d.cantidad, { proveedor_id: d.proveedor_id, nota: d.nota });
  },

  async productosParaVender() {
    exigirVender();
    return estado.inventario.productos.filter((p) => p.activo).map(({ id, nombre, precio, unidad, existencias }) => ({ id, nombre, precio, unidad, existencias }));
  },

  async venderConProductos(negocioId, d) {
    exigirVender();
    if (!d.items.length || d.items.length > 50) throw new ErrorNegocio("Agrega entre 1 y 50 productos.");
    const lineas = d.items.map((it) => {
      const p = estado.inventario.productos.find((x) => x.id === it.producto_id && x.activo);
      if (!p) throw new ErrorNegocio("Uno de los productos ya no está disponible.");
      if (!(it.cantidad > 0)) throw new ErrorNegocio("Revisa las cantidades.");
      return { p, cantidad: it.cantidad };
    });
    const monto = lineas.reduce((s, l) => s + Math.round(l.p.precio * l.cantidad), 0);
    const ventaId = await adaptadorDemo.registrarVenta(negocioId, { caja_id: d.caja_id, monto, medio_pago: d.medio_pago, tarifa_clave: d.tarifa_clave, cliente_id: d.cliente_id, nota: d.nota });
    estado.ventas.items = estado.ventas.items ?? [];
    for (const l of lineas) {
      estado.ventas.items.push({ id: `vi-${++secuencia}`, venta_id: ventaId, producto_id: l.p.id, nombre: l.p.nombre, cantidad: l.cantidad, precio_unitario: l.p.precio });
      moverInventario(l.p.id, "venta", -l.cantidad, { venta_id: ventaId });
    }
    return ventaId;
  },

  async guardarProveedor(_id, proveedorId, datos) {
    exigir("editar_dinero");
    if (!datos.nombre.trim()) throw new ErrorNegocio("Escribe el nombre del proveedor.");
    if (datos.whatsapp && !/^\+[1-9]\d{7,14}$/.test(datos.whatsapp)) throw new ErrorNegocio("Revisa el WhatsApp: con indicativo, como +57 300 123 4567.");
    const inv = estado.inventario;
    if (proveedorId) {
      Object.assign(inv.proveedores.find((x) => x.id === proveedorId) ?? {}, datos);
      return proveedorId;
    }
    const id = `pv-${++secuencia}`;
    inv.proveedores.push({ ...datos, id, negocio_id: estado.negocio.id });
    return id;
  },

  async borrarProveedor(proveedorId) {
    exigir("editar_dinero");
    estado.inventario.proveedores = estado.inventario.proveedores.filter((p) => p.id !== proveedorId);
  },

  async guardarDeudaProveedor(_id, deudaId, datos) {
    exigir("editar_dinero");
    if (!(datos.monto > 0)) throw new ErrorNegocio("La deuda debe ser por un valor mayor a cero.");
    const inv = estado.inventario;
    if (deudaId) {
      const dd = inv.deudas.find((x) => x.id === deudaId);
      if (dd?.pagado_en) throw new ErrorNegocio("Para pagar o deshacer el pago usa los botones de la deuda.");
      Object.assign(dd ?? {}, datos);
      return deudaId;
    }
    const id = `dp-${++secuencia}`;
    inv.deudas.push({ ...datos, id, negocio_id: estado.negocio.id, pagado_en: null, movimiento_id: null, created_at: new Date().toISOString() });
    return id;
  },

  async borrarDeudaProveedor(deudaId) {
    exigir("editar_dinero");
    const dd = estado.inventario.deudas.find((x) => x.id === deudaId);
    if (dd?.pagado_en) throw new ErrorNegocio("Una deuda pagada no se borra: deshaz el pago primero.");
    estado.inventario.deudas = estado.inventario.deudas.filter((x) => x.id !== deudaId);
  },

  async pagarDeudaProveedor(deudaId, fecha) {
    exigir("editar_dinero");
    const dd = estado.inventario.deudas.find((x) => x.id === deudaId);
    if (!dd) throw new ErrorNegocio("Esa deuda no existe.");
    if (dd.pagado_en) throw new ErrorNegocio("Esa deuda ya está pagada.");
    const prov = estado.inventario.proveedores.find((p) => p.id === dd.proveedor_id);
    const f = fecha ?? todayISO();
    const id = `m-${++secuencia}`;
    agregarMovimiento({ id, tipo: "gasto", categoria: "Pago a proveedor", descripcion: `${prov?.nombre ?? "Proveedor"} · ${dd.concepto}`, moneda: "COP", monto: dd.monto, fecha: f, cobro_id: null, es_fijo: false, recurrencia: null });
    dd.pagado_en = f;
    dd.movimiento_id = id;
  },

  async deshacerPagoProveedor(deudaId) {
    exigir("editar_dinero");
    const dd = estado.inventario.deudas.find((x) => x.id === deudaId);
    if (!dd?.pagado_en) return;
    if (dd.movimiento_id) quitarMovimiento(dd.movimiento_id);
    dd.pagado_en = null;
    dd.movimiento_id = null;
  },

  /* ── N4 (como 1014 y la RLS de 1001: cotizaciones y plata solo gestores; el Miembro, sus tareas y sus horas) ── */
  async guardarCotizacion(_id, cotizacionId, datos, items) {
    exigir("editar_dinero");
    const p = estado.proyectos;
    let c = cotizacionId ? p.cotizaciones.find((x) => x.id === cotizacionId) : undefined;
    if (cotizacionId && !c) throw new ErrorNegocio("Esa cotización no existe.");
    if (c && c.estado !== "borrador") throw new ErrorNegocio("Una cotización enviada no se edita: vuélvela a borrador para corregirla.");
    if (!c) {
      c = { ...datos, id: `cot-${++secuencia}`, negocio_id: estado.negocio.id, numero: Math.max(0, ...p.cotizaciones.map((x) => x.numero)) + 1, estado: "borrador", moneda: "COP", subtotal: 0, iva: 0, total: 0, proyecto_id: null, created_at: new Date().toISOString() };
      p.cotizaciones.unshift(c);
    } else Object.assign(c, datos);
    p.items = p.items.filter((i) => i.cotizacion_id !== c!.id).concat(items.map((it, orden) => ({ ...it, id: `ci-${++secuencia}`, cotizacion_id: c!.id, orden })));
    Object.assign(c, totalesCotizacion(items, c.incluye_iva, c.iva_pct));
    return c.id;
  },

  async cambiarEstadoCotizacion(cotizacionId, nuevo) {
    exigir("editar_dinero");
    const c = estado.proyectos.cotizaciones.find((x) => x.id === cotizacionId);
    if (!c) throw new ErrorNegocio("Esa cotización no existe.");
    const permitido = (c.estado === "borrador" && nuevo === "enviada") || (c.estado === "enviada" && (nuevo === "borrador" || nuevo === "rechazada")) || (c.estado === "rechazada" && nuevo === "borrador");
    if (!permitido) throw new ErrorNegocio(c.estado === "aprobada" ? "Una cotización aprobada ya es un proyecto y no cambia de estado." : "Ese cambio de estado no se puede hacer.");
    c.estado = nuevo;
  },

  async aprobarCotizacion(cotizacionId, a) {
    exigir("editar_dinero");
    const p = estado.proyectos;
    const c = p.cotizaciones.find((x) => x.id === cotizacionId);
    if (!c) throw new ErrorNegocio("Esa cotización no existe.");
    if (c.estado !== "borrador" && c.estado !== "enviada") throw new ErrorNegocio("Solo se aprueba una cotización en borrador o enviada.");
    if (c.total <= 0) throw new ErrorNegocio("La cotización no tiene valor: agrega al menos un ítem.");
    if (!a.nombre.trim()) throw new ErrorNegocio("Ponle nombre al proyecto.");
    if (a.anticipo_pct !== null && (a.anticipo_pct <= 0 || a.anticipo_pct > 100)) throw new ErrorNegocio("El anticipo va de 1 % a 100 %.");
    const proyectoId = `pj-${++secuencia}`;
    p.proyectos.unshift({ id: proyectoId, negocio_id: estado.negocio.id, cliente_id: c.cliente_id, nombre: a.nombre.trim(), estado: "activo", fecha_inicio: todayISO(), fecha_fin: null, cotizacion_id: c.id, created_at: new Date().toISOString() });
    p.finanzas.push({ proyecto_id: proyectoId, presupuesto: c.total, moneda: c.moneda, tarifa_hora: null });
    if (a.anticipo_pct !== null) {
      const num = numeroCotizacion(c.numero);
      const anticipo = Math.round((c.total * a.anticipo_pct) / 100);
      const cobro = (concepto: string, monto: number, vence_en: string | null) =>
        estado.cartera.cobros.push({ id: `k-${++secuencia}`, negocio_id: estado.negocio.id, cliente_id: c.cliente_id, proyecto_id: proyectoId, cotizacion_id: c.id, concepto, moneda: c.moneda, monto, vence_en, estado: "pendiente", created_at: new Date().toISOString() });
      cobro(a.anticipo_pct === 100 ? `${a.nombre.trim()} · ${num}` : `Anticipo ${a.anticipo_pct} % · ${a.nombre.trim()} · ${num}`, anticipo, a.vence_anticipo);
      if (anticipo < c.total) cobro(`Saldo · ${a.nombre.trim()} · ${num}`, c.total - anticipo, a.vence_saldo);
    }
    c.estado = "aprobada";
    c.proyecto_id = proyectoId;
    return proyectoId;
  },

  async borrarCotizacion(cotizacionId) {
    exigir("editar_dinero");
    const p = estado.proyectos;
    const c = p.cotizaciones.find((x) => x.id === cotizacionId);
    if (c?.estado === "aprobada") throw new ErrorNegocio("Una cotización aprobada ya es un proyecto: no se borra.");
    p.cotizaciones = p.cotizaciones.filter((x) => x.id !== cotizacionId);
    p.items = p.items.filter((i) => i.cotizacion_id !== cotizacionId);
  },

  async guardarProyecto(_id, proyectoId, datos, finanzas) {
    exigir("editar_dinero");
    if (!datos.nombre.trim()) throw new ErrorNegocio("Ponle nombre al proyecto.");
    const p = estado.proyectos;
    let id = proyectoId;
    if (id) Object.assign(p.proyectos.find((x) => x.id === id) ?? {}, datos);
    else {
      id = `pj-${++secuencia}`;
      p.proyectos.unshift({ ...datos, id, negocio_id: estado.negocio.id, cotizacion_id: null, created_at: new Date().toISOString() });
    }
    if (finanzas) {
      const f = p.finanzas.find((x) => x.proyecto_id === id);
      if (f) Object.assign(f, finanzas);
      else p.finanzas.push({ proyecto_id: id, moneda: "COP", ...finanzas });
    }
    return id;
  },

  async guardarTarea(_id, tareaId, datos) {
    const p = estado.proyectos;
    const gestor = puede(yo().rol, "editar_dinero");
    if (!gestor && (yo().rol !== "miembro" || datos.responsable_id !== yo().id)) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    if (!datos.titulo.trim()) throw new ErrorNegocio("Escribe la tarea.");
    if (tareaId) {
      Object.assign(p.tareas.find((x) => x.id === tareaId) ?? {}, datos);
      return tareaId;
    }
    const id = `ta-${++secuencia}`;
    p.tareas.push({ ...datos, id, negocio_id: estado.negocio.id, estado: "pendiente", orden: p.tareas.length });
    return id;
  },

  async cambiarEstadoTarea(tareaId, nuevo) {
    const t = estado.proyectos.tareas.find((x) => x.id === tareaId);
    if (!t) throw new ErrorNegocio("Esa tarea no existe.");
    if (!puede(yo().rol, "editar_dinero") && t.responsable_id !== yo().id) throw new ErrorNegocio("Solo puedes cambiar el estado de tus tareas");
    t.estado = nuevo;
  },

  async borrarTarea(tareaId) {
    exigir("editar_dinero");
    estado.proyectos.tareas = estado.proyectos.tareas.filter((x) => x.id !== tareaId);
  },

  async registrarHoras(_id, h) {
    const gestor = puede(yo().rol, "editar_dinero");
    if (!gestor) {
      if (yo().rol !== "miembro" || h.miembro_id !== yo().id) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
      if (h.proyecto_id && !estado.proyectos.tareas.some((t) => t.proyecto_id === h.proyecto_id && t.responsable_id === yo().id)) throw new ErrorNegocio("Solo registras horas en proyectos donde tienes una tarea.");
    }
    let minutos = h.minutos;
    if (h.inicio && h.fin) {
      if (h.fin <= h.inicio) throw new ErrorNegocio("La hora de fin debe ser después del inicio.");
      minutos = Math.max(1, Math.round((Date.parse(h.fin) - Date.parse(h.inicio)) / 60000));
    }
    if (!(minutos > 0 && minutos <= 1440)) throw new ErrorNegocio("Revisa el tiempo: entre 1 minuto y 24 horas.");
    const id = `rh-${++secuencia}`;
    estado.proyectos.horas.unshift({ ...h, minutos, id, negocio_id: estado.negocio.id, created_at: new Date().toISOString() });
    return id;
  },

  async borrarHoras(registroId) {
    const h = estado.proyectos.horas.find((x) => x.id === registroId);
    if (!h) return;
    if (!puede(yo().rol, "editar_dinero") && h.miembro_id !== yo().id) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
    estado.proyectos.horas = estado.proyectos.horas.filter((x) => x.id !== registroId);
  },

  async guardarCostoMiembro(_id, miembroId, costoHora) {
    exigir("gestionar_equipo");
    const p = estado.proyectos;
    p.costos = p.costos.filter((c) => c.miembro_id !== miembroId);
    if (costoHora !== null) p.costos.push({ miembro_id: miembroId, costo_hora: costoHora });
  },

  /* ── Pagos (como 1016: gestionan dueño y admin; marcar pagado crea el gasto «Nómina») ── */
  async guardarEmpleado(_id, empleadoId, datos) {
    exigir("editar_dinero");
    if (!datos.nombre.trim()) throw new ErrorNegocio("Escribe el nombre.");
    if (!(datos.salario > 0)) throw new ErrorNegocio("Escribe el salario.");
    if (empleadoId) {
      Object.assign(estado.pagos.empleados.find((e) => e.id === empleadoId) ?? {}, datos);
      return empleadoId;
    }
    const id = `em-${++secuencia}`;
    estado.pagos.empleados.push({ ...datos, id, negocio_id: estado.negocio.id });
    return id;
  },

  async quitarEmpleado(empleadoId) {
    exigir("editar_dinero");
    estado.pagos.empleados = estado.pagos.empleados.filter((e) => e.id !== empleadoId);
  },

  async marcarPagoNomina(empleadoId, periodo, concepto, monto, fecha) {
    exigir("editar_dinero");
    const e = estado.pagos.empleados.find((x) => x.id === empleadoId);
    if (!e) throw new ErrorNegocio("Esa persona no está en la nómina.");
    if (!(monto > 0)) throw new ErrorNegocio("El pago debe ser mayor a cero.");
    if (estado.pagos.pagos.some((p) => p.empleado_id === empleadoId && p.periodo === periodo)) throw new ErrorNegocio("Ese pago ya está marcado.");
    const f = fecha ?? todayISO();
    const movId = `m-${++secuencia}`;
    agregarMovimiento({ id: movId, tipo: "gasto", categoria: "Nómina", descripcion: `${e.nombre} · ${concepto}`, moneda: "COP", monto, fecha: f, cobro_id: null, es_fijo: false, recurrencia: null });
    const id = `pn-${++secuencia}`;
    estado.pagos.pagos.push({ id, empleado_id: empleadoId, periodo, concepto, monto, pagado_en: f, movimiento_id: movId });
    return id;
  },

  async deshacerPagoNomina(pagoId) {
    exigir("editar_dinero");
    const p = estado.pagos.pagos.find((x) => x.id === pagoId);
    if (!p) return;
    if (p.movimiento_id) quitarMovimiento(p.movimiento_id);
    estado.pagos.pagos = estado.pagos.pagos.filter((x) => x.id !== pagoId);
  },

  async guardarAsignaciones(_id, miembroId, lista) {
    exigir("gestionar_equipo");
    if (!estado.miembros.some((m) => m.id === miembroId)) throw new ErrorNegocio("Esa persona no está en el equipo.");
    for (const x of lista) {
      if (!estado.ventas.locales.some((l) => l.id === x.local_id)) throw new ErrorNegocio("Ese local no existe.");
      if (x.caja_id && !estado.ventas.cajas.some((c) => c.id === x.caja_id && c.local_id === x.local_id)) throw new ErrorNegocio("Esa caja no es de ese local.");
    }
    estado.ventas.asignaciones = [
      ...estado.ventas.asignaciones.filter((a) => a.miembro_id !== miembroId),
      ...lista.map((x) => ({ ...x, id: `as-${++secuencia}`, negocio_id: estado.negocio.id, miembro_id: miembroId })),
    ];
  },
};

/** Tienda Doña Rosa: miscelánea con el arroz y la panela por acabarse, dos proveedores y sus deudas */
function inventarioTienda(negocioId: string, hoy: string): DatosInventario {
  const prod = (id: string, nombre: string, precio: number, costo: number, unidad: Producto["unidad"], existencias: number, minimo: number | null): Producto => ({ id, negocio_id: negocioId, nombre, precio, costo, unidad, existencias, minimo, activo: true });
  const productos = [
    prod("pr1", "Aceite 1 litro", 1_250_000, 980_000, "unidad", 14, 5),
    prod("pr2", "Arroz", 280_000, 210_000, "libra", 4, 10),
    prod("pr3", "Gaseosa 1,5 litros", 550_000, 390_000, "unidad", 9, 6),
    prod("pr4", "Huevos", 60_000, 45_000, "unidad", 90, 30),
    prod("pr5", "Pan tajado", 620_000, 470_000, "paquete", 12, 4),
    prod("pr6", "Panela", 300_000, 220_000, "libra", 0, 5),
  ];
  const ent = (id: string, producto_id: string, cantidad: number, dias: number, proveedor_id: string | null) => ({ id, negocio_id: negocioId, producto_id, tipo: "entrada" as const, cantidad, venta_id: null, proveedor_id, nota: null, creado_por: "demo-rosa", created_at: `${addDays(hoy, -dias)}T14:00:00.000Z` });
  return {
    productos,
    movimientos: [ent("mi1", "pr3", 24, 2, "pv1"), ent("mi2", "pr4", 120, 4, "pv2"), ent("mi3", "pr2", 40, 9, "pv1")],
    proveedores: [
      { id: "pv1", negocio_id: negocioId, nombre: "Distribuidora El Prado", whatsapp: "+573001112233", notas: "Pasa los martes y viernes.", llave_breb: "@elprado", cuenta_banco: null },
      { id: "pv2", negocio_id: negocioId, nombre: "Huevos La Granja", whatsapp: "+573104445566", notas: null, llave_breb: null, cuenta_banco: "Davivienda ahorros 0570-9876-5432" },
    ],
    deudas: [
      { id: "dp1", negocio_id: negocioId, proveedor_id: "pv1", concepto: "Pedido de gaseosas", monto: 35_000_000, vence_en: addDays(hoy, 5), pagado_en: null, movimiento_id: null, created_at: `${addDays(hoy, -2)}T14:00:00.000Z` },
      { id: "dp2", negocio_id: negocioId, proveedor_id: "pv2", concepto: "Huevos de la semana", monto: 18_000_000, vence_en: addDays(hoy, -2), pagado_en: null, movimiento_id: null, created_at: `${addDays(hoy, -4)}T14:00:00.000Z` },
    ],
  };
}

const movimientoDeVenta = new Map<string, string>();

/** Como negocio.comision_venta (1008): tarifa del negocio o la de referencia; comisión + IVA + retención, en centavos */
function comisionDemo(clave: string | null, monto: number): number {
  if (!clave) return 0;
  const t = estado.tarifas.find((x) => x.clave === clave) ?? datosReferencia.tarifas_medio_pago.find((x) => x.clave === clave);
  if (!t) return 0;
  const iva = datosReferencia.parametros.find((p) => p.clave === "iva_general_pct")?.valor ?? 0;
  const c = (monto * t.pct) / 100 + t.fijo * 100;
  return Math.round(c) + (t.iva_sobre_comision ? Math.round((c * iva) / 100) : 0) + Math.round((monto * (t.retencion_pct ?? 0)) / 100);
}

const movimientoDeAbono = new Map<string, string>();

/** Como 1013: cada movimiento de inventario cambia las existencias (lo hace el servidor) */
function moverInventario(productoId: string, tipo: "entrada" | "venta" | "ajuste" | "anulacion", cantidad: number, extra: { venta_id?: string; proveedor_id?: string | null; nota?: string | null } = {}) {
  const p = estado.inventario.productos.find((x) => x.id === productoId);
  if (!p) throw new ErrorNegocio("Ese producto no existe.");
  p.existencias = Math.round((p.existencias + cantidad) * 100) / 100;
  estado.inventario.movimientos.unshift({ id: `mi-${++secuencia}`, negocio_id: estado.negocio.id, producto_id: productoId, tipo, cantidad, venta_id: extra.venta_id ?? null, proveedor_id: extra.proveedor_id ?? null, nota: extra.nota ?? null, creado_por: yo().user_id, created_at: new Date().toISOString() });
}

/** Como la RLS de 1001: el Miembro ve los proyectos donde participa, sus tareas y sus horas, sin plata */
function vistaProyectos(): DatosProyectos {
  const p = structuredClone(estado.proyectos);
  if (puede(yo().rol, "editar_dinero")) return p;
  const mio = yo().id;
  const tareas = p.tareas.filter((t) => t.responsable_id === mio);
  const horas = p.horas.filter((h) => h.miembro_id === mio);
  const participa = new Set([...tareas.map((t) => t.proyecto_id), ...horas.map((h) => h.proyecto_id)]);
  return { cotizaciones: [], items: [], finanzas: [], costos: [], tareas, horas, proyectos: p.proyectos.filter((x) => participa.has(x.id)) };
}

/** Estudio Ejemplo: una cotización en cada estado, dos proyectos activos con tareas y horas, y el costo por hora del equipo */
function proyectosEstudio(id: string, hoy: string): DatosProyectos {
  const m = (u: string) => `m-${id}-${u}`;
  const cot = (n: number, p: Partial<Cotizacion>): Cotizacion => ({ id: `cot${n}`, negocio_id: id, cliente_id: null, numero: n, estado: "borrador", moneda: "COP", incluye_iva: true, iva_pct: 19, validez_hasta: addDays(hoy, 15), condiciones: "50 % para empezar y 50 % al entregar. Incluye dos rondas de cambios.", subtotal: 0, iva: 0, total: 0, proyecto_id: null, created_at: `${addDays(hoy, -30 + n * 4)}T15:00:00.000Z`, ...p });
  const it = (cid: string, i: number, descripcion: string, cantidad: number, valor_unitario: number) => ({ id: `${cid}-i${i}`, cotizacion_id: cid, descripcion, cantidad, valor_unitario, orden: i });
  const items = [
    it("cot1", 0, "Diseño de logo y manual de marca", 1, 180_000_000), it("cot1", 1, "Piezas para redes (paquete de 12)", 1, 60_000_000),
    it("cot2", 0, "Rediseño de la página web", 1, 320_000_000), it("cot2", 1, "Fotografía de producto (horas)", 6, 12_000_000),
    it("cot3", 0, "Campaña de Navidad: concepto y piezas", 1, 150_000_000),
    it("cot4", 0, "Video institucional de 60 segundos", 1, 240_000_000),
    it("cot5", 0, "Señalética de la clínica", 1, 95_000_000), it("cot5", 1, "Instalación", 1, 20_000_000),
  ];
  const conTotales = (c: Cotizacion) => ({ ...c, ...totalesCotizacion(items.filter((i) => i.cotizacion_id === c.id), c.incluye_iva, c.iva_pct) });
  const cotizaciones = [
    cot(5, { cliente_id: "c3", estado: "borrador" }),
    cot(4, { cliente_id: "c2", estado: "enviada", validez_hasta: addDays(hoy, 6) }),
    cot(3, { cliente_id: "c4", estado: "rechazada" }),
    cot(2, { cliente_id: "c3", estado: "aprobada", proyecto_id: "pj2" }),
    cot(1, { cliente_id: "c1", estado: "aprobada", proyecto_id: "pj1" }),
  ].map(conTotales);
  const proyectos = [
    { id: "pj1", negocio_id: id, cliente_id: "c1", nombre: "Marca Café La Loma", estado: "activo" as const, fecha_inicio: addDays(hoy, -24), fecha_fin: addDays(hoy, 10), cotizacion_id: "cot1", created_at: `${addDays(hoy, -24)}T15:00:00.000Z` },
    { id: "pj2", negocio_id: id, cliente_id: "c3", nombre: "Web Clínica Sonrisa", estado: "activo" as const, fecha_inicio: addDays(hoy, -12), fecha_fin: addDays(hoy, 25), cotizacion_id: "cot2", created_at: `${addDays(hoy, -12)}T15:00:00.000Z` },
  ];
  const finanzas = cotizaciones.filter((c) => c.proyecto_id).map((c) => ({ proyecto_id: c.proyecto_id!, presupuesto: c.total, moneda: "COP", tarifa_hora: null }));
  const tarea = (i: number, proyecto_id: string, titulo: string, responsable: string, estadoT: "pendiente" | "en_curso" | "hecha", vence: number) => ({ id: `ta${i}`, negocio_id: id, proyecto_id, titulo, responsable_id: m(responsable), vence_en: addDays(hoy, vence), estado: estadoT, orden: i });
  const tareas = [
    tarea(1, "pj1", "Bocetos del logo", "demo-sofi", "hecha", -10), tarea(2, "pj1", "Manual de marca", "demo-sofi", "en_curso", 4), tarea(3, "pj1", "Presentación al cliente", "demo-ana", "pendiente", 8),
    tarea(4, "pj2", "Mapa del sitio y textos", "demo-leo", "hecha", -5), tarea(5, "pj2", "Diseño de la página de inicio", "demo-sofi", "pendiente", 9), tarea(6, "pj2", "Sesión de fotos", "demo-leo", "pendiente", 3),
  ];
  const hora = (i: number, miembro: string, proyecto_id: string, dias: number, minutos: number, nota: string) => ({ id: `rh${i}`, negocio_id: id, miembro_id: m(miembro), proyecto_id, inicio: null, fin: null, minutos, nota, origen: "manual" as const, created_at: `${addDays(hoy, -dias)}T17:00:00.000Z` });
  const horas = [
    hora(1, "demo-sofi", "pj1", 20, 240, "Bocetos"), hora(2, "demo-sofi", "pj1", 18, 180, "Bocetos, segunda ronda"), hora(3, "demo-ana", "pj1", 17, 90, "Revisión con el cliente"),
    hora(4, "demo-sofi", "pj1", 6, 300, "Manual de marca"), hora(5, "demo-leo", "pj2", 9, 360, "Mapa del sitio"), hora(6, "demo-leo", "pj2", 4, 150, "Textos"), hora(7, "demo-ana", "pj2", 2, 60, "Llamada de arranque"),
    // Hoy, con cronómetro (para «¿Quién está en qué hoy?»)
    ...([
      [8, "demo-ana", "pj1", "08:00", "09:30", "Revisión de bocetos"],
      [9, "demo-sofi", "pj1", "08:30", "11:00", "Piezas para redes"],
      [10, "demo-leo", "pj2", "09:00", "10:30", "Maqueta del inicio"],
      [11, "demo-ana", "pj2", "14:00", "15:00", "Llamada con la clínica"],
      [12, "demo-leo", "pj2", "11:00", null, "Textos del sitio"],
    ] as const).map(([i, miembro, proyecto_id, ini, fin, nota]) => {
      const inicio = new Date(`${hoy}T${ini}:00-05:00`).toISOString();
      const cierre = fin ? new Date(`${hoy}T${fin}:00-05:00`).toISOString() : null;
      return { id: `rh${i}`, negocio_id: id, miembro_id: m(miembro), proyecto_id, inicio, fin: cierre, minutos: cierre ? Math.round((Date.parse(cierre) - Date.parse(inicio)) / 60000) : 0, nota, origen: "cronometro" as const, created_at: inicio };
    }),
  ];
  const costos = [
    { miembro_id: m("demo-ana"), costo_hora: 9_000_000 },
    { miembro_id: m("demo-leo"), costo_hora: 5_500_000 },
    { miembro_id: m("demo-sofi"), costo_hora: 3_200_000 },
  ];
  return { cotizaciones, items, proyectos, finanzas, tareas, horas, costos };
}

/** Nómina del demo: el pago y el costo salen de la misma calculadora que usa la app */
function pagosDemo(negocioId: string, hoy: string, tienda: boolean): DatosPagos {
  const P = parametrosEnFecha(datosReferencia.parametros, [...CLAVES_COSTO_EMPLEADO, "salud_trabajador_pct", "pension_trabajador_pct"], hoy).P;
  const smlmv = Math.round((P.smlmv ?? 1_750_905) * 100);
  const emp = (id: string, nombre: string, cargo: string, salario: number, frecuencia: Empleado["frecuencia"], referencia: string, miembro: string | null): Empleado => {
    const c = calcularPagoEmpleado(salario, frecuencia, 1, false, P);
    return { id, negocio_id: negocioId, nombre, cargo, salario, auxilio: c.auxilio, pago_neto: c.pagoNeto, costo_mensual: c.costoMensual, frecuencia, dia_pago: 30, arl_clase: 1, exonerado: false, referencia_pago: referencia, miembro_id: miembro ? `m-${negocioId}-${miembro}` : null, activo: true };
  };
  const empleados = tienda
    ? [emp("em-yeison", "Yeison", "Vendedor de mostrador", smlmv, "quincenal", "Nequi 320 555 0142", "demo-yeison"), emp("em-marta", "Marta", "Administradora", 260_000_000, "mensual", "Bancolombia ahorros 123-456789-01", "demo-marta")]
    : [emp("em-leo", "Leo", "Productor", 450_000_000, "mensual", "Davivienda ahorros 0570-1234-5678", "demo-leo"), emp("em-sofi", "Sofi", "Diseñadora junior", 220_000_000, "quincenal", "Llave @sofidiseña", "demo-sofi")];
  // Lo de los últimos 45 días ya se pagó, menos lo de esta semana (para que haya algo por pagar)
  const pagos = empleados.flatMap((e) =>
    fechasPagoEmpleado(e, addDays(hoy, -45), addDays(hoy, -6)).map((f) => ({ id: `pn-${e.id}-${f.periodo}`, empleado_id: e.id, periodo: f.periodo, concepto: f.concepto, monto: e.pago_neto, pagado_en: f.fecha, movimiento_id: null })),
  );
  return { empleados, pagos };
}

/** Como negocio.caja_permitida (1012) */
function exigirCaja(cajaId: string) {
  const caja = estado.ventas.cajas.find((c) => c.id === cajaId);
  if (!caja || puede(yo().rol, "editar_dinero")) return;
  if (!cajaPermitida(estado.ventas.asignaciones, yo().id, caja)) throw new ErrorNegocio("Esa caja no te toca. Pídele al dueño que te la asigne.");
}

function exigirVender() {
  if (!puedeVender(yo())) throw new ErrorNegocio("Sin permiso para registrar ventas en este negocio");
}

function saldoFiadoDemo(fiadoId: string): number {
  const fi = estado.fiado.fiados.find((x) => x.id === fiadoId);
  if (!fi) return 0;
  return fi.total - estado.fiado.abonos.filter((a) => a.fiado_id === fiadoId && !a.anulado_en).reduce((t, a) => t + a.monto, 0);
}

const movimientoDePago = new Map<string, string>();

/** Como el disparador de 1003: cada ingreso en COP aparta el % del bolsillo */
function agregarMovimiento(m: Omit<Movimiento, "negocio_id" | "created_at" | "monto_cop"> & Partial<Pick<Movimiento, "monto_cop" | "created_at">>) {
  const completo: Movimiento = { negocio_id: estado.negocio.id, monto_cop: null, created_at: new Date().toISOString(), ...m };
  estado.finanzas.movimientos.unshift(completo);
  const pct = estado.finanzas.config.porcentaje_apartar;
  const base = completo.moneda === "COP" ? completo.monto : completo.monto_cop;
  if (completo.tipo === "ingreso" && !completo.es_fijo && base && pct > 0) {
    estado.finanzas.bolsillo.push({ id: `b-${completo.id}`, movimiento_id: completo.id, porcentaje: pct, monto_apartado: Math.round((base * pct) / 100), fecha: completo.fecha });
  }
}

function quitarMovimiento(id: string) {
  estado.finanzas.movimientos = estado.finanzas.movimientos.filter((x) => x.id !== id);
  estado.finanzas.bolsillo = estado.finanzas.bolsillo.filter((b) => b.movimiento_id !== id);
}

/** Como el servidor: el estado del cobro sale de sus pagos (salvo «anulado») */
function recalcular(cobroId: string) {
  const k = estado.cartera.cobros.find((x) => x.id === cobroId);
  if (!k || k.estado === "anulado") return;
  const pagado = estado.cartera.pagos.filter((p) => p.cobro_id === cobroId).reduce((s, p) => s + p.monto, 0);
  k.estado = pagado >= k.monto ? "pagado" : pagado > 0 ? "abonado" : "pendiente";
}

/** Solo para pruebas: vuelve al estado inicial */
export function reiniciarDemo() {
  estados = estadosIniciales();
  actual = null;
  estado = estados[DEMO_NEGOCIO_ID];
  parametros = parametrosIniciales();
}
