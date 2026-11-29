import { describe, expect, it } from "vitest";
import { comprobanteAbono, cuotasFiado, disponibleTope, estadoFiado, eventosFiado, fiadosPorCliente, filasFiado, mensajeFiado, tonoSugerido, totalesFiado } from "./fiado";
import { eventosFuturos, alertasCaja } from "./caja";
import type { AbonoFiado, Cliente, Fiado, Finanzas } from "./tipos";

const HOY = "2026-11-28";
const fiado = (p: Partial<Fiado>): Fiado => ({
  id: "f1",
  negocio_id: "n",
  cliente_id: "c1",
  concepto: "Mercado",
  total: 18_000_000,
  num_cuotas: 4,
  frecuencia: "semanal",
  fecha_inicio: "2026-11-09",
  estado: "abierto",
  anulado_en: null,
  motivo_anulacion: null,
  creado_por: "u",
  created_at: "2026-11-09T15:00:00Z",
  ...p,
});
const abono = (monto: number, p: Partial<AbonoFiado> = {}): AbonoFiado => ({
  id: `a${monto}${p.fecha ?? ""}`,
  negocio_id: "n",
  fiado_id: "f1",
  monto,
  fecha: "2026-11-10",
  medio_pago: "efectivo",
  anulado_en: null,
  motivo_anulacion: null,
  creado_por: "u",
  created_at: "2026-11-10T15:00:00Z",
  ...p,
});
const donCarlos: Cliente = { id: "c1", negocio_id: "n", nombre: "Don Carlos", whatsapp: "+573011234567", correo: null, tipo_documento: null, documento: null, notas: null, tope_fiado: 20_000_000, created_at: "" };

