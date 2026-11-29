"use client";

/** 1 · Precio de venta (Centavo). Funciona sin login (lista para la web). */
import { useState } from "react";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { calcularPrecio } from "@/lib/calculadoras/precio";
import { BarraApilada } from "@/components/graficas";
import { GuardarEnNegocio, type FnGuardar } from "./Guardar";
import { CampoNumero, CampoPesos, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtPesos, useCalculo } from "./piezas";

export const CLAVES_CALC_PRECIO = ["iva_general_pct"] as const;

export function CalcPrecio({ P, onGuardar, pie }: { P: Parametros; onGuardar?: FnGuardar; pie?: React.ReactNode }) {
  const [costo, setCosto] = useState(10_000);
  const [margen, setMargen] = useState(30);
  const [comision, setComision] = useState(0);
  const [iva, setIva] = useState(0);
  const ivaGeneral = req(P, "iva_general_pct");
  const { resultado: r, error } = useCalculo(() => calcularPrecio({ costo, margenPct: margen, comisionPct: comision, ivaPct: iva }), [costo, margen, comision, iva]);

  return (
    <MarcoCalculadora
      personaje="centavo"
      titulo="Precio de venta"
      explicacion="Pon lo que te cuesta y cuánto quieres ganar. Centavo te dice a cómo venderlo para que de verdad te quede plata."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Véndelo a" valor={fmtPesos(r.precioSugerido)} ayuda={`Te quedan ${fmtPesos(r.ganancia)} de ganancia por cada uno.`} />
            <Detalle
              filas={[
                { etiqueta: "Precio exacto sin IVA", valor: fmtPesos(r.precioSinIva) },
                ...(iva > 0 ? [{ etiqueta: `IVA (${iva.toLocaleString("es-CO")} %)`, valor: fmtPesos(r.iva) }] : []),
                { etiqueta: "Precio exacto al cliente", valor: fmtPesos(r.precioConIva) },
                ...(comision > 0 ? [{ etiqueta: "Se va en comisión", valor: fmtPesos(r.comision) }] : []),
                { etiqueta: "Tu ganancia", valor: fmtPesos(r.ganancia), fuerte: true },
              ]}
            />
            <div className="mt-4">
              <BarraApilada
                espacio="negocio"
                titulo="¿A dónde va cada venta?"
                resumen={`De ${fmtPesos(r.precioConIva)}: ${fmtPesos(costo)} es costo y ${fmtPesos(r.ganancia)} te queda de ganancia${r.iva > 0 ? `, ${fmtPesos(r.iva)} de IVA` : ""}${r.comision > 0 ? `, ${fmtPesos(r.comision)} de comisión` : ""}`}
                partes={[
                  { etiqueta: "Costo", valor: costo, tono: "tinta" as const },
                  { etiqueta: "Ganancia", valor: r.ganancia, tono: "acento" as const },
                  ...(r.iva > 0 ? [{ etiqueta: "IVA", valor: r.iva, tono: "destacar" as const }] : []),
                  ...(r.comision > 0 ? [{ etiqueta: "Comisión", valor: r.comision, tono: "acento-suave" as const }] : []),
                ]}
              />
            </div>
          </>
        )
      }
      acciones={
        onGuardar ? (
          <GuardarEnNegocio sugerido="Precio de mi producto" entradas={{ costo, margenPct: margen, comisionPct: comision, ivaPct: iva }} resultado={r ? { ...r } : null} onGuardar={onGuardar} />
        ) : null
      }
      avisos={<p>El «véndelo a» está redondeado a los $100 de arriba, para que sea fácil cobrarlo.</p>}
    >
      <CampoPesos etiqueta="¿Cuánto te cuesta cada uno?" ayuda="Compra, empaque, transporte: todo lo que pagas por una unidad." valor={costo} onCambio={setCosto} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoNumero etiqueta="¿Cuánto quieres ganar?" ayuda="Margen sobre el precio" valor={margen} onCambio={setMargen} unidad="%" />
        <CampoNumero etiqueta="Comisión del pago" ayuda="Datáfono o link. 0 si es efectivo" valor={comision} onCambio={setComision} unidad="%" />
        <CampoNumero etiqueta="IVA que cobras" ayuda={`0 si no cobras IVA (general: ${ivaGeneral.toLocaleString("es-CO")} %)`} valor={iva} onCambio={setIva} unidad="%" />
      </div>
    </MarcoCalculadora>
  );
}
