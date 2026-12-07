"use client";

/**
 * Grupo «Poku Poku» del menú: Compartir la App, Dejar una reseña y Hacer una donación (Wompi, solo web y Windows).
 * Las reglas de cada enlace están en lib/menuPokuPoku. Los enlaces externos los abre ArranqueNativo con el navegador
 * del sistema en las apps instaladas.
 */
import { HeartHandshake, Share2, Star, type LucideIcon } from "lucide-react";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { ENLACES_MENU, enlaceDonar, enlaceResena, TEXTO_COMPARTIR, URL_COMPARTIR } from "@/lib/menuPokuPoku";
import { esCapacitor, plataforma } from "@/lib/nativo/plataforma";
import { cn } from "@/utils/cn";

const claseItem = (expanded: boolean) =>
  cn(
    "focus-ring group relative flex cursor-pointer items-center gap-3 rounded-full text-fg transition-colors duration-200",
    expanded ? "h-11 pr-3 hover:bg-card" : "h-11 w-11 justify-center",
  );

function Contenido({ expanded, Icono, label }: { expanded: boolean; Icono: LucideIcon; label: string }) {
  return (
    <>
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors duration-200", !expanded && "group-hover:bg-card")}>
        <Icono size={20} />
      </span>
      {expanded ? (
        <span className="truncate text-[14.5px]">{label}</span>
      ) : (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-full bg-fg px-3 py-1.5 text-[12.5px] font-medium text-on-fg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          {label}
        </span>
      )}
    </>
  );
}

function ItemEnlace({ href, expanded, Icono, label, onNavigate }: { href: string; expanded: boolean; Icono: LucideIcon; label: string; onNavigate?: () => void }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={claseItem(expanded)} aria-label={expanded ? undefined : label} onClick={onNavigate}>
      <Contenido expanded={expanded} Icono={Icono} label={label} />
    </a>
  );
}

async function compartir(avisar: (texto: string) => void) {
  if (esCapacitor()) {
    const { Share } = await import("@capacitor/share");
    try {
      await Share.share({ title: "Poku Poku", text: TEXTO_COMPARTIR, url: URL_COMPARTIR, dialogTitle: "Compartir Poku Poku" });
    } catch {
      // Cerrar la hoja sin compartir no es un error
    }
    return;
  }
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Poku Poku", text: TEXTO_COMPARTIR, url: URL_COMPARTIR });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${TEXTO_COMPARTIR} ${URL_COMPARTIR}`);
    avisar("Enlace copiado. Pégalo donde quieras compartirlo.");
  } catch {
    avisar(`Comparte este enlace: ${URL_COMPARTIR}`);
  }
}

export function MenuPokuPoku({ expanded, onNavigate }: { expanded: boolean; onNavigate?: () => void }) {
  const { toast } = useFeedback();
  const p = plataforma();
  const resena = enlaceResena(p, ENLACES_MENU);
  const donar = enlaceDonar(p, ENLACES_MENU);

  return (
    <div className={cn("flex flex-col gap-1.5", !expanded && "items-center")} role="group" aria-label="Poku Poku">
      {expanded ? <p className="px-3 pb-0.5 pt-1 text-[12px] font-medium text-dim">Poku Poku</p> : null}
      <button type="button" className={claseItem(expanded)} aria-label={expanded ? undefined : "Compartir la App"} onClick={() => void compartir((t) => toast(t))}>
        <Contenido expanded={expanded} Icono={Share2} label="Compartir la App" />
      </button>
      {resena ? <ItemEnlace href={resena} expanded={expanded} Icono={Star} label="Dejar una reseña" onNavigate={onNavigate} /> : null}
      {donar ? <ItemEnlace href={donar} expanded={expanded} Icono={HeartHandshake} label="Hacer una donación" onNavigate={onNavigate} /> : null}
    </div>
  );
}
