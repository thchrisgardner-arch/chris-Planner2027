import { describe, expect, it } from "vitest";
import datos from "../../../supabase/datos/parametros-legales.json";
import { ErrorCalculo, dias360, req } from "./comun";
import { parametrosEnFecha } from "./parametros";
import { calcularPrecio } from "./precio";
import { desdeCompraVenta, margenDesdeMarkup, markupDesdeMargen } from "./margen";
import { calcularEquilibrio } from "./equilibrio";
import { calcularMedioPago, type TarifaMedioPago } from "./medioPago";
import { CLAVES_INDEPENDIENTE, calcularIndependiente, porcentajeFsp } from "./independiente";
import { CLAVES_COSTO_EMPLEADO, calcularCostoEmpleado } from "./costoEmpleado";
import { CLAVES_RECARGOS, calcularRecargos, factorHora } from "./recargos";
import { CLAVES_LIQUIDACION, calcularLiquidacion } from "./liquidacion";
import { CLAVES_FACTURACION, evaluarFacturacion } from "./facturacion";
import { CLAVES_CREDITO, calcularCredito, tasaPorPeriodo } from "./credito";

const HOY = "2026-11-28";
const P = (claves: readonly string[], fecha = HOY) => {
  const r = parametrosEnFecha(datos.parametros, claves, fecha);
  expect(r.faltan).toEqual([]);
  return r.P;
};

describe("comun", () => {
  it("si falta un parámetro, el cálculo no sigue", () => {
    expect(() => req({}, "smlmv")).toThrow(ErrorCalculo);
  });
  it("parametrosEnFecha dice cuáles faltan", () => {
    expect(parametrosEnFecha(datos.parametros, ["smlmv"], "2028-03-01").faltan).toEqual(["smlmv"]);
    expect(parametrosEnFecha(datos.parametros, ["smlmv", "auxilio_transporte", "uvt"], "2027-01-01").P).toEqual({ smlmv: 1_927_746, auxilio_transporte: 294_254, uvt: 55_673 });
    expect(parametrosEnFecha(datos.parametros, ["smlmv"], "2026-12-31").P).toEqual({ smlmv: 1_750_905 });
  });
  it("días 360: un año completo son 360 días y un mes 30", () => {
    expect(dias360("2026-01-01", "2026-12-31")).toBe(360);
    expect(dias360("2026-02-01", "2026-02-28")).toBe(30);
    expect(dias360("2026-03-15", "2026-03-15")).toBe(1);
  });
});

describe("1 · precio de venta", () => {
  it("costo $10.000, margen 30 %, comisión 3 %, IVA 19 %", () => {
    const r = calcularPrecio({ costo: 10_000, margenPct: 30, comisionPct: 3, ivaPct: 19 });
    expect(r.precioSinIva).toBe(14_925); // 10.000 / 0,67
    expect(r.precioConIva).toBe(17_761);
    expect(r.ganancia).toBe(4_478);
    expect(r.precioSugerido).toBe(17_800);
  });
  it("margen 0 y sin comisión: el precio es el costo", () => {
    expect(calcularPrecio({ costo: 5_000, margenPct: 0, comisionPct: 0, ivaPct: 0 }).precioConIva).toBe(5_000);
  });
  it("margen + comisión = 100 % es imposible", () => {
    expect(() => calcularPrecio({ costo: 1_000, margenPct: 97, comisionPct: 3, ivaPct: 0 })).toThrow(/menor que 100/);
  });
  it("costo cero o negativo no sirve", () => {
    expect(() => calcularPrecio({ costo: 0, margenPct: 10, comisionPct: 0, ivaPct: 0 })).toThrow(ErrorCalculo);
  });
});

describe("2 · margen vs. markup", () => {
  it("comprar a $1.000 y vender a $1.500: 50 % sobre el costo, 33 % de margen", () => {
    const r = desdeCompraVenta(1_000, 1_500);
    expect(r.markupPct).toBe(50);
    expect(r.margenPct).toBeCloseTo(33.33, 2);
  });
  it("las conversiones son inversas", () => {
    expect(margenDesdeMarkup(100)).toBe(50);
    expect(markupDesdeMargen(50)).toBe(100);
    expect(markupDesdeMargen(margenDesdeMarkup(37))).toBeCloseTo(37, 10);
  });
  it("margen de 100 % o más no existe", () => {
    expect(() => markupDesdeMargen(100)).toThrow(ErrorCalculo);
  });
  it("vender a pérdida da margen negativo", () => {
    expect(desdeCompraVenta(1_000, 800).margenPct).toBeLessThan(0);
  });
});

