/**
 * Lee un link de cobro para la página pública /pagar/<token>, SIN sesión.
 *  - Demo: el token lleva sus datos (demo.<base64>).
 *  - Nube: referencia.ver_link_cobro (función pública que entrega solo lo mínimo para pagar).
 */
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { decodificarLinkDemo, esTokenDemo } from "./cobrar";
import type { VistaLinkCobro } from "./tipos";

export async function verLinkPublico(token: string): Promise<VistaLinkCobro | null> {
  if (esTokenDemo(token)) return decodificarLinkDemo(token);
  if (!isSupabaseConfigured) return null;
  const { data, error } = await (await getSupabase()).schema("referencia").rpc("ver_link_cobro", { p_token: token });
  if (error) throw new Error(error.message);
  const fila = (data as VistaLinkCobro[] | null)?.[0];
  return fila ? { ...fila, monto: Number(fila.monto), medios: fila.medios ?? [] } : null;
}
