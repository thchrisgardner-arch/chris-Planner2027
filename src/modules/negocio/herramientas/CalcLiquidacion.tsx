"use client";

/** 8 · Liquidación de un empleado (Tuerca). La indemnización es solo un estimado. */
import { useState } from "react";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { MOTIVOS, calcularLiquidacion, type MotivoSalida, type TipoContrato } from "@/lib/calculadoras/liquidacion";
import { addDays } from "@/utils/dates";
import { CampoFecha, CampoNumero, CampoPesos, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, Opciones, fmtNumero, fmtPesos, useCalculo } from "@/components/calculadoras/piezas";

export function CalcLiquidacion({ P, fecha, onFecha, pie }: { P: Parametros; fecha: string; onFecha: (f: string) => void; pie?: React.ReactNode }) {
  const [salario, setSalario] = useState(req(P, "smlmv"));
  const [ingreso, setIngreso] = useState(addDays(fecha, -300));
  const [motivo, setMotivo] = useState<MotivoSalida>("renuncia");
  const [contrato, setContrato] = useState<TipoContrato>("indefinido");
  const [finPactado, setFinPactado] = useState(addDays(fecha, 60));
  const [tomadas, setTomadas] = useState(0);
  const { resultado: r, error } = useCalculo(
    () => calcularLiquidacion({ salario, fechaIngreso: ingreso, fechaSalida: fecha, motivo, contrato, fechaFinPactada: finPactado, vacacionesTomadas: tomadas }, P),
    [salario, ingreso, fecha, motivo, contrato, finPactado, tomadas, P],
  );

  return (
    <MarcoCalculadora
      personaje="tuerca"
      titulo="Liquidación de un empleado"
      explicacion="Cuando alguien se va, Tuerca calcula lo que le debes: cesantías, intereses, prima y vacaciones que le faltan."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Le debes, aproximadamente" valor={fmtPesos(r.total)} ayuda={`Por ${fmtNumero(r.diasTrabajados)} días trabajados (calendario de 360 días).`} />
            <Detalle
              filas={[
                { etiqueta: `Cesantías (${fmtNumero(r.diasCesantias)} días de este año)`, valor: fmtPesos(r.cesantias) },
                { etiqueta: "Intereses de cesantías", valor: fmtPesos(r.intereses) },
                { etiqueta: `Prima (${fmtNumero(r.diasPrima)} días del semestre)`, valor: fmtPesos(r.prima) },
                { etiqueta: `Vacaciones pendientes (${fmtNumero(r.diasVacaciones, 2)} días)`, valor: fmtPesos(r.vacaciones) },
                ...(r.indemnizacion ? [{ etiqueta: "Indemnización (estimado)", valor: fmtPesos(r.indemnizacion) }] : []),
                { etiqueta: "Total", valor: fmtPesos(r.total), fuerte: true },
              ]}
            />
          </>
        )
      }
      avisos={
        <>
          {motivo === "despido_sin_justa_causa" ? (
            <p className="font-medium">La indemnización es solo un estimado. Depende del contrato, de lo que hayan pactado y de cómo terminó la relación. Antes de despedir a alguien, habla con tu contador o un abogado laboral.</p>
          ) : null}
          <p>Supone que las cesantías de años anteriores ya están en el fondo. Si no, súmalas aparte.</p>
        </>
      }
    >
      <CampoPesos etiqueta="Salario mensual" valor={salario} onCambio={setSalario} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoFecha etiqueta="Entró a trabajar el" valor={ingreso} onCambio={setIngreso} />
        <CampoFecha etiqueta="Su último día es el" valor={fecha} onCambio={(f) => f && onFecha(f)} />
      </div>
      <Opciones etiqueta="¿Por qué se va?" valor={motivo} onCambio={setMotivo} opciones={MOTIVOS.map((m) => ({ valor: m.id, nombre: m.nombre }))} />
      {motivo === "despido_sin_justa_causa" ? (
        <>
          <Opciones etiqueta="Tipo de contrato" valor={contrato} onCambio={setContrato} opciones={[{ valor: "indefinido", nombre: "Indefinido" }, { valor: "fijo", nombre: "A término fijo" }]} />
          {contrato === "fijo" ? <CampoFecha etiqueta="El contrato terminaba el" valor={finPactado} onCambio={setFinPactado} /> : null}
        </>
      ) : null}
      <CampoNumero etiqueta="Días de vacaciones que ya disfrutó" valor={tomadas} onCambio={setTomadas} unidad="días" />
    </MarcoCalculadora>
  );
}
