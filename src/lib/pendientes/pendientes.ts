/**
 * Pendientes: cosas por hacer sin fecha ni proyecto ("llamar al técnico de la nevera"), como notas
 * minimalistas de 4 colores. Lógica pura + almacén local (lifeos:pendientes), sincronizable.
 *
 * Borrar deja una marca (`borrados`) para que la copia en la nube no resucite la nota al fusionar.
 */
import { crearAlmacen } from "@/lib/almacenLocal";

export type ColorNota = "verde-suave" | "verde" | "gris" | "gris-oscuro";
export const COLORES_NOTA: { id: ColorNota; nombre: string }[] = [
  { id: "verde-suave", nombre: "Verde suave" },
  { id: "verde", nombre: "Verde" },
  { id: "gris", nombre: "Gris claro" },
  { id: "gris-oscuro", nombre: "Gris oscuro" },
];

export interface ItemLista {
  id: string;
  texto: string;
  hecho: boolean;
}

export interface Pendiente {
  id: string;
  texto: string;
  checklist?: ItemLista[];
  color: ColorNota;
  etiqueta?: string;
  fijado: boolean;
  hecho: boolean;
  hechoEn?: string;
  archivado: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

export interface DatosPendientes {
  version: 1;
  notas: Pendiente[];
  /** id → cuándo se borró (para que la sincronización no la traiga de vuelta) */
  borrados: Record<string, string>;
  /** id → día (YYYY-MM-DD) en que se descartó el aviso de los 30 días */
  avisos: Record<string, string>;
  /** Domingo (YYYY-MM-DD) del último repaso semanal visto */
  repaso?: string;
}

const vacio = (): DatosPendientes => ({ version: 1, notas: [], borrados: {}, avisos: {} });
const COLORES = new Set<string>(COLORES_NOTA.map((c) => c.id));
const esTexto = (v: unknown): v is string => typeof v === "string";

export function migrarPendientes(c: Record<string, unknown>): DatosPendientes {
  const notas = (Array.isArray(c.notas) ? c.notas : [])
    .filter((n): n is Record<string, unknown> => !!n && typeof n === "object" && esTexto((n as Pendiente).id) && esTexto((n as Pendiente).texto))
    .map((n) => {
      const ahora = esTexto(n.creadoEn) ? n.creadoEn : new Date().toISOString();
      const lista = Array.isArray(n.checklist)
        ? (n.checklist as ItemLista[]).filter((i) => i && esTexto(i.id) && esTexto(i.texto)).map((i) => ({ id: i.id, texto: i.texto, hecho: !!i.hecho }))
        : undefined;
      const p: Pendiente = {
        id: n.id as string,
        texto: n.texto as string,
        color: COLORES.has(n.color as string) ? (n.color as ColorNota) : "verde-suave",
        fijado: !!n.fijado,
        hecho: !!n.hecho,
        archivado: !!n.archivado,
        creadoEn: ahora,
        actualizadoEn: esTexto(n.actualizadoEn) ? n.actualizadoEn : ahora,
      };
      if (lista?.length) p.checklist = lista;
      if (esTexto(n.etiqueta) && n.etiqueta.trim()) p.etiqueta = n.etiqueta.trim();
      if (p.hecho && esTexto(n.hechoEn)) p.hechoEn = n.hechoEn;
      return p;
    });
  const mapa = (v: unknown) => (v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => esTexto(x))) : {}) as Record<string, string>;
  return { version: 1, notas, borrados: mapa(c.borrados), avisos: mapa(c.avisos), ...(esTexto(c.repaso) ? { repaso: c.repaso } : {}) };
}

export const almacenPendientes = crearAlmacen<DatosPendientes>("lifeos:pendientes", vacio, migrarPendientes);

