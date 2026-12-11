"use client";

/**
 * Poku Poku Plus: elegir el plan → pago SIMULADO → listo (o rechazado). No hay cobro ni pasarela, y no se
 * piden datos de tarjeta: el resultado lo elige la persona para probar cómo reacciona la App.
 * Se abre desde cualquier parte con abrirPlus(); el flujo vive montado en el AppShell.
 */
import { useState, useSyncExternalStore } from "react";
import { BarChart3, Check, CreditCard, FlaskConical, MonitorSmartphone, Shield, Shirt, Sparkles, type LucideIcon } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useToday } from "@/hooks/useToday";
import { activarPlus, almacenPlus, BENEFICIOS_PLUS, REPARACIONES_MES, simularPago, type PlanPlus, type ResultadoPago } from "@/lib/plus/plus";
import { cn } from "@/utils/cn";

/* Estado de apertura, compartido por toda la App */
let abierto = false;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
export function abrirPlus() {
  abierto = true;
  avisar();
}
function cerrarPlus() {
  abierto = false;
  avisar();
}
const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

const ICONOS: Record<(typeof BENEFICIOS_PLUS)[number]["id"], LucideIcon> = {
  racha: Shield,
  centavo: Sparkles,
  dispositivos: MonitorSmartphone,
  ropa: Shirt,
  informes: BarChart3,
};

type Paso = "plan" | "pago" | "procesando" | "listo" | "rechazado";

export function FlujoPlus() {
  const visible = useSyncExternalStore(
    suscribir,
    () => abierto,
    () => false,
  );
  // Se monta de nuevo cada vez que se abre: empieza siempre en «Elegir el plan»
  return visible ? <Flujo /> : null;
}

