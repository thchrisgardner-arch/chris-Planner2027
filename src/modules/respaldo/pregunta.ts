/** «¿Ya usabas Poku Poku?» (app nativa): se pregunta una sola vez. Aparte para no cargar el respaldo al arrancar. */
export const CLAVE_PREGUNTA_RESPALDO = "pokupoku:pregunta-respaldo";

export function preguntaRespaldoVista(): boolean {
  try {
    return localStorage.getItem(CLAVE_PREGUNTA_RESPALDO) !== null;
  } catch {
    return true;
  }
}
