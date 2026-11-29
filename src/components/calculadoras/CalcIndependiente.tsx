"use client";

/** 5 · Seguridad social del independiente (Tic). Funciona sin login (lista para la web). */
import { useState } from "react";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { calcularIndependiente, type ClaseRiesgo } from "@/lib/calculadoras/independiente";
import { CampoPesos, CampoSelect, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtPesos, useCalculo } from "./piezas";

export { CLAVES_INDEPENDIENTE as CLAVES_CALC_INDEPENDIENTE } from "@/lib/calculadoras/independiente";

const ARL: { valor: string; nombre: string }[] = [
  { valor: "0", nombre: "Sin ARL" },
  { valor: "1", nombre: "Riesgo I (oficina, ventas)" },
  { valor: "2", nombre: "Riesgo II" },
  { valor: "3", nombre: "Riesgo III" },
  { valor: "4", nombre: "Riesgo IV (transporte)" },
  { valor: "5", nombre: "Riesgo V (alturas, construcción)" },
];

export function CalcIndependiente({ P, pie }: { P: Parametros; pie?: React.ReactNode }) {
  const [ingresos, setIngresos] = useState(5_000_000);
  const [costos, setCostos] = useState(0);
  const [arl, setArl] = useState("0");
  const { resultado: r, error } = useCalculo(
    () => calcularIndependiente({ ingresos, costos, arlClase: arl === "0" ? null : (Number(arl) as ClaseRiesgo) }, P),
    [ingresos, costos, arl, P],
  );
  const smlmv = req(P, "smlmv");

  return (
    <MarcoCalculadora
      personaje="tic"
      titulo="Seguridad social del independiente"
      explicacion="Si trabajas por tu cuenta, Tic te dice cuánto pagas de salud y pensión cada mes, y sobre qué base."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Pagas al mes, aproximadamente" valor={fmtPesos(r.total)} ayuda={`Sobre una base (IBC) de ${fmtPesos(r.ibc)}${r.enMinimo ? ": el mínimo que se permite" : r.enTope ? ": el tope máximo" : ""}.`} />
            <Detalle
              filas={[
                { etiqueta: `Salud (${req(P, "salud_independiente_pct").toLocaleString("es-CO")} %)`, valor: fmtPesos(r.salud) },
                { etiqueta: `Pensión (${req(P, "pension_independiente_pct").toLocaleString("es-CO")} %)`, valor: fmtPesos(r.pension) },
                ...(r.fsp ? [{ etiqueta: "Fondo de Solidaridad Pensional", valor: fmtPesos(r.fsp) }] : []),
                ...(r.arl ? [{ etiqueta: "ARL", valor: fmtPesos(r.arl) }] : []),
                { etiqueta: "Total", valor: fmtPesos(r.total), fuerte: true },
              ]}
            />
          </>
        )
      }
      avisos={
        <>
          {r?.noObligado ? <p className="font-medium">Con ingresos netos por debajo de un salario mínimo ({fmtPesos(smlmv)}) no estarías obligado a cotizar como independiente. Si quieres hacerlo, la base sería un mínimo.</p> : null}
          <p>La base es el {req(P, "ibc_independiente_pct").toLocaleString("es-CO")} % de lo que te queda (ingresos menos costos), entre 1 y {req(P, "ibc_maximo_smlmv").toLocaleString("es-CO")} salarios mínimos. Los aportes se redondean a los $100 de arriba, como en la planilla.</p>
        </>
      }
    >
      <CampoPesos etiqueta="¿Cuánto te entra al mes?" ayuda="Lo que facturas o cobras, sin IVA." valor={ingresos} onCambio={setIngresos} />
      <CampoPesos etiqueta="Costos que puedes restar" ayuda="Lo que gastas para poder trabajar. Si no sabes, déjalo en 0." valor={costos} onCambio={setCostos} />
      <CampoSelect etiqueta="ARL" valor={arl} onCambio={setArl} opciones={ARL} />
    </MarcoCalculadora>
  );
}