describe("3 · punto de equilibrio", () => {
  it("gastos $3.000.000, precio $10.000, costo $6.000, 26 días", () => {
    const r = calcularEquilibrio({ gastosFijos: 3_000_000, precio: 10_000, costoVariable: 6_000, diasAlMes: 26 });
    expect(r.unidadesMes).toBe(750);
    expect(r.ventasMes).toBe(7_500_000);
    expect(r.unidadesDia).toBe(29); // 750 / 26 = 28,8 → 29
  });
  it("sin gastos fijos, el equilibrio es cero", () => {
    expect(calcularEquilibrio({ gastosFijos: 0, precio: 10, costoVariable: 5, diasAlMes: 30 }).unidadesMes).toBe(0);
  });
  it("si cada unidad pierde plata, no hay equilibrio", () => {
    expect(() => calcularEquilibrio({ gastosFijos: 100, precio: 5, costoVariable: 5, diasAlMes: 30 })).toThrow(/pierde plata/);
  });
  it("redondea hacia arriba (no se vende media unidad)", () => {
    expect(calcularEquilibrio({ gastosFijos: 100, precio: 3, costoVariable: 0, diasAlMes: 1 }).unidadesMes).toBe(34);
  });
});

describe("4 · ¿cuánto me llega?", () => {
  const datafono: TarifaMedioPago = { medio: "tarjeta", nombre: "Datáfono", pct: 2.69, fijo: 300, iva_sobre_comision: true, retencion_pct: 1.5, fecha_referencia: HOY, fuente: "x" };
  it("venta de $100.000 con datáfono", () => {
    const r = calcularMedioPago(100_000, datafono, 19);
    expect(r.comision).toBe(2_990);
    expect(r.ivaComision).toBe(568);
    expect(r.retenciones).toBe(1_500);
    expect(r.neto).toBe(100_000 - 2_990 - 568 - 1_500);
  });
  it("Nequi o efectivo: te llega todo", () => {
    expect(calcularMedioPago(50_000, { ...datafono, pct: 0, fijo: 0, retencion_pct: 0 }, 19).neto).toBe(50_000);
  });
  it("una venta de $0 no se puede calcular", () => {
    expect(() => calcularMedioPago(0, datafono, 19)).toThrow(ErrorCalculo);
  });
});

describe("5 · seguridad social del independiente", () => {
  const p = () => P(CLAVES_INDEPENDIENTE);
  it("ingresos de $5.000.000 sin costos: IBC del 40 % = $2.000.000", () => {
    const r = calcularIndependiente({ ingresos: 5_000_000, costos: 0, arlClase: null }, p());
    expect(r.ibc).toBe(2_000_000);
    expect(r.salud).toBe(250_000);
    expect(r.pension).toBe(320_000);
    expect(r.fsp).toBe(0);
    expect(r.total).toBe(570_000);
  });
  it("si el 40 % da menos de un mínimo, la base es un mínimo", () => {
    const r = calcularIndependiente({ ingresos: 2_000_000, costos: 0, arlClase: null }, p());
    expect(r.ibc).toBe(1_750_905);
    expect(r.enMinimo).toBe(true);
    expect(r.salud).toBe(218_900); // 218.863 → múltiplo de $100 superior
  });
  it("con ingresos netos bajo un mínimo, no estaría obligado", () => {
    expect(calcularIndependiente({ ingresos: 1_500_000, costos: 0, arlClase: null }, p()).noObligado).toBe(true);
  });
  it("la base no pasa de 25 mínimos", () => {
    const r = calcularIndependiente({ ingresos: 1_000_000_000, costos: 0, arlClase: 1 }, p());
    expect(r.ibc).toBe(25 * 1_750_905);
    expect(r.enTope).toBe(true);
    expect(r.fsp).toBeGreaterThan(0);
  });
  it("Fondo de Solidaridad por tramos", () => {
    expect(porcentajeFsp(3.99, p())).toBe(0);
    expect(porcentajeFsp(4, p())).toBe(1);
    expect(porcentajeFsp(16.5, p())).toBe(1.2);
    expect(porcentajeFsp(21, p())).toBe(2);
  });
  it("con ARL clase I suma su aporte", () => {
    expect(calcularIndependiente({ ingresos: 5_000_000, costos: 0, arlClase: 1 }, p()).arl).toBe(10_500); // 2.000.000 × 0,522 % = 10.440
  });
});

