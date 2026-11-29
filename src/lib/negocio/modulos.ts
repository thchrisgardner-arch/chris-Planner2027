/**
 * ¿Qué vendes? y módulos del negocio. ESPEJO de negocio.modulos_por_tipo (migración 1004):
 * si cambias uno, cambia el otro. Apagar un módulo esconde pantallas; nunca borra datos.
 */
import type { Modulo, ModulosActivos, TipoVenta } from "./tipos";

export const TIPOS_VENTA: { id: TipoVenta; nombre: string; ayuda: string }[] = [
  { id: "productos", nombre: "Productos", ayuda: "Tienda, miscelánea, comidas, catálogo o accesorios de Carnaval." },
  { id: "servicios", nombre: "Servicios", ayuda: "Diseño, asesorías, arreglos, clases o belleza." },
  { id: "ambos", nombre: "Las dos", ayuda: "Vendes cosas y también cobras por tu trabajo." },
];

export const MODULOS: { id: Modulo; nombre: string; ayuda: string }[] = [
  { id: "herramientas", nombre: "Caja de herramientas", ayuda: "Calculadoras de precio, margen, punto de equilibrio, empleados y más." },
  { id: "fiado", nombre: "Fiado y ventas a cuotas", ayuda: "Quién te debe, cuánto y cuándo te paga." },
  { id: "caja_dia", nombre: "Caja del día", ayuda: "Ventas rápidas de mostrador y cierre de caja." },
  { id: "inventario", nombre: "Inventario y proveedores", ayuda: "Lo que tienes, lo que se acaba y lo que les debes a tus proveedores." },
  { id: "servicios", nombre: "Cotizaciones y proyectos", ayuda: "Cotizaciones, horas y cuánto te deja cada proyecto." },
  { id: "temporada", nombre: "Modo temporada", ayuda: "Prepárate para el precarnaval, el Carnaval, el regreso a clases y la Navidad." },
  { id: "varios_locales", nombre: "Varios locales y cajas", ayuda: "Para quien vende en más de un punto: locales, cajas, quién vende dónde y filtros por vendedor." },
];

/** Módulos que se encienden según lo que vende el negocio */
export function modulosPorTipo(tipo: TipoVenta): ModulosActivos {
  return {
    herramientas: true,
    fiado: true,
    caja_dia: tipo === "productos" || tipo === "ambos",
    inventario: tipo === "productos" || tipo === "ambos",
    servicios: tipo === "servicios" || tipo === "ambos",
    temporada: true,
    varios_locales: false,
  };
}

/**
 * Al cambiar «¿Qué vendes?»: se encienden los módulos del tipo nuevo, y lo que la persona
 * había encendido a mano se respeta (nunca se apaga a la fuerza algo que ya usaba).
 */
export function modulosAlCambiarTipo(actuales: ModulosActivos, anterior: TipoVenta, nuevo: TipoVenta): ModulosActivos {
  const antes = modulosPorTipo(anterior);
  const despues = modulosPorTipo(nuevo);
  const r = { ...despues };
  for (const m of MODULOS) {
    // Encendido a mano (no venía con el tipo anterior): se queda encendido
    if (actuales[m.id] && !antes[m.id]) r[m.id] = true;
    // Apagado a mano aunque venía con el tipo anterior y sigue en el nuevo: se respeta
    if (!actuales[m.id] && antes[m.id] && despues[m.id]) r[m.id] = false;
  }
  return r;
}

/** Lee los módulos tolerando valores viejos o incompletos (lo que falte sale del tipo) */
export function normalizarModulos(valor: unknown, tipo: TipoVenta): ModulosActivos {
  const base = modulosPorTipo(tipo);
  if (!valor || typeof valor !== "object") return base;
  const v = valor as Record<string, unknown>;
  for (const m of MODULOS) if (typeof v[m.id] === "boolean") base[m.id] = v[m.id] as boolean;
  return base;
}

export function moduloActivo(modulos: ModulosActivos | null | undefined, modulo: Modulo | undefined): boolean {
  return !modulo || !!modulos?.[modulo];
}
