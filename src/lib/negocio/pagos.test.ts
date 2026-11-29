import { describe, expect, it } from "vitest";
import datos from "../../../supabase/datos/parametros-legales.json";
import { CLAVES_COSTO_EMPLEADO } from "@/lib/calculadoras/costoEmpleado";
import { parametrosEnFecha } from "@/lib/calculadoras/parametros";
import { alertaPagos, calcularPagoEmpleado, csvLote, fechasPagoEmpleado, pagosPlaneados, primaSemestral, textoDia } from "./pagos";
import type { DeudaProveedor, Empleado, PagoNomina, Proveedor } from "./tipos";

const HOY = "2026-11-29";
const P = parametrosEnFecha(datos.parametros, [...CLAVES_COSTO_EMPLEADO, "salud_trabajador_pct", "pension_trabajador_pct"], HOY).P;

const emp = (p: Partial<Empleado> = {}): Empleado => ({
  id: "e1", negocio_id: "n", nombre: "Sofi", cargo: null, salario: 220_000_000, auxilio: 24_909_500, pago_neto: 107_000_000, costo_mensual: 310_000_000,
  frecuencia: "quincenal", dia_pago: 30, arl_clase: 1, exonerado: false, referencia_pago: "Nequi 300 123 4567", miembro_id: null, activo: true, ...p,
});

describe("cuánto se paga", () => {
  it("el neto: salario + auxilio − salud y pensión del trabajador; quincenal es la mitad", () => {
    const smlmv = P.smlmv * 100;
    const m = calcularPagoEmpleado(smlmv, "mensual", 1, false, P);
    expect(m.auxilio).toBe(Math.round(P.auxilio_transporte * 100));
    expect(m.netoMes).toBe(Math.round(P.smlmv + P.auxilio_transporte - Math.round(P.smlmv * 0.08)) * 100);
    expect(m.pagoNeto).toBe(m.netoMes);
    expect(m.costoMensual).toBeGreaterThan(smlmv);
    const q = calcularPagoEmpleado(smlmv, "quincenal", 1, false, P);
    expect(q.pagoNeto).toBe(Math.round(m.netoMes / 2));
  });
  it("sobre 2 salarios mínimos no hay auxilio", () => {
    expect(calcularPagoEmpleado(P.smlmv * 300, "mensual", 1, false, P).auxilio).toBe(0);
  });
  it("prima de un semestre: la mitad de salario + auxilio", () => {
    expect(primaSemestral({ salario: 200_000_000, auxilio: 20_000_000 })).toBe(110_000_000);
  });
});

describe("cuándo se paga", () => {
  it("quincenal: el 15 y el último día; febrero tiene 28", () => {
    expect(fechasPagoEmpleado({ frecuencia: "quincenal", dia_pago: 30 }, "2027-02-01", "2027-02-28").map((f) => f.fecha)).toEqual(["2027-02-15", "2027-02-28"]);
  });
  it("mensual el 30: en febrero cae el último día", () => {
    expect(fechasPagoEmpleado({ frecuencia: "mensual", dia_pago: 30 }, "2027-01-01", "2027-03-31").map((f) => [f.fecha, f.periodo])).toEqual([
      ["2027-01-30", "2027-01"],
      ["2027-02-28", "2027-02"],
      ["2027-03-30", "2027-03"],
    ]);
  });
  it("días en palabras", () => {
    expect(textoDia(HOY, HOY)).toBe("hoy");
    expect(textoDia("2026-11-30", HOY)).toBe("mañana");
    expect(textoDia("2026-12-04", HOY)).toBe("el viernes");
    expect(textoDia("2026-12-20", HOY)).toBe("el 20 de diciembre");
  });
});

describe("lo que viene, la alerta y el lote", () => {
  const prov: Proveedor = { id: "p1", negocio_id: "n", nombre: "El Prado", whatsapp: null, notas: null, llave_breb: "@elprado", cuenta_banco: null };
  const deuda: DeudaProveedor = { id: "d1", negocio_id: "n", proveedor_id: "p1", concepto: "Gaseosas", monto: 35_000_000, vence_en: "2026-12-04", pagado_en: null, movimiento_id: null, created_at: "" };
  const pagado: PagoNomina = { id: "x", empleado_id: "e1", periodo: "2026-11-2", concepto: "", monto: 1, pagado_en: HOY, movimiento_id: null };
  it("nómina, la prima de diciembre (se recuerda antes) y el proveedor, en orden; lo pagado queda marcado", () => {
    const l = pagosPlaneados([emp()], [pagado], [deuda], [prov], HOY, 20);
    // La primera quincena de noviembre no se marcó: sale como atrasada
    expect(l.map((p) => [p.tipo, p.fecha, p.pagado])).toEqual([
      ["nomina", "2026-11-15", false],
      ["nomina", "2026-11-30", true],
      ["proveedor", "2026-12-04", false],
      ["nomina", "2026-12-15", false],
      ["prima", "2026-12-20", false],
    ]);
    expect(l.find((p) => p.tipo === "prima")!.monto).toBe(primaSemestral(emp()));
    expect(l.find((p) => p.tipo === "proveedor")!.referencia).toBe("@elprado");
  });
  it("«El viernes pagas … y tienes …» cuando lo del día anterior no alcanza", () => {
    const l = pagosPlaneados([emp()], [pagado], [deuda], [prov], HOY, 20);
    const puntos = [{ fecha: "2026-12-03", saldo: 20_000_000 }];
    const a = alertaPagos(l, 500_000_000, puntos, HOY);
    expect(a).toMatchObject({ fecha: "2026-12-04", pagas: 35_000_000, tienes: 20_000_000 });
    expect(a!.texto).toBe("El viernes pagas $350.000 y tienes $200.000.");
    expect(alertaPagos(l, 500_000_000, [{ fecha: "2026-12-03", saldo: 900_000_000 }, { fecha: "2026-12-14", saldo: 900_000_000 }, { fecha: "2026-12-19", saldo: 900_000_000 }], HOY)).toBeNull();
  });
  it("el CSV del lote solo lleva lo pendiente y escapa las comas", () => {
    const l = pagosPlaneados([emp({ nombre: "Sofi, la diseñadora" })], [pagado], [deuda], [prov], HOY, 20);
    const csv = csvLote(l).split("\r\n");
    expect(csv[0]).toBe("Nombre,Llave o cuenta,Valor,Concepto,Fecha");
    expect(csv).toHaveLength(5);
    expect(csv[1].startsWith('"Sofi, la diseñadora",Nequi 300 123 4567,1070000')).toBe(true);
    expect(csv[2]).toBe("El Prado,@elprado,350000,Gaseosas,2026-12-04");
  });
});