describe("6 · costo real de un empleado", () => {
  const p = () => P(CLAVES_COSTO_EMPLEADO);
  it("con salario mínimo lleva auxilio de transporte", () => {
    const r = calcularCostoEmpleado({ salario: 1_750_905, arlClase: 1, exonerado: false }, p());
    expect(r.auxilio).toBe(249_095);
    const v = (k: string) => r.lineas.find((l) => l.clave === k)!.valor;
    expect(v("prima")).toBe(166_667); // (1.750.905 + 249.095) / 12
    expect(v("cesantias")).toBe(166_667);
    expect(v("intereses")).toBe(20_000);
    expect(v("vacaciones")).toBe(72_954);
    expect(v("salud")).toBe(148_827);
    expect(r.total).toBeGreaterThan(2_700_000);
  });
  it("con exoneración no paga salud, ICBF ni SENA", () => {
    const r = calcularCostoEmpleado({ salario: 1_750_905, arlClase: 1, exonerado: true }, p());
    const v = (k: string) => r.lineas.find((l) => l.clave === k)!.valor;
    expect([v("salud"), v("icbf"), v("sena")]).toEqual([0, 0, 0]);
    expect(v("caja")).toBeGreaterThan(0);
  });
  it("justo en 2 mínimos todavía lleva auxilio; un peso más, ya no", () => {
    expect(calcularCostoEmpleado({ salario: 2 * 1_750_905, arlClase: 1, exonerado: false }, p()).auxilio).toBe(249_095);
    expect(calcularCostoEmpleado({ salario: 2 * 1_750_905 + 1, arlClase: 1, exonerado: false }, p()).auxilio).toBe(0);
  });
  it("la exoneración no aplica desde 10 mínimos", () => {
    expect(calcularCostoEmpleado({ salario: 10 * 1_750_905, arlClase: 1, exonerado: true }, p()).exoneracionAplica).toBe(false);
  });
  it("avisa si el salario está por debajo del mínimo", () => {
    expect(calcularCostoEmpleado({ salario: 1_000_000, arlClase: 1, exonerado: false }, p()).bajoMinimo).toBe(true);
  });
});

describe("7 · domingos, festivos, nocturnos y extras", () => {
  it("el recargo dominical cambia el 1 de julio de 2026 (80 % → 90 %)", () => {
    expect(factorHora("dominical", P(CLAVES_RECARGOS, "2026-06-30"))).toBeCloseTo(0.8);
    expect(factorHora("dominical", P(CLAVES_RECARGOS, "2026-07-01"))).toBeCloseTo(0.9);
  });
  it("la hora vale salario ÷ 210 desde el 15 de julio de 2026", () => {
    expect(calcularRecargos(2_100_000, [{ tipo: "extra_diurna", personas: 1, dias: 1, horasPorDia: 1 }], P(CLAVES_RECARGOS)).valorHora).toBe(10_000);
    expect(calcularRecargos(2_200_000, [{ tipo: "extra_diurna", personas: 1, dias: 1, horasPorDia: 1 }], P(CLAVES_RECARGOS, "2026-07-14")).valorHora).toBe(10_000);
  });
  it("3 domingos de Carnaval con 2 personas, 8 horas", () => {
    const r = calcularRecargos(2_100_000, [{ tipo: "dominical", personas: 2, dias: 3, horasPorDia: 8 }], P(CLAVES_RECARGOS));
    expect(r.lineas[0].horas).toBe(48);
    expect(r.total).toBe(432_000); // 48 h × $10.000 × 90 %
  });
  it("factores de extras", () => {
    const p = P(CLAVES_RECARGOS);
    expect(factorHora("extra_diurna", p)).toBeCloseTo(1.25);
    expect(factorHora("extra_nocturna", p)).toBeCloseTo(1.75);
    expect(factorHora("dominical_nocturna", p)).toBeCloseTo(1.25);
    expect(factorHora("extra_dominical_nocturna", p)).toBeCloseTo(2.65);
  });
  it("no se puede trabajar más de 24 horas en un día", () => {
    expect(() => calcularRecargos(2_000_000, [{ tipo: "nocturna", personas: 1, dias: 1, horasPorDia: 25 }], P(CLAVES_RECARGOS))).toThrow(ErrorCalculo);
  });
});

