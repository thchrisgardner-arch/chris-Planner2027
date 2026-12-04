import { describe, expect, it } from "vitest";
import { clienteDe, consumirCupo, contadorEnMemoria, enteroEnv, origenPermitido } from "./limiteUso";

const pedido = (h: Record<string, string>) => new Request("https://app.ejemplo.com/api/centavo", { method: "POST", headers: h });

describe("origenPermitido", () => {
  it("acepta la propia web y las apps instaladas", () => {
    expect(origenPermitido(pedido({ origin: "https://app.ejemplo.com", host: "app.ejemplo.com" }))).toBe(true);
    expect(origenPermitido(pedido({ origin: "https://app.ejemplo.com", host: "interno", "x-forwarded-host": "app.ejemplo.com" }))).toBe(true);
    expect(origenPermitido(pedido({ origin: "capacitor://localhost", host: "app.ejemplo.com" }))).toBe(true);
    expect(origenPermitido(pedido({ origin: "http://tauri.localhost", host: "app.ejemplo.com" }))).toBe(true);
  });
  it("rechaza otros sitios y pedidos sin origen", () => {
    expect(origenPermitido(pedido({ origin: "https://otro.com", host: "app.ejemplo.com" }))).toBe(false);
    expect(origenPermitido(pedido({ host: "app.ejemplo.com" }))).toBe(false);
    expect(origenPermitido(pedido({ origin: "null", host: "app.ejemplo.com" }))).toBe(false);
    expect(origenPermitido(pedido({ origin: "https://tauri.localhost.otro.com", host: "app.ejemplo.com" }))).toBe(false);
  });
});

describe("clienteDe", () => {
  it("usa la primera IP y no la guarda en claro", () => {
    const a = clienteDe(pedido({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }));
    expect(a).toBe(clienteDe(pedido({ "x-forwarded-for": "1.2.3.4" })));
    expect(a).not.toContain("1.2.3.4");
    expect(a).not.toBe(clienteDe(pedido({ "x-forwarded-for": "5.6.7.8" })));
  });
});

describe("consumirCupo", () => {
  const cupos = { porHora: 3, porDia: 5 };
  const t0 = Date.UTC(2026, 11, 4, 10, 15);

  it("deja pasar hasta el cupo por hora del cliente y luego frena", async () => {
    const c = contadorEnMemoria(() => t0);
    for (let i = 0; i < 3; i++) expect((await consumirCupo(c, "centavo", "a", cupos, t0)).ok).toBe(true);
    const r = await consumirCupo(c, "centavo", "a", cupos, t0);
    expect(r).toEqual({ ok: false, motivo: "cliente", reintentarEn: 45 * 60 });
  });

  it("frena a todos al llegar al tope del día", async () => {
    const c = contadorEnMemoria(() => t0);
    for (const cl of ["a", "a", "a", "b", "b"]) expect((await consumirCupo(c, "centavo", cl, cupos, t0)).ok).toBe(true);
    const r = await consumirCupo(c, "centavo", "c", cupos, t0);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.motivo).toBe("total");
  });

  it("la hora siguiente vuelve a tener cupo", async () => {
    let t = t0;
    const c = contadorEnMemoria(() => t);
    for (let i = 0; i < 3; i++) await consumirCupo(c, "centavo", "a", cupos, t);
    expect((await consumirCupo(c, "centavo", "a", cupos, t)).ok).toBe(false);
    t = t0 + 60 * 60_000;
    expect((await consumirCupo(c, "centavo", "a", { porHora: 3, porDia: 100 }, t)).ok).toBe(true);
  });
});

describe("enteroEnv", () => {
  it("usa el valor si es entero positivo", () => {
    expect(enteroEnv("20", 15)).toBe(20);
    expect(enteroEnv(undefined, 15)).toBe(15);
    expect(enteroEnv("abc", 15)).toBe(15);
    expect(enteroEnv("-3", 15)).toBe(15);
    expect(enteroEnv("2.5", 15)).toBe(15);
  });
});
