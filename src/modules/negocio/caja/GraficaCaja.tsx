"use client";

/**
 * ¿Me alcanza la plata? Caja proyectada a 30, 60 o 90 días con el sistema de gráficas (LineaArea):
 * todo es proyección (rayas = «todavía no ha pasado»), la franja de «vencido» marca dónde te faltaría y
 * los pagos grandes (nómina, proveedores, impuestos) van como puntos en la línea.
 */
import { useMemo, useState } from "react";
import {
  LineaArea,
  PastillasPeriodo,
  pesosLargos,
} from "@/components/graficas";
import type { Punto } from "@/lib/negocio/caja";
import {
  fechaEje,
  fechaLarga,
  marcadoresCaja,
  pesos,
} from "@/lib/negocio/graficas";

type Horizonte = "30" | "60" | "90";

export function GraficaCaja({ puntos }: { puntos: Punto[] }) {
  const [h, setH] = useState<Horizonte>("30");
  const dias = Number(h);
  const vista = useMemo(() => puntos.slice(0, dias + 1), [puntos, dias]);
  const marcadores = useMemo(() => marcadoresCaja(vista), [vista]);
  const minimo = vista.length
    ? vista.reduce((a, b) => (b.saldo < a.saldo ? b : a))
    : null;
  const final = vista[vista.length - 1];
  const resumen = !final
    ? "Todavía no hay proyección"
    : minimo && minimo.saldo < 0
      ? `En los próximos ${dias} días te faltaría plata: el ${fechaLarga(minimo.fecha)} la caja baja a ${pesosLargos(pesos(minimo.saldo))}`
      : `En ${dias} días tendrías ${pesosLargos(pesos(final.saldo))}; lo más bajo sería ${pesosLargos(pesos(minimo?.saldo ?? 0))}`;
  return (
    <LineaArea
      espacio="negocio"
      titulo="¿Me alcanza la plata?"
      accion={
        <PastillasPeriodo<Horizonte>
          etiqueta="Horizonte"
          valor={h}
          onCambio={setH}
          opciones={[
            { valor: "30", texto: "30 días" },
            { valor: "60", texto: "60 días" },
            { valor: "90", texto: "90 días" },
          ]}
        />
      }
      resumen={resumen}
      puntos={vista.map((p, i) => ({
        etiqueta: i === 0 ? "Hoy" : fechaEje(p.fecha),
        valor: pesos(p.saldo),
        detalle: i === 0 ? "Hoy" : fechaLarga(p.fecha),
      }))}
      indiceHoy={0}
      marcadores={marcadores}
      alto={240}
      textoNegativo="Te faltaría"
    />
  );
}
