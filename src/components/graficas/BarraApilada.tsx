"use client";

/**
 * 5 · Una sola barra horizontal dividida en partes (medios de pago, semáforo de cartera, precio
 * desglosado), con 2 px de aire entre partes y su leyenda. Los tonos son tokens: acento, tinta, gris,
 * rayas («proyectado») o los de estado (siempre con su nombre en la leyenda, nunca solo color).
 */
import { partesApiladas, pesosLargos, porcentaje } from "./calculos";
import { Grafica, type EspacioGrafica } from "./piezas";

export type TonoParte = "acento" | "acento-suave" | "tinta" | "gris" | "destacar" | "proyectado" | "ok" | "warn" | "late";

export interface ParteApilada {
  etiqueta: string;
  valor: number;
  tono: TonoParte;
}

/** Rayas en CSS con los mismos tokens que el patrón SVG: acento al 35 % sobre su tono suave */
export const FONDO_RAYAS = "repeating-linear-gradient(45deg, color-mix(in srgb, var(--g-acento) 35%, var(--g-acento-suave)) 0 3px, var(--g-acento-suave) 3px 7px)";

export function fondoTono(t: TonoParte): string {
  switch (t) {
    case "proyectado":
      return FONDO_RAYAS;
    case "acento-suave":
      return "var(--g-acento-suave)";
    case "ok":
    case "warn":
    case "late":
      return `var(--g-${t})`;
    default:
      return `var(--g-${t})`;
  }
}

export function BarraApilada({ partes, espacio = "personal", titulo, resumen, formatoLargo = pesosLargos, alto = 28 }: { partes: ParteApilada[]; espacio?: EspacioGrafica; titulo?: string; resumen: string; formatoLargo?: (v: number) => string; alto?: number }) {
  const geo = partesApiladas(partes.map((p) => p.valor));
  const visibles = partes.map((p, i) => ({ ...p, ...geo[i] })).filter((p) => p.ancho > 0);
  const tabla = { columnas: ["Parte", "Valor", "%"], filas: partes.map((p, i) => [p.etiqueta, formatoLargo(p.valor), porcentaje(geo[i].pct)]) };
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      <div className="flex w-full gap-[2px]" style={{ height: alto }}>
        {visibles.length ? (
          visibles.map((p, i) => (
            <div
              key={p.etiqueta}
              className="graf-barra-h min-w-[6px] rounded-full"
              title={`${p.etiqueta}: ${formatoLargo(p.valor)} (${porcentaje(p.pct)})`}
              style={{ width: `${p.ancho * 100}%`, background: fondoTono(p.tono), animationDelay: `${i * 60}ms` }}
            />
          ))
        ) : (
          <div className="w-full rounded-full" style={{ background: "var(--g-pista)" }} />
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px]">
        {partes.map((p, i) => (
          <li key={p.etiqueta} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: fondoTono(p.tono) }} />
            <span className="text-fg">{p.etiqueta}</span>
            <span className="num font-bold text-fg">{formatoLargo(p.valor)}</span>
            <span className="text-muted">{porcentaje(geo[i].pct)}</span>
          </li>
        ))}
      </ul>
    </Grafica>
  );
}