let seq = 0;
export const nuevoId = (prefijo = "pd") => `${prefijo}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/* ═════════ Operaciones puras (datos → datos) ═════════ */

export function crear(d: DatosPendientes, o: { texto: string; color?: ColorNota; etiqueta?: string; checklist?: string[] }, ahora: string): { datos: DatosPendientes; nota: Pendiente } {
  const nota: Pendiente = {
    id: nuevoId(),
    texto: o.texto.trim(),
    color: o.color ?? "verde-suave",
    fijado: false,
    hecho: false,
    archivado: false,
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
  const etiqueta = o.etiqueta?.trim();
  if (etiqueta) nota.etiqueta = etiqueta;
  const lista = (o.checklist ?? []).map((t) => t.trim()).filter(Boolean);
  if (lista.length) nota.checklist = lista.map((texto) => ({ id: nuevoId("it"), texto, hecho: false }));
  return { datos: { ...d, notas: [nota, ...d.notas] }, nota };
}

export function editar(d: DatosPendientes, id: string, cambios: Partial<Omit<Pendiente, "id" | "creadoEn">>, ahora: string): DatosPendientes {
  return {
    ...d,
    notas: d.notas.map((n) => {
      if (n.id !== id) return n;
      const r: Pendiente = { ...n, ...cambios, actualizadoEn: ahora };
      if (r.etiqueta !== undefined && !r.etiqueta.trim()) delete r.etiqueta;
      else if (r.etiqueta) r.etiqueta = r.etiqueta.trim();
      if (r.checklist && !r.checklist.length) delete r.checklist;
      return r;
    }),
  };
}

export function alternarHecho(d: DatosPendientes, id: string, ahora: string): DatosPendientes {
  const n = d.notas.find((x) => x.id === id);
  if (!n) return d;
  const hecho = !n.hecho;
  const r = editar(d, id, { hecho, hechoEn: hecho ? ahora : undefined }, ahora);
  if (!hecho)
    r.notas = r.notas.map((x) => {
      if (x.id !== id) return x;
      const sinFecha = { ...x };
      delete sinFecha.hechoEn;
      return sinFecha;
    });
  return r;
}

export function alternarItem(d: DatosPendientes, id: string, itemId: string, ahora: string): DatosPendientes {
  const n = d.notas.find((x) => x.id === id);
  if (!n?.checklist) return d;
  return editar(d, id, { checklist: n.checklist.map((i) => (i.id === itemId ? { ...i, hecho: !i.hecho } : i)) }, ahora);
}

/** Agrega un ítem a la mini lista (después de `despuesDe`, o al final). Devuelve el id nuevo. */
export function agregarItem(d: DatosPendientes, id: string, texto: string, ahora: string, despuesDe?: string): { datos: DatosPendientes; itemId: string } {
  const n = d.notas.find((x) => x.id === id);
  const item = { id: nuevoId("it"), texto, hecho: false };
  if (!n) return { datos: d, itemId: item.id };
  const lista = [...(n.checklist ?? [])];
  const k = despuesDe ? lista.findIndex((i) => i.id === despuesDe) : -1;
  lista.splice(k >= 0 ? k + 1 : lista.length, 0, item);
  return { datos: editar(d, id, { checklist: lista }, ahora), itemId: item.id };
}

export function editarItem(d: DatosPendientes, id: string, itemId: string, texto: string, ahora: string): DatosPendientes {
  const n = d.notas.find((x) => x.id === id);
  if (!n?.checklist) return d;
  const lista = texto.trim() ? n.checklist.map((i) => (i.id === itemId ? { ...i, texto } : i)) : n.checklist.filter((i) => i.id !== itemId);
  return editar(d, id, { checklist: lista }, ahora);
}

export const fijar = (d: DatosPendientes, id: string, ahora: string) => editar(d, id, { fijado: !d.notas.find((n) => n.id === id)?.fijado }, ahora);
export const archivar = (d: DatosPendientes, id: string, ahora: string) => editar(d, id, { archivado: true, fijado: false }, ahora);
export const restaurar = (d: DatosPendientes, id: string, ahora: string) => editar(d, id, { archivado: false }, ahora);

export function eliminar(d: DatosPendientes, id: string, ahora: string): DatosPendientes {
  const avisos = { ...d.avisos };
  delete avisos[id];
  return { ...d, notas: d.notas.filter((n) => n.id !== id), borrados: { ...d.borrados, [id]: ahora }, avisos };
}

/* ═════════ Lectura ═════════ */

const dia = (iso: string) => iso.slice(0, 10);

/**
 * Orden de la cuadrícula: fijadas → abiertas (más recientes primero) → hechas hoy.
 * Las hechas de días anteriores no se muestran (siguen en los datos y en la búsqueda).
 */
export function ordenar(notas: Pendiente[], hoy: string): Pendiente[] {
  const activas = notas.filter((n) => !n.archivado);
  const reciente = (a: Pendiente, b: Pendiente) => b.creadoEn.localeCompare(a.creadoEn);
  const abiertas = activas.filter((n) => !n.hecho);
  return [
    ...abiertas.filter((n) => n.fijado).sort(reciente),
    ...abiertas.filter((n) => !n.fijado).sort(reciente),
    ...activas.filter((n) => n.hecho && n.hechoEn && dia(n.hechoEn) === hoy).sort((a, b) => (b.hechoEn ?? "").localeCompare(a.hechoEn ?? "")),
  ];
}

export const abiertas = (notas: Pendiente[]) => notas.filter((n) => !n.archivado && !n.hecho);
export const archivadas = (notas: Pendiente[]) => notas.filter((n) => n.archivado).sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn));

/** Etiquetas existentes, las más usadas primero (para los filtros y las sugerencias) */
export function etiquetas(notas: Pendiente[]): string[] {
  const cuenta = new Map<string, { nombre: string; n: number }>();
  for (const n of notas) {
    if (!n.etiqueta || n.archivado) continue;
    const k = n.etiqueta.toLocaleLowerCase("es");
    const e = cuenta.get(k);
    // Si se escribió de dos formas («casa» y «Casa»), se muestra la que empieza en mayúscula
    const mayuscula = (s: string) => s[0] !== s[0].toLocaleLowerCase("es");
    const nombre = e && (mayuscula(e.nombre) || !mayuscula(n.etiqueta)) ? e.nombre : n.etiqueta;
    cuenta.set(k, { nombre, n: (e?.n ?? 0) + 1 });
  }
  return [...cuenta.values()].sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre, "es")).map((e) => e.nombre);
}

export const filtrarPorEtiqueta = (notas: Pendiente[], etiqueta: string | null) =>
  etiqueta ? notas.filter((n) => n.etiqueta?.toLocaleLowerCase("es") === etiqueta.toLocaleLowerCase("es")) : notas;

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Búsqueda en texto, mini lista y etiqueta (sin tildes ni mayúsculas) */
export function coincide(n: Pendiente, q: string): boolean {
  const t = normal(q.trim());
  if (!t) return true;
  return [n.texto, n.etiqueta ?? "", ...(n.checklist ?? []).map((i) => i.texto)].some((s) => normal(s).includes(t));
}

/** Días completos entre dos fechas YYYY-MM-DD */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde.slice(0, 10)}T12:00:00Z`)) / 864e5);
}

