import { describe, expect, it } from "vitest";
import {
  enlaceWhatsApp,
  filasCartera,
  formatoMonto,
  leerMonto,
  mensajeCobro,
  normalizarWhatsApp,
  propuestaRecordatorio,
  resumenPorCliente,
  semaforo,
  textoEstado,
  totales,
  tramo,
} from "./cartera";
import type { Cliente, Cobro, PagoCobro, RecordatorioCobro } from "./tipos";

const HOY = "2026-11-28";
const cobro = (p: Partial<Cobro>): Cobro => ({
  id: "k",
  negocio_id: "n",
  cliente_id: "c1",
  concepto: "Logo",
  moneda: "COP",
  monto: 100_000_00,
  vence_en: HOY,
  estado: "pendiente",
  created_at: "2026-11-01T00:00:00Z",
  ...p,
});
const cliente = (id: string, nombre: string): Cliente => ({ id, negocio_id: "n", nombre, whatsapp: null, correo: null, tipo_documento: null, documento: null, notas: null, created_at: "" });
const pago = (cobro_id: string, monto: number): PagoCobro => ({ id: `p-${cobro_id}-${monto}`, cobro_id, monto, moneda: "COP", fecha: HOY, created_at: "" });

describe("dinero", () => {
  it("formato es-CO sin decimales en pesos", () => {
    expect(formatoMonto(120_000_000)).toBe("$1.200.000");
    expect(formatoMonto(85_000_000, "COP")).toBe("$850.000");
  });
  it("dólares con US$ y decimales solo si hacen falta", () => {
    expect(formatoMonto(90_000, "USD")).toBe("US$900");
    expect(formatoMonto(90_050, "USD")).toBe("US$900,50");
  });
  it("lee lo que escribe la persona", () => {
    expect(leerMonto("1.250.000")).toBe(125_000_000);
    expect(leerMonto("$ 80000")).toBe(8_000_000);
    expect(leerMonto("900,5", "USD")).toBe(90_050);
    expect(leerMonto("")).toBeNull();
  });
});

describe("WhatsApp", () => {
  it("un celular colombiano de 10 dígitos va con +57", () => {
    expect(normalizarWhatsApp("300 123 4567")).toBe("+573001234567");
    expect(normalizarWhatsApp("573001234567")).toBe("+573001234567");
    expect(normalizarWhatsApp("+1 (305) 555-0123")).toBe("+13055550123");
  });
  it("lo que no es un número queda en null", () => {
    expect(normalizarWhatsApp("hola")).toBeNull();
    expect(normalizarWhatsApp("12345")).toBeNull();
  });
  it("el enlace wa.me lleva el mensaje codificado", () => {
    expect(enlaceWhatsApp("+573001234567", "Hola, Ana.")).toBe("https://wa.me/573001234567?text=Hola%2C%20Ana.");
    expect(enlaceWhatsApp(null, "x")).toBe("https://wa.me/?text=x");
  });
});

describe("semáforo de cartera", () => {
  it("verde si vence en más de 7 días o no tiene fecha", () => {
    expect(semaforo(cobro({ vence_en: "2026-12-10" }), [], HOY)).toBe("ok");
    expect(semaforo(cobro({ vence_en: null }), [], HOY)).toBe("ok");
  });
  it("ámbar si vence en 7 días o menos (hoy incluido)", () => {
    expect(semaforo(cobro({ vence_en: "2026-12-05" }), [], HOY)).toBe("warn");
    expect(semaforo(cobro({ vence_en: HOY }), [], HOY)).toBe("warn");
  });
  it("rojo si ya venció, con los días de mora en texto", () => {
    const k = cobro({ vence_en: "2026-11-16" });
    expect(semaforo(k, [], HOY)).toBe("late");
    expect(textoEstado(k, [], HOY)).toBe("12 días vencido");
    expect(tramo(k, [], HOY)).toBe("mora_1_30");
    expect(tramo(cobro({ vence_en: "2026-10-14" }), [], HOY)).toBe("mora_31_mas");
  });
  it("pagado o anulado sale de la cartera", () => {
    const k = cobro({ vence_en: "2026-11-01" });
    expect(semaforo(k, [pago("k", 100_000_00)], HOY)).toBeNull();
    expect(semaforo(cobro({ estado: "anulado" }), [], HOY)).toBeNull();
  });
  it("un abono baja el saldo pero el cobro sigue en la cartera", () => {
    const filas = filasCartera({ cobros: [cobro({})], pagos: [pago("k", 40_000_00)], clientes: [] }, HOY);
    expect(filas[0].saldo).toBe(60_000_00);
  });
});

