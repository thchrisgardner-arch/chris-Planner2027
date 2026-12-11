"use client";

/**
 * Boceto de Poku Poku Plus: la oferta, elegir el plan, el pago simulado y Plus activo. Pantallas estáticas
 * con las piezas reales de la App (botones, tarjetas y personajes). No cobra ni guarda nada.
 */
import type { ReactNode } from "react";
import { BarChart3, Check, CreditCard, Flame, FlaskConical, MonitorSmartphone, Shield, Shirt, Sparkles, X } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/cn";

function Telefono({ paso, titulo, children }: { paso: number; titulo: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <figcaption className="text-[13px] font-medium text-muted">
        {paso} · {titulo}
      </figcaption>
      <div className="relative h-[760px] w-[375px] overflow-hidden rounded-[44px] border-[10px] border-fg bg-canvas">{children}</div>
    </figure>
  );
}

function BarraEstado() {
  return (
    <div className="flex items-center justify-between px-6 pt-3 text-[12px] font-semibold">
      <span>9:41</span>
      <span className="h-6 w-24 rounded-full bg-fg" />
      <span>100%</span>
    </div>
  );
}

/** Fondo: el inicio de la App, que queda detrás de la hoja */
function InicioDetras() {
  return (
    <div className="px-5 pt-4">
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-bold">Poku Poku</span>
        <span className="flex items-center gap-1 rounded-full bg-card px-3 py-1.5 text-[12.5px] font-medium">
          <Flame size={14} className="text-[#f5b301]" /> 29 · Nv. 6
        </span>
      </div>
      <p className="mt-6 text-[13px] text-muted">Viernes, 11 de diciembre</p>
      <p className="text-[30px] font-bold leading-tight tracking-[-0.02em]">Buenas tardes, Alex</p>
      <div className="card mt-4 h-28 p-4" />
      <div className="card mt-3 h-40 p-4" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="card h-24" />
        <div className="card h-24" />
      </div>
    </div>
  );
}

const BENEFICIOS = [
  { icono: Shield, titulo: "Protectores de racha", texto: "2 cada mes. Si un día no puedes, tu racha sigue." },
  { icono: Sparkles, titulo: "Centavo sin límite", texto: "Pregúntale, dicta gastos y detecta capítulos cuando quieras." },
  { icono: MonitorSmartphone, titulo: "Celular y computador", texto: "Tus datos sincronizados y con respaldo." },
  { icono: Shirt, titulo: "Ropa exclusiva", texto: "Accesorios y colores solo para Plus." },
  { icono: BarChart3, titulo: "Informes y exportar", texto: "Tu año completo, en PDF o Excel." },
];

function Cerrar() {
  return (
    <span className="grid h-10 w-10 place-items-center rounded-full bg-bg">
      <X size={20} />
    </span>
  );
}