describe("8 · liquidación", () => {
  const p = () => P(CLAVES_LIQUIDACION);
  it("renuncia tras un año exacto (1 ene – 31 dic) con salario mínimo", () => {
    const r = calcularLiquidacion({ salario: 1_750_905, fechaIngreso: "2026-01-01", fechaSalida: "2026-12-31", motivo: "renuncia", contrato: "indefinido", vacacionesTomadas: 0 }, p());
    expect(r.diasCesantias).toBe(360);
    expect(r.cesantias).toBe(2_000_000);
    expect(r.intereses).toBe(240_000);
    expect(r.prima).toBe(1_000_000); // semestre de julio a diciembre
    expect(r.diasVacaciones).toBe(15);
    expect(r.indemnizacion).toBe(0);
  });
  it("menos de un mes trabajado", () => {
    const r = calcularLiquidacion({ salario: 1_750_905, fechaIngreso: "2026-11-01", fechaSalida: "2026-11-15", motivo: "renuncia", contrato: "indefinido", vacacionesTomadas: 0 }, p());
    expect(r.diasTrabajados).toBe(15);
    expect(r.cesantias).toBe(83_333);
  });
  it("despido sin justa causa, indefinido, 2 años: 30 + 20 días", () => {
    const r = calcularLiquidacion({ salario: 3_000_000, fechaIngreso: "2024-12-01", fechaSalida: "2026-11-30", motivo: "despido_sin_justa_causa", contrato: "indefinido", vacacionesTomadas: 15 }, p());
    expect(r.indemnizacion).toBe(5_000_000); // 50 días × $100.000
  });
  it("contrato fijo despedido antes: mínimo 15 días", () => {
    const r = calcularLiquidacion({ salario: 3_000_000, fechaIngreso: "2026-01-01", fechaSalida: "2026-11-25", fechaFinPactada: "2026-11-30", motivo: "despido_sin_justa_causa", contrato: "fijo", vacacionesTomadas: 0 }, p());
    expect(r.indemnizacion).toBe(1_500_000);
  });
  it("la salida no puede ser antes del ingreso", () => {
    expect(() => calcularLiquidacion({ salario: 1, fechaIngreso: "2026-05-01", fechaSalida: "2026-04-01", motivo: "renuncia", contrato: "indefinido", vacacionesTomadas: 0 }, p())).toThrow(ErrorCalculo);
  });
});

describe("9 · ¿debo facturar electrónicamente?", () => {
  const p = () => P(CLAVES_FACTURACION);
  const base = { esEmpresa: false, regimenSimple: "no" as const, responsableIva: "no" as const, ingresosAnio: 60_000_000, establecimientos: 1 };
  it("persona natural pequeña, un local: probablemente no", () => {
    expect(evaluarFacturacion(base, p()).veredicto).toBe("no");
  });
  it("tope de 3.500 UVT = $183.309.000 en 2026", () => {
    expect(evaluarFacturacion(base, p()).topePesos).toBe(183_309_000);
  });
  it("justo en el tope: sí", () => {
    expect(evaluarFacturacion({ ...base, ingresosAnio: 183_309_000 }, p()).veredicto).toBe("si");
  });
  it("cerca del tope o sin saber el régimen: habla con tu contador", () => {
    expect(evaluarFacturacion({ ...base, ingresosAnio: 170_000_000 }, p()).veredicto).toBe("contador");
    expect(evaluarFacturacion({ ...base, responsableIva: "no_se" }, p()).veredicto).toBe("contador");
  });
  it("empresa, Régimen Simple, responsable de IVA o dos locales: sí", () => {
    expect(evaluarFacturacion({ ...base, esEmpresa: true }, p()).veredicto).toBe("si");
    expect(evaluarFacturacion({ ...base, regimenSimple: "si" }, p()).veredicto).toBe("si");
    expect(evaluarFacturacion({ ...base, responsableIva: "si" }, p()).veredicto).toBe("si");
    expect(evaluarFacturacion({ ...base, establecimientos: 2 }, p()).veredicto).toBe("si");
  });
});

describe("10 · crédito gota a gota vs. formal", () => {
  const p = () => P(CLAVES_CREDITO);
  it("$500.000 en 24 cuotas diarias de $25.000", () => {
    const r = calcularCredito({ monto: 500_000, cuota: 25_000, numeroCuotas: 24, frecuencia: "diaria" }, p());
    expect(r.totalPagado).toBe(600_000);
    expect(r.costo).toBe(100_000);
    expect(r.superaUsura).toBe(true);
    expect(r.vecesUsura).toBeGreaterThan(10);
  });
  it("la tasa por período reproduce el monto", () => {
    const i = tasaPorPeriodo(1_000_000, 100_000, 12);
    const vp = (100_000 * (1 - Math.pow(1 + i, -12))) / i;
    expect(vp).toBeCloseTo(1_000_000, 0);
  });
  it("sin intereses la tasa es cero", () => {
    expect(calcularCredito({ monto: 1_200_000, cuota: 100_000, numeroCuotas: 12, frecuencia: "mensual" }, p()).tasaEA).toBe(0);
  });
  it("crédito formal razonable: por debajo de la usura", () => {
    // $1.000.000 a 12 meses con cuota de $92.000 ≈ 1,5 % mensual
    expect(calcularCredito({ monto: 1_000_000, cuota: 92_000, numeroCuotas: 12, frecuencia: "mensual" }, p()).superaUsura).toBe(false);
  });
  it("número de cuotas con decimales no sirve", () => {
    expect(() => calcularCredito({ monto: 1, cuota: 1, numeroCuotas: 1.5, frecuencia: "mensual" }, p())).toThrow(ErrorCalculo);
  });
});