describe("totales y clientes", () => {
  const cartera = {
    clientes: [cliente("c1", "Café La Loma"), cliente("c2", "Tienda Mora"), cliente("c3", "Studio US")],
    cobros: [
      cobro({ id: "a", cliente_id: "c1", vence_en: "2026-12-20", monto: 85_000_000 }),
      cobro({ id: "b", cliente_id: "c2", vence_en: "2026-10-14", monto: 310_000_000 }),
      cobro({ id: "c", cliente_id: "c2", vence_en: "2026-12-01", monto: 50_000_000 }),
      cobro({ id: "d", cliente_id: "c3", vence_en: "2026-12-20", monto: 90_000, moneda: "USD" }),
    ],
    pagos: [] as PagoCobro[],
  };
  it("nunca suma pesos con dólares", () => {
    const t = totales(filasCartera(cartera, HOY));
    expect(t.map((x) => x.moneda)).toEqual(["COP", "USD"]);
    expect(t[0].porCobrar).toBe(445_000_000);
    expect(t[0].vencido).toBe(310_000_000);
    expect(t[0].porVencer).toBe(50_000_000);
    expect(t[1].porCobrar).toBe(90_000);
  });
  it("por cliente: saldo, días de mora y el peor estado, el más urgente primero", () => {
    const r = resumenPorCliente(cartera, HOY);
    expect(r[0].cliente.nombre).toBe("Tienda Mora");
    expect(r[0].moraMaxima).toBe(45);
    expect(r[0].peor).toBe("late");
    expect(r[0].saldos).toEqual([{ moneda: "COP", saldo: 360_000_000 }]);
  });
});

describe("recordatorios escalonados", () => {
  const fila = (vence: string) => filasCartera({ cobros: [cobro({ vence_en: vence })], pagos: [], clientes: [] }, HOY)[0];
  const hecho = (tono: RecordatorioCobro["tono"], estado: RecordatorioCobro["estado"] = "enviado"): RecordatorioCobro => ({ id: tono, cobro_id: "k", tono, programado_para: HOY, mensaje: "", estado, enviado_en: null });
  it("amable dos días antes de vencer", () => {
    expect(propuestaRecordatorio(fila("2026-11-30"), [], HOY).ahora?.tono).toBe("amable");
    expect(propuestaRecordatorio(fila("2026-12-05"), [], HOY)).toMatchObject({ ahora: null, proximo: { tono: "amable", fecha: "2026-12-03" } });
  });
  it("recordatorio a los 3 días de vencido y firme a los 15", () => {
    expect(propuestaRecordatorio(fila("2026-11-24"), [], HOY).ahora?.tono).toBe("recordatorio");
    expect(propuestaRecordatorio(fila("2026-11-10"), [], HOY).ahora?.tono).toBe("firme");
  });
  it("lo enviado o descartado no se vuelve a proponer", () => {
    expect(propuestaRecordatorio(fila("2026-11-24"), [hecho("recordatorio")], HOY).ahora).toBeNull();
    expect(propuestaRecordatorio(fila("2026-11-24"), [hecho("recordatorio", "descartado")], HOY).ahora).toBeNull();
    expect(propuestaRecordatorio(fila("2026-11-24"), [], HOY).proximo?.tono).toBe("firme");
  });
});

describe("mensajes", () => {
  const datos = { negocio: "Estudio Ejemplo", cliente: "Ana", concepto: "el logo", monto: "$850.000", vence: "2026-12-05", mora: 12, llaveBreb: "@estudio", tieneQr: false };
  it("el cobro lleva monto, concepto, fecha y llave Bre-B", () => {
    const m = mensajeCobro("cobro", datos);
    expect(m).toContain("$850.000");
    expect(m).toContain("el logo");
    expect(m).toContain("5 de diciembre");
    expect(m).toContain("@estudio");
  });
  it("el tono firme dice los días de mora, sin culpa ni amenazas", () => {
    const m = mensajeCobro("firme", datos);
    expect(m).toContain("12 días vencido");
    expect(m).not.toMatch(/abogado|demanda|reportar/i);
  });
  it("sin llave ni QR no inventa cómo pagar", () => {
    expect(mensajeCobro("amable", { ...datos, llaveBreb: null })).not.toMatch(/Bre-B|QR/);
  });
});
