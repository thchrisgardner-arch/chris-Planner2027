/**
 * Espejo de los datos en la app nativa: todo localStorage (Personal, ajustes, progreso…) se copia también en un
 * archivo propio de la app (Library/pokupoku/, entra en el respaldo de iCloud del dispositivo).
 *
 * localStorage sigue siendo la fuente de verdad (el resto de la app no cambia). iOS puede vaciar el almacenamiento
 * del WebView cuando falta espacio: si al abrir falta la marca del espejo pero el archivo existe, se restaura
 * todo desde el archivo y se recarga una vez.
 *
 * Aquí está la lógica pura (probada en espejoDatos.test.ts); iniciarEspejo vive en espejoNativo.ts.
 */

/** Marca que solo existe mientras localStorage está intacto */
export const MARCA_ESPEJO = "pokupoku:espejo";

export interface FotoDatos {
  version: 1;
  guardado: string;
  claves: Record<string, string>;
}

type Almacen = Pick<Storage, "length" | "key" | "getItem" | "setItem">;

/** Copia de todas las claves de localStorage */
export function fotografiar(s: Almacen, ahora: string): FotoDatos {
  const claves: Record<string, string> = {};
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k === null) continue;
    const v = s.getItem(k);
    if (v !== null) claves[k] = v;
  }
  return { version: 1, guardado: ahora, claves };
}

/** Lee el archivo del espejo; null si no sirve */
export function leerFoto(texto: string | null): FotoDatos | null {
  if (!texto) return null;
  try {
    const f = JSON.parse(texto) as FotoDatos;
    if (f?.version !== 1 || typeof f.claves !== "object" || f.claves === null) return null;
    return f;
  } catch {
    return null;
  }
}

/** ¿Hay que restaurar? Solo si localStorage perdió la marca y el archivo tiene datos */
export function debeRestaurar(s: Pick<Storage, "getItem">, foto: FotoDatos | null): boolean {
  if (s.getItem(MARCA_ESPEJO) !== null) return false;
  return !!foto && Object.keys(foto.claves).some((k) => k !== MARCA_ESPEJO);
}

/** Vuelca la foto en localStorage (deja la marca puesta) */
export function restaurarEn(s: Almacen, foto: FotoDatos) {
  for (const [k, v] of Object.entries(foto.claves)) s.setItem(k, v);
  s.setItem(MARCA_ESPEJO, foto.claves[MARCA_ESPEJO] ?? "1");
}

/** El espejo se escribe alternando dos archivos: si una escritura queda a medias, el otro sigue sano */
export const ARCHIVOS_ESPEJO = ["pokupoku/datos-a.json", "pokupoku/datos-b.json"] as const;

/** La foto válida más reciente de las dos */
export function masReciente(...fotos: (FotoDatos | null)[]): FotoDatos | null {
  return fotos.reduce<FotoDatos | null>((mejor, f) => (f && (!mejor || f.guardado > mejor.guardado) ? f : mejor), null);
}
