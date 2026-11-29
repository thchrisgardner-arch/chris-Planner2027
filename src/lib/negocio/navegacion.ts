import { CalendarCheck, CircleEllipsis, House, PiggyBank, ShoppingBag, Building2, Calculator, Contact, FileText, FolderKanban, HandCoins, Landmark, Link2, LayoutDashboard, NotebookPen, Package, ReceiptText, Store, Timer, Truck, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { puede, puedeVender, type Accion } from "./permisos";
import { moduloActivo } from "./modulos";
import type { Miembro, Modulo, ModulosActivos, Rol } from "./tipos";

export interface ItemNegocio {
  href: string;
  label: string;
  short?: string;
  icon: LucideIcon;
  exact?: boolean;
  /** Permiso necesario para ver la sección (sin permiso: la ven todos los roles) */
  permiso?: Accion;
  /** Módulo al que pertenece (sin módulo: siempre visible). Ver modulos.ts */
  modulo?: Modulo;
  /** También la ve el Miembro con «Puede registrar ventas» (aunque no tenga el permiso) */
  vendedor?: boolean;
}

/** Secciones del espacio Negocio. Cada fase agrega las suyas (N2: Clientes y cobros, N3: Caja…; C2: Herramientas…). */
export const NAV_NEGOCIO: ItemNegocio[] = [
  { href: "/negocio", label: "Inicio", icon: LayoutDashboard, exact: true },
  { href: "/negocio/ventas", label: "Ventas", icon: ReceiptText, permiso: "ver_dinero", modulo: "caja_dia", vendedor: true },
  { href: "/negocio/me-deben", label: "Me deben", icon: HandCoins, permiso: "ver_dinero" },
  { href: "/negocio/cobros", label: "Cobros", icon: HandCoins, permiso: "ver_dinero" },
  { href: "/negocio/cobrar", label: "Cobrar por link", short: "Links", icon: Link2, permiso: "ver_dinero" },
  { href: "/negocio/fiado", label: "Fiado", icon: NotebookPen, permiso: "ver_dinero", modulo: "fiado", vendedor: true },
  { href: "/negocio/clientes", label: "Clientes", icon: Contact, permiso: "ver_dinero" },
  { href: "/negocio/cotizaciones", label: "Cotizaciones", icon: FileText, permiso: "editar_dinero", modulo: "servicios" },
  { href: "/negocio/proyectos", label: "Proyectos", icon: FolderKanban, permiso: "ver_equipo", modulo: "servicios" },
  { href: "/negocio/horas", label: "Horas", icon: Timer, permiso: "ver_equipo", modulo: "servicios" },
  { href: "/negocio/caja", label: "Caja", icon: Wallet, permiso: "ver_dinero" },
  { href: "/negocio/pagos", label: "Pagos", icon: CalendarCheck, permiso: "ver_dinero" },
  { href: "/negocio/costos", label: "Costos", icon: Calculator, permiso: "ver_dinero" },
  { href: "/negocio/impuestos", label: "Impuestos", icon: Landmark, permiso: "ver_dinero" },
  { href: "/negocio/locales", label: "Locales y cajas", short: "Locales", icon: Store, permiso: "ver_dinero", modulo: "varios_locales" },
  { href: "/negocio/inventario", label: "Inventario", icon: Package, permiso: "ver_dinero", modulo: "inventario" },
  { href: "/negocio/proveedores", label: "Proveedores", icon: Truck, permiso: "ver_dinero", modulo: "inventario" },
  { href: "/negocio/herramientas", label: "Herramientas", icon: Wrench, modulo: "herramientas" },
  { href: "/negocio/equipo", label: "Equipo", icon: Users, permiso: "ver_equipo" },
  { href: "/negocio/configuracion", label: "Mi negocio", short: "Negocio", icon: Building2, permiso: "ver_configuracion" },
];

/** Secciones visibles: por rol Y por módulos activos del negocio */
export function navegacionNegocio(
  quien: Rol | Pick<Miembro, "rol" | "puede_vender" | "activo"> | null | undefined,
  modulos?: ModulosActivos | null,
  items: ItemNegocio[] = NAV_NEGOCIO,
): ItemNegocio[] {
  const rol = typeof quien === "string" || !quien ? quien : quien.rol;
  const vende = typeof quien === "object" && quien ? puedeVender(quien) : false;
  return items.filter((i) => (!i.permiso || puede(rol, i.permiso) || (i.vendedor && vende)) && moduloActivo(modulos, i.modulo));
}

/* ───────── Simplificación: 5 secciones (docs/negocio/PLAN-SIMPLIFICACION.md, punto 1) ───────── */

export type SeccionId = "inicio" | "vender" | "me_deben" | "mi_plata" | "mas";

export interface SeccionNegocio {
  id: SeccionId;
  label: string;
  icon: LucideIcon;
  /** A dónde lleva tocar la sección */
  href: string;
  /** Páginas de la sección que esta persona puede ver (se muestran como pastillas arriba) */
  items: ItemNegocio[];
}

/** Qué páginas van en cada sección, en el orden en que se muestran */
export const PAGINAS_POR_SECCION: Record<Exclude<SeccionId, "inicio">, string[]> = {
  vender: ["/negocio/ventas", "/negocio/cobrar", "/negocio/cotizaciones"],
  me_deben: ["/negocio/me-deben", "/negocio/cobros", "/negocio/fiado"],
  mi_plata: ["/negocio/caja", "/negocio/pagos", "/negocio/costos", "/negocio/impuestos"],
  mas: ["/negocio/inventario", "/negocio/proveedores", "/negocio/clientes", "/negocio/proyectos", "/negocio/horas", "/negocio/herramientas", "/negocio/equipo", "/negocio/locales", "/negocio/configuracion", "/negocio/admin"],
};

const SECCIONES: { id: SeccionId; label: string; icon: LucideIcon }[] = [
  { id: "inicio", label: "Inicio", icon: House },
  { id: "vender", label: "Vender", icon: ShoppingBag },
  { id: "me_deben", label: "Me deben", icon: HandCoins },
  { id: "mi_plata", label: "Mi plata", icon: PiggyBank },
  { id: "mas", label: "Más", icon: CircleEllipsis },
];

const empiezaCon = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

/** La sección de una ruta (las rutas viejas siguen sirviendo y caen en su sección) */
export function seccionDe(pathname: string): SeccionId {
  for (const [id, rutas] of Object.entries(PAGINAS_POR_SECCION) as [SeccionId, string[]][]) {
    if (rutas.some((r) => empiezaCon(pathname, r))) return id;
  }
  return empiezaCon(pathname, "/negocio/mas") ? "mas" : "inicio";
}

/** Las 5 secciones (menos las que quedan vacías por rol o por módulos apagados) */
export function seccionesNegocio(quien: Parameters<typeof navegacionNegocio>[0], modulos?: ModulosActivos | null, items: ItemNegocio[] = NAV_NEGOCIO): SeccionNegocio[] {
  const visibles = navegacionNegocio(quien, modulos, items);
  const de = (rutas: string[]) => rutas.map((r) => visibles.find((i) => i.href === r)).filter((i): i is ItemNegocio => !!i);
  return SECCIONES.flatMap((s) => {
    if (s.id === "inicio") return [{ ...s, href: "/negocio", items: [] }];
    const lista = de(PAGINAS_POR_SECCION[s.id]);
    if (!lista.length) return [];
    // «Me deben» abre la vista unificada; quien no ve dinero (el vendedor) va directo al fiado
    const href = s.id === "mas" ? "/negocio/mas" : lista[0].href;
    // Dentro de «Me deben», cobros y fiado son vistas de la misma página: no se muestran como pastillas
    const paginas = s.id === "me_deben" && lista[0].href === "/negocio/me-deben" ? [lista[0]] : lista;
    return [{ ...s, href, items: paginas }];
  });
}
