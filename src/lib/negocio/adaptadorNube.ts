/**
 * Negocio en Supabase. Usa el MISMO proyecto que la sincronización de Personal, pero solo el
 * esquema `negocio` (decisión P5). La sesión de Negocio no enciende la sincronización de Personal.
 */
import { getSupabase } from "@/lib/supabase";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import type { DatosNegocio, Invitacion, Miembro, Negocio, ResumenNegocio, VistaInvitacion } from "./tipos";

async function db() {
  return (await getSupabase()).schema("negocio");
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
    return exigir<ResumenNegocio[]>(await (await db()).rpc("mis_negocios")) ?? [];
  },

  async crearNegocio(nombre, tipo, tratamientoVersion) {
    return exigir<string>(await (await db()).rpc("crear_negocio", { p_nombre: nombre, p_tipo: tipo, p_tratamiento_version: tratamientoVersion }));
  },

  async cargar(negocioId): Promise<DatosNegocio> {
    const s = await db();
    const sesion = await this.sesion();
    if (!sesion) throw new ErrorNegocio("AUTH_REQUIRED");
    const negocio = exigir<Negocio>(await s.from("negocios").select("*").eq("id", negocioId).single());
    const miembros = exigir<Miembro[]>(await s.from("miembros").select("*").eq("negocio_id", negocioId).is("deleted_at", null).order("unido_en"));
    const yo = miembros.find((m) => m.user_id === sesion.userId);
    if (!yo) throw new ErrorNegocio("No eres parte de este negocio.");
    // La RLS solo entrega invitaciones a dueño y administradores; a los demás les llega una lista vacía
    const invitaciones = exigir<Invitacion[]>(
      await s.from("invitaciones").select("id, negocio_id, rol, correo, vence_en, contador_vence_en, aceptada_en, revocada_en, created_at").eq("negocio_id", negocioId).order("created_at", { ascending: false }),
    );
    return { negocio, yo, miembros: miembros.filter((m) => m.activo), invitaciones };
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

  async cerrarSesion() {
    await (await getSupabase()).auth.signOut();
  },
};
