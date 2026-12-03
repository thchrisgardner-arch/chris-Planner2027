"use client";

/**
 * Invitación al resumen del año en el inicio. Solo en temporada: todo diciembre y hasta el 15 de enero.
 * Lleva el degradado vivo de la marca (exclusivo del resumen del año).
 */
import Link from "@/components/Enlace";
import { ArrowRight } from "lucide-react";
import { useToday } from "@/hooks/useToday";
import { DegradadoVivo } from "@/components/marca/DegradadoVivo";
import { temporadaResumen } from "@/lib/resumen/anio";

export function InvitacionTuAnio() {
  const hoy = useToday();
  const anio = temporadaResumen(hoy);
  if (anio === null) return null;
  return (
    <Link
      href="/tu-ano"
      className="focus-ring relative flex items-center gap-3 overflow-hidden rounded-[24px] px-5 py-4 text-[var(--char-ink)]"
    >
      <DegradadoVivo paleta="celebracion" />
      <div className="relative min-w-0 flex-1">
        <p className="text-[12px] font-extrabold uppercase tracking-[0.04em]">Tu año, poku a poku</p>
        <p className="text-[20px] font-black tracking-[-0.02em]">Mira cómo fue tu {anio}</p>
      </div>
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--char-ink)] text-[var(--char-cream)]">
        <ArrowRight size={20} />
      </span>
    </Link>
  );
}
