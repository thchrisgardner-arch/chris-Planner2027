"use client";

/**
 * Aviso para reparar una racha rota (estilo Duolingo): sale en el inicio mientras la racha
 * todavía se pueda recuperar pagando XP. El nivel no baja al pagar.
 */
import { Shield, Wrench } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useGamificacion } from "./Gamificacion";
import { IconoRacha } from "./Protagonismo";
import { abrirPlus } from "@/modules/plus/FlujoPlus";

export function useReparar() {
  const g = useGamificacion();
  const { confirm } = useFeedback();
  return async () => {
    const r = g.reparable;
    if (!r) return;
    const ok = await confirm(
      r.gratis
        ? {
            title: "¿Reparar tu racha gratis con Plus?",
            description: `Recuperas tu racha de ${r.anterior} días y quedas en ${r.nueva}. No gastas XP: usas una de tus reparaciones de Plus de este mes.`,
            confirmLabel: "Reparar gratis",
          }
        : {
            title: `¿Reparar tu racha por ${r.costo} XP?`,
            description: `Recuperas tu racha de ${r.anterior} días y quedas en ${r.nueva}. Se descuentan ${r.costo} XP de tu total; tu nivel no baja.`,
            confirmLabel: "Reparar racha",
          },
    );
    if (ok) g.repararRacha();
  };
}

export function AvisoRepararRacha() {
  const g = useGamificacion();
  const reparar = useReparar();
  const r = g.reparable;
  const conPlus = g.reparableConPlus;
  if (!g.activo) return null;
  // No alcanza el XP (o ya usaste las reparaciones del mes): Plus la repara gratis
  if (!r && conPlus) {
    return (
      <section aria-label="Reparar racha" className="card card-warm flex flex-wrap items-center gap-4 py-4 pl-4 pr-5">
        <IconoRacha size={44} apagado />
        <div className="min-w-[200px] flex-1">
          <p className="text-[15px] font-bold">Se rompió tu racha de {conPlus.anterior} días</p>
          <p className="mt-0.5 text-[13px] text-muted">
            Reparar cuesta {conPlus.dias.length * 100} XP y no te alcanza. Con Plus la reparas gratis y vuelves a {conPlus.nueva} días.
          </p>
        </div>
        <Button variant="primary" className="w-full sm:w-auto" onClick={abrirPlus}>
          <Shield size={17} /> Repararla con Plus
        </Button>
      </section>
    );
  }
  if (!r) return null;
  return (
    <section aria-label="Reparar racha" className="card card-warm flex flex-wrap items-center gap-4 py-4 pl-4 pr-5">
      <IconoRacha size={44} apagado />
      <div className="min-w-[200px] flex-1">
        <p className="text-[15px] font-bold">Se rompió tu racha de {r.anterior} días</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {r.gratis
            ? `Repárala gratis con Plus y vuelves a ${r.nueva} ${r.nueva === 1 ? "día" : "días"}. Solo por hoy y mañana.`
            : `Repárala por ${r.costo} XP y vuelves a ${r.nueva} ${r.nueva === 1 ? "día" : "días"}. Solo por hoy y mañana; tu nivel no baja.`}
        </p>
      </div>
      <div className="flex w-full flex-col gap-2 sm:w-auto">
        <Button variant="primary" className="w-full sm:w-auto" onClick={reparar}>
          {r.gratis ? <Shield size={17} /> : <Wrench size={17} />} {r.gratis ? "Reparar gratis" : "Reparar racha"}
        </Button>
        {r.gratis ? null : (
          <Button className="w-full bg-bg sm:w-auto" onClick={abrirPlus}>
            <Shield size={17} /> Gratis con Plus
          </Button>
        )}
      </div>
    </section>
  );
}
