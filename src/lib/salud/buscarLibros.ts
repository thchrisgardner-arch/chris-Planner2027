/**
 * Busca libros en Open Library (catálogo abierto y gratuito, sin llave) para llenar solos el título, el
 * autor, las páginas y la portada. Funciona igual en la web y en las apps (es una llamada pública con CORS).
 * Si no hay internet o no encuentra nada, la persona escribe el libro a mano.
 */
export interface LibroEncontrado {
  clave: string;
  titulo: string;
  autor: string;
  paginas: number | null;
  portada: string | null;
  anio: number | null;
}

interface DocOpenLibrary {
  key?: string;
  title?: string;
  author_name?: string[];
  number_of_pages_median?: number;
  cover_i?: number;
  first_publish_year?: number;
}

const URL_BUSCAR = "https://openlibrary.org/search.json";
export const portadaOpenLibrary = (id: number, tam: "S" | "M" | "L" = "M") => `https://covers.openlibrary.org/b/id/${id}-${tam}.jpg`;

/** Convierte la respuesta de Open Library (pura, para probarla) */
export function leerResultados(json: unknown): LibroEncontrado[] {
  const docs = (json as { docs?: DocOpenLibrary[] })?.docs;
  if (!Array.isArray(docs)) return [];
  const vistos = new Set<string>();
  const out: LibroEncontrado[] = [];
  for (const d of docs) {
    const titulo = typeof d.title === "string" ? d.title.trim() : "";
    if (!titulo) continue;
    const autor = Array.isArray(d.author_name) && typeof d.author_name[0] === "string" ? d.author_name[0] : "";
    const id = `${titulo.toLowerCase()}|${autor.toLowerCase()}`;
    if (vistos.has(id)) continue;
    vistos.add(id);
    const paginas = Number.isFinite(d.number_of_pages_median) && (d.number_of_pages_median ?? 0) > 0 ? Math.round(d.number_of_pages_median!) : null;
    out.push({
      clave: typeof d.key === "string" ? d.key : id,
      titulo,
      autor,
      paginas,
      portada: Number.isInteger(d.cover_i) && (d.cover_i ?? 0) > 0 ? portadaOpenLibrary(d.cover_i!) : null,
      anio: Number.isInteger(d.first_publish_year) ? d.first_publish_year! : null,
    });
  }
  // Primero los que traen portada y páginas: son los que llenan todo solo
  return out.sort((a, b) => Number(!!b.portada) + Number(!!b.paginas) - (Number(!!a.portada) + Number(!!a.paginas)));
}

export async function buscarLibros(texto: string, senal?: AbortSignal): Promise<LibroEncontrado[]> {
  const q = texto.trim();
  if (q.length < 3) return [];
  const url = `${URL_BUSCAR}?q=${encodeURIComponent(q)}&fields=key,title,author_name,number_of_pages_median,cover_i,first_publish_year&limit=8`;
  const r = await fetch(url, { signal: senal, headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("No se pudo buscar el libro.");
  return leerResultados(await r.json()).slice(0, 5);
}

/* ── Capítulos: se leen del índice (table_of_contents) de alguna edición del libro ── */

interface EntradaIndice {
  level?: number;
  label?: string;
  title?: string;
  pagenum?: string;
}
interface Edicion {
  number_of_pages?: number;
  table_of_contents?: EntradaIndice[];
}

export interface CapitulosDetectados {
  cantidad: number;
  /** Página donde empieza cada uno (ya ajustada a las páginas del libro), si el índice las trae */
  inicios: number[] | null;
}

const ES_CAPITULO = /^(chapter|cap[ií]tulo|cap\.?|chapitre|kapitel|capitolo|parte?)\s*[\divxlc]+\b|^\d{1,3}(\s*[.):\-–—]|\s|$)|^[ivxlc]{1,6}[.)]\s/i;

/** Elige la edición con el índice más confiable y cuenta sus capítulos (pura, para probarla) */
export function capitulosDeEdiciones(ediciones: Edicion[], paginas: number | null): CapitulosDetectados | null {
  let mejor: { cantidad: number; inicios: number[] | null; puntaje: number } | null = null;
  for (const e of ediciones) {
    const indice = Array.isArray(e.table_of_contents) ? e.table_of_contents : [];
    const caps = indice.filter((x) => {
      const label = (x.label ?? "").trim();
      const titulo = (x.title ?? "").trim();
      return ES_CAPITULO.test(label) || ES_CAPITULO.test(titulo) || /^\d{1,3}$/.test(label);
    });
    if (caps.length < 3 || caps.length > 300) continue;
    const pags = caps.map((x) => Number(x.pagenum));
    const conPaginas = pags.every((n, i) => Number.isInteger(n) && n > 0 && (i === 0 || n > pags[i - 1]));
    let inicios: number[] | null = null;
    if (conPaginas && paginas) {
      const total = e.number_of_pages && e.number_of_pages >= pags[pags.length - 1] ? e.number_of_pages : paginas;
      const escala = paginas / total;
      // El primer capítulo arranca en la página 1 del registro (lo de antes es introducción)
      const crudos = pags.map((n, i) => (i === 0 ? 1 : Math.min(paginas, Math.max(2, Math.round((n - pags[0]) * escala) + 1))));
      inicios = crudos.every((n, i) => i === 0 || n > crudos[i - 1]) ? crudos : null;
    }
    const cerca = paginas && e.number_of_pages ? 1 - Math.min(1, Math.abs(e.number_of_pages - paginas) / paginas) : 0;
    const puntaje = (inicios ? 2 : 0) + cerca + caps.length / indice.length;
    if (!mejor || puntaje > mejor.puntaje) mejor = { cantidad: caps.length, inicios, puntaje };
  }
  return mejor ? { cantidad: mejor.cantidad, inicios: mejor.inicios } : null;
}

export async function detectarCapitulos(clave: string, paginas: number | null, senal?: AbortSignal): Promise<CapitulosDetectados | null> {
  if (!/^\/works\/OL\d+W$/.test(clave)) return null;
  const r = await fetch(`https://openlibrary.org${clave}/editions.json?limit=200`, { signal: senal, headers: { Accept: "application/json" } });
  if (!r.ok) return null;
  const j = (await r.json()) as { entries?: Edicion[] };
  return capitulosDeEdiciones(Array.isArray(j.entries) ? j.entries : [], paginas);
}

/** Respuesta de la IA (pura, para probarla): solo se acepta si conoce el libro con confianza alta o media */
export function leerCapitulosIA(json: unknown): number | null {
  const r = (json as { resultado?: { conocido?: unknown; capitulos?: unknown; confianza?: unknown } })?.resultado;
  if (!r || r.conocido !== true || r.confianza === "baja") return null;
  const n = Number(r.capitulos);
  return Number.isInteger(n) && n >= 2 && n <= 300 ? n : null;
}

/** Si el catálogo no trae el índice, se le pregunta a la IA de la app cuántos capítulos tiene */
export async function capitulosConIA(titulo: string, autor: string, paginas: number | null, senal?: AbortSignal): Promise<number | null> {
  const { rutaApi } = await import("@/lib/nativo/api");
  const r = await fetch(rutaApi("/api/centavo"), {
    method: "POST",
    signal: senal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ modo: "capitulos", datos: { titulo, autor, ...(paginas ? { paginas } : {}) } }),
  });
  if (!r.ok) return null;
  return leerCapitulosIA(await r.json());
}
