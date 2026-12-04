/**
 * Límite de uso para las APIs que cuestan dinero (solo servidor). Hoy lo usa /api/centavo (Claude).
 *  - Origen: solo pedidos desde la propia web (mismo host) o desde las apps instaladas (iPhone: capacitor://localhost;
 *    Windows: http://tauri.localhost).
 *  - Cupos: por dispositivo/IP por hora y un tope total por día para toda la app.
 * Los contadores viven en Upstash Redis (las mismas variables que los avisos). Sin Redis, o si Redis falla,
 * cuentan en la memoria del servidor: protege menos, pero la app sigue respondiendo.
 */
import { createHash } from "node:crypto";

const ORIGENES_APPS = new Set(["capacitor://localhost", "http://tauri.localhost"]);

/** true si el pedido viene de la propia web o de una app instalada */
export function origenPermitido(request: Request): boolean {
  const origen = request.headers.get("origin");
  if (!origen) return false;
  if (ORIGENES_APPS.has(origen)) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return !!host && new URL(origen).host === host;
  } catch {
    return false;
  }
}

/** Identificador anónimo del cliente (hash de la IP; la IP no se guarda) */
export function clienteDe(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "sin-ip";
  return createHash("sha256").update(`poku:${ip}`).digest("hex").slice(0, 20);
}

/** Suma 1 a la clave y devuelve el total; la clave vence a los `segundos` (aprox.) */
export interface Contador {
  sumar(clave: string, segundos: number): Promise<number>;
}

/** Contador en memoria (desarrollo, pruebas y respaldo si Redis falla) */
export function contadorEnMemoria(ahora: () => number = Date.now): Contador {
  const mapa = new Map<string, { n: number; vence: number }>();
  return {
    async sumar(clave, segundos) {
      const t = ahora();
      const actual = mapa.get(clave);
      if (!actual || actual.vence <= t) {
        if (mapa.size > 5000) for (const [k, v] of mapa) if (v.vence <= t) mapa.delete(k);
        mapa.set(clave, { n: 1, vence: t + segundos * 1000 });
        return 1;
      }
      actual.n += 1;
      return actual.n;
    },
  };
}

const memoria = contadorEnMemoria();

function contadorRedis(url: string, token: string): Contador {
  return {
    async sumar(clave, segundos) {
      const r = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify([
          ["INCR", clave],
          // La clave ya lleva la hora o el día, así que renovar el vencimiento en cada uso no cambia el cupo
          ["EXPIRE", clave, segundos],
        ]),
        cache: "no-store",
      });
      if (!r.ok) throw new Error(`Redis ${r.status}`);
      const [incr] = (await r.json()) as { result?: unknown; error?: string }[];
      if (incr?.error || typeof incr?.result !== "number") throw new Error("Redis sin resultado");
      return incr.result;
    },
  };
}

/** Contador del servidor: Redis si está configurado; si no (o si falla), memoria */
export function contadorServidor(): Contador {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return memoria;
  const redis = contadorRedis(url, token);
  return {
    async sumar(clave, segundos) {
      try {
        return await redis.sumar(clave, segundos);
      } catch {
        return memoria.sumar(clave, segundos);
      }
    },
  };
}

export interface Cupos {
  /** Pedidos por cliente en una hora */
  porHora: number;
  /** Pedidos de toda la app en un día (tope de gasto) */
  porDia: number;
}

export type Resultado = { ok: true } | { ok: false; motivo: "cliente" | "total"; reintentarEn: number };

/** Cuenta un pedido de `cliente` en el servicio `nombre` y dice si entra en los cupos */
export async function consumirCupo(contador: Contador, nombre: string, cliente: string, cupos: Cupos, ahora = Date.now()): Promise<Resultado> {
  const hora = Math.floor(ahora / 3_600_000);
  const dia = Math.floor(ahora / 86_400_000);
  const delCliente = await contador.sumar(`poku:limite:${nombre}:h${hora}:${cliente}`, 3600);
  if (delCliente > cupos.porHora) return { ok: false, motivo: "cliente", reintentarEn: Math.ceil(((hora + 1) * 3_600_000 - ahora) / 1000) };
  const total = await contador.sumar(`poku:limite:${nombre}:d${dia}`, 86_400);
  if (total > cupos.porDia) return { ok: false, motivo: "total", reintentarEn: Math.ceil(((dia + 1) * 86_400_000 - ahora) / 1000) };
  return { ok: true };
}

/** Lee un número entero positivo de una variable de entorno, o el valor por defecto */
export function enteroEnv(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : porDefecto;
}
