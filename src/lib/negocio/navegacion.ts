import { Building2, Calculator, Contact, FileText, FolderKanban, HandCoins, Landmark, Link2, LayoutDashboard, NotebookPen, Package, ReceiptText, Store, Timer, Truck, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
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
  { href: "/negocio/cobros", label: "Cobros", icon: HandCoins, permiso: "ver_dinero" },
  { href: "/negocio/cobrar", label: "Cobrar por link", short: "Links", icon: Link2, permiso: "ver_dinero" },
  { href: "/negocio/fiado", label: "Fiado", icon: NotebookPen, permiso: "ver_dinero", modulo: "fiado", vendedor: true },
  { href: "/negocio/clientes", label: "Clientes", icon: Contact, permiso: "ver_dinero" },
  { href: "/negocio/cotizaciones", label: "Cotizaciones", icon: FileText, permiso: "editar_dinero", modulo: "servicios" },
  { href: "/negocio/proyectos", label: "Proyectos", icon: FolderKanban, permiso: "ver_equipo", modulo: "servicios" },
  { href: "/negocio/horas", label: "Horas", icon: Timer, permiso: "ver_equipo", modulo: "servicios" },
  { href: "/negocio/caja", label: "Caja", icon: Wallet, permiso: "ver_dinero" },
  { href: "/negocio/costos", label: "Costos", icon: Calculator, permiso: "ver_dinero" },
  { href: "/negocio/impuestos", label: "Impuestos", icon: Landmark, permiso: "ver_dinero" },
  { href: "/negocio/locales", label: "Locales y cajas", short: "Locales", icon: Store, permiso: "ver_dinero", modulo: "caja_dia" },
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
