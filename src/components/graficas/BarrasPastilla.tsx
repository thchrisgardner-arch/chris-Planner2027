"use client";

/**
 * 2 · Barras en forma de pastilla sobre una pista gris. La actual o seleccionada va en acento, las demás
 * en tinta; las proyectadas llevan rayas. Globo con el valor al pasar o al enfocar. Opcional: el
 * selector de período en pastillas («Día · Semana · Mes · Año»).
 */
import { useId, useState } from "react";
import { escalaLineal, finito, marcasEje, pesosCortos, pesosLargos } from "./calculos";
import { Globo, Grafica, PastillasPeriodo, Rayas, useAncho, type EspacioGrafica } from "./piezas";

export interface DatoBarra {
  etiqueta: string;
  valor: number;
  /** Todavía no pasa: se dibuja con rayas */
  proyectado?: boolean;
  /** Nombre largo para el globo y la tabla («lunes 24 de noviembre») */
  detalle?: string;
}

export function BarrasPastilla<P extends string = string>({
  datos,
  seleccionado,
  onSeleccionar,
  espacio = "personal",
  titulo,
  resumen,
  formato = pesosCortos,
  formatoLargo = pesosLargos,
  alto = 200,
  periodo,
  periodos,
  onPeriodo,
  tonoResto = "tinta",
}: {
  datos: DatoBarra[];
  /** Índice destacado en acento (la actual) */
  seleccionado?: number;
  onSeleccionar?: (i: number) => void;
  espacio?: EspacioGrafica;
  titulo?: string;
  resumen: string;
  formato?: (v: number) => string;
  formatoLargo?: (v: number) => string;
  alto?: number;
  periodo?: P;
  periodos?: { valor: P; texto: string }[];
  onPeriodo?: (p: P) => void;
  /** Las barras no destacadas: tinta (contraste) o gris (discreto) */
  tonoResto?: "tinta" | "gris";
}) {
  const id = useId().replace(/:/g, "");
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const valores = datos.map((d) => finito(d.valor));
  const { marcas, dominio } = marcasEje(Math.min(0, ...valores), Math.max(0, ...valores), 4);
  const ejeAncho = 52;
  const abajo = 26;
  const area = Math.max(40, ancho - ejeAncho);
  const paso = datos.length ? area / datos.length : area;
  const grosor = Math.max(6, Math.min(40, paso * 0.56));
  const y = escalaLineal(dominio, [alto - abajo, 8]);
  const cero = y(0);
  const activo = foco ?? seleccionado ?? null;
  const tabla = { columnas: ["Período", "Valor"], filas: datos.map((d) => [d.detalle ?? d.etiqueta, `${formatoLargo(d.valor)}${d.proyectado ? " (proyectado)" : ""}`]) };

  return (
    <Grafica
      espacio={espacio}
      titulo={titulo}
      resumen={resumen}
      tabla={tabla}
      accion={periodos && periodo && onPeriodo ? <PastillasPeriodo valor={periodo} opciones={periodos} onCambio={onPeriodo} /> : undefined}
    >
      <div ref={ref} className="relative w-full" onMouseLeave={() => setFoco(null)}>
        {datos.length ? (
          <svg width={ancho} height={alto} className="block">
            <defs>
              <Rayas id={`r-${id}`} />
            </defs>
            {marcas.map((m) => (
              <g key={m}>
                <line x1={ejeAncho} x2={ancho} y1={y(m)} y2={y(m)} strokeDasharray={m === 0 ? undefined : "2 4"} style={{ stroke: "var(--g-pista)" }} />
                <text x={ejeAncho - 8} y={y(m) + 4} textAnchor="end" style={{ fill: "var(--g-texto-suave)", fontSize: 11 }}>
                  {formato(m)}
                </text>
              </g>
            ))}
            {datos.map((d, i) => {
              const cx = ejeAncho + paso * i + paso / 2;
              const v = valores[i];
              const altoBarra = Math.max(Math.abs(cero - y(v)), v === 0 ? 0 : grosor);
              const yBarra = v >= 0 ? cero - altoBarra : cero;
              const destacada = i === (seleccionado ?? -1);
              const relleno = d.proyectado ? `url(#r-${id})` : destacada ? "var(--g-acento)" : tonoResto === "gris" ? "var(--g-gris)" : "var(--g-tinta)";
              return (
                <g
                  key={`${d.etiqueta}-${i}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${d.detalle ?? d.etiqueta}: ${formatoLargo(v)}${d.proyectado ? ", proyectado" : ""}`}
                  onMouseEnter={() => setFoco(i)}
                  onFocus={() => setFoco(i)}
                  onBlur={() => setFoco(null)}
                  onClick={() => onSeleccionar?.(i)}
                  className="cursor-pointer outline-none"
                >
                  {/* Pista: toda la altura, gris claro */}
                  <rect x={cx - grosor / 2} y={8} width={grosor} height={alto - abajo - 8} rx={grosor / 2} style={{ fill: "var(--g-pista)" }} />
                  {/* Área de toque más grande que la barra */}
                  <rect x={cx - paso / 2} y={0} width={paso} height={alto} fill="transparent" />
                  {v !== 0 ? (
                    <rect
                      className="graf-barra"
                      x={cx - grosor / 2}
                      y={yBarra}
                      width={grosor}
                      height={altoBarra}
                      rx={grosor / 2}
                      style={{ fill: relleno, animationDelay: `${i * 40}ms`, stroke: activo === i ? "var(--g-tinta)" : undefined, strokeWidth: activo === i && !destacada ? 2 : 0 }}
                    />
                  ) : null}
                  <text x={cx} y={alto - 8} textAnchor="middle" style={{ fill: destacada ? "var(--g-texto)" : "var(--g-texto-suave)", fontSize: 11.5, fontWeight: destacada ? 700 : 400 }}>
                    {/* Sin espacio (12 meses en celular): solo la inicial, el nombre completo va en el globo y la tabla */}
                    {paso < 28 && /^\p{L}{3,}$/u.test(d.etiqueta) ? d.etiqueta[0].toUpperCase() : d.etiqueta}
                  </text>
                  <title>{`${d.detalle ?? d.etiqueta}: ${formatoLargo(v)}`}</title>
                </g>
              );
            })}
          </svg>
        ) : (
          <p className="grid place-items-center rounded-[16px] text-[13px]" style={{ height: alto, background: "var(--g-pista)", color: "var(--g-texto-suave)" }}>
            Todavía no hay datos.
          </p>
        )}
        {activo !== null && datos[activo] ? (
          <Globo x={ejeAncho + paso * activo + paso / 2} y={Math.min(y(valores[activo]), cero)} ancho={ancho}>
            {formatoLargo(valores[activo])}
            {datos[activo].proyectado ? " · proyectado" : ""}
          </Globo>
        ) : null}
      </div>
    </Grafica>
  );
}
