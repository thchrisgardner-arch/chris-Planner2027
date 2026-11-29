"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Logo } from "@/components/layout/Logo";
import { elegirEspacio, leerEspacio, type Espacio } from "@/lib/espacio";
import { cn } from "@/utils/cn";

/**
 * «¿Dónde trabajas hoy?»: dos tarjetas grandes. Personal (Brote, lima) y Mi negocio (Tuerca, cobalto).
 * La tarjeta de Negocio lleva su cobalto dentro de su propio [data-espacio="negocio"]: el resto
 * de la pantalla mantiene la paleta de siempre.
 */
export function DondeTrabajas() {
  const router = useRouter();
  const [recordar, setRecordar] = useState(false);
  const [tieneNegocio, setTieneNegocio] = useState(false);

  useEffect(() => {
    const pref = leerEspacio();
    // Un dispositivo «solo negocio» nunca ve esta pantalla
    if (pref.soloNegocio) {
      router.replace("/negocio");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecordar(pref.recordar);
    setTieneNegocio(pref.tieneNegocio);
  }, [router]);

  const ir = (espacio: Espacio) => {
    elegirEspacio(espacio, recordar);
    router.push(espacio === "negocio" ? "/negocio" : "/");
  };

  return (
    <main className="min-h-dvh bg-canvas px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-[880px]">
        <Logo />
        <h1 className="mt-10 text-[30px] font-bold leading-tight sm:text-[40px]">¿Dónde trabajas hoy?</h1>
        <p className="mt-2 text-[15px] text-muted">Cada espacio guarda lo suyo. Nada de uno aparece en el otro.</p>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Tarjeta
            titulo="Personal"
            detalle="Tus finanzas, hábitos, proyectos y metas. Se queda en este dispositivo."
            onElegir={() => ir("personal")}
            fondo="var(--char-lime)"
            personaje={<Asistente id="brote" size={132} decorativo animado pose="feliz" />}
          />
          <div data-espacio="negocio" className="contents">
            <Tarjeta
              titulo="Mi negocio"
              detalle={tieneNegocio ? "Clientes, cobros y tu equipo. Se comparte con tu equipo en la nube." : "Crea el espacio de tu negocio o entra con la invitación de tu equipo."}
              onElegir={() => ir("negocio")}
              fondo="var(--char-cobalt)"
              personaje={<Asistente id="tuerca" size={132} decorativo animado pose="orgulloso" />}
            />
          </div>
        </div>

        <label className="mt-6 inline-flex cursor-pointer items-center gap-3 rounded-full bg-card px-4 py-2.5 text-[14px]">
          <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="h-[18px] w-[18px] cursor-pointer accent-[#0a0a0a]" />
          Recordar mi elección
        </label>
        <p className="mt-2 text-[12.5px] text-dim">Puedes volver aquí cuando quieras con «Cambiar de espacio» en el menú.</p>
      </div>
    </main>
  );
}

function Tarjeta({
  titulo,
  detalle,
  onElegir,
  fondo,
  personaje,
}: {
  titulo: string;
  detalle: string;
  onElegir: () => void;
  fondo: string;
  personaje: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onElegir}
      className={cn(
        "focus-ring group relative flex min-h-[300px] cursor-pointer flex-col overflow-hidden rounded-[32px] p-6 text-left transition-transform duration-200 ease-(--ease-os) hover:-translate-y-0.5 sm:p-8",
      )}
      style={{ background: fondo, color: "var(--char-ink)" }}
    >
      <span className="text-[26px] font-bold leading-tight sm:text-[30px]">{titulo}</span>
      <span className="mt-2 max-w-[300px] text-[14.5px] leading-snug">{detalle}</span>
      <span className="mt-auto flex items-end justify-between gap-3 pt-6">
        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white">
          Entrar <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
        <span className="-mb-3 -mr-2 shrink-0">{personaje}</span>
      </span>
    </button>
  );
}