/** «hoy» · «ayer» · «hace 5 días» · «hace 3 semanas» · «hace 2 meses» */
export function antiguedad(creadoEn: string, hoy: string): string {
  const d = diasEntre(creadoEn, hoy);
  if (d <= 0) return "hoy";
  if (d === 1) return "ayer";
  if (d < 14) return `hace ${d} días`;
  if (d < 60) return `hace ${Math.floor(d / 7)} semanas`;
  return `hace ${Math.floor(d / 30)} meses`;
}

/* ═════════ Tuerca, sin culpa ═════════ */

export const DIAS_AVISO = 30;
export const DIAS_SILENCIO = 14;

/** La nota abierta más antigua con más de 30 días, si su aviso no se descartó en los últimos 14 días */
export function avisoViejo(d: DatosPendientes, hoy: string): { nota: Pendiente; dias: number } | null {
  const candidatas = abiertas(d.notas)
    .map((nota) => ({ nota, dias: diasEntre(nota.creadoEn, hoy) }))
    .filter((x) => x.dias > DIAS_AVISO)
    .filter((x) => {
      const visto = d.avisos[x.nota.id];
      return !visto || diasEntre(visto, hoy) >= DIAS_SILENCIO;
    })
    .sort((a, b) => b.dias - a.dias);
  return candidatas[0] ?? null;
}

export const descartarAviso = (d: DatosPendientes, id: string, hoy: string): DatosPendientes => ({ ...d, avisos: { ...d.avisos, [id]: hoy } });

/** Repaso semanal: los domingos, una vez, si hay pendientes abiertos */
export function repasoPendiente(d: DatosPendientes, hoy: string): boolean {
  const domingo = new Date(`${hoy}T12:00:00Z`).getUTCDay() === 0;
  return domingo && d.repaso !== hoy && abiertas(d.notas).length > 0;
}
export const verRepaso = (d: DatosPendientes, hoy: string): DatosPendientes => ({ ...d, repaso: hoy });

/* ═════════ Sincronización ═════════ */

/** Unión por id: gana la versión editada más tarde; lo borrado en cualquiera de los dos queda borrado */
export function fusionarPendientes(local: DatosPendientes, remoto: DatosPendientes): DatosPendientes {
  const l = migrarPendientes(local as unknown as Record<string, unknown>);
  const r = migrarPendientes(remoto as unknown as Record<string, unknown>);
  const borrados = { ...r.borrados, ...l.borrados };
  const m = new Map<string, Pendiente>();
  for (const n of [...r.notas, ...l.notas]) {
    const previo = m.get(n.id);
    if (!previo || n.actualizadoEn >= previo.actualizadoEn) m.set(n.id, n);
  }
  const notas = [...m.values()].filter((n) => !borrados[n.id]);
  const avisos = { ...r.avisos };
  for (const [k, v] of Object.entries(l.avisos)) if (!avisos[k] || v > avisos[k]) avisos[k] = v;
  const repaso = [l.repaso, r.repaso].filter(esTexto).sort().pop();
  return { version: 1, notas, borrados, avisos, ...(repaso ? { repaso } : {}) };
}
