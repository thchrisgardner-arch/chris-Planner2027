"use client";

/** 10 · Crédito: gota a gota vs. formal (Cima). Muestra números, sin juzgar ni recomendar productos. */
import { useState } from "react";
import type { Parametros } from "@/lib/calculadoras/comun";
import { FRECUENCIAS, calcularCredito, type Frecuencia } from "@/lib/calculadoras/credito";
import { CampoNumero, CampoPesos, CampoSelect, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtNumero, fmtPct, fmtPesos, useCalculo } from "@/components/calculadoras/piezas";

/** Enlaces solo informativos (entidades públicas), sin recomendar productos ni intermediar */
const ENLACES = [
  { nombre: "Banca de las Oportunidades: qué es un crédito formal y dónde preguntar", url: "https://www.bancadelasoportunidades.gov.co/" },
  { nombre: "Superintendencia Financiera: consulta si una entidad está vigilada", url: "https://www.superfinanciera.gov.co/" },
  { nombre: "Bancóldex: programas de crédito para micronegocios", url: "https://www.bancoldex.com/" },
];

export function CalcCredito({ P, pie }: { P: Parametros; pie?: React.ReactNode }) {
  const [monto, setMonto] = useState(500_000);
  const [cuota, setCuota] = useState(25_000);
  const [cuotas, setCuotas] = useState(24);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("diaria_sin_domingo");
  const { resultado: r, error } = useCalculo(() => calcularCredito({ monto, cuota, numeroCuotas: cuotas, frecuencia }, P), [monto, cuota, cuotas, frecuencia, P]);

  return (
    <MarcoCalculadora
      personaje="cima"
      titulo="Crédito: gota a gota vs. formal"
      explicacion="Así se ve lo que de verdad pagas por un préstamo. Sirve para el gota a gota, para un crédito del banco o para comparar los dos."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Al final pagas" valor={fmtPesos(r.totalPagado)} ayuda={r.costo > 0 ? `Por ${fmtPesos(monto)} que recibiste: ${fmtPesos(r.costo)} son el costo del préstamo.` : "No estás pagando intereses."} />
            <Detalle
              filas={[
                { etiqueta: "Interés por cuota", valor: fmtPct(r.tasaPeriodo, 2) },
                { etiqueta: "Equivale a una tasa anual de", valor: fmtPct(r.tasaEA, r.tasaEA >= 1000 ? 0 : 1), fuerte: true },
                { etiqueta: "Tasa máxima legal (usura) hoy", valor: fmtPct(r.tasaUsura, 2) },
              ]}
            />
            {r.superaUsura ? (
              <p className="rounded-[16px] bg-bg-2 p-4 text-[14px]">
                Esa tasa es <span className="font-bold">{fmtNumero(r.vecesUsura, r.vecesUsura >= 10 ? 0 : 1)} veces</span> la tasa máxima que la ley permite cobrar. No es tu culpa: muchas veces es la única puerta que se abre rápido. Conocer el número ayuda a buscar salidas.
              </p>
            ) : null}
          </>
        )
      }
      avisos={
        <>
          <p>Poku Poku no presta plata ni recomienda créditos. Estos enlaces son solo para informarte:</p>
          <ul className="flex flex-col gap-1">
            {ENLACES.map((e) => (
              <li key={e.url}>
                <a href={e.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  {e.nombre}
                </a>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <CampoPesos etiqueta="¿Cuánto te entregaron?" ayuda="Lo que de verdad recibiste en la mano." valor={monto} onCambio={setMonto} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoPesos etiqueta="Valor de cada cuota" valor={cuota} onCambio={setCuota} />
        <CampoNumero etiqueta="¿Cuántas cuotas?" valor={cuotas} onCambio={setCuotas} decimales={false} />
      </div>
      <CampoSelect etiqueta="¿Cada cuánto pagas?" valor={frecuencia} onCambio={setFrecuencia} opciones={FRECUENCIAS.map((f) => ({ valor: f.id, nombre: f.nombre }))} />
    </MarcoCalculadora>
  );
}
