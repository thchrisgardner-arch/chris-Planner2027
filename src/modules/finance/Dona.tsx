"use client";

/** Dona por categoría: la usan la tarjeta del Resumen, el panel Dinero de cada proyecto y la pestaña Gráficas */
import { useState } from "react";
import { CarFront, CreditCard, Dices, Dumbbell, HandHeart, HeartPulse, House, Popcorn, Repeat, Shapes, ShoppingBag, Smartphone, Users, Utensils, Zap, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { formatCOP, formatKpiCOP, pct, sum } from "@/utils/money";

/** Ícono de cada categoría de gasto (las nuevas usan la etiqueta) */
export const ICONO_CATEGORIA: Record<string, LucideIcon> = {
  Vivienda: House,
  Servicios: Zap,
  Alimentación: Utensils,
  Transporte: CarFront,
  Salud: HeartPulse,
  Gimnasio: Dumbbell,
  Entretenimiento: Popcorn,
  Apuestas: Dices,
  "Compras personales": ShoppingBag,
  Tecnología: Smartphone,
  Suscripciones: Repeat,
  Familia: Users,
  "Ayuda a otras personas": HandHeart,
  Deudas: CreditCard,
  Otros: Shapes,
};

export interface Parte {
  name: string;
  value: number;
  color: string;
  /** Color del ícono encima del color de la serie */
  tinta: string;
  icono: LucideIcon;
  /** Categorías que agrupa (una sola si no es «Otras categorías») */
  categorias: string[];
}

/** Dona en SVG: segmentos separados ≈2px; en el centro, el total o la parte señalada */
export function Dona({
  etiqueta = "Gastos por categoría",
  partes,
  base,
  foco,
  elegida,
  clicable,
  onActiva,
  onElegir,
}: {
  /** Qué muestra, para lectores de pantalla */
  etiqueta?: string;
  partes: Parte[];
  base: number;
  foco: number | null;
  elegida: number;
  clicable: boolean;
  onActiva: (i: number | null) => void;
  onElegir: (p: Parte) => void;
}) {
  const R = 78;
  const GROSOR = 24;
  const C = 2 * Math.PI * R;
  const HUECO = partes.length > 1 ? 1.8 : 0; // ≈2px con la dona a 232–260px
  const totalPartes = sum(partes.map((p) => p.value)) || 1;
  const largos = partes.map((p) => (p.value / totalPartes) * C);
  const segmentos = partes.map((p, i) => ({
    p,
    desde: sum(largos.slice(0, i)),
    largo: Math.max(0.5, largos[i] - HUECO),
  }));
  const enFoco = foco !== null ? partes[foco] : null;
  // Etiqueta que sigue al cursor sobre cada color
  const [cursor, setCursor] = useState<{ i: number; x: number; y: number } | null>(null);
  const mover = (i: number, e: React.MouseEvent<SVGCircleElement>) => {
    const caja = e.currentTarget.ownerSVGElement?.parentElement?.getBoundingClientRect();
    if (caja) setCursor({ i, x: e.clientX - caja.left, y: e.clientY - caja.top });
  };
  const señalada = cursor ? partes[cursor.i] : null;

  return (
    <div className="relative h-[204px] w-[204px] shrink-0 @[340px]:h-[172px] @[340px]:w-[172px] @[460px]:h-[208px] @[460px]:w-[208px] @[600px]:h-[240px] @[600px]:w-[240px]">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90 overflow-visible" role="img" aria-label={`${etiqueta}, total ${formatCOP(base)}`}>
        {segmentos.map(({ p, desde, largo }, i) => (
          <circle
            key={p.name}
            cx="100"
            cy="100"
            r={R}
            fill="none"
            stroke={p.color}
            strokeWidth={foco === i ? GROSOR + 6 : GROSOR}
            strokeDasharray={`${largo} ${C - largo}`}
            strokeDashoffset={-desde}
            className={cn(
              "transition-[stroke-width,opacity] duration-200",
              clicable && p.categorias.length === 1 && "cursor-pointer",
              elegida >= 0 && elegida !== i && foco !== i && "opacity-35",
            )}
            onMouseEnter={(e) => {
              onActiva(i);
              mover(i, e);
            }}
            onMouseMove={(e) => mover(i, e)}
            onMouseLeave={() => {
              onActiva(null);
              setCursor(null);
            }}
            onClick={() => onElegir(p)}
          />
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div className="max-w-[60%]">
          <p className="line-clamp-2 text-[13px] leading-snug text-muted">{enFoco ? enFoco.name : "Total"}</p>
          <p className="figure text-[24px] leading-tight text-fg @[340px]:text-[20px] @[460px]:text-[24px] @[600px]:text-[28px]">{formatKpiCOP(enFoco ? enFoco.value : base)}</p>
          <p className="num text-[12px] text-muted">{enFoco ? `${Math.round(pct(enFoco.value, base))} %` : formatCOP(base)}</p>
        </div>
      </div>
      {señalada && cursor ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-20 w-max max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-[14px] bg-fg px-3 py-2 text-on-fg shadow-lg"
          style={{ left: cursor.x, top: cursor.y }}
        >
          <p className="flex items-center gap-2 text-[13px] font-medium">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-on-fg/30" style={{ background: señalada.color }} aria-hidden />
            {señalada.name}
          </p>
          <p className="num mt-0.5 text-[12px] opacity-70">
            {formatCOP(señalada.value)} · {Math.round(pct(señalada.value, base))} %
          </p>
          {señalada.categorias.length > 1 ? <p className="mt-1 text-[11.5px] opacity-70">{señalada.categorias.join(", ")}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
