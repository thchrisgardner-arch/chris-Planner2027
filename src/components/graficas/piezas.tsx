"use client";

/**
 * Piezas comunes del sistema de gráficas (Parte 3). Puras: reciben datos por props y no conocen
 * ningún espacio más allá del atributo data-graf (que solo cambia el acento).
 */
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/utils/cn";
// Los --char-* (los acentos de cada espacio y la tinta) se definen ahí: las gráficas no dependen de que haya un personaje en pantalla
import "@/components/asistentes/asistentes.css";
import "./graficas.css";

export type EspacioGrafica = "personal" | "negocio";

/** Tabla equivalente (para «Ver como tabla» y lectores de pantalla) */
export interface TablaGrafica {
  columnas: string[];
  filas: (string | number)[][];
}

/** Marco de toda gráfica: role="img" con la conclusión, y «Ver como tabla» */
export function Grafica({
  espacio = "personal",
  resumen,
  tabla,
  titulo,
  accion,
  className,
  children,
}: {
  espacio?: EspacioGrafica;
  /** La conclusión, en una frase: «Ventas de la semana: el sábado fue el mejor día, $412.000» */
  resumen: string;
  tabla?: TablaGrafica;
  titulo?: string;
  /** Algo a la derecha del título (p. ej. el selector de período) */
  accion?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [verTabla, setVerTabla] = useState(false);
  const idTabla = useId();
  return (
    <figure className={cn("graf m-0", className)} data-graf={espacio}>
      {titulo || accion ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {titulo ? <figcaption className="text-[15px] font-bold text-fg">{titulo}</figcaption> : <span />}
          {accion}
        </div>
      ) : null}
      {verTabla && tabla ? (
        <TablaDatos tabla={tabla} id={idTabla} />
      ) : (
        <div role="img" aria-label={resumen} className="graf-aparece">
          {children}
        </div>
      )}
      {tabla ? (
        <button
          type="button"
          onClick={() => setVerTabla(!verTabla)}
          aria-expanded={verTabla}
          aria-controls={idTabla}
          className="focus-ring mt-2 inline-flex cursor-pointer items-center rounded-full text-[12.5px] font-medium text-muted underline-offset-4 hover:text-fg hover:underline"
        >
          {verTabla ? "Ver como gráfica" : "Ver como tabla"}
        </button>
      ) : null}
    </figure>
  );
}

function TablaDatos({ tabla, id }: { tabla: TablaGrafica; id: string }) {
  return (
    <div className="overflow-x-auto" id={id}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {tabla.columnas.map((c, i) => (
              <th key={c} scope="col" className={cn("border-b border-line py-2 font-bold", i ? "text-right" : "text-left")}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tabla.filas.map((f, r) => (
            <tr key={r}>
              {f.map((v, i) => (
                <td key={i} className={cn("border-b border-line py-1.5", i ? "num text-right" : "text-left")}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Textura de rayas diagonales: SIEMPRE significa «proyectado / todavía no ha pasado» */
export function Rayas({ id, angulo = 45 }: { id: string; angulo?: number }) {
  return (
    <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angulo})`}>
      <rect width="7" height="7" style={{ fill: "var(--g-acento-suave)" }} />
      <line x1="0" y1="0" x2="0" y2="7" strokeWidth="3" style={{ stroke: "var(--g-acento)", strokeOpacity: 0.35 }} />
    </pattern>
  );
}

/** Rayas grises para «vacío» (celdas sin nada) */
export function RayasVacio({ id }: { id: string }) {
  return (
    <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="7" style={{ fill: "var(--g-pista)" }} />
      <line x1="0" y1="0" x2="0" y2="7" strokeWidth="2" style={{ stroke: "var(--g-gris)", strokeOpacity: 0.7 }} />
    </pattern>
  );
}

/** Ancho real del contenedor (las gráficas se dibujan a su medida, sin estirar el texto) */
export function useAncho<T extends HTMLElement>(inicial = 320): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(120, Math.round(el.getBoundingClientRect().width)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, ancho];
}

/** Globo con el valor (tooltip) sobre un punto */
export function Globo({ x, y, ancho, children }: { x: number; y: number; ancho: number; children: React.ReactNode }) {
  // Que no se salga por los lados: cerca de un borde se alinea a ese lado, sin moverse del punto
  const lado = x > ancho - 64 ? "der" : x < 64 ? "izq" : "centro";
  const mover = lado === "der" ? "translate(calc(-100% + 14px), -100%)" : lado === "izq" ? "translate(-14px, -100%)" : "translate(-50%, -100%)";
  return (
    <div
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-[12px] px-2.5 py-1.5 text-[12.5px] font-bold shadow-sm"
      style={{ left: x, top: y - 8, transform: mover, background: "var(--g-tinta)", color: "var(--g-fondo)" }}
      role="status"
    >
      {children}
    </div>
  );
}

/** Insignia de variación: ↗ +12 % (sube en «ok», baja en «late»), con flecha además del color */
export function Insignia({ pct, sobreAcento = false, invertir = false }: { pct: number | null; sobreAcento?: boolean; invertir?: boolean }) {
  if (pct === null || !Number.isFinite(pct)) return null;
  const r = Math.round(pct);
  // En gastos, subir es malo: `invertir` cambia el estado (no la flecha)
  const bueno = invertir ? r < 0 : r > 0;
  const estado = r === 0 ? null : bueno ? "ok" : "late";
  return (
    <span
      className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold"
      style={
        sobreAcento
          ? { background: "var(--g-fondo)", color: estado ? `var(--g-${estado}-texto)` : "var(--g-texto)" }
          : { background: estado ? `var(--g-${estado}-suave)` : "var(--g-pista)", color: estado ? `var(--g-${estado}-texto)` : "var(--g-texto)" }
      }
    >
      {r > 0 ? "↗" : r < 0 ? "↘" : "="} {r > 0 ? "+" : r < 0 ? "−" : ""}
      {Math.abs(r).toLocaleString("es-CO")} %
    </span>
  );
}

/** Selector de período en pastillas: «Día · Semana · Mes · Año» */
export function PastillasPeriodo<T extends string>({ valor, opciones, onCambio, etiqueta = "Período" }: { valor: T; opciones: { valor: T; texto: string }[]; onCambio: (v: T) => void; etiqueta?: string }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="inline-flex gap-1 rounded-full p-1" style={{ background: "var(--g-pista)" }}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onCambio(o.valor)}
            className="focus-ring h-8 cursor-pointer rounded-full px-3 text-[12.5px] font-medium transition-colors"
            style={activo ? { background: "var(--g-tinta)", color: "var(--g-fondo)" } : { color: "var(--g-texto)" }}
          >
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
