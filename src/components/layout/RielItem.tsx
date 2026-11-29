"use client";

import Link from "@/components/Enlace";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";
import { isActive, type NavItem } from "./nav";

/* Pieza compartida por los dos espacios (Personal y Negocio): solo presentación, sin datos. */

/** Ítem del riel: círculo negro con ícono blanco cuando está activo. */
export function RielItem({
  item,
  expanded,
  count,
  hint,
  onNavigate,
  active: activoForzado,
}: {
  item: NavItem;
  expanded: boolean;
  /** Si se pasa, manda sobre la ruta (p. ej. una sección que agrupa varias páginas) */
  active?: boolean;
  count?: number;
  /** Qué cuenta la insignia (para el lector de pantalla) */
  hint?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = activoForzado ?? isActive(pathname, item.href, item.exact);
  const Icon = item.icon;
  const label = count ? `${item.label}: ${count} ${hint ?? ""}` : item.label;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-label={expanded ? undefined : label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring group relative flex items-center gap-3 rounded-full transition-colors duration-200",
        expanded ? "h-11 pr-3" : "h-11 w-11 justify-center",
        expanded && (active ? "bg-fg text-on-fg" : "text-fg hover:bg-card"),
      )}
    >
      <span
        className={cn(
          "relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors duration-200",
          !expanded && (active ? "bg-fg text-on-fg" : "text-fg group-hover:bg-card"),
        )}
      >
        <Icon size={20} />
        {count ? (
          <span className="num absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10.5px] font-medium text-[#0a0a0a]">
            {count}
          </span>
        ) : null}
      </span>
      {expanded ? <span className="truncate text-[14.5px]">{item.label}</span> : null}
      {!expanded ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-full bg-fg px-3 py-1.5 text-[12.5px] font-medium text-on-fg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          {item.label}
        </span>
      ) : null}
    </Link>
  );
}
