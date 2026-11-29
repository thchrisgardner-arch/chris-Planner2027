"use client";

/** 2 · Margen vs. markup (Centavo). Funciona sin login (lista para la web). */
import { useState } from "react";
import { desdeCompraVenta, margenDesdeMarkup, markupDesdeMargen } from "@/lib/calculadoras/margen";
import { CampoNumero, CampoPesos, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, Opciones, fmtPct, fmtPesos, useCalculo } from "./piezas";

type Modo = "precios" | "markup" | "margen";

export function CalcMargen({ pie }: { pie?: React.ReactNode }) {
  const [modo, setModo] = useState<Modo>("precios");
  const [costo, setCosto] = useState(1_000);
  const [precio, setPrecio] = useState(1_500);
  const [porcentaje, setPorcentaje] = useState(50);

  const { resultado: r, error } = useCalculo(() => {
    if (modo === "precios") return desdeCompraVenta(costo, precio);
    if (modo === "markup") return { ganancia: null, markupPct: porcentaje, margenPct: margenDesdeMarkup(porcentaje) };
    return { ganancia: null, margenPct: porcentaje, markupPct: markupDesdeMargen(porcentaje) };
  }, [modo, costo, precio, porcentaje]);

  return (
    <MarcoCalculadora
      personaje="centavo"
      titulo="Margen vs. markup"
      explicacion="No es lo mismo ganar «sobre el costo» que «sobre el precio». Centavo te muestra los dos para que no te confundas al poner precios."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra
              etiqueta="Tu margen (sobre el precio)"
              valor={fmtPct(r.margenPct)}
              ayuda={
                modo === "precios"
                  ? `Comprar a ${fmtPesos(costo)} y vender a ${fmtPesos(precio)} es ${fmtPct(r.markupPct)} sobre el costo, pero ${fmtPct(r.margenPct)} de margen.`
                  : `${fmtPct(r.markupPct)} sobre el costo es lo mismo que ${fmtPct(r.margenPct)} de margen.`
              }
            />
            <Detalle
              filas={[
                ...(r.ganancia !== null ? [{ etiqueta: "Ganas por unidad", valor: fmtPesos(r.ganancia), fuerte: true }] : []),
                { etiqueta: "Sobre el costo (markup)", valor: fmtPct(r.markupPct) },
                { etiqueta: "Sobre el precio (margen)", valor: fmtPct(r.margenPct) },
              ]}
            />
          </>
        )
      }
      avisos={<p>Cuando alguien te dice «gánale el 30 %», pregunta: ¿sobre el costo o sobre el precio? La diferencia es plata.</p>}
    >
      <Opciones
        etiqueta="¿Qué sabes?"
        valor={modo}
        onCambio={setModo}
        opciones={[
          { valor: "precios", nombre: "A cómo compro y a cómo vendo" },
          { valor: "markup", nombre: "El % sobre el costo" },
          { valor: "margen", nombre: "El % de margen" },
        ]}
      />
      {modo === "precios" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoPesos etiqueta="Lo compro a" valor={costo} onCambio={setCosto} />
          <CampoPesos etiqueta="Lo vendo a" valor={precio} onCambio={setPrecio} />
        </div>
      ) : (
        <CampoNumero key={modo} etiqueta={modo === "markup" ? "Porcentaje sobre el costo" : "Margen sobre el precio"} valor={porcentaje} onCambio={setPorcentaje} unidad="%" />
      )}
    </MarcoCalculadora>
  );
}
