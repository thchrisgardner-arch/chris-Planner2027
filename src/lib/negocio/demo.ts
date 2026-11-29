/**
 * Modo demo del negocio (?demo=1&espacio=negocio): «Estudio Ejemplo» en memoria.
 * No toca Supabase, ni localStorage de Personal, ni pide login. Se reinicia al recargar.
 * «Ver como» permite recorrer la app con cada rol para probar los permisos.
 */
import { addDays, todayISO } from "@/utils/dates";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import { puede } from "./permisos";
import type { DatosNegocio, Invitacion, Miembro, Negocio, Rol, RolInvitable } from "./tipos";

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

/** Clientes y cobros del demo (los usan N2 y N3): un cobro en cada estado del semáforo */
export function datosEjemplo(hoy = todayISO()) {
  return {
    clientes: [
      { id: "c1", nombre: "Café La Loma", whatsapp: "+573001112233" },
      { id: "c2", nombre: "Ferretería Norte", whatsapp: "+573002223344" },
      { id: "c3", nombre: "Clínica Sonrisa", whatsapp: "+573003334455" },
      { id: "c4", nombre: "Tienda Mora", whatsapp: "+573004445566" },
      { id: "c5", nombre: "Studio US", whatsapp: "+13055550123" },
    ],
    cobros: [
      { id: "k1", cliente_id: "c1", concepto: "Plan mensual de redes", moneda: "COP", monto: 85_000_000, vence_en: addDays(hoy, 20) },
      { id: "k2", cliente_id: "c2", concepto: "Catálogo impreso", moneda: "COP", monto: 120_000_000, vence_en: addDays(hoy, 4) },
      { id: "k3", cliente_id: "c3", concepto: "Rediseño de marca", moneda: "COP", monto: 240_000_000, vence_en: addDays(hoy, -12) },
      { id: "k4", cliente_id: "c4", concepto: "Tienda en línea", moneda: "COP", monto: 310_000_000, vence_en: addDays(hoy, -45) },
      { id: "k5", cliente_id: "c5", concepto: "Landing page", moneda: "USD", monto: 90_000, vence_en: addDays(hoy, 10) },
    ],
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
  return { negocio, miembros, invitaciones, borrado: false };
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
};

/** Solo para pruebas: vuelve al estado inicial */
export function reiniciarDemo() {
  estado = estadoInicial();
}
