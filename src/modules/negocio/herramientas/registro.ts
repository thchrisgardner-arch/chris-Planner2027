/** Las 10 calculadoras de la Caja de herramientas: ruta, personaje, explicación de una línea y valores legales que usan. */
import type { AsistenteId } from "@/lib/asistentes/tipos";
import type { Calculadora } from "@/lib/negocio/tipos";
import { CLAVES_INDEPENDIENTE } from "@/lib/calculadoras/independiente";
import { CLAVES_COSTO_EMPLEADO } from "@/lib/calculadoras/costoEmpleado";
import { CLAVES_RECARGOS } from "@/lib/calculadoras/recargos";
import { CLAVES_LIQUIDACION } from "@/lib/calculadoras/liquidacion";
import { CLAVES_FACTURACION } from "@/lib/calculadoras/facturacion";
import { CLAVES_CREDITO } from "@/lib/calculadoras/credito";

export interface InfoCalculadora {
  id: Calculadora;
  /** Segmento de la ruta /negocio/herramientas/<slug> */
  slug: string;
  nombre: string;
  ayuda: string;
  personaje: AsistenteId;
  /** Valores legales que necesita (de referencia.parametros_legales) */
  claves: readonly string[];
  /** Funciona sin login: se puede llevar a la página web */
  web: boolean;
  /** Para quién es útil primero */
  para: "todos" | "productos" | "servicios";
}

export const CALCULADORAS: InfoCalculadora[] = [
  { id: "precio", slug: "precio", nombre: "Precio de venta", ayuda: "A cómo vender para que de verdad te quede plata.", personaje: "centavo", claves: ["iva_general_pct"], web: true, para: "todos" },
  { id: "margen", slug: "margen", nombre: "Margen vs. markup", ayuda: "Ganar «sobre el costo» no es lo mismo que «sobre el precio».", personaje: "centavo", claves: [], web: true, para: "todos" },
  { id: "equilibrio", slug: "punto-de-equilibrio", nombre: "Punto de equilibrio", ayuda: "Cuánto vender al mes para cubrir tus gastos.", personaje: "cima", claves: [], web: true, para: "todos" },
  { id: "medio_pago", slug: "cuanto-me-llega", nombre: "¿Cuánto me llega de verdad?", ayuda: "Lo que te queda después de la comisión del datáfono, el link o Nequi.", personaje: "antojo", claves: ["iva_general_pct"], web: false, para: "todos" },
  { id: "independiente", slug: "seguridad-social", nombre: "Seguridad social del independiente", ayuda: "Cuánto pagas de salud y pensión si trabajas por tu cuenta.", personaje: "tic", claves: CLAVES_INDEPENDIENTE, web: true, para: "todos" },
  { id: "costo_empleado", slug: "costo-empleado", nombre: "Costo real de un empleado", ayuda: "Lo que de verdad te cuesta al mes, con prestaciones y aportes.", personaje: "tuerca", claves: CLAVES_COSTO_EMPLEADO, web: false, para: "todos" },
  { id: "recargos", slug: "domingos-y-extras", nombre: "Domingos, festivos y horas extra", ayuda: "Cuánto suman los domingos de Carnaval, las noches y las extras.", personaje: "tic", claves: CLAVES_RECARGOS, web: false, para: "todos" },
  { id: "liquidacion", slug: "liquidacion", nombre: "Liquidación de un empleado", ayuda: "Cesantías, intereses, prima y vacaciones al terminar el contrato.", personaje: "tuerca", claves: CLAVES_LIQUIDACION, web: false, para: "todos" },
  { id: "facturacion", slug: "facturacion-electronica", nombre: "¿Debo facturar electrónicamente?", ayuda: "Cuatro preguntas para saber si te toca.", personaje: "tic", claves: CLAVES_FACTURACION, web: true, para: "todos" },
  { id: "credito", slug: "credito", nombre: "Crédito: gota a gota vs. formal", ayuda: "Así se ve lo que de verdad pagas por un préstamo.", personaje: "cima", claves: CLAVES_CREDITO, web: false, para: "todos" },
];

export const calculadoraPorSlug = (slug: string) => CALCULADORAS.find((c) => c.slug === slug) ?? null;
export const calculadoraPorId = (id: Calculadora) => CALCULADORAS.find((c) => c.id === id)!;
