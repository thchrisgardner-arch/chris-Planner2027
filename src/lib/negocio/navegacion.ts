import { Building2, Contact, HandCoins, Landmark, LayoutDashboard, Users, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { puede, type Accion } from "./permisos";
import { moduloActivo } from "./modulos";
import type { Modulo, ModulosActivos, Rol } from "./tipos";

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
}

/** Secciones del espacio Negocio. Cada fase agrega las suyas (N2: Clientes y cobros, N3: Caja…; C2: Herramientas…). */
export const NAV_NEGOCIO: ItemNegocio[] = [
  { href: "/negocio", label: "Inicio", icon: LayoutDashboard, exact: true },
  { href: "/negocio/cobros", label: "Cobros", icon: HandCoins, permiso: "ver_dinero" },
  { href: "/negocio/clientes", label: "Clientes", icon: Contact, permiso: "ver_dinero" },
  { href: "/negocio/caja", label: "Caja", icon: Wallet, permiso: "ver_dinero" },
  { href: "/negocio/impuestos", label: "Impuestos", icon: Landmark, permiso: "ver_dinero" },
  { href: "/negocio/herramientas", label: "Herramientas", icon: Wrench, modulo: "herramientas" },
  { href: "/negocio/equipo", label: "Equipo", icon: Users, permiso: "ver_equipo" },
  { href: "/negocio/configuracion", label: "Mi negocio", short: "Negocio", icon: Building2, permiso: "ver_configuracion" },
];

/** Secciones visibles: por rol Y por módulos activos del negocio */
export function navegacionNegocio(rol: Rol | null | undefined, modulos?: ModulosActivos | null, items: ItemNegocio[] = NAV_NEGOCIO): ItemNegocio[] {
  return items.filter((i) => (!i.permiso || puede(rol, i.permiso)) && moduloActivo(modulos, i.modulo));
}
