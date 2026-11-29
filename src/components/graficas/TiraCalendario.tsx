"use client";

/**
 * 12 · Tira de calendario: una columna por día (p. ej. los 15 días de la quincena) con los eventos de ese
 * día como pastillas. Hoy va marcado; los días que ya pasaron, atenuados. En celular se desliza de lado.
 */
import { cn } from "@/utils/cn";
import { pesosCortos, pesosLargos } from "./calculos";
import { Grafica, type EspacioGrafica } from "./piezas";
import { fondoTono, type TonoParte } from "./BarraApilada";

export interface DiaTira {
  fecha: string;
  /** «lun» */
  dia: string;
  /** «24» */
  numero: string;
  /** «lunes 24 de noviembre» */
  detalle: string;
}

export interface EventoTira {
  fecha: string;
  texto: string;
  /** Pesos */
  monto: number;
  tono?: TonoParte;
}

export function TiraCalendario({
  dias,
  eventos,
  hoy,
  espacio = "personal",
  titulo,
  resumen,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
}: {
  dias: DiaTira[];
  eventos: EventoTira[];
  hoy: string;
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
}) {
  const tabla = {
    columnas: ["Día", "Qué", "Monto"],
    filas: eventos.map((e) => [
      dias.find((d) => d.fecha === e.fecha)?.detalle ?? e.fecha,
      e.texto,
      formatoLargo(e.monto),
    ]),
  };
  return (
    <Grafica espacio={espacio} titulo={titulo} resumen={resumen} tabla={tabla}>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <ol
          className="grid w-full gap-1"
          style={{
            gridTemplateColumns: `repeat(${dias.length}, minmax(64px, 1fr))`,
            minWidth: dias.length * 68,
          }}
        >
          {dias.map((d) => {
            const suyos = eventos.filter((e) => e.fecha === d.fecha);
            const esHoy = d.fecha === hoy;
            const paso = d.fecha < hoy;
            return (
              <li
                key={d.fecha}
                className={cn(
                  "flex min-h-[112px] flex-col gap-1 rounded-[14px] p-1.5",
                  paso && "opacity-55",
                )}
                style={{
                  background: esHoy
                    ? "var(--g-acento-suave)"
                    : "var(--g-pista)",
                }}
                aria-label={`${d.detalle}${suyos.length ? `: ${suyos.map((e) => `${e.texto} ${formatoLargo(e.monto)}`).join(", ")}` : ": nada"}`}
              >
                <span
                  className="flex items-baseline justify-between px-1 text-[11px]"
                  style={{ color: "var(--g-texto-suave)" }}
                >
                  <span>{d.dia}</span>
                  <span
                    className="text-[14px] font-bold"
                    style={{ color: "var(--g-texto)" }}
                  >
                    {d.numero}
                  </span>
                </span>
                {esHoy ? (
                  <span
                    className="px-1 text-[10.5px] font-bold"
                    style={{ color: "var(--g-texto)" }}
                  >
                    Hoy
                  </span>
                ) : null}
                {suyos.map((e, i) => {
                  const tono = e.tono ?? "acento";
                  const claro = tono === "tinta";
                  return (
                    <span
                      key={i}
                      className="graf-aparece rounded-[10px] px-1.5 py-1 text-[11px] font-bold leading-tight"
                      style={{
                        background: fondoTono(tono),
                        color: claro
                          ? "var(--g-fondo)"
                          : "var(--g-texto-acento)",
                      }}
                      title={`${e.texto}: ${formatoLargo(e.monto)}`}
                    >
                      <span className="block break-words">{e.texto}</span>
                      <span className="num block font-medium">
                        {formato(e.monto)}
                      </span>
                    </span>
                  );
                })}
              </li>
            );
          })}
        </ol>
      </div>
    </Grafica>
  );
}
