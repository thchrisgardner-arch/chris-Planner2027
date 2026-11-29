import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { todayISO } from "@/utils/dates";
import { DEMO_NEGOCIO_ID, DEMO_TIENDA_ID, adaptadorDemo, cambiarRolDemo, reiniciarDemo } from "./demo";
import { hoyTeToca } from "./hoy";

describe("«Hoy te toca»", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    const sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() };
    Object.assign(globalThis, { window: { sessionStorage } });
    reiniciarDemo();
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("en la tienda: lo vencido primero, cada acción una sola vez", async () => {
    const d = await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    const items = hoyTeToca(d, todayISO());
    expect(items.length).toBeGreaterThan(2);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(items[0].urgencia).toBe("late");
    // El fiado atrasado de Don Carlos y el proveedor vencido aparecen
    expect(items.some((i) => i.tipo === "fiado" && i.titulo.startsWith("Don Carlos"))).toBe(true);
    expect(items.some((i) => i.tipo === "proveedor" && i.urgencia === "late")).toBe(true);
    // Pedir mercancía es UN solo ítem con todo lo que se acaba
    expect(items.filter((i) => i.tipo === "mercancia")).toHaveLength(1);
    // Ordenado: ningún «ok» antes de un «late»
    const pesos = items.map((i) => ({ late: 0, warn: 1, ok: 2 })[i.urgencia]);
    expect([...pesos].sort((a, b) => a - b)).toEqual(pesos);
  });

  it("si hay algo vencido, la lista nunca queda vacía", async () => {
    const d = await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    expect(hoyTeToca(d, todayISO()).filter((i) => i.urgencia === "late").length).toBeGreaterThan(0);
  });

  it("en el estudio aparecen mis tareas y los primeros pasos solo si faltan", async () => {
    const d = await adaptadorDemo.cargar(DEMO_NEGOCIO_ID);
    const items = hoyTeToca(d, todayISO());
    expect(items.some((i) => i.id === "paso-breb")).toBe(!d.negocio.llave_breb);
    expect(items.some((i) => i.id === "paso-equipo")).toBe(false);
  });

  it("el contador no ve acciones de gestión (pagos, mercancía ni primeros pasos)", async () => {
    await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    cambiarRolDemo("contador");
    const d = await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    const tipos = new Set(hoyTeToca(d, todayISO()).map((i) => i.tipo));
    expect(tipos.has("mercancia")).toBe(false);
    expect(tipos.has("paso")).toBe(false);
    expect(tipos.has("pago")).toBe(false);
  });
});
