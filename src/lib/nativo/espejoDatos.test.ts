import { describe, expect, it } from "vitest";
import { debeRestaurar, fotografiar, leerFoto, MARCA_ESPEJO, masReciente, restaurarEn, type FotoDatos } from "./espejoDatos";

/** localStorage de mentira (Map) con la misma interfaz */
function almacen(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    todo: () => Object.fromEntries(m),
  };
}

describe("espejo de datos", () => {
  it("fotografía todas las claves", () => {
    const s = almacen({ "lifeos:v1:transactions": "[1,2]", "lifeos:tema": "dark", [MARCA_ESPEJO]: "x" });
    const f = fotografiar(s, "2026-12-03T10:00:00Z");
    expect(f).toEqual({ version: 1, guardado: "2026-12-03T10:00:00Z", claves: { "lifeos:v1:transactions": "[1,2]", "lifeos:tema": "dark", [MARCA_ESPEJO]: "x" } });
  });

  it("no restaura si localStorage está intacto (tiene la marca)", () => {
    const foto: FotoDatos = { version: 1, guardado: "t", claves: { a: "1" } };
    expect(debeRestaurar(almacen({ [MARCA_ESPEJO]: "x" }), foto)).toBe(false);
  });

  it("restaura si iOS vació el almacenamiento y el archivo tiene datos", () => {
    const foto: FotoDatos = { version: 1, guardado: "t", claves: { a: "1", [MARCA_ESPEJO]: "x" } };
    const s = almacen();
    expect(debeRestaurar(s, foto)).toBe(true);
    restaurarEn(s, foto);
    expect(s.todo()).toEqual({ a: "1", [MARCA_ESPEJO]: "x" });
    // Ya restaurado: al recargar no vuelve a restaurar (sin bucles)
    expect(debeRestaurar(s, foto)).toBe(false);
  });

  it("primer arranque: sin archivo o archivo vacío no restaura", () => {
    expect(debeRestaurar(almacen(), null)).toBe(false);
    expect(debeRestaurar(almacen(), { version: 1, guardado: "t", claves: { [MARCA_ESPEJO]: "x" } })).toBe(false);
  });

  it("descarta archivos dañados o de otro formato", () => {
    expect(leerFoto(null)).toBeNull();
    expect(leerFoto("{a medias")).toBeNull();
    expect(leerFoto(JSON.stringify({ version: 2, claves: {} }))).toBeNull();
    expect(leerFoto(JSON.stringify({ version: 1, guardado: "t", claves: { a: "1" } }))?.claves).toEqual({ a: "1" });
  });

  it("elige la foto válida más reciente de los dos archivos", () => {
    const vieja: FotoDatos = { version: 1, guardado: "2026-12-01T00:00:00Z", claves: { a: "viejo" } };
    const nueva: FotoDatos = { version: 1, guardado: "2026-12-02T00:00:00Z", claves: { a: "nuevo" } };
    expect(masReciente(vieja, nueva)).toBe(nueva);
    expect(masReciente(nueva, vieja)).toBe(nueva);
    expect(masReciente(null, vieja)).toBe(vieja);
    expect(masReciente(null, null)).toBeNull();
  });
});
