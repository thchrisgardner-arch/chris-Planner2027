"use client";

/** Configuración → Perfil: estado de Poku Poku Plus (prototipo con pago simulado), conocerlo o cancelarlo. */
import { Shield } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useToday } from "@/hooks/useToday";
import { almacenPlus, cancelarPlus, REPARACIONES_MES, reparacionesLibres } from "@/lib/plus/plus";
import { formatShortDate } from "@/utils/dates";
import { abrirPlus } from "./FlujoPlus";

export function TarjetaPlus() {
  const plus = almacenPlus.useValor();
  const today = useToday();
  const { confirm, toast } = useFeedback();

  const cancelar = async () => {
    const ok = await confirm({
      title: "¿Cancelar Plus?",
      description: "Vuelves al plan gratis. Tus datos, tu racha y tus personajes siguen igual. Es una simulación: no hay cobros que devolver.",
      confirmLabel: "Cancelar Plus",
      destructive: true,
    });
    if (!ok) return;
    almacenPlus.cambiar(cancelarPlus);
    toast("Plus cancelado. Sigues con el plan gratis.");
  };

  if (!plus.activo) {
    return (
      <Card>
        <CardHeader title="Poku Poku Plus" subtitle="Repara tu racha gratis y más ventajas. El pago es una simulación: no se cobra nada." />
        <Button variant="primary" onClick={abrirPlus}>
          <Shield size={18} /> Conocer Plus
        </Button>
      </Card>
    );
  }

  const libres = today ? reparacionesLibres(plus, today) : REPARACIONES_MES;
  return (
    <Card>
      <CardHeader title="Poku Poku Plus" subtitle={`Plan ${plus.plan} · activo${plus.desde ? ` desde el ${formatShortDate(plus.desde)}` : ""}`} />
      <div className="flex items-center gap-3 rounded-[16px] bg-bg p-3 text-[14px]">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-[#0a0a0a]">
          <Shield size={17} aria-hidden />
        </span>
        <span className="flex-1">Reparaciones de racha gratis este mes</span>
        <span className="num font-medium">
          {libres} de {REPARACIONES_MES}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="bg-bg" onClick={abrirPlus}>
          Ver Plus
        </Button>
        <Button variant="ghost" onClick={() => void cancelar()}>
          Cancelar Plus
        </Button>
      </div>
    </Card>
  );
}
