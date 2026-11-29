/**
 * Datos de las gráficas del espacio Negocio (Parte 3, tabla 3.3). Funciones puras: reciben los datos del
 * negocio (montos en centavos) y devuelven lo que pintan los componentes de `src/components/graficas`
 * (montos en PESOS, que es lo que formatean $1,2 M / $274.500).
 */
import { addDays, diffDays, startOfWeek, weekdayMon } from "@/utils/dates";
import { fechaBogota, MEDIOS_VENTA } from "./ventas";
import type {
  Finanzas,
  MedioPago,
  Miembro,
  Producto,
  Proyecto,
  RegistroHoras,
  Venta,
} from "./tipos";
import { estadoExistencias, formatoCantidad } from "./inventario";
import { enPesos, type Punto } from "./caja";

/** Centavos → pesos */
export const pesos = (centavos: number) => Math.round(centavos) / 100;

const DIA_CORTO = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const DIA_LARGO = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
  "domingo",
];
const MES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** «lunes 23 de noviembre» */
export function fechaLarga(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${DIA_LARGO[weekdayMon(iso)]} ${d} de ${MES[m - 1]}`;
}

/** «23 nov» */
export function fechaEje(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MES[m - 1].slice(0, 3)}`;
}

const vigentes = (ventas: Venta[]) => ventas.filter((v) => !v.anulada_en);

/** Total vendido por fecha (centavos), sin anuladas */
export function totalesPorFecha(ventas: Venta[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const v of vigentes(ventas)) {
    const f = fechaBogota(v.vendida_en);
    m.set(f, (m.get(f) ?? 0) + v.monto);
  }
  return m;
}

/** Los últimos `dias` días (con hoy), en pesos, del más viejo al de hoy: para la mini línea */
export function ultimosDias(ventas: Venta[], hoy: string, dias = 7): number[] {
  const t = totalesPorFecha(ventas);
  return Array.from({ length: dias }, (_, i) =>
    pesos(t.get(addDays(hoy, i - dias + 1)) ?? 0),
  );
}

export interface DiaSemana {
  fecha: string;
  etiqueta: string;
  detalle: string;
  /** Pesos */
  valor: number;
  /** Día que todavía no pasa: el valor es el promedio de ese día en las semanas anteriores */
  proyectado: boolean;
}

/**
 * La semana de lunes a domingo que contiene `hoy`. Los días que ya pasaron (y hoy) llevan lo vendido;
 * los que faltan, el promedio del mismo día de la semana en las `semanasPromedio` anteriores.
 */
export function semanaVentas(
  ventas: Venta[],
  hoy: string,
  semanasPromedio = 4,
): { dias: DiaSemana[]; indiceHoy: number } {
  const t = totalesPorFecha(ventas);
  const lunes = startOfWeek(hoy);
  const dias = Array.from({ length: 7 }, (_, i) => {
    const fecha = addDays(lunes, i);
    const futuro = fecha > hoy;
    let valor = t.get(fecha) ?? 0;
    if (futuro) {
      const antes = Array.from(
        { length: semanasPromedio },
        (_, k) => t.get(addDays(fecha, -7 * (k + 1))) ?? 0,
      );
      valor = Math.round(
        antes.reduce((s, x) => s + x, 0) / Math.max(1, semanasPromedio),
      );
    }
    return {
      fecha,
      etiqueta: DIA_CORTO[i],
      detalle: fechaLarga(fecha) + (futuro ? " (promedio)" : ""),
      valor: pesos(valor),
      proyectado: futuro,
    };
  });
  return { dias, indiceHoy: weekdayMon(hoy) };
}

/** «El sábado fue el mejor día, $412.000» (la conclusión para lectores de pantalla) */
export function mejorDia(
  dias: Pick<DiaSemana, "detalle" | "valor" | "proyectado">[],
): DiaSemana["detalle"] | null {
  const reales = dias.filter((d) => !d.proyectado && d.valor > 0);
  if (!reales.length) return null;
  return reales.reduce((a, b) => (b.valor > a.valor ? b : a)).detalle;
}

export interface ParteMedio {
  medio: MedioPago;
  etiqueta: string;
  /** Pesos */
  valor: number;
}

/** Cuánto entró por cada medio de pago entre `desde` y `hasta` (incluidos), en el orden de MEDIOS_VENTA */
export function porMedio(
  ventas: Venta[],
  desde: string,
  hasta: string,
): ParteMedio[] {
  const suma = new Map<MedioPago, number>();
  for (const v of vigentes(ventas)) {
    const f = fechaBogota(v.vendida_en);
    if (f < desde || f > hasta) continue;
    suma.set(v.medio_pago, (suma.get(v.medio_pago) ?? 0) + v.monto);
  }
  return MEDIOS_VENTA.filter((m) => suma.has(m.id)).map((m) => ({
    medio: m.id,
    etiqueta: m.nombre,
    valor: pesos(suma.get(m.id) ?? 0),
  }));
}