describe("cuotas", () => {
  it("4 cuotas semanales de $45.000", () => {
    const c = cuotasFiado(fiado({}));
    expect(c.map((x) => x.fecha)).toEqual(["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(c.every((x) => x.monto === 4_500_000)).toBe(true);
  });
  it("la última cuota absorbe el redondeo y todo suma el total", () => {
    const c = cuotasFiado(fiado({ total: 10_000_000, num_cuotas: 3 }));
    expect(c.map((x) => x.monto)).toEqual([3_333_300, 3_333_300, 3_333_400]);
    expect(c.reduce((s, x) => s + x.monto, 0)).toBe(10_000_000);
  });
  it("quincenales cada 15 días y mensuales sin pasarse de fin de mes", () => {
    expect(cuotasFiado(fiado({ frecuencia: "quincenal", num_cuotas: 2, fecha_inicio: "2026-11-01" })).map((x) => x.fecha)).toEqual(["2026-11-01", "2026-11-16"]);
    expect(cuotasFiado(fiado({ frecuencia: "mensual", num_cuotas: 3, fecha_inicio: "2026-01-31" })).map((x) => x.fecha)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });
  it("«cuando pueda» no tiene cuotas", () => {
    expect(cuotasFiado(fiado({ frecuencia: "libre", num_cuotas: null }))).toEqual([]);
  });
});

describe("estado del fiado", () => {
  it("Don Carlos te debe $90.000 · 2 de 4 cuotas · atrasado 5 días", () => {
    const e = estadoFiado(fiado({}), [abono(4_500_000), abono(4_500_000, { fecha: "2026-11-17" })], HOY);
    expect(e.saldo).toBe(9_000_000);
    expect(e.cuotasPagadas).toBe(2);
    expect(e.diasAtraso).toBe(5);
    expect(e.semaforo).toBe("late");
    expect(e.texto).toBe("2 de 4 cuotas · atrasado 5 días");
  });
  it("al día y con la próxima cuota en menos de 7 días: ámbar", () => {
    const e = estadoFiado(fiado({ fecha_inicio: "2026-12-02" }), [], HOY);
    expect(e.semaforo).toBe("warn");
    expect(e.texto).toBe("0 de 4 cuotas · próxima cuota en 4 días");
  });
  it("un abono anulado no cuenta", () => {
    const e = estadoFiado(fiado({}), [abono(4_500_000, { anulado_en: "2026-11-11T00:00:00Z" })], HOY);
    expect(e.pagado).toBe(0);
  });
  it("pagado completo: sin semáforo", () => {
    expect(estadoFiado(fiado({}), [abono(18_000_000)], HOY).texto).toBe("Pagado");
  });
  it("«cuando pueda»: siempre al día, sin fecha", () => {
    const e = estadoFiado(fiado({ frecuencia: "libre", num_cuotas: null, total: 3_500_000 }), [abono(1_000_000)], HOY);
    expect(e.semaforo).toBe("ok");
    expect(e.saldo).toBe(2_500_000);
    expect(e.texto).toBe("cuando pueda");
  });
  it("más de 30 días de atraso cae en el tramo «más de 30 días»", () => {
    expect(estadoFiado(fiado({ fecha_inicio: "2026-09-01" }), [], HOY).tramo).toBe("mora_31_mas");
  });
});

describe("lista por cliente, totales y tope", () => {
  const datos = { fiados: [fiado({}), fiado({ id: "f2", frecuencia: "libre", num_cuotas: null, total: 2_000_000 })], abonos: [abono(9_000_000)] };
  const filas = filasFiado(datos, [donCarlos], HOY);
  it("agrupa por cliente con la frase", () => {
    const g = fiadosPorCliente(filas);
    expect(g).toHaveLength(1);
    expect(g[0].frase).toBe("Don Carlos te debe $110.000 · 2 fiados · atrasado 5 días");
  });
  it("totales: vencido y sin fecha", () => {
    const t = totalesFiado(filas);
    expect(t.porCobrar).toBe(11_000_000);
    expect(t.vencido).toBe(9_000_000);
    expect(t.sinFecha).toBe(2_000_000);
  });
  it("lo que queda del tope", () => {
    expect(disponibleTope(donCarlos, filas)).toBe(9_000_000);
    expect(disponibleTope({ tope_fiado: null }, filas)).toBeNull();
  });
});

describe("caja proyectada con fiados", () => {
  const datos = { fiados: [fiado({})], abonos: [abono(9_000_000)] };
  const filas = filasFiado(datos, [donCarlos], HOY);
  it("la cuota atrasada entra a 7 días como riesgo y la que viene, en su fecha", () => {
    const ev = eventosFiado(filas, HOY, 90, 0);
    expect(ev).toEqual([
      expect.objectContaining({ fecha: "2026-11-30", monto: 4_500_000, riesgo: false }),
      expect.objectContaining({ fecha: "2026-12-05", monto: 4_500_000, riesgo: true }),
    ]);
  });
  it("«cuando pueda» no se proyecta", () => {
    const libre = filasFiado({ fiados: [fiado({ frecuencia: "libre", num_cuotas: null })], abonos: [] }, [donCarlos], HOY);
    expect(eventosFiado(libre, HOY, 90, 0)).toEqual([]);
  });
  it("entra en la caja y en la alerta «si Don Carlos no paga»", () => {
    const f: Finanzas = {
      caja: { saldo_base: 0, fecha_base: HOY, updated_at: "" },
      config: { porcentaje_apartar: 0, regimen: null },
      movimientos: [{ id: "g", negocio_id: "n", tipo: "gasto", categoria: "Arriendo", descripcion: "Arriendo", moneda: "COP", monto: 8_000_000, monto_cop: null, fecha: "2026-12-10", cobro_id: null, es_fijo: false, recurrencia: null, created_at: "" }],
      bolsillo: [],
      fechas: [],
    };
    const ev = eventosFuturos(f, null, HOY, 90, filas);
    expect(ev.filter((e) => e.texto.startsWith("Fiado"))).toHaveLength(2);
    const alertas = alertasCaja(0, ev, HOY, 90);
    expect(alertas[0]).toMatchObject({ nivel: "warn", siNoPaga: "Don Carlos", gasto: "Arriendo" });
  });
});

describe("mensajes", () => {
  const d = { negocio: "Tienda Doña Rosa", cliente: "Don Carlos", concepto: "Mercado del mes", saldo: "$90.000", cuota: "$45.000", diasAtraso: 5, llaveBreb: "3011234567" };
  it("tono según el atraso", () => {
    expect(tonoSugerido({ diasAtraso: 0 } as never)).toBe("amable");
    expect(tonoSugerido({ diasAtraso: 5 } as never)).toBe("recordatorio");
    expect(tonoSugerido({ diasAtraso: 20 } as never)).toBe("firme");
  });
  it("los tres tonos nombran al cliente, el saldo y firman con el negocio", () => {
    for (const t of ["amable", "recordatorio", "firme"] as const) {
      const m = mensajeFiado(t, d);
      expect(m).toContain("Don Carlos");
      expect(m).toContain("$90.000");
      expect(m.endsWith("Tienda Doña Rosa")).toBe(true);
    }
    expect(mensajeFiado("firme", d)).toContain("5 días atrasado");
  });
  it("comprobante de abono, y paz y salvo cuando queda en cero", () => {
    expect(comprobanteAbono({ negocio: "Tienda", cliente: "Luz", monto: "$10.000", fecha: "2026-11-28", saldo: "$25.000", concepto: "Útiles" })).toContain("Te quedan $25.000");
    expect(comprobanteAbono({ negocio: "Tienda", cliente: "Luz", monto: "$25.000", fecha: "2026-11-28", saldo: "$0", concepto: "Útiles" })).toContain("paz y salvo");
  });
});
