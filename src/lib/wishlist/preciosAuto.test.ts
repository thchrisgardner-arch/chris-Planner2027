import { describe, expect, it } from "vitest";
import { cambioPrecio, debeRevisar, precioNuevo } from "./preciosAuto";

const ahora = new Date("2026-12-18T15:00:00Z");

describe("precios de la Wishlist al día", () => {
  it("revisa solo deseos pendientes con enlace, una vez al día", () => {
    const w = { link: "https://www.falabella.com.co/p/1", status: "en_consideracion" as const };
    expect(debeRevisar(w, undefined, ahora)).toBe(true);
    expect(debeRevisar(w, { revisado: "2026-12-18T10:00:00Z" }, ahora)).toBe(false);
    expect(debeRevisar(w, { revisado: "2026-12-17T14:00:00Z" }, ahora)).toBe(true);
    expect(debeRevisar({ ...w, status: "comprado" }, undefined, ahora)).toBe(false);
    expect(debeRevisar({ ...w, link: null }, undefined, ahora)).toBe(false);
  });

  it("guarda el precio nuevo solo si cambió y viene en la misma moneda", () => {
    const cop = { price: 1_200_000, currency: null };
    expect(precioNuevo(cop, { price: 1_099_900.4, currency: "COP" })).toBe(1_099_900);
    expect(precioNuevo(cop, { price: 1_200_000, currency: "COP" })).toBeNull();
    expect(precioNuevo(cop, { price: 299, currency: "USD" })).toBeNull();
    expect(precioNuevo(cop, { price: null, currency: null })).toBeNull();
    expect(precioNuevo({ price: 199.99, currency: "USD" }, { price: 179.994, currency: "USD" })).toBe(179.99);
  });

  it("dice si bajó o subió y cuánto", () => {
    expect(cambioPrecio({ price: 900 }, { revisado: "x", anterior: 1000 })).toEqual({ bajo: true, diferencia: 100, anterior: 1000 });
    expect(cambioPrecio({ price: 1100 }, { revisado: "x", anterior: 1000 })?.bajo).toBe(false);
    expect(cambioPrecio({ price: 1000 }, { revisado: "x" })).toBeNull();
  });
});