export interface RangoDia {
  etiqueta: string;
  detalle: string;
  /** Pesos: el peor y el mejor de ese día de la semana en el período */
  min: number;
  max: number;
  medio: number;
  /** Cuántos días con datos entraron en la cuenta */
  dias: number;
}

/**
 * Para cada día de la semana (lun…dom), el rango de lo vendido en las últimas `semanas` semanas
 * (sin contar hoy, que va a medias). Los días sin ventas cuentan como $0 solo si el negocio ya vendía.
 */
export function rangoPorDiaSemana(
  ventas: Venta[],
  hoy: string,
  semanas = 4,
): RangoDia[] {
  const t = totalesPorFecha(ventas);
  const primera = [...t.keys()].sort()[0] ?? hoy;
  return DIA_CORTO.map((etiqueta, i) => {
    const valores: number[] = [];
    for (let k = 1; k <= semanas * 7; k++) {
      const f = addDays(hoy, -k);
      if (weekdayMon(f) !== i || f < primera) continue;
      valores.push(pesos(t.get(f) ?? 0));
    }
    const min = valores.length ? Math.min(...valores) : 0;
    const max = valores.length ? Math.max(...valores) : 0;
    const medio = valores.length
      ? Math.round(valores.reduce((s, x) => s + x, 0) / valores.length)
      : 0;
    return {
      etiqueta,
      detalle: DIA_LARGO[i],
      min,
      max,
      medio,
      dias: valores.length,
    };
  });
}

export const FRANJAS = [
  {
    id: "manana",
    nombre: "Mañana",
    desde: 0,
    hasta: 12,
    horas: "antes de las 12",
  },
  {
    id: "mediodia",
    nombre: "Mediodía",
    desde: 12,
    hasta: 15,
    horas: "12 a 3 p. m.",
  },
  { id: "tarde", nombre: "Tarde", desde: 15, hasta: 19, horas: "3 a 7 p. m." },
  {
    id: "noche",
    nombre: "Noche",
    desde: 19,
    hasta: 24,
    horas: "después de las 7",
  },
] as const;

const horaColombia = (iso: string) =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "America/Bogota",
    }).format(new Date(iso)),
  );

/** Mapa de calor: filas = franjas, columnas = lun…dom; valores en pesos (últimos `dias` días con hoy) */
export function calorFranjas(
  ventas: Venta[],
  hoy: string,
  dias = 28,
): number[][] {
  const m = FRANJAS.map(() => Array.from({ length: 7 }, () => 0));
  const desde = addDays(hoy, -(dias - 1));
  for (const v of vigentes(ventas)) {
    const f = fechaBogota(v.vendida_en);
    if (f < desde || f > hoy) continue;
    const h = horaColombia(v.vendida_en);
    const fila = FRANJAS.findIndex((x) => h >= x.desde && h < x.hasta);
    m[fila < 0 ? 0 : fila][weekdayMon(f)] += pesos(v.monto);
  }
  return m;
}

/** Días entre dos fechas, con signo (para ubicar eventos en la línea de la caja) */
export const indiceDia = (fecha: string, hoy: string) => diffDays(fecha, hoy);

/**
 * Puntos en la línea de la caja: los pagos grandes que vienen (nómina, proveedores, impuestos). Se
 * marcan los gastos de cada día que pesan al menos el 10 % del mayor gasto del período, hasta `max`.
 */
export function marcadoresCaja(
  puntos: Pick<Punto, "eventos">[],
  max = 8,
): { indice: number; texto: string }[] {
  const dias = puntos
    .map((p, indice) => {
      const gastos = p.eventos.filter((e) => e.monto < 0);
      return {
        indice,
        monto: gastos.reduce((s, e) => s - e.monto, 0),
        texto: gastos.map((e) => e.texto).join(" · "),
      };
    })
    .filter((d) => d.indice > 0 && d.monto > 0);
  const mayor = Math.max(0, ...dias.map((d) => d.monto));
  return dias
    .filter((d) => d.monto >= mayor * 0.1)
    .sort((a, b) => b.monto - a.monto)
    .slice(0, max)
    .sort((a, b) => a.indice - b.indice)
    .map(({ indice, texto }) => ({ indice, texto }));
}

/** Los `n` días desde hoy, para la tira de calendario («lun 30») */
export function diasTira(
  hoy: string,
  n = 15,
): { fecha: string; dia: string; numero: string; detalle: string }[] {
  return Array.from({ length: n }, (_, i) => {
    const fecha = addDays(hoy, i);
    return {
      fecha,
      dia: DIA_CORTO[weekdayMon(fecha)],
      numero: String(Number(fecha.slice(8))),
      detalle: fechaLarga(fecha),
    };
  });
}

/**
 * Lo que deberías llevar apartado para impuestos (centavos): el % que apartas aplicado a lo que entró
 * este año hasta hoy (ingresos registrados en la caja + ventas del mostrador). Es una guía, no un cálculo
 * tributario: el monto real lo define tu contador.
 */