function Flujo() {
  const today = useToday();
  const { toast } = useFeedback();
  const plus = almacenPlus.useValor();
  const [paso, setPaso] = useState<Paso>(plus.activo ? "listo" : "plan");
  const [plan, setPlan] = useState<PlanPlus>("anual");
  const [resultado, setResultado] = useState<ResultadoPago>("aprobado");

  const pagar = async () => {
    setPaso("procesando");
    const r = await simularPago(resultado);
    if (r === "aprobado") {
      almacenPlus.cambiar((e) => activarPlus(e, plan, today));
      setPaso("listo");
    } else setPaso("rechazado");
  };

  const cerrar = () => {
    if (paso === "procesando") return;
    if (paso === "pago") toast("Pago cancelado. No se cobró nada.");
    cerrarPlus();
  };

  if (paso === "plan") {
    return (
      <Modal
        open
        onClose={cerrar}
        title="Poku Poku Plus"
        size="lg"
        footer={
          <Button variant="primary" className="w-full" onClick={() => setPaso("pago")}>
            Continuar
          </Button>
        }
      >
        <div className="flex items-center gap-3">
          <Asistente id="centavo" size={76} pose="celebrando" accesorio="corona" decorativo />
          <div>
            <span className="rounded-full bg-brand px-2.5 py-1 text-[12px] font-medium text-[#0a0a0a]">Plus</span>
            <p className="mt-2 text-[14px] leading-snug text-muted">Todo lo de siempre sigue gratis. Plus es para quien ya no la quiere soltar.</p>
          </div>
        </div>
        <ul className="mt-4 grid gap-2">
          {BENEFICIOS_PLUS.map((b) => {
            const Icono = ICONOS[b.id];
            return (
              <li key={b.id} className="flex items-start gap-3 rounded-[16px] bg-card p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-bg">
                  <Icono size={18} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
                    {b.titulo}
                    {b.listo ? null : <span className="rounded-full bg-elev px-2 py-0.5 text-[11px] font-medium text-muted">Pronto</span>}
                  </span>
                  <span className="block text-[12.5px] leading-snug text-muted">{b.texto}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <div role="radiogroup" aria-label="Plan" className="mt-4 grid grid-cols-2 gap-2">
          {(
            [
              { v: "mensual", t: "Mensual", d: "Se renueva cada mes" },
              { v: "anual", t: "Anual", d: "Se renueva cada año", ahorro: true },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              role="radio"
              aria-checked={plan === o.v}
              onClick={() => setPlan(o.v)}
              className={cn(
                "focus-ring relative cursor-pointer rounded-[16px] p-3 text-left transition-colors",
                plan === o.v ? "bg-bg ring-2 ring-fg" : "bg-card hover:bg-elev",
              )}
            >
              {"ahorro" in o ? (
                <span className="absolute -top-2.5 right-3 rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-[#0a0a0a]">Ahorra</span>
              ) : null}
              <span className="block text-[14px] font-bold">{o.t}</span>
              <span className="block text-[12px] text-muted">Precio por definir · {o.d.toLowerCase()}</span>
            </button>
          ))}
        </div>
      </Modal>
    );
  }

  if (paso === "pago" || paso === "procesando") {
    const procesando = paso === "procesando";
    return (
      <Modal
        open
        onClose={cerrar}
        title="Confirmar pago"
        size="md"
        footer={
          <div className="grid w-full gap-2 sm:flex sm:justify-end">
            <Button variant="ghost" onClick={cerrar} disabled={procesando}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={() => void pagar()} loading={procesando}>
              {procesando ? "Procesando…" : "Pagar (simulado)"}
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-2 rounded-[16px] bg-warn-fill/40 px-4 py-3 text-[13px] text-[#6b3a00]">
          <FlaskConical size={18} className="mt-px shrink-0" aria-hidden />
          <span>
            <b>Simulación:</b> no se cobra nada ni se piden datos de tarjeta. Es para probar la App.
          </span>
        </div>
        <div className="mt-4 rounded-[16px] bg-card p-4">
          <div className="flex justify-between gap-3 text-[14px]">
            <span className="font-bold">Poku Poku Plus · {plan}</span>
            <span className="text-muted">Por definir</span>
          </div>
          <p className="mt-1 text-[12.5px] text-muted">Se renueva cada {plan === "anual" ? "año" : "mes"}. Cancelas cuando quieras en Configuración.</p>
        </div>
        <p className="mt-5 text-[13px] font-medium text-muted">Método de pago</p>
        <div className="mt-2 flex items-center gap-3 rounded-[16px] bg-bg p-4 ring-2 ring-fg">
          <CreditCard size={20} aria-hidden />
          <span className="flex-1 text-[14px] font-medium">Tarjeta de prueba</span>
          <Check size={18} aria-hidden />
        </div>
        <p className="mt-5 text-[13px] font-medium text-muted">Resultado de la prueba</p>
        <div role="radiogroup" aria-label="Resultado de la prueba" className="mt-2 grid grid-cols-2 gap-1 rounded-full bg-card p-1 text-[13px]">
          {(
            [
              { v: "aprobado", t: "Aprobado" },
              { v: "rechazado", t: "Rechazado" },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              role="radio"
              aria-checked={resultado === o.v}
              disabled={procesando}
              onClick={() => setResultado(o.v)}
              className={cn("focus-ring cursor-pointer rounded-full py-2", resultado === o.v ? "bg-bg font-medium" : "text-muted")}
            >
              {o.t}
            </button>
          ))}
        </div>
      </Modal>
    );
  }

  if (paso === "rechazado") {
    return (
      <Modal
        open
        onClose={cerrar}
        title="El pago no pasó"
        size="sm"
        footer={
          <div className="grid w-full gap-2 sm:flex sm:justify-end">
            <Button variant="ghost" onClick={cerrar}>
              Ahora no
            </Button>
            <Button variant="primary" onClick={() => setPaso("pago")}>
              Intentar otra vez
            </Button>
          </div>
        }
      >
        <div className="flex items-center gap-3">
          <Asistente id="centavo" size={72} pose="preocupado" decorativo />
          <p className="text-[14px] leading-snug text-muted">El banco rechazó el pago (simulado). No se cobró nada y tu cuenta sigue igual.</p>
        </div>
      </Modal>
    );
  }

  // Listo: Plus activo
  return (
    <Modal
      open
      onClose={cerrar}
      title="¡Ya tienes Plus!"
      size="md"
      footer={
        <Button variant="primary" className="w-full" onClick={cerrar}>
          Seguir
        </Button>
      }
    >
      <div className="flex flex-col items-center text-center">
        <Asistente id="centavo" size={130} pose="celebrando" accesorio="corona" decorativo />
        <span className="mt-3 rounded-full bg-brand px-3 py-1 text-[12.5px] font-medium text-[#0a0a0a]">
          Plus activo · {plus.plan === "mensual" ? "mensual" : "anual"}
        </span>
        <p className="mt-3 text-[14px] text-muted">Desde ahora tu racha está más a salvo.</p>
      </div>
      <ul className="mt-5 grid gap-2">
        <li className="flex items-center gap-3 rounded-[16px] bg-card p-3 text-[14px]">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[#0a0a0a]">
            <Shield size={16} aria-hidden />
          </span>
          {REPARACIONES_MES} reparaciones de racha gratis cada mes
        </li>
        <li className="flex items-center gap-3 rounded-[16px] bg-card p-3 text-[14px] text-muted">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-elev">
            <Sparkles size={16} aria-hidden />
          </span>
          Centavo sin límite, sincronización y más: pronto
        </li>
      </ul>
      <p className="mt-4 text-center text-[12px] text-dim">Puedes cancelar Plus cuando quieras en Configuración.</p>
    </Modal>
  );
}
