/**
 * Sistema de gráficas de Poku Poku (Parte 3). SVG propio, sin librerías pesadas.
 * Cada gráfica: role="img" con la conclusión, «Ver como tabla», formato es-CO y solo tokens de color.
 * Catálogo en vivo: /dev/graficas (solo en desarrollo).
 */
export { TarjetaProtagonista } from "./TarjetaProtagonista";
export { BarrasPastilla, type DatoBarra } from "./BarrasPastilla";
export { MedidorSegmentado } from "./MedidorSegmentado";
export { LineaArea, type PuntoLinea, type MarcadorLinea } from "./LineaArea";
export { BarraApilada, type ParteApilada, type TonoParte } from "./BarraApilada";
export { BarrasRango, type DatoRango } from "./BarrasRango";
export { LineaTiempoCarriles, type Carril, type BloqueCarril } from "./LineaTiempoCarriles";
export { ProgresoCuotas, type CuotaProgreso } from "./ProgresoCuotas";
export { Sparkline } from "./Sparkline";
export { Grafica, Insignia, PastillasPeriodo, type EspacioGrafica } from "./piezas";
export * from "./calculos";
export { MapaCalor, intensidadCelda } from "./MapaCalor";
export { BarrasHorizontales, topeHorizontal, type FilaHorizontal } from "./BarrasHorizontales";
export { TiraCalendario, type DiaTira, type EventoTira } from "./TiraCalendario";
export { Diferido } from "./Diferido";
export { fondoTono } from "./BarraApilada";