export function estimadoImpuestos(
  f: Pick<Finanzas, "config" | "movimientos">,
  ventas: Venta[],
  hoy: string,
): number {
  const pct = f.config.porcentaje_apartar;
  if (!(pct > 0)) return 0;
  const inicio = `${hoy.slice(0, 4)}-01-01`;
  const ingresos = f.movimientos
    .filter(
      (m) =>
        !m.es_fijo &&
        m.tipo === "ingreso" &&
        m.fecha >= inicio &&
        m.fecha <= hoy,
    )
    .reduce((s, m) => s + (enPesos(m) ?? 0), 0);
  const vendido = vigentes(ventas)
    .filter((v) => {
      const d = fechaBogota(v.vendida_en);
      return d >= inicio && d <= hoy;
    })
    .reduce((s, v) => s + v.monto, 0);
  return Math.round(((ingresos + vendido) * pct) / 100);
}

export interface FilaExistencias {
  etiqueta: string;
  /** Existencias como veces el mínimo (1 = justo en el mínimo), con tope en `tope` */
  valor: number;
  referencia: number;
  texto: string;
  estado?: string;
  tono: "late" | "warn" | "acento";
}

/**
 * ¿Qué se va a acabar? Cada producto con mínimo, medido contra SU mínimo (las unidades no se mezclan:
 * 4 libras y 90 huevos no van en la misma escala). Los más cerca de acabarse primero.
 */
export function filasExistencias(
  productos: Pick<
    Producto,
    "nombre" | "existencias" | "minimo" | "unidad" | "activo"
  >[],
  max = 8,
  tope = 3,
): FilaExistencias[] {
  return productos
    .filter((p) => p.activo && p.minimo !== null && p.minimo > 0)
    .map((p) => ({
      p,
      veces: Math.max(0, p.existencias) / (p.minimo as number),
    }))
    .sort(
      (a, b) => a.veces - b.veces || a.p.nombre.localeCompare(b.p.nombre, "es"),
    )
    .slice(0, max)
    .map(({ p, veces }) => {
      const e = estadoExistencias(p);
      return {
        etiqueta: p.nombre,
        valor: Math.min(tope, veces),
        referencia: 1,
        texto: `${formatoCantidad(Math.max(0, p.existencias), p.unidad)} · mínimo ${formatoCantidad(p.minimo as number, p.unidad)}`,
        estado:
          e === "agotado" ? "Agotado" : e === "bajo" ? "Por pedir" : undefined,
        tono: e === "agotado" ? "late" : e === "bajo" ? "warn" : "acento",
      };
    });
}

/** Hora de Colombia en decimales (9:30 → 9.5) */
export function horaDecimal(iso: string): number {
  const p = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Bogota",
  })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  return p[0] + p[1] / 60;
}

/**
 * ¿Quién está en qué hoy? Un carril por persona (sin el contador) y un bloque por registro de hoy con
 * hora de inicio. El cronómetro que sigue corriendo llega hasta «ahora» y va con rayas (todavía no termina).
 */
export function carrilesHoy(
  miembros: Pick<
    Miembro,
    "id" | "rol" | "nombre_visible" | "activo" | "cargo"
  >[],
  horas: Pick<
    RegistroHoras,
    "miembro_id" | "proyecto_id" | "inicio" | "fin" | "nota"
  >[],
  proyectos: Pick<Proyecto, "id" | "nombre">[],
  hoy: string,
  ahora: number,
): {
  carriles: { id: string; nombre: string; detalle?: string }[];
  bloques: {
    carril: string;
    inicio: number;
    fin: number;
    texto: string;
    tono: "acento" | "proyectado";
  }[];
  desde: number;
  hasta: number;
} {
  const personas = miembros.filter((m) => m.activo && m.rol !== "contador");
  const ids = new Set(personas.map((m) => m.id));
  const bloques = horas
    .filter(
      (h) => h.inicio && ids.has(h.miembro_id) && fechaBogota(h.inicio) === hoy,
    )
    .map((h) => {
      const inicio = horaDecimal(h.inicio as string);
      const abierto = !h.fin;
      const fin = abierto
        ? Math.max(inicio + 0.25, ahora)
        : horaDecimal(h.fin as string);
      const proyecto = proyectos.find((p) => p.id === h.proyecto_id)?.nombre;
      return {
        carril: h.miembro_id,
        inicio,
        fin,
        texto: [proyecto, h.nota].filter(Boolean).join(" · ") || "Sin proyecto",
        tono: abierto ? ("proyectado" as const) : ("acento" as const),
      };
    });
  const desde = Math.min(7, ...bloques.map((b) => Math.floor(b.inicio)));
  const hasta = Math.max(19, ...bloques.map((b) => Math.ceil(b.fin)));
  return {
    carriles: personas.map((m) => ({
      id: m.id,
      nombre: m.nombre_visible?.trim() || "Alguien del equipo",
      detalle: m.cargo?.trim() || undefined,
    })),
    bloques,
    desde,
    hasta,
  };
}
