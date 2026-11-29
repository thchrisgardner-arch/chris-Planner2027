/**
 * ProveedorPagos · INTEGRACIÓN FUTURA (Parte 2, punto 5). SOLO LA INTERFAZ: NO HAY NINGUNA IMPLEMENTACIÓN.
 *
 * Poku Poku NO recibe, guarda ni mueve dinero. Hoy «Pagar» solo abre la app del banco o exporta el lote
 * en CSV, y la persona paga por su cuenta; después marca el pago y queda el gasto.
 *
 * Si algún día un ALIADO DE PAGOS AUTORIZADO (entidad vigilada por la Superintendencia Financiera, o un
 * banco o participante de Bre-B) ejecutara los pagos, lo haría detrás de esta interfaz. Antes de escribir
 * una sola línea que la implemente hace falta, como mínimo:
 *   1. Concepto jurídico sobre el régimen aplicable (Superfinanciera, SARLAFT, protección al consumidor).
 *   2. Contrato con el aliado y su certificación; las credenciales viven SOLO en el entorno del servidor
 *      (variables de Vercel), nunca en el navegador, el código, los commits ni los mensajes.
 *   3. Aprobación del pago dentro del aliado (doble factor), nunca desde un clic en Poku Poku.
 *   4. Webhooks firmados para conocer el resultado; la app solo lo refleja.
 * Mientras tanto: no existe ninguna clase, función ni ruta que implemente esto.
 */

/** Un pago que la persona ya decidió hacer (sale de «Pagos» → lo pendiente) */
export interface SolicitudPago {
  /** Identificador propio, para no pagar dos veces lo mismo (idempotencia) */
  referenciaInterna: string;
  beneficiario: {
    nombre: string;
    /** Llave Bre-B o cuenta, tal como la guardó el negocio (dato de referencia) */
    destino: string;
    documento?: string;
  };
  /** Centavos COP */
  monto: number;
  concepto: string;
}

export type EstadoPagoAliado = "pendiente_aprobacion" | "en_proceso" | "pagado" | "rechazado";

export interface ResultadoPagoAliado {
  referenciaInterna: string;
  /** Referencia que entrega el aliado */
  referenciaAliado: string;
  estado: EstadoPagoAliado;
  /** Motivo legible si se rechazó */
  motivo?: string;
}

/**
 * Lo que tendría que cumplir un aliado autorizado. SIN IMPLEMENTAR: no la uses ni la instancies.
 * Toda implementación iría en el servidor (nunca en el navegador) y con el visto bueno legal previo.
 */
export interface ProveedorPagos {
  /** Nombre del aliado, para mostrarlo */
  readonly nombre: string;
  /**
   * Prepara un lote para que el negocio lo APRUEBE dentro del aliado (doble factor allá, no aquí).
   * Devuelve un enlace a la aprobación; el dinero sale de la cuenta del negocio en el aliado, nunca de Poku Poku.
   */
  prepararLote(negocioId: string, pagos: SolicitudPago[]): Promise<{ loteId: string; urlAprobacion: string }>;
  /** Consulta el estado (o llega por webhook firmado) */
  estadoLote(loteId: string): Promise<ResultadoPagoAliado[]>;
}
