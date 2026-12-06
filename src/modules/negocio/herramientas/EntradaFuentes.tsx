"use client";

/** Tarjeta de la Caja de herramientas que abre «Nuevas fuentes de ingreso» (docs/negocio/PLAN-FUENTES-INGRESO.md) */
import { ArrowUpRight } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";

export function EntradaFuentes() {
  return (
    <Link
      href="/negocio/fuentes"
      className="focus-ring mb-3 flex w-full items-center gap-3 rounded-[24px] p-4 text-left transition-colors sm:p-5"
      style={{ background: "color-mix(in oklab, var(--color-brand) 28%, var(--color-card))" }}
    >
      <Asistente id="centavo" size={52} pose="orgulloso" decorativo animado={false} />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold">Nuevas fuentes de ingreso</span>
        <span className="mt-0.5 block text-[13px] text-muted">Tu perfil, ideas que te sirven, tu producto digital, tu contenido y el tablero de tus fuentes.</span>
      </span>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fg text-on-fg" aria-hidden>
        <ArrowUpRight size={18} />
      </span>
    </Link>
  );
}
