import { cn } from "@/utils/cn";
import { Isotipo } from "./Isotipo";

/** Isotipo de Poku Poku: el rostro de Centavo. */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return <Isotipo size={size} className={cn("shrink-0", className)} />;
}

/** Logotipo: isotipo + "Poku Poku" (y, si se da, una línea debajo en peso regular: «Business» en Negocio) */
export function Logo({ collapsed, subtitulo, grande }: { collapsed?: boolean; subtitulo?: string; /** Para encabezados de pantalla completa (como la web) */ grande?: boolean }) {
  return (
    <div className={cn("flex items-center", grande ? "gap-3" : "gap-2")}>
      <LogoMark size={grande ? 48 : 34} />
      {!collapsed ? (
        <div className="flex flex-col">
          <p className={cn("whitespace-nowrap font-bold leading-none tracking-[0.02em]", grande ? "text-[20px] md:text-[24px]" : "text-[15px] md:text-[17px]")}>Poku Poku</p>
          {subtitulo ? <p className="mt-0.5 whitespace-nowrap text-[12px] font-normal leading-none md:text-[13px]">{subtitulo}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
