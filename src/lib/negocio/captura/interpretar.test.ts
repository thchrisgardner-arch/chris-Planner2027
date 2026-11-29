import { describe, expect, it } from "vitest";
import { interpretarNegocio, resumenPropuesta, type ContextoNegocio, type PropuestaNegocio } from "./interpretar";

const ctx: ContextoNegocio = {
  clientes: [
    { id: "c1", nombre: "Don Carlos" },
    { id: "c2", nombre: "Doña Ana" },
    { id: "c3", nombre: "Señora Luz" },
    { id: "c4", nombre: "Colegio San Roque" },
  ],
  proveedores: [
    { id: "p1", nombre: "Distribuidora El Prado" },
    { id: "p2", nombre: "Huevos La Granja" },
  ],
};

const leer = (s: string) => interpretarNegocio(s, ctx);
type Esperado = Partial<Omit<PropuestaNegocio, "cliente" | "proveedor">> & { cliente?: string | null; clienteNuevo?: boolean; proveedor?: string | null };

function revisar(frase: string, e: Esperado) {
  const p = leer(frase);
  if (e.tipo !== undefined) expect(p.tipo, frase).toBe(e.tipo);
  if (e.monto !== undefined) expect(p.monto, frase).toBe(e.monto);
  if (e.medio !== undefined) expect(p.medio, frase).toBe(e.medio);
  if (e.cuotas !== undefined) expect(p.cuotas, frase).toBe(e.cuotas);
  if (e.frecuencia !== undefined) expect(p.frecuencia, frase).toBe(e.frecuencia);
  if (e.categoria !== undefined) expect(p.categoria, frase).toBe(e.categoria);
  if (e.concepto !== undefined) expect(p.concepto, frase).toBe(e.concepto);
  if (e.completa !== undefined) expect(p.completa, frase).toBe(e.completa);
  if (e.cliente !== undefined) expect(p.cliente?.nombre ?? null, frase).toBe(e.cliente);
  if (e.clienteNuevo !== undefined) expect(p.cliente ? p.cliente.id === null : null, frase).toBe(e.clienteNuevo);
  if (e.proveedor !== undefined) expect(p.proveedor?.nombre ?? null, frase).toBe(e.proveedor);
}

describe("los 4 ejemplos del encargo", () => {
  it.each<[string, Esperado]>([
    ["vendí 25 mil por nequi", { tipo: "venta", monto: 25_000, medio: "nequi", completa: true }],
    ["don carlos se llevó 180 mil fiado en 4 cuotas", { tipo: "fiado", monto: 180_000, cliente: "Don Carlos", cuotas: 4, frecuencia: "semanal", completa: true }],
    ["don carlos abonó 45 mil", { tipo: "abono", monto: 45_000, cliente: "Don Carlos", completa: true }],
    ["pagué 300 mil al distribuidor", { tipo: "pago_proveedor", monto: 300_000, proveedor: "Distribuidora El Prado", completa: true }],
  ])("%s", revisar);
});

describe("ventas", () => {
  it.each<[string, Esperado]>([
    ["vendi 12.500 en efectivo", { tipo: "venta", monto: 12_500, medio: "efectivo" }],
    ["venta de 8 mil", { tipo: "venta", monto: 8_000, medio: null }],
    ["vendí 1,2 millones con tarjeta", { tipo: "venta", monto: 1_200_000, medio: "tarjeta" }],
    ["me compraron 180k por bre-b", { tipo: "venta", monto: 180_000, medio: "breb" }],
    ["vendimos medio palo hoy", { tipo: "venta", monto: 500_000 }],
    ["vendí un palo por datáfono", { tipo: "venta", monto: 1_000_000, medio: "tarjeta" }],
    ["vendí dos palos y medio", { tipo: "venta", monto: 2_500_000 }],
    ["vendi $35.000 por llave", { tipo: "venta", monto: 35_000, medio: "breb" }],
    ["vendí 3 libras de arroz en 8400 pesos", { tipo: "venta", monto: 8_400, concepto: "3 libras de arroz" }],
    ["cobré 60 lucas por qr", { tipo: "venta", monto: 60_000, medio: "qr" }],
    ["venta 15000 daviplata", { tipo: "venta", monto: 15_000, medio: "otro" }],
    ["vendí una gaseosa en 5.500", { tipo: "venta", monto: 5_500, concepto: "Gaseosa" }],
    ["vendí 25 mil a doña ana por nequi", { tipo: "venta", monto: 25_000, medio: "nequi", cliente: "Doña Ana" }],
    ["vendí 1 millón 200", { tipo: "venta", monto: 1_200_000 }],
    ["me compraron 40 mil por link de pago", { tipo: "venta", monto: 40_000, medio: "link_pago" }],
  ])("%s", revisar);
});

