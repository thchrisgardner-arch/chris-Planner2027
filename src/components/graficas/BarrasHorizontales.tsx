"use client";

/**
 * 11 · Barras horizontales con una marca de referencia (p. ej. existencias frente al mínimo). La barra va
 * en el tono que diga su estado; la referencia es una raya vertical en tinta. Nombre y cifra siempre
 * escritos (el estado nunca va solo por color).
 */
import { finito } from "./calculos";
import { Grafica, type EspacioGrafica } from "./piezas";
import { fondoTono, type TonoParte } from "./BarraApilada";

export interface FilaHorizontal {
  etiqueta: string;
  valor: number;
  /** La marca (mínimo, meta) */
  referencia?: number;
  tono?: TonoParte;
  /** Texto a la derecha («3 de 10 un.») */
  texto: string;
  /** Estado escrito («Agotado», «Pide ya»), además del color */
  estado?: string;
}

/** Hasta dónde llega la escala: el mayor valor o referencia, con aire para que la marca no quede pegada al borde */
export function topeHorizontal(
  filas: Pick<FilaHorizontal, "valor" | "referencia">[],
): number {
  const m = Math.max(
    0,
    ...filas.map((f) => Math.max(finito(f.valor), finito(f.referencia ?? 0))),
  );
  return m > 0 ? m * 1.1 : 1;
}

export function BarrasHorizontales({
  filas,
  espacio = "personal",
  titulo,
  resumen,
  nombreReferencia = "Mínimo",
}: {
  filas: FilaHorizontal[];
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  nombreReferencia?: string;
}) {
  const tope = topeHorizontal(filas);
  const tabla = {
    columnas: ["", "Cuánto", "Estado"],
    filas: filas.map((f) => [f.etiqueta, f.texto, f.estado ?? "Bien"]),
  };
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      {filas.length ? (
        <ul className="flex flex-col gap-3">
          {filas.map((f) => {
            const ancho = Math.max(
              0,
              Math.min(100, (finito(f.valor) / tope) * 100),
            );
            const ref =
              f.referencia !== undefined
                ? Math.min(100, (finito(f.referencia) / tope) * 100)
                : null;
            return (
              <li key={f.etiqueta}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                  <span
                    className="font-medium"
                    style={{ color: "var(--g-texto)" }}
                  >
                    {f.etiqueta}
                    {f.estado ? (
                      <span
                        className="ml-2 text-[12px] font-bold"
                        style={{
                          color:
                            f.tono === "late" ||
                            f.tono === "warn" ||
                            f.tono === "ok"
                              ? `var(--g-${f.tono}-texto)`
                              : "var(--g-texto-suave)",
                        }}
                      >
                        {f.estado}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className="num"
                    style={{ color: "var(--g-texto-suave)" }}
                  >
                    {f.texto}
                  </span>
                </div>
                <div
                  className="relative h-3.5 rounded-full"
                  style={{ background: "var(--g-pista)" }}
                >
                  <div
                    className="graf-barra-h h-full rounded-full"
                    style={{
                      width: `${ancho}%`,
                      minWidth: f.valor > 0 ? 8 : 0,
                      background: fondoTono(f.tono ?? "acento"),
                    }}
                  />
                  {ref !== null ? (
                    <span
                      className="absolute -top-1 h-5.5 w-[3px] -translate-x-1/2 rounded-full"
                      style={{ left: `${ref}%`, background: "var(--g-tinta)" }}
                      aria-hidden
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
          <li
            className="flex items-center gap-1.5 text-[11.5px]"
            style={{ color: "var(--g-texto-suave)" }}
          >
            <span
              className="inline-block h-3 w-[3px] rounded-full"
              style={{ background: "var(--g-tinta)" }}
              aria-hidden
            />{" "}
            {nombreReferencia}
          </li>
        </ul>
      ) : (
        <p
          className="grid h-24 place-items-center rounded-[16px] text-[13px]"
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
