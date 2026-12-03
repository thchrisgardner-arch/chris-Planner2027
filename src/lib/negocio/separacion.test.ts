/**
 * Cero mezcla entre espacios:
 *  1. Los tokens cobalt y status-* solo se usan en Negocio (Personal no cambia ni un píxel).
 *  2. El remapeo de color en Negocio solo toca tokens de interfaz, nunca los de los personajes.
 *  3. Usar el negocio (demo) no escribe ninguna clave de Personal (lifeos:*).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const RAIZ = join(__dirname, "..", "..");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.(tsx?|css)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });
}

/** Donde SÍ puede aparecer el cobalto: definiciones de tokens y el espacio Negocio */
const PERMITIDOS = [
  "app/globals.css",
  "components/asistentes/asistentes.css",
  "components/espacio/DondeTrabajas.tsx", // la tarjeta «Mi negocio», dentro de su propio data-espacio
  "components/graficas/graficas.css", // tokens de las gráficas por espacio (data-graf="negocio" toma el cobalto)
  "components/marca/degradado-vivo.css", // paleta «business» del degradado vivo (solo bajo data-paleta="business")
];
const esNegocio = (rel: string) => /^(modules|lib|app)\/negocio\//.test(rel);

describe("tokens del espacio Negocio", () => {
  it("cobalt y status-* no aparecen en ningún archivo de Personal", () => {
    const intrusos = archivos(RAIZ)
      .map((p) => relative(RAIZ, p).split(sep).join("/"))
      .filter((rel) => !esNegocio(rel) && !PERMITIDOS.includes(rel))
      .filter((rel) => /cobalt|--status-|status-(ok|warn|late)/.test(readFileSync(join(RAIZ, rel), "utf8")));
    expect(intrusos).toEqual([]);
  });

  it("en globals.css, los status-* y el remapeo viven solo bajo [data-espacio=\"negocio\"]", () => {
    const css = readFileSync(join(RAIZ, "app/globals.css"), "utf8");
    // Cada bloque con --status- o con var(--char-cobalt) debe tener un selector de negocio
    const bloques = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    for (const [, selector, cuerpo] of bloques) {
      if (/--status-|--char-cobalt/.test(cuerpo)) expect(selector).toContain('[data-espacio="negocio"]');
    }
  });

  it("el remapeo no toca a los personajes (--char-*)", () => {
    const css = readFileSync(join(RAIZ, "app/globals.css"), "utf8");
    const remapeo = [...css.matchAll(/\[data-espacio="negocio"\][^{]*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");
    expect(remapeo).not.toMatch(/^\s*--char-[\w-]+\s*:/m);
    // --color-brand-soft es color de texto: va a cobalt-ink (decisión del 28 nov 2026)
    expect(remapeo).toMatch(/--color-brand-soft:\s*var\(--char-cobalt-ink\)/);
  });
});

describe("almacenamiento separado", () => {
  const local = new Map<string, string>();
  const sesion = new Map<string, string>();
  const almacen = (m: Map<string, string>) => ({
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
  });

  beforeEach(() => {
    local.clear();
    sesion.clear();
    Object.assign(globalThis, { window: { localStorage: almacen(local), sessionStorage: almacen(sesion), location: { search: "?demo=1" } } });
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("usar el negocio en demo con cada rol no escribe ninguna clave de Personal", async () => {
    const { adaptadorDemo, cambiarRolDemo, reiniciarDemo } = await import("./demo");
    reiniciarDemo();
    for (const rol of ["dueno", "admin", "miembro", "contador"] as const) {
      cambiarRolDemo(rol);
      const lista = await adaptadorDemo.misNegocios();
      await adaptadorDemo.cargar(lista[0].id);
    }
    cambiarRolDemo("dueno");
    await adaptadorDemo.crearInvitacion("demo-estudio", "miembro");
    await adaptadorDemo.actualizarNegocio("demo-estudio", { llave_breb: "@nueva" });
    const claves = [...local.keys(), ...sesion.keys()];
    expect(claves.filter((k) => k.startsWith("lifeos"))).toEqual([]);
  });

  it("en el demo cada rol recibe solo lo suyo (igual que la RLS)", async () => {
    const { adaptadorDemo, cambiarRolDemo, reiniciarDemo } = await import("./demo");
    reiniciarDemo();
    cambiarRolDemo("contador");
    const c = await adaptadorDemo.cargar("demo-estudio");
    expect(c.miembros).toHaveLength(1);
    expect(c.invitaciones).toEqual([]);
    cambiarRolDemo("miembro");
    await expect(adaptadorDemo.crearInvitacion("demo-estudio", "admin")).rejects.toThrow(/permiso/);
    cambiarRolDemo("admin");
    await expect(adaptadorDemo.actualizarNegocio("demo-estudio", { ocultar_sueldo_admins: false })).rejects.toThrow(/permiso/);
    await expect(adaptadorDemo.borrarNegocio("demo-estudio")).rejects.toThrow(/permiso/);
  });
});
