/**
 * Modo demo del negocio (?demo=1&espacio=negocio): «Estudio Ejemplo» en memoria.
 * No toca Supabase, ni localStorage de Personal, ni pide login. Se reinicia al recargar.
 * «Ver como» permite recorrer la app con cada rol para probar los permisos.
 */
import { addDays, todayISO } from "@/utils/dates";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import { puede } from "./permisos";
import type { Cartera, Cliente, Cobro, DatosNegocio, Invitacion, Miembro, Negocio, Rol, RolInvitable } from "./tipos";

const CLAVE_ROL = "poku:negocio-demo-rol";
export const DEMO_NEGOCIO_ID = "demo-estudio";

/** Personas del demo: tres del equipo y un contador con acceso de solo lectura */
export const DEMO_PERSONAS: { rol: Rol; userId: string; nombre: string }[] = [
  { rol: "dueno", userId: "demo-ana", nombre: "Ana" },
  { rol: "admin", userId: "demo-leo", nombre: "Leo" },
  { rol: "miembro", userId: "demo-sofi", nombre: "Sofi" },
  { rol: "contador", userId: "demo-camilo", nombre: "Camilo" },
];

export function rolDemo(): Rol {
  if (typeof window === "undefined") return "dueno";
  const v = window.sessionStorage.getItem(CLAVE_ROL);
  return v === "admin" || v === "miembro" || v === "contador" ? v : "dueno";
}

export function cambiarRolDemo(rol: Rol) {
  window.sessionStorage.setItem(CLAVE_ROL, rol);
}

/** Cartera del demo: cinco clientes y un cobro en cada estado del semáforo */
function carteraEjemplo(hoy: string): Cartera {
  const creado = `${addDays(hoy, -60)}T15:00:00.000Z`;
  const cliente = (id: string, nombre: string, whatsapp: string, extra: Partial<Cliente> = {}): Cliente => ({
    id,
    negocio_id: DEMO_NEGOCIO_ID,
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
    negocio_id: DEMO_NEGOCIO_ID,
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

function estadoInicial() {
  const hoy = todayISO();
  const ahora = new Date().toISOString();
  const negocio: Negocio = {
    id: DEMO_NEGOCIO_ID,
    nombre: "Estudio Ejemplo",
    tipo: "estudio",
    moneda_base: "COP",
    llave_breb: "@estudioejemplo",
    qr_cobro_path: null,
    dueno_id: "demo-ana",
    ocultar_sueldo_admins: true,
    tratamiento_aceptado_en: ahora,
    tratamiento_version: "demo",
    created_at: ahora,
  };
  const miembros: Miembro[] = DEMO_PERSONAS.map((p, i) => ({
    id: `m-${p.userId}`,
    negocio_id: DEMO_NEGOCIO_ID,
    user_id: p.userId,
    rol: p.rol,
    nombre_visible: p.nombre,
    activo: true,
    unido_en: `${addDays(hoy, -120 + i * 20)}T15:00:00.000Z`,
  }));
  const invitaciones: Invitacion[] = [
    {
      id: "inv-1",
      negocio_id: DEMO_NEGOCIO_ID,
      rol: "miembro",
      correo: null,
      vence_en: `${addDays(hoy, 5)}T23:59:00.000Z`,
      contador_vence_en: null,
      aceptada_en: null,
      revocada_en: null,
      created_at: `${addDays(hoy, -2)}T14:00:00.000Z`,
    },
  ];
  return { negocio, miembros, invitaciones, cartera: carteraEjemplo(hoy), borrado: false };
}

let estado = estadoInicial();
let secuencia = 0;

function yo(): Miembro {
  const p = DEMO_PERSONAS.find((x) => x.rol === rolDemo())!;
  return estado.miembros.find((m) => m.user_id === p.userId)!;
}

function exigir(accion: Parameters<typeof puede>[1]) {
  if (!puede(yo().rol, accion)) throw new ErrorNegocio("No tienes permiso para hacer esto en este negocio.");
}

export const adaptadorDemo: AdaptadorNegocio = {
  modo: "demo",

  async sesion() {
    const p = DEMO_PERSONAS.find((x) => x.rol === rolDemo())!;
    return { userId: p.userId, email: `${p.nombre.toLowerCase()}@ejemplo.co` };
  },

  async misNegocios() {
    return estado.borrado ? [] : [{ id: DEMO_NEGOCIO_ID, nombre: estado.negocio.nombre, rol: rolDemo() }];
  },

  async crearNegocio(nombre) {
    // En el demo se «crea» reemplazando el ejemplo, para poder probar la pantalla
    estado = estadoInicial();
    estado.negocio.nombre = nombre.trim();
    cambiarRolDemo("dueno");
    return DEMO_NEGOCIO_ID;
  },

  async cargar(): Promise<DatosNegocio> {
    if (estado.borrado) throw new ErrorNegocio("Este negocio ya no existe.");
    const r = yo().rol;
    return {
      negocio: { ...estado.negocio },
      yo: { ...yo() },
      // Como la RLS: el contador no ve el equipo; las invitaciones solo las ven dueño y admin
      miembros: r === "contador" ? [{ ...yo() }] : estado.miembros.filter((m) => m.activo).map((m) => ({ ...m })),
      invitaciones: puede(r, "gestionar_equipo") ? estado.invitaciones.map((i) => ({ ...i })) : [],
      // Como la RLS: la cartera solo para quien ve dinero; los recordatorios, solo dueño y admin
      cartera: puede(r, "ver_dinero")
        ? {
            ...structuredClone(estado.cartera),
            recordatorios: puede(r, "editar_dinero") ? structuredClone(estado.cartera.recordatorios) : [],
          }
        : null,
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
      negocio_id: DEMO_NEGOCIO_ID,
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
    return DEMO_NEGOCIO_ID;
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
    estado.cartera.clientes.push({ ...datos, id, negocio_id: DEMO_NEGOCIO_ID, created_at: new Date().toISOString() });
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
    estado.cartera.cobros.push({ ...datos, id, negocio_id: DEMO_NEGOCIO_ID, estado: "pendiente", created_at: new Date().toISOString() });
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
    estado.cartera.pagos.push({ id: `p-${++secuencia}`, cobro_id: cobroId, monto, moneda: k.moneda, fecha: fecha ?? todayISO(), created_at: new Date().toISOString() });
    recalcular(cobroId);
  },

  async deshacerPago(pagoId) {
    exigir("editar_dinero");
    const p = estado.cartera.pagos.find((x) => x.id === pagoId);
    estado.cartera.pagos = estado.cartera.pagos.filter((x) => x.id !== pagoId);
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
};

/** Como el servidor: el estado del cobro sale de sus pagos (salvo «anulado») */
function recalcular(cobroId: string) {
  const k = estado.cartera.cobros.find((x) => x.id === cobroId);
  if (!k || k.estado === "anulado") return;
  const pagado = estado.cartera.pagos.filter((p) => p.cobro_id === cobroId).reduce((s, p) => s + p.monto, 0);
  k.estado = pagado >= k.monto ? "pagado" : pagado > 0 ? "abonado" : "pendiente";
}

/** Solo para pruebas: vuelve al estado inicial */
export function reiniciarDemo() {
  estado = estadoInicial();
}
