"use client";

/**
 * 8 · Progreso de cuotas: un segmento por cuota. Pagada en acento, atrasada en el tono de «vencido»,
 * pendiente con rayas («todavía no ha pasado»). El texto dice cuántas van, además del color.
 */
import { pesosLargos } from "./calculos";
import { Grafica, type EspacioGrafica } from "./piezas";
import { FONDO_RAYAS } from "./BarraApilada";

export interface CuotaProgreso {
  estado: "pagada" | "atrasada" | "pendiente";
  monto: number;
  fecha?: string;
}

const NOMBRE = { pagada: "Pagada", atrasada: "Atrasada", pendiente: "Pendiente" } as const;

export function ProgresoCuotas({ cuotas, espacio = "personal", titulo, resumen, formatoLargo = pesosLargos, alto = 14 }: { cuotas: CuotaProgreso[]; espacio?: EspacioGrafica; titulo?: string; resumen?: string; formatoLargo?: (v: number) => string; alto?: number }) {
  const pagadas = cuotas.filter((c) => c.estado === "pagada").length;
  const atrasadas = cuotas.filter((c) => c.estado === "atrasada").length;
  const texto = `${pagadas} de ${cuotas.length} ${cuotas.length === 1 ? "cuota" : "cuotas"}${atrasadas ? ` · ${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}` : ""}`;
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen ?? texto} tabla={{ columnas: ["Cuota", "Fecha", "Valor", "Estado"], filas: cuotas.map((c, i) => [`${i + 1}`, c.fecha ?? "", formatoLargo(c.monto), NOMBRE[c.estado]]) }}>
      <div className="flex w-full gap-[3px]" style={{ height: alto }}>
        {cuotas.length ? (
          cuotas.map((c, i) => (
            <div
              key={i}
              className="graf-barra-h flex-1 rounded-full"
              title={`Cuota ${i + 1}${c.fecha ? ` · ${c.fecha}` : ""}: ${formatoLargo(c.monto)} · ${NOMBRE[c.estado]}`}
              style={{ background: c.estado === "pagada" ? "var(--g-acento)" : c.estado === "atrasada" ? "var(--g-late)" : FONDO_RAYAS, animationDelay: `${i * 50}ms` }}
            />
          ))
        ) : (
          <div className="w-full rounded-full" style={{ background: "var(--g-pista)" }} />
        )}
      </div>
      <p className="mt-1.5 text-[12.5px]" style={{ color: atrasadas ? "var(--g-late-texto)" : "var(--g-texto-suave)" }}>
        {texto}
      </p>
    </Grafica>
  );
}