describe("fiados", () => {
  it.each<[string, Esperado]>([
    ["le fié 50 mil a doña ana", { tipo: "fiado", monto: 50_000, cliente: "Doña Ana", cuotas: null }],
    ["doña ana se llevó 60 mil fiado en 3 cuotas quincenales", { tipo: "fiado", monto: 60_000, cliente: "Doña Ana", cuotas: 3, frecuencia: "quincenal" }],
    ["la señora luz quedó debiendo 25 mil, cuando pueda", { tipo: "fiado", monto: 25_000, cliente: "Señora Luz", frecuencia: "libre" }],
    ["fiado 120 mil a don pedro en dos cuotas mensuales", { tipo: "fiado", monto: 120_000, cliente: "Don Pedro", clienteNuevo: true, cuotas: 2, frecuencia: "mensual" }],
    ["vendí 30 mil fiado a don carlos", { tipo: "fiado", monto: 30_000, cliente: "Don Carlos" }],
    ["fiado de 90 mil para el colegio san roque", { tipo: "fiado", monto: 90_000, cliente: "Colegio San Roque" }],
    ["doña marta se llevó un mercado de 75 mil fiado", { tipo: "fiado", monto: 75_000, cliente: "Doña Marta", clienteNuevo: true, concepto: "Mercado" }],
    ["fié 40 mil", { tipo: "fiado", monto: 40_000, cliente: null, completa: false }],
    ["carlos se llevó 20 mil fiado", { tipo: "fiado", monto: 20_000, cliente: "Don Carlos" }],
    ["fiado 100 mil a doña ana en 4 cuotas cada semana", { tipo: "fiado", cuotas: 4, frecuencia: "semanal" }],
  ])("%s", revisar);
});

describe("abonos", () => {
  it.each<[string, Esperado]>([
    ["doña ana abonó 20 mil por nequi", { tipo: "abono", monto: 20_000, cliente: "Doña Ana", medio: "nequi" }],
    ["don carlos me pagó 45 mil", { tipo: "abono", monto: 45_000, cliente: "Don Carlos" }],
    ["abono de la señora luz 10 mil en efectivo", { tipo: "abono", monto: 10_000, cliente: "Señora Luz", medio: "efectivo" }],
    ["el colegio san roque pagó 340 mil", { tipo: "abono", monto: 340_000, cliente: "Colegio San Roque" }],
    ["don carlos pagó la cuota de 45 mil", { tipo: "abono", monto: 45_000, cliente: "Don Carlos" }],
    ["me trajo 15 mil doña ana", { tipo: "abono", monto: 15_000, cliente: "Doña Ana" }],
    ["abonaron 30 mil", { tipo: "abono", monto: 30_000, cliente: null, completa: false }],
  ])("%s", revisar);
});

describe("gastos y pagos a proveedores", () => {
  it.each<[string, Esperado]>([
    ["pagué el arriendo 1,2 millones", { tipo: "gasto", monto: 1_200_000, categoria: "Arriendo" }],
    ["pagué la luz 180 mil", { tipo: "gasto", monto: 180_000, categoria: "Servicios" }],
    ["gasté 12 mil en bolsas", { tipo: "gasto", monto: 12_000, categoria: "Materiales", concepto: "Bolsas" }],
    ["compré 8 mil de gasolina para la moto", { tipo: "gasto", monto: 8_000, categoria: "Transporte" }],
    ["le pagué 350 mil a la distribuidora el prado por nequi", { tipo: "pago_proveedor", monto: 350_000, proveedor: "Distribuidora El Prado", medio: "nequi" }],
    ["pagué 180 mil a huevos la granja", { tipo: "pago_proveedor", monto: 180_000, proveedor: "Huevos La Granja" }],
    ["pagamos medio palo al proveedor", { tipo: "pago_proveedor", monto: 500_000 }],
    ["gasté 20 mil en volantes", { tipo: "gasto", monto: 20_000, categoria: "Publicidad" }],
    ["pagué el internet 95 mil", { tipo: "gasto", monto: 95_000, categoria: "Servicios" }],
    ["pagué 50 mil de domicilios", { tipo: "gasto", monto: 50_000, categoria: "Transporte" }],
    ["compré mercancía por 400 mil", { tipo: "gasto", monto: 400_000, categoria: "Materiales" }],
  ])("%s", revisar);
});

describe("lo que no se entiende del todo", () => {
  it("sin verbo: no adivina el tipo, pero sí el monto", () => {
    const p = leer("25 mil nequi");
    expect(p.tipo).toBeNull();
    expect(p.monto).toBe(25_000);
    expect(p.medio).toBe("nequi");
    expect(p.completa).toBe(false);
  });
  it("sin monto: queda incompleta (se abre el formulario)", () => {
    const p = leer("vendí una gaseosa");
    expect(p.tipo).toBe("venta");
    expect(p.monto).toBeNull();
    expect(p.completa).toBe(false);
  });
  it("texto vacío o raro no rompe nada", () => {
    expect(leer("").tipo).toBeNull();
    expect(leer("hola qué tal").monto).toBeNull();
    expect(leer("🙂🙂").completa).toBe(false);
  });
  it("las cuotas no se confunden con la plata", () => {
    const p = leer("fiado 4 cuotas de don carlos 200 mil");
    expect(p.monto).toBe(200_000);
    expect(p.cuotas).toBe(4);
  });
});

describe("vista previa", () => {
  const medio = (m: string) => ({ nequi: "Nequi", efectivo: "Efectivo", breb: "Bre-B" })[m] ?? m;
  it("venta, fiado, abono y proveedor", () => {
    expect(resumenPropuesta(leer("vendí 25 mil por nequi"), medio)).toBe("Venta · $25.000 · Nequi");
    expect(resumenPropuesta(leer("don carlos se llevó 180 mil fiado en 4 cuotas"), medio)).toBe("Fiado · Don Carlos · $180.000 · 4 cuotas semanales");
    expect(resumenPropuesta(leer("fiado 50 mil a don pedro"), medio)).toBe("Fiado · Don Pedro (nuevo) · $50.000 · un solo pago");
    expect(resumenPropuesta(leer("pagué 300 mil al distribuidor"), medio)).toBe("Pago a proveedor · Distribuidora El Prado · $300.000");
  });
});
