import { iconoMarca } from "@/lib/avisos/iconoMarca";

const TAMANOS = [96, 180, 192, 512];

/** Los 4 tamaños se generan al compilar (solo web: la app nativa usa sus propios íconos) */
export function generateStaticParams() {
  return TAMANOS.map((t) => ({ tam: String(t) }));
}

/** GET /icono/192 → PNG del ícono de la app (para el manifiesto y los avisos) */
// Tipo escrito a mano (no RouteContext): en la build nativa esta ruta no existe y Next no genera ese tipo
export async function GET(_req: Request, ctx: { params: Promise<{ tam: string }> }) {
  const { tam } = await ctx.params;
  const n = Number(tam);
  if (!TAMANOS.includes(n)) return new Response("Tamaño no disponible", { status: 404 });
  const img = iconoMarca(n);
  img.headers.set("cache-control", "public, max-age=86400, immutable");
  return img;
}
