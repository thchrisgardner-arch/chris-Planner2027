import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_NEGOCIO_ID, DEMO_TIENDA_ID, adaptadorDemo, cambiarRolDemo, reiniciarDemo, rolDemo } from "./demo";

describe("demo con dos negocios", () => {
  beforeEach(() => {
    // Almacén mínimo en memoria (el demo guarda el rol de «Ver como» en sessionStorage)
    const m = new Map<string, string>();
    const sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() };
    Object.assign(globalThis, { window: { sessionStorage } });
    reiniciarDemo();
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("lista Estudio Ejemplo (servicios) y Tienda Doña Rosa (productos)", async () => {
    const lista = await adaptadorDemo.misNegocios();
    expect(lista.map((n) => [n.nombre, n.tipo_venta])).toEqual([
      ["Estudio Ejemplo", "servicios"],
      ["Tienda Doña Rosa", "productos"],
    ]);
    expect(lista[1].modulos_activos.caja_dia).toBe(true);
    expect(lista[0].modulos_activos.caja_dia).toBe(false);
  });

  it("la tienda tiene a Yeison, miembro que registra ventas", async () => {
    await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    const d = await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    expect(d.yo.nombre_visible).toBe("Rosa");
    const yeison = d.miembros.find((m) => m.nombre_visible === "Yeison")!;
    expect(yeison.rol).toBe("miembro");
    expect(yeison.puede_vender).toBe(true);
  });

  it("al cambiar de negocio se vuelve a ver como la dueña", async () => {
    await adaptadorDemo.cargar(DEMO_NEGOCIO_ID);
    cambiarRolDemo("miembro");
    await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    expect(rolDemo()).toBe("dueno");
  });

  it("el miembro no se activa el permiso de vender; la dueña sí se lo da", async () => {
    const d = await adaptadorDemo.cargar(DEMO_NEGOCIO_ID);
    const sofi = d.miembros.find((m) => m.rol === "miembro")!;
    cambiarRolDemo("miembro");
    await expect(adaptadorDemo.cambiarPuedeVender(sofi.id, true)).rejects.toThrow();
    cambiarRolDemo("dueno");
    await adaptadorDemo.cambiarPuedeVender(sofi.id, true);
    expect((await adaptadorDemo.cargar(DEMO_NEGOCIO_ID)).miembros.find((m) => m.id === sofi.id)!.puede_vender).toBe(true);
  });

  it("cambiar los módulos queda en el negocio", async () => {
    const d = await adaptadorDemo.cargar(DEMO_TIENDA_ID);
    await adaptadorDemo.actualizarNegocio(DEMO_TIENDA_ID, { modulos_activos: { ...d.negocio.modulos_activos, inventario: false } });
    expect((await adaptadorDemo.cargar(DEMO_TIENDA_ID)).negocio.modulos_activos.inventario).toBe(false);
  });

  it("parámetros: solo la dueña (admin de plataforma en el demo) edita, y las vigencias no se cruzan", async () => {
    await adaptadorDemo.cargar(DEMO_NEGOCIO_ID);
    const lista = await adaptadorDemo.parametrosLegales();
    const smlmv = lista.find((p) => p.clave === "smlmv")!;
    const base = { ...smlmv, id: undefined };
    await expect(adaptadorDemo.guardarParametro(null, { ...base, vigente_desde: "2026-06-01", vigente_hasta: null })).rejects.toThrow(/se cruza/);
    await adaptadorDemo.guardarParametro(null, { ...base, vigente_desde: "2027-01-01", vigente_hasta: "2027-12-31", valor: 1_900_000 });
    expect((await adaptadorDemo.parametrosLegales()).filter((p) => p.clave === "smlmv")).toHaveLength(2);
    cambiarRolDemo("admin");
    expect(await adaptadorDemo.soyAdminPlataforma()).toBe(false);
    await expect(adaptadorDemo.borrarParametro(smlmv.id)).rejects.toThrow();
  });
});
