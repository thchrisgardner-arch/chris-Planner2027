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
