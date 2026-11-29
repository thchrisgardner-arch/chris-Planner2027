"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, MessageCircle } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Logo } from "@/components/layout/Logo";
import { elegirEspacio, leerEspacio, type Espacio } from "@/lib/espacio";
import { cn } from "@/utils/cn";

/**
 * «¿Dónde trabajas hoy?» con el lenguaje de la web (pokupokuweb): fondo verde de marca en toda la
 * pantalla, título enorme en mayúsculas (900) y dos tarjetas con su personaje. Personal va en blanco
 * con Brote; Mi negocio en cobalto con Tuerca, dentro de su propio [data-espacio="negocio"].
 * Sobre el verde y el cobalto el texto es siempre tinta (nunca blanco).
 */
/** Número de WhatsApp de Poku Poku (solo dígitos, con indicativo: 573001234567). Sin número, no se muestra el botón. */
const WHATSAPP_SOPORTE = (process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE ?? "").replace(/\D/g, "");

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
    <main className="min-h-dvh px-4 pb-10 pt-5 sm:px-6" style={{ background: "var(--color-brand)", color: "var(--char-ink)" }}>
      <div className="mx-auto flex max-w-[1040px] flex-col">
        <header className="flex items-center justify-between gap-3">
          <Logo grande />
          {WHATSAPP_SOPORTE ? (
            <a
              href={`https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, Poku Poku. Tengo una pregunta.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#0a0a0a] px-4 text-[14px] font-medium text-white transition-transform duration-200 hover:-translate-y-0.5 sm:h-12 sm:px-6 sm:text-[15px]"
            >
              <MessageCircle size={18} aria-hidden />
              <span className="sm:hidden">WhatsApp</span>
              <span className="hidden sm:inline">Hablar por WhatsApp</span>
            </a>
          ) : null}
        </header>

        <section className="mt-12 text-center sm:mt-16" aria-labelledby="donde">
          <h1 id="donde" className="text-[44px] font-black uppercase leading-[0.9] tracking-[-0.045em] sm:text-[72px] lg:text-[84px]">
            ¿Dónde trabajas
            <br />
            hoy?
          </h1>
          <p className="mx-auto mt-5 max-w-[520px] text-[16px] leading-snug sm:text-[17px]">Cada espacio guarda lo suyo. Nada de uno aparece en el otro.</p>
        </section>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 md:grid-cols-2">
          <Tarjeta
            titulo="Personal"
            etiqueta="Brote · Tu día a día"
            detalle="Tus finanzas, hábitos, proyectos y metas. Se queda en este dispositivo."
            onElegir={() => ir("personal")}
            fondo="#ffffff"
            personaje={<Asistente id="brote" size={176} decorativo animado pose="feliz" crecimiento="inicial" />}
          />
          <div data-espacio="negocio" className="contents">
            <Tarjeta
              titulo="Mi negocio"
              etiqueta="Tuerca · Tu negocio"
              detalle={tieneNegocio ? "Clientes, cobros, fiado y tu equipo. Se comparte con tu equipo en la nube." : "Crea el espacio de tu negocio o entra con la invitación de tu equipo."}
              onElegir={() => ir("negocio")}
              fondo="var(--char-cobalt)"
              personaje={<Asistente id="tuerca" size={176} decorativo animado pose="orgulloso" crecimiento="inicial" />}
            />
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-2 text-center">
          <label
            className={cn(
              "inline-flex h-11 cursor-pointer select-none items-center gap-2.5 rounded-full px-5 text-[14px] font-medium transition-colors",
              recordar ? "bg-[#0a0a0a] text-white" : "bg-black/10 hover:bg-black/15",
            )}
          >
            <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="sr-only" />
            <span aria-hidden className={cn("grid h-[18px] w-[18px] place-items-center rounded-full", recordar ? "bg-white text-[#0a0a0a]" : "border-2 border-current")}>
              {recordar ? <Check size={12} strokeWidth={3} /> : null}
            </span>
            Recordar mi elección
          </label>
          <p className="text-[13px]">Puedes volver aquí cuando quieras con «Cambiar de espacio» en el menú.</p>
        </div>
      </div>
    </main>
  );
}

function Tarjeta({
  titulo,
  etiqueta,
  detalle,
  onElegir,
  fondo,
  personaje,
}: {
  titulo: string;
  etiqueta: string;
  detalle: string;
  onElegir: () => void;
  fondo: string;
  personaje: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onElegir}
      className="focus-ring group relative flex min-h-[340px] cursor-pointer flex-col overflow-hidden rounded-[36px] p-7 text-left transition-transform duration-200 ease-(--ease-os) hover:-translate-y-1 sm:min-h-[380px] sm:p-9"
      style={{ background: fondo, color: "var(--char-ink)" }}
    >
      <span className="text-[13px] font-medium opacity-70">{etiqueta}</span>
      <span className="mt-2 text-[40px] font-black uppercase leading-[0.9] tracking-[-0.04em] sm:text-[52px]">{titulo}</span>
      <span className="mt-4 max-w-[290px] text-[15px] leading-snug">{detalle}</span>
      <span className="mt-auto pt-8">
        <span className="inline-flex h-12 items-center gap-2 rounded-full bg-[#0a0a0a] px-6 text-[15px] font-medium text-white">
          Entrar <ArrowUpRight size={18} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </span>
      {/* El personaje asoma por la esquina, como en la web */}
      <span aria-hidden className="pointer-events-none absolute -bottom-4 -right-3 origin-bottom-right scale-[0.78] transition-transform sm:scale-100 duration-300 ease-(--ease-os) group-hover:-translate-y-1 group-hover:rotate-[-3deg] sm:-bottom-2 sm:right-2">
        {personaje}
      </span>
    </button>
  );
}