export function BocetoPlus() {
  return (
    <main className="min-h-screen bg-bg px-8 py-10">
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">Poku Poku Plus · simulador de pago</h1>
      <p className="mt-1 text-[14px] text-muted">Boceto con el diseño de la App. Nada se cobra ni se guarda.</p>

      <div className="mt-8 flex flex-wrap gap-8">
        {/* 1 · La oferta: hoja desde abajo cuando la racha está en riesgo */}
        <Telefono paso={1} titulo="La oferta">
          <BarraEstado />
          <InicioDetras />
          <div className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-bg px-5 pt-3 pb-8">
            <span className="mx-auto mb-4 block h-1 w-10 rounded-full bg-line-strong" />
            <div className="flex items-center gap-3">
              <Asistente id="brote" size={76} pose="preocupado" decorativo />
              <div className="min-w-0">
                <p className="text-[20px] font-bold leading-tight">Tu racha de 29 días está en riesgo</p>
                <p className="mt-1 text-[13px] text-muted">Ayer no marcaste. Te falta 1 día para el logro de 30.</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-[16px] bg-card px-4 py-3 text-[13.5px]">
              <Flame size={18} className="text-[#f5b301]" />
              <span className="flex-1">Reparar 1 día cuesta 100 XP</span>
              <span className="num text-muted">Tienes 240</span>
            </div>
            <div className="mt-4 grid gap-2">
              <Button variant="primary" className="w-full">
                Repararla con 100 XP
              </Button>
              <Button className="w-full">
                <Shield size={16} /> Protegerla siempre con Plus
              </Button>
            </div>
          </div>
        </Telefono>

        {/* 2 · Elegir el plan */}
        <Telefono paso={2} titulo="Elegir el plan">
          <BarraEstado />
          <div className="flex h-[calc(100%-36px)] flex-col px-5 pt-3 pb-6">
            <div className="flex justify-end">
              <Cerrar />
            </div>
            <div className="flex items-end gap-3">
              <Asistente id="centavo" size={84} pose="celebrando" accesorio="corona" decorativo />
              <div className="pb-2">
                <span className="rounded-full bg-brand px-2.5 py-1 text-[12px] font-medium text-[#0a0a0a]">Plus</span>
                <p className="mt-2 text-[26px] font-bold leading-none tracking-[-0.02em]">Poku Poku Plus</p>
              </div>
            </div>
            <ul className="mt-5 grid gap-2">
              {BENEFICIOS.map((b) => (
                <li key={b.titulo} className="flex items-start gap-3 rounded-[16px] bg-card p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-bg">
                    <b.icono size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-bold">{b.titulo}</span>
                    <span className="block text-[12.5px] leading-snug text-muted">{b.texto}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-[16px] bg-card p-3">
                <p className="text-[13px] font-bold">Mensual</p>
                <p className="mt-1 text-[12px] text-muted">Precio por definir</p>
              </div>
              <div className="relative rounded-[16px] bg-bg p-3 ring-2 ring-fg">
                <span className="absolute -top-2.5 right-3 rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-[#0a0a0a]">Ahorra</span>
                <p className="text-[13px] font-bold">Anual</p>
                <p className="mt-1 text-[12px] text-muted">Precio por definir</p>
              </div>
            </div>
            <Button variant="primary" className="mt-auto w-full">
              Continuar
            </Button>
          </div>
        </Telefono>

        {/* 3 · Pago simulado */}
        <Telefono paso={3} titulo="Pago simulado">
          <BarraEstado />
          <div className="flex h-[calc(100%-36px)] flex-col px-5 pt-3 pb-6">
            <div className="flex items-center justify-between">
              <p className="text-[22px] font-bold">Confirmar pago</p>
              <Cerrar />
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-[16px] bg-warn-fill/40 px-4 py-3 text-[13px] text-[#6b3a00]">
              <FlaskConical size={18} />
              <span>
                <b>Simulación:</b> no se cobra nada. Es para probar la App.
              </span>
            </div>
            <div className="card mt-4 p-4">
              <div className="flex justify-between text-[14px]">
                <span className="font-bold">Poku Poku Plus · anual</span>
                <span className="text-muted">Por definir</span>
              </div>
              <p className="mt-1 text-[12.5px] text-muted">Se renueva cada año. Cancelas cuando quieras.</p>
            </div>
            <p className="mt-5 text-[13px] font-medium text-muted">Método de pago</p>
            <div className="mt-2 flex items-center gap-3 rounded-[16px] bg-bg p-4 ring-2 ring-fg">
              <CreditCard size={20} />
              <span className="flex-1 text-[14px] font-medium">Tarjeta de prueba</span>
              <Check size={18} />
            </div>
            <p className="mt-5 text-[13px] font-medium text-muted">Resultado de la prueba</p>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-full bg-card p-1 text-[13px]">
              <span className="rounded-full bg-bg py-2 text-center font-medium">Aprobado</span>
              <span className="py-2 text-center text-muted">Rechazado</span>
            </div>
            <div className="mt-auto grid gap-2">
              <Button variant="primary" className="w-full">
                Pagar (simulado)
              </Button>
              <Button variant="ghost" className="w-full">
                Cancelar
              </Button>
            </div>
          </div>
        </Telefono>

        {/* 4 · Plus activo */}
        <Telefono paso={4} titulo="Plus activo">
          <BarraEstado />
          <div className="flex h-[calc(100%-36px)] flex-col items-center px-5 pt-10 pb-6 text-center">
            <Asistente id="centavo" size={150} pose="celebrando" accesorio="corona" decorativo />
            <span className="mt-4 rounded-full bg-brand px-3 py-1 text-[12.5px] font-medium text-[#0a0a0a]">Plus activo</span>
            <p className="mt-3 text-[28px] font-bold leading-tight tracking-[-0.02em]">¡Ya tienes Plus!</p>
            <p className="mt-2 text-[14px] text-muted">Tu racha de 29 días quedó protegida.</p>
            <ul className="mt-6 grid w-full gap-2 text-left">
              {[
                { icono: Shield, texto: "2 protectores de racha listos" },
                { icono: Sparkles, texto: "Centavo sin límite" },
                { icono: MonitorSmartphone, texto: "Sincronización activada" },
              ].map((b) => (
                <li key={b.texto} className={cn("flex items-center gap-3 rounded-[16px] bg-card p-3 text-[14px]")}>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[#0a0a0a]">
                    <b.icono size={16} />
                  </span>
                  {b.texto}
                </li>
              ))}
            </ul>
            <Button variant="primary" className="mt-auto w-full">
              Ir al inicio
            </Button>
            <p className="mt-3 text-[12px] text-dim">Puedes cancelar Plus cuando quieras en Configuración.</p>
          </div>
        </Telefono>
      </div>
    </main>
  );
}
