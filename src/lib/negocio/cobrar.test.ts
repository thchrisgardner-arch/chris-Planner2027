import { describe, expect, it } from "vitest";
import { codificarLinkDemo, decodificarLinkDemo, estadoLink, mensajeLink, resumenLinks, urlLink, validarMedio } from "./cobrar";
import { comisionesPorTarifa, simularMedios } from "./costos";
import type { LinkCobro, TarifaNegocio, Venta, VistaLinkCobro } from "./tipos";

const HOY = "2026-11-29";

describe("medios de cobro", () => {
  it("Nequi: un celular colombiano, sin el +57", () => {
    expect(validarMedio("nequi", "300 123 4567")).toEqual({ ok: true, valor: "3001234567" });
    expect(validarMedio("nequi", "12345").ok).toBe(false);
  });
  it("los links de pasarela deben ser https", () => {
    expect(validarMedio("mercadopago", "https://mpago.la/abc").ok).toBe(true);
    expect(validarMedio("wompi", "http://wompi.co/x").ok).toBe(false);
    expect(validarMedio("bold", "javascript:alert(1)").ok).toBe(false);
  });
  it("la llave Bre-B se guarda tal cual", () => {
    expect(validarMedio("breb", " @minegocio ")).toEqual({ ok: true, valor: "@minegocio" });
    expect(validarMedio("breb", "").ok).toBe(false);
  });
});

describe("links de cobro", () => {
  const link = (p: Partial<LinkCobro>): LinkCobro => ({ id: "l", negocio_id: "n", token: "t", concepto: "Logo", monto: 45_000_000, cliente_id: null, vence_en: null, estado: "activo", pagado_en: null, medio_pago: null, anulado_en: null, creado_por: "u", created_at: "", ...p });
  it("un link activo con fecha pasada se ve vencido", () => {
    expect(estadoLink(link({ vence_en: "2026-11-28" }), HOY)).toBe("vencido");
    expect(estadoLink(link({ vence_en: HOY }), HOY)).toBe("activo");
    expect(estadoLink(link({ estado: "pagado", vence_en: "2026-11-01" }), HOY)).toBe("pagado");
  });
  it("resumen: por cobrar (sin vencidos) y lo cobrado este mes", () => {
    const r = resumenLinks([link({}), link({ vence_en: "2026-11-01" }), link({ estado: "pagado", pagado_en: "2026-11-20T15:00:00Z", monto: 10_000_000 }), link({ estado: "pagado", pagado_en: "2026-10-20T15:00:00Z" })], HOY);
    expect(r).toEqual({ porCobrar: 45_000_000, activos: 1, pagadosMes: 1, cobradoMes: 10_000_000 });
  });
  it("URL y mensaje para WhatsApp", () => {
    const url = urlLink("https://pokupoku.app/", "abc");
    expect(url).toBe("https://pokupoku.app/pagar/abc");
    const m = mensajeLink({ negocio: "Estudio Ejemplo", cliente: "Café La Loma", concepto: "el logo", monto: 45_000_000, url, vence: "2026-12-09" });
    expect(m).toContain("Hola, Café La Loma.");
    expect(m).toContain("por $450.000, hasta el 9 de diciembre:");
    expect(m).toContain(url);
  });
  it("el link del demo lleva sus datos y se lee en otra pestaña", () => {
    const v: VistaLinkCobro = { negocio_nombre: "Tienda Doña Rosa", concepto: "Pedido de útiles · ñandú", monto: 68_000_000, vence_en: null, estado: "activo", medios: [{ tipo: "breb", valor: "3011234567", etiqueta: null }] };
    const tok = codificarLinkDemo(v);
    expect(tok.startsWith("demo.")).toBe(true);
    expect(tok).not.toMatch(/[+/=]/);
    expect(decodificarLinkDemo(tok)).toEqual(v);
    expect(decodificarLinkDemo("demo.basura")).toBeNull();
    expect(decodificarLinkDemo("abc")).toBeNull();
  });
});

describe("costos", () => {
  const tarifas: TarifaNegocio[] = [
    { clave: "efectivo", medio: "efectivo", nombre: "Efectivo", pct: 0, fijo: 0, iva_sobre_comision: false, retencion_pct: 0, fecha_referencia: "", fuente: "", propia: false },
    { clave: "datafono_bold", medio: "tarjeta", nombre: "Datáfono Bold", pct: 2.69, fijo: 300, iva_sobre_comision: true, retencion_pct: 1.5, fecha_referencia: "", fuente: "", propia: false },
    { clave: "link_mercadopago", medio: "link_pago", nombre: "Link de Mercado Pago", pct: 3.29, fijo: 800, iva_sobre_comision: true, retencion_pct: 0, fecha_referencia: "", fuente: "", propia: false },
  ];
  it("simular: de lo que más te deja a lo que menos", () => {
    const s = simularMedios(100_000, tarifas, 19);
    expect(s.map((x) => x.tarifa.clave)).toEqual(["efectivo", "link_mercadopago", "datafono_bold"]);
    expect(s[0].neto).toBe(100_000);
    expect(s[2].neto).toBe(100_000 - 2_990 - 568 - 1_500);
  });
  it("comisiones por tarifa, sin anuladas ni otros días", () => {
    const v = (p: Partial<Venta>): Venta => ({ id: "v", negocio_id: "n", caja_id: "c", turno_id: "t", vendida_en: "2026-11-29T15:00:00Z", monto: 0, medio_pago: "efectivo", tarifa_clave: null, plazo_acreditacion: "inmediato", comision: 0, neto: 0, cliente_id: null, nota: null, anulada_en: null, motivo_anulacion: null, creado_por: "u", created_at: "", ...p });
    const r = comisionesPorTarifa(
      [
        v({ monto: 10_000_000, medio_pago: "tarjeta", tarifa_clave: "datafono_bold", comision: 500_000 }),
        v({ monto: 5_000_000 }),
        v({ monto: 9_000_000, medio_pago: "tarjeta", tarifa_clave: "datafono_bold", comision: 400_000, anulada_en: "2026-11-29T16:00:00Z" }),
        v({ monto: 3_000_000, vendida_en: "2026-10-01T15:00:00Z", comision: 100 }),
      ],
      tarifas,
      "2026-11-01",
      HOY,
    );
    expect(r.comision).toBe(500_000);
    expect(r.vendido).toBe(15_000_000);
    expect(r.filas[0]).toMatchObject({ nombre: "Datáfono Bold", cantidad: 1, pct: 5 });
    expect(r.filas[1]).toMatchObject({ nombre: "Efectivo", comision: 0 });
  });
});
