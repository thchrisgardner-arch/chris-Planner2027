"use client";

/** 3 · Punto de equilibrio (Cima). Funciona sin login (lista para la web). */
import { useState } from "react";
import { calcularEquilibrio } from "@/lib/calculadoras/equilibrio";
import { LineaArea } from "@/components/graficas";
import { curvaEquilibrio } from "@/lib/calculadoras/equilibrio";
import { GuardarEnNegocio, type FnGuardar } from "./Guardar";
import { CampoNumero, CampoPesos, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtNumero, fmtPesos, useCalculo } from "./piezas";

export function CalcEquilibrio({ onGuardar, pie, gastosFijosIniciales }: { onGuardar?: FnGuardar; pie?: React.ReactNode; gastosFijosIniciales?: number }) {
  const [gastos, setGastos] = useState(gastosFijosIniciales ?? 3_000_000);
  const [precio, setPrecio] = useState(10_000);
  const [costo, setCosto] = useState(6_000);
  const [dias, setDias] = useState(26);
  const { resultado: r, error } = useCalculo(() => calcularEquilibrio({ gastosFijos: gastos, precio, costoVariable: costo, diasAlMes: dias }), [gastos, precio, costo, dias]);

  return (
    <MarcoCalculadora
      personaje="cima"
      titulo="Punto de equilibrio"
      explicacion="Cuánto tienes que vender al mes para cubrir tus gastos. De ahí para arriba, es ganancia."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Necesitas vender al mes" valor={fmtPesos(r.ventasMes)} ayuda={`Son ${fmtNumero(r.unidadesMes)} unidades: unas ${fmtNumero(r.unidadesDia)} por día (${fmtPesos(r.ventasDia)}).`} />
            <Detalle
              filas={[
                { etiqueta: "Cada venta te deja para los gastos", valor: fmtPesos(r.contribucion) },
                { etiqueta: "Unidades al mes", valor: fmtNumero(r.unidadesMes) },
                { etiqueta: "Unidades al día", valor: fmtNumero(r.unidadesDia), fuerte: true },
              ]}
            />
            <div className="mt-4">
              <LineaArea
                espacio="negocio"
                titulo="Lo que te queda según lo que vendas"
                resumen={`Con menos de ${fmtNumero(r.unidadesMes)} unidades al mes pierdes plata; desde ahí, cada unidad te deja ${fmtPesos(r.contribucion)}`}
                puntos={curvaEquilibrio(gastos, r.contribucion, r.unidadesMes).map((p) => ({ etiqueta: fmtNumero(p.unidades), valor: p.ganancia, detalle: `Vendiendo ${fmtNumero(p.unidades)} al mes` }))}
                marcadores={[{ indice: 10, texto: "Punto de equilibrio" }]}
                textoNegativo="Pierdes"
                alto={200}
              />
            </div>
          </>
        )
      }
      acciones={onGuardar ? <GuardarEnNegocio sugerido="Punto de equilibrio" entradas={{ gastosFijos: gastos, precio, costoVariable: costo, diasAlMes: dias }} resultado={r ? { ...r } : null} onGuardar={onGuardar} /> : null}
      avisos={<p>Si vendes muchos productos distintos, usa un precio y un costo promedio.</p>}
    >
      <CampoPesos etiqueta="Gastos fijos del mes" ayuda="Arriendo, servicios, sueldos, internet… lo que pagas vendas o no." valor={gastos} onCambio={setGastos} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoPesos etiqueta="Precio de venta" valor={precio} onCambio={setPrecio} />
        <CampoPesos etiqueta="Te cuesta cada uno" valor={costo} onCambio={setCosto} />
      </div>
      <CampoNumero etiqueta="Días que abres al mes" valor={dias} onCambio={setDias} unidad="días" decimales={false} />
    </MarcoCalculadora>
  );
}
