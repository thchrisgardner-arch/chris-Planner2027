/** 3 · Punto de equilibrio (Cima). unidades = gastos_fijos / (precio − costo_variable). */
import { ErrorCalculo, exigirNumero } from "./comun";

export interface EntradaEquilibrio {
  /** Gastos fijos del mes (arriendo, servicios, sueldos…), en pesos */
  gastosFijos: number;
  /** Precio de venta de una unidad */
  precio: number;
  /** Lo que te cuesta cada unidad que vendes */
  costoVariable: number;
  /** Días que abres al mes */
  diasAlMes: number;
}

export interface ResultadoEquilibrio {
  /** Lo que te deja cada unidad para cubrir los gastos fijos */
  contribucion: number;
  unidadesMes: number;
  ventasMes: number;
  unidadesDia: number;
  ventasDia: number;
}

export function calcularEquilibrio(e: EntradaEquilibrio): ResultadoEquilibrio {
  exigirNumero(e.gastosFijos, "los gastos fijos");
  exigirNumero(e.precio, "el precio", { minExclusivo: true });
  exigirNumero(e.costoVariable, "el costo por unidad");
  exigirNumero(e.diasAlMes, "los días que abres", { min: 1 });
  if (e.diasAlMes > 31) throw new ErrorCalculo("Un mes tiene máximo 31 días.");
  const contribucion = e.precio - e.costoVariable;
  if (contribucion <= 0) throw new ErrorCalculo("El precio tiene que ser mayor que lo que te cuesta cada unidad: así cada venta pierde plata.");
  const unidadesMes = Math.ceil(e.gastosFijos / contribucion);
  const unidadesDia = Math.ceil(unidadesMes / e.diasAlMes);
  return { contribucion, unidadesMes, ventasMes: unidadesMes * e.precio, unidadesDia, ventasDia: unidadesDia * e.precio };
}

/**
 * Para la gráfica: lo que te queda en el mes (ganancia o pérdida) vendiendo de 0 al doble del punto de
 * equilibrio, en `pasos` tramos iguales. El punto del medio es el equilibrio (ganancia ≈ 0).
 */
export function curvaEquilibrio(gastosFijos: number, contribucion: number, unidadesEquilibrio: number, pasos = 20): { unidades: number; ganancia: number }[] {
  const tope = Math.max(2, unidadesEquilibrio * 2);
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const unidades = Math.round((tope * i) / pasos);
    return { unidades, ganancia: unidades * contribucion - gastosFijos };
  });
}
