"use client";

/** 9 · ¿Debo facturar electrónicamente? (Tic). Funciona sin login (lista para la web). */
import { useState } from "react";
import { CircleAlert, CircleCheck, CircleHelp } from "lucide-react";
import type { Parametros } from "@/lib/calculadoras/comun";
import { evaluarFacturacion, type Respuesta } from "@/lib/calculadoras/facturacion";
import { CampoNumero, CampoPesos, ErrorEntrada, MarcoCalculadora, Opciones, useCalculo } from "./piezas";

export { CLAVES_FACTURACION as CLAVES_CALC_FACTURACION } from "@/lib/calculadoras/facturacion";

const SI_NO: { valor: Respuesta; nombre: string }[] = [
  { valor: "si", nombre: "Sí" },
  { valor: "no", nombre: "No" },
  { valor: "no_se", nombre: "No sé" },
];

// Colores neutros a propósito: estas piezas también van a la web (sin los tokens del espacio Negocio).
// El ícono y el texto dicen el resultado; el color no es la única señal.
const ESTILO = {
  si: { Icono: CircleAlert, fondo: "var(--color-bg-2)", tinta: "var(--color-fg)" },
  no: { Icono: CircleCheck, fondo: "var(--color-bg-2)", tinta: "var(--color-fg)" },
  contador: { Icono: CircleHelp, fondo: "var(--color-bg-2)", tinta: "var(--color-fg)" },
};

export function CalcFacturacion({ P, pie }: { P: Parametros; pie?: React.ReactNode }) {
  const [empresa, setEmpresa] = useState<"si" | "no">("no");
  const [simple, setSimple] = useState<Respuesta>("no");
  const [iva, setIva] = useState<Respuesta>("no");
  const [ingresos, setIngresos] = useState(60_000_000);
  const [locales, setLocales] = useState(1);
  const { resultado: r, error } = useCalculo(
    () => evaluarFacturacion({ esEmpresa: empresa === "si", regimenSimple: simple, responsableIva: iva, ingresosAnio: ingresos, establecimientos: locales }, P),
    [empresa, simple, iva, ingresos, locales, P],
  );
  const e = r ? ESTILO[r.veredicto] : null;

  return (
    <MarcoCalculadora
      personaje="tic"
      titulo="¿Debo facturar electrónicamente?"
      explicacion="Responde cuatro preguntas y Tic te orienta. No reemplaza tu RUT ni a tu contador."
      pie={pie}
      resultado={
        error || !r || !e ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-[20px] p-4" style={{ background: e.fondo, color: e.tinta }}>
              <e.Icono size={28} aria-hidden />
              <p className="figure text-[28px] font-bold leading-tight">{r.titulo}</p>
            </div>
            <ul className="flex flex-col gap-2 text-[14px]">
              {r.razones.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )
      }
      avisos={<p>Si estás obligado, la DIAN tiene una herramienta gratuita para facturar. Tu contador te ayuda a habilitarte.</p>}
    >
      <Opciones etiqueta="¿Tu negocio es una empresa (SAS, sociedad)?" valor={empresa} onCambio={setEmpresa} opciones={[{ valor: "no", nombre: "No, soy persona natural" }, { valor: "si", nombre: "Sí" }]} />
      <Opciones etiqueta="¿Estás en el Régimen Simple?" valor={simple} onCambio={setSimple} opciones={SI_NO} />
      <Opciones etiqueta="¿Eres responsable de IVA (cobras IVA)?" valor={iva} onCambio={setIva} opciones={SI_NO} />
      <CampoPesos etiqueta="¿Cuánto vendiste el año pasado?" ayuda="Si este año ya llevas más, pon lo de este año." valor={ingresos} onCambio={setIngresos} />
      <CampoNumero etiqueta="¿Cuántos locales tienes?" valor={locales} onCambio={setLocales} decimales={false} />
    </MarcoCalculadora>
  );
}
