"use client";

import { almacenPendientes, almacenSync } from "@/lib/sync/almacenes";
import Link from "@/components/Enlace";
import { Fragment, useMemo } from "react";
import { ArrowLeftRight, LogOut, PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { olvidarEleccion } from "@/lib/espacio";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { LOCAL_LOGIN_ENABLED } from "@/services/localAuth";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { isScheduled, logFor } from "@/modules/habits/selectors";
import { cn } from "@/utils/cn";
import { LogoMark, Logo } from "./Logo";
import { MAIN_NAV, type NavItem } from "./nav";
import { RielItem } from "./RielItem";
import { MenuPokuPoku } from "./MenuPokuPoku";

/* ───────── Contadores reales para las insignias ───────── */
function useNavCounts(): Record<string, number> {
  const { db } = useData();
  const today = useToday();
  return useMemo((): Record<string, number> => {
    if (!today) return {};
    return {
      "/proyectos": db.tasks.filter((t) => t.status !== "completada" && t.due_date && t.due_date <= today).length,
      "/salud": db.habits.filter((h) => isScheduled(h, today, db.habit_logs) && !logFor(db.habit_logs, h.id, today)).length,
      "/calendario": db.calendar_events.filter((e) => e.date === today).length,
    };
  }, [db, today]);
}

/** Vuelve a «¿Dónde trabajas hoy?» */
const CAMBIAR_ESPACIO: NavItem = { href: "/espacio", label: "Cambiar de espacio", icon: ArrowLeftRight };

const badgeHint: Record<string, string> = {
  "/proyectos": "tareas para hoy o vencidas",
  "/salud": "hábitos pendientes hoy",
  "/calendario": "eventos hoy",
};

/** Etiqueta del modo de datos */
export function StorageChip() {
  const { mode } = useData();
  const sync = almacenSync.useValor();
  const pendientes = almacenPendientes.useValor().cambios.length;
  // Con la sincronización activa la etiqueta cuenta cómo va (Fase 6.3)
  const sincroniza = sync.activo && mode === "local";
  const label =
    mode === "demo"
      ? "Demo"
      : sincroniza
        ? sync.error
          ? "Sin sincronizar"
          : pendientes
            ? `${pendientes} por subir`
            : "Sincronizado"
        : mode === "local"
          ? "Modo local"
          : "Sincronizado";
  return (
    <span
      title={sincroniza && sync.error ? sync.error : undefined}
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
        mode === "supabase" || (sincroniza && !sync.error && !pendientes) ? "bg-brand text-[#0a0a0a]" : mode === "demo" || (sincroniza && pendientes) ? "bg-warn-fill text-[#0a0a0a]" : "bg-elev text-fg",
      )}
    >
      {label}
    </span>
  );
}

export function SignOutButton({ expanded }: { expanded?: boolean }) {
  const { signOut, mode } = useData();
  const { confirm, toast } = useFeedback();
  if (mode !== "supabase" && !(mode === "local" && LOCAL_LOGIN_ENABLED)) return null;
  return (
    <button
      type="button"
      aria-label="Cerrar sesión"
      title="Cerrar sesión"
      onClick={async () => {
        if (await confirm({ title: "¿Cerrar sesión?", confirmLabel: "Cerrar sesión" })) {
          await signOut();
          toast("Sesión cerrada.");
        }
      }}
      className={cn(
        "focus-ring flex h-11 cursor-pointer items-center gap-3 rounded-full text-fg transition-colors hover:bg-card",
        expanded ? "px-3" : "w-11 justify-center",
      )}
    >
      <LogOut size={20} />
      {expanded ? <span className="text-[14.5px]">Cerrar sesión</span> : null}
    </button>
  );
}

/** Contenido del menú (riel o cajón móvil). */
export function SidebarContent({ expanded = true, onNavigate }: { expanded?: boolean; onNavigate?: () => void }) {
  const counts = useNavCounts();
  const settings: NavItem = { href: "/configuracion", label: "Configuración", icon: Settings };
  return (
    <>
      <nav className={cn("flex flex-col gap-1.5", !expanded && "items-center")} aria-label="Principal">
        {MAIN_NAV.map((item) => (
          <Fragment key={item.href}>
            {item.separadorAntes ? <hr aria-hidden className={cn("my-1 h-px shrink-0 border-0 bg-line", expanded ? "mx-1.5 self-stretch" : "w-8")} /> : null}
            <RielItem item={item} expanded={expanded} count={counts[item.href]} hint={badgeHint[item.href]} onNavigate={onNavigate} />
          </Fragment>
        ))}
      </nav>
      <div className={cn("mt-auto flex flex-col gap-1.5 pt-6", !expanded && "items-center")}>
        {expanded ? (
          <div className="mb-1 px-1.5">
            <StorageChip />
          </div>
        ) : null}
        <MenuPokuPoku expanded={expanded} onNavigate={onNavigate} />
        <hr aria-hidden className={cn("my-1 h-px shrink-0 border-0 bg-line", expanded ? "mx-1.5 self-stretch" : "w-8")} />
        <RielItem item={settings} expanded={expanded} onNavigate={onNavigate} />
        <RielItem item={CAMBIAR_ESPACIO} expanded={expanded} onNavigate={() => { olvidarEleccion(); onNavigate?.(); }} />
        <SignOutButton expanded={expanded} />
      </div>
    </>
  );
}

/** Riel lateral (≥768 px). Se puede expandir para ver etiquetas; la preferencia se guarda. */
export function Sidebar({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col py-5 transition-[width] duration-250 ease-(--ease-os) md:flex lg:top-4 lg:h-[calc(100dvh-32px)]",
        expanded ? "w-[232px] px-4" : "w-[84px] items-center px-0",
      )}
    >
      <div className={cn("mb-8 flex items-center", expanded ? "justify-between gap-2 px-0.5" : "flex-col gap-4")}>
        <Link href="/" aria-label="Poku Poku, ir al inicio" className="focus-ring min-w-0 rounded-[12px]">
          {expanded ? <Logo /> : <LogoMark size={40} />}
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-label={expanded ? "Contraer menú" : "Expandir menú"}
          title={expanded ? "Contraer menú" : "Expandir menú"}
          className="focus-ring grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-fg transition-colors hover:bg-card"
        >
          {expanded ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
      </div>
      <div className={cn("flex flex-1 flex-col", !expanded && "items-center")}>
        <SidebarContent expanded={expanded} />
      </div>
    </aside>
  );
}
