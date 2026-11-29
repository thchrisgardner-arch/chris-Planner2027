"use client";

/**
 * 10 · Mapa de calor simple: filas × columnas (p. ej. franjas del día × días de la semana). Cada celda
 * mezcla el acento con la pista según su peso frente a la celda mayor. El valor va en el globo nativo
 * (title), en la tabla y, en la celda mayor, escrito.
 */
import { cn } from "@/utils/cn";
import { pesosCortos, pesosLargos } from "./calculos";
import { Grafica, type EspacioGrafica } from "./piezas";

/** 0…1 → cuánto acento lleva la celda (en %). Nunca 0 si hay algo, para que «poquito» no parezca «nada» */
export function intensidadCelda(valor: number, maximo: number): number {
  if (!(valor > 0) || !(maximo > 0)) return 0;
  return Math.round(18 + 82 * Math.min(1, valor / maximo));
}

export function MapaCalor({
  filas,
  columnas,
  valores,
  espacio = "personal",
  titulo,
  resumen,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
}: {
  filas: string[];
  columnas: string[];
  /** valores[fila][columna] */
  valores: number[][];
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
}) {
  const planos = valores.flat().filter((v) => Number.isFinite(v));
  const maximo = Math.max(0, ...planos);
  const tabla = {
    columnas: ["", ...columnas],
    filas: filas.map((f, i) => [
      f,
      ...columnas.map((_, j) => formatoLargo(valores[i]?.[j] ?? 0)),
    ]),
  };
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      {maximo > 0 ? (
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: `minmax(64px, auto) repeat(${columnas.length}, minmax(0, 1fr))`,
          }}
        >
          <span />
          {columnas.map((c) => (
            <span
              key={c}
              className="pb-1 text-center text-[11px]"
              style={{ color: "var(--g-texto-suave)" }}
            >
              {c}
            </span>
          ))}
          {filas.map((f, i) => (
            <div key={f} className="contents">
              <span
                className="flex items-center pr-2 text-[12px] font-medium"
                style={{ color: "var(--g-texto)" }}
              >
                {f}
              </span>
              {columnas.map((c, j) => {
                const v = valores[i]?.[j] ?? 0;
                const pct = intensidadCelda(v, maximo);
                const mayor = v === maximo;
                return (
                  <span
                    key={c}
                    title={`${f}, ${c}: ${formatoLargo(v)}`}
                    className={cn(
                      "graf-aparece grid h-9 place-items-center rounded-[10px] text-[10.5px] font-bold",
                    )}
                    style={{
                      background: pct
                        ? `color-mix(in srgb, var(--g-acento) ${pct}%, var(--g-pista))`
                        : "var(--g-pista)",
                      color: "var(--g-texto-acento)",
                    }}
                  >
                    {mayor ? formato(v) : ""}
                  </span>
                );
              })}
            </div>
          ))}
          <span />
          <span
            className="col-span-full mt-1 flex items-center justify-end gap-1.5 text-[11px]"
            style={{ color: "var(--g-texto-suave)" }}
          >
            Menos
            {[0, 30, 60, 100].map((p) => (
              <span
                key={p}
                className="h-3 w-5 rounded-[4px]"
                style={{
                  background: p
                    ? `color-mix(in srgb, var(--g-acento) ${p}%, var(--g-pista))`
                    : "var(--g-pista)",
                }}
                aria-hidden
              />
            ))}
            Más
          </span>
        </div>
      ) : (
        <p
          className="grid h-32 place-items-center rounded-[16px] text-[13px]"
          style={{
            background: "var(--g-pista)",
            color: "var(--g-texto-suave)",
          }}
        >
          Todavía no hay datos.
        </p>
      )}
    </Grafica>
  );
}
