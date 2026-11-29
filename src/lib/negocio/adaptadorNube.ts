/**
 * Negocio en Supabase. Usa el MISMO proyecto que la sincronización de Personal, pero solo el
 * esquema `negocio` (decisión P5). La sesión de Negocio no enciende la sincronización de Personal.
 */
import { getSupabase } from "@/lib/supabase";
import { ErrorNegocio, type AdaptadorNegocio } from "./adaptador";
import { puede } from "./permisos";
import type { Cartera, Cliente, Cobro, DatosNegocio, Invitacion, Miembro, Negocio, PagoCobro, RecordatorioCobro, ResumenNegocio, VistaInvitacion } from "./tipos";

const BUCKET = "negocio";
const rutaQr = (negocioId: string) => `${negocioId}/qr-cobro`;

/** Clientes, cobros, pagos y recordatorios (la RLS solo los entrega a quien ve dinero) */
async function cargarCartera(negocio: Negocio): Promise<Cartera> {
  const s = await db();
  const id = negocio.id;
  const [clientes, cobros, pagos, recordatorios] = await Promise.all([
    s.from("clientes").select("id, negocio_id, nombre, whatsapp, correo, tipo_documento, documento, notas, created_at").eq("negocio_id", id).is("deleted_at", null).order("nombre"),
    s.from("cobros").select("id, negocio_id, cliente_id, concepto, moneda, monto, vence_en, estado, created_at").eq("negocio_id", id).is("deleted_at", null).order("vence_en"),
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
    clientes: exigir<Cliente[]>(clientes),
    cobros: num(exigir<Cobro[]>(cobros)),
    pagos: num(exigir<PagoCobro[]>(pagos)),
    recordatorios: exigir<RecordatorioCobro[]>(recordatorios),
    qrUrl,
  };
}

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
    const cartera = puede(yo.rol, "ver_dinero") ? await cargarCartera(negocio) : null;
    return { negocio, yo, miembros: miembros.filter((m) => m.activo), invitaciones, cartera };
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
};
