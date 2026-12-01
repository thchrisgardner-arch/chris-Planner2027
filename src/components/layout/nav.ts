import {
  CalendarDays,
  FolderKanban,
  Gift,
  HeartPulse,
  LayoutDashboard,
  Settings,
  StickyNote,
  Target,
  Trophy,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short?: string;
  icon: LucideIcon;
  /** Solo activo en su ruta exacta (p. ej. el inicio de un espacio) */
  exact?: boolean;
  /** Dibuja una línea sutil antes de este ítem (separa grupos del menú) */
  separadorAntes?: boolean;
}

/** Menú lateral y «Más» del celular, en este orden */
export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Dashboard", short: "Inicio", icon: LayoutDashboard },
  { href: "/pendientes", label: "Pendientes", icon: StickyNote },
  { href: "/calendario", label: "Calendario", icon: CalendarDays },
  { href: "/finanzas", label: "Finanzas", icon: Wallet },
  { href: "/salud", label: "Salud y hábitos", short: "Hábitos", icon: HeartPulse },
  { href: "/proyectos", label: "Proyectos", icon: FolderKanban, separadorAntes: true },
  { href: "/objetivos", label: "Objetivos", icon: Target },
  { href: "/wishlist", label: "Wishlist", icon: Gift },
  { href: "/progreso", label: "Progreso", icon: Trophy },
];

/** Barra inferior del celular: no cambia con el orden del menú (Inicio, Finanzas, Proyectos, Hábitos) */
export const BOTTOM_NAV: NavItem[] = ["/", "/finanzas", "/proyectos", "/salud"].map((href) => MAIN_NAV.find((i) => i.href === href)!);

export const SECONDARY_NAV: NavItem[] = [
  { href: "/configuracion", label: "Configuración", icon: Settings },
  { href: "/configuracion#perfil", label: "Perfil", icon: UserRound },
];

export function isActive(pathname: string, href: string, exact = false) {
  const base = href.split("#")[0];
  if (base === "/" || exact) return pathname === base;
  return pathname === base || pathname.startsWith(base + "/");
}
