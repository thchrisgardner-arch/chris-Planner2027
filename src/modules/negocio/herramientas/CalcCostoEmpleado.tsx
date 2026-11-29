"use client";

/** 6 · Costo real de un empleado (Tuerca). Se puede llevar a la caja como gasto fijo mensual. */
import { useState } from "react";
import { WalletCards } from "lucide-react";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { calcularCostoEmpleado } from "@/lib/calculadoras/costoEmpleado";
import type { ClaseRiesgo } from "@/lib/calculadoras/independiente";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { todayISO } from "@/utils/dates";
import { Button } from "@/components/ui/Button";
import { GuardarEnNegocio, type FnGuardar } from "@/components/calculadoras/Guardar";
import { CampoPesos, CampoSelect, CampoSiNo, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtPct, fmtPesos, useCalculo } from "@/components/calculadoras/piezas";

const ARL = [1, 2, 3, 4, 5].map((c) => ({ valor: String(c), nombre: `Riesgo ${["I (oficina, mostrador)", "II", "III", "IV", "V"][c - 1]}` }));

export function CalcCostoEmpleado({ P, pie, onGuardar }: { P: Parametros; pie?: React.ReactNode; onGuardar?: FnGuardar }) {
  const { adaptador, datos, recargar } = useNegocio();
  const { toast } = useFeedback();
  const smlmv = req(P, "smlmv");
  const [salario, setSalario] = useState(smlmv);
  const [arl, setArl] = useState("1");
  const [exonerado, setExonerado] = useState(false);
  const [agregado, setAgregado] = useState(false);
  const { resultado: r, error } = useCalculo(() => calcularCostoEmpleado({ salario, arlClase: Number(arl) as ClaseRiesgo, exonerado }, P), [salario, arl, exonerado, P]);
  const grupo = (g: "prestaciones" | "aportes") => r?.lineas.filter((l) => l.grupo === g).reduce((t, l) => t + l.valor, 0) ?? 0;

  const agregarACaja = async () => {
    if (!r || !datos) return;
    try {
      await adaptador.crearMovimiento(datos.negocio.id, {
        tipo: "gasto",
        categoria: "Nómina",
        descripcion: `Empleado con salario de ${fmtPesos(salario)} (costo total)`,
        moneda: "COP",
        monto: r.total * 100,
        fecha: todayISO(),
        es_fijo: true,
        recurrencia: "mensual",
      });
      await recargar();
      setAgregado(true);
      toast("Listo: quedó como gasto fijo mensual en tu caja proyectada.");
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <MarcoCalculadora
      personaje="tuerca"
      titulo="Costo real de un empleado"
      explicacion="El salario es solo una parte. Tuerca suma prima, cesantías, vacaciones y aportes para que sepas cuánto te cuesta de verdad."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra etiqueta="Este empleado te cuesta al mes" valor={fmtPesos(r.total)} ayuda={`${fmtPct(r.sobreSalarioPct, 0)} más que el salario.`} />
            <Detalle
              filas={[
                { etiqueta: "Salario", valor: fmtPesos(salario) },
                ...(r.auxilio ? [{ etiqueta: "Auxilio de transporte", valor: fmtPesos(r.auxilio) }] : []),
                { etiqueta: "Prestaciones (prima, cesantías, intereses, vacaciones)", valor: fmtPesos(grupo("prestaciones")) },
                { etiqueta: "Aportes (salud, pensión, ARL, caja, ICBF, SENA)", valor: fmtPesos(grupo("aportes")) },
                { etiqueta: "Total al mes", valor: fmtPesos(r.total), fuerte: true },
              ]}
            />
            <details className="text-[13.5px]">
              <summary className="cursor-pointer font-medium">Ver el detalle</summary>
              <div className="mt-2">
                <Detalle filas={r.lineas.filter((l) => l.valor > 0 || l.grupo === "aportes").map((l) => ({ etiqueta: l.nombre, valor: fmtPesos(l.valor) }))} />
              </div>
            </details>
          </>
        )
      }
      acciones={
        puede(datos?.yo.rol, "editar_dinero") && r ? (
          <>
            <Button variant="secondary" onClick={agregarACaja} disabled={agregado}>
              <WalletCards size={16} /> {agregado ? "Ya está en tu caja" : "Agregar a mi caja como gasto fijo"}
            </Button>
            {onGuardar ? <GuardarEnNegocio sugerido="Costo de un empleado" entradas={{ salario, arlClase: Number(arl), exonerado }} resultado={{ ...r, lineas: r.lineas }} onGuardar={onGuardar} /> : null}
          </>
        ) : null
      }
      avisos={
        <>
          {r?.bajoMinimo ? <p className="font-medium">Ese salario está por debajo del mínimo ({fmtPesos(smlmv)}). Solo es legal si la jornada es parcial.</p> : null}
          {exonerado && r && !r.exoneracionAplica ? <p className="font-medium">La exoneración no aplica: el salario llega a {req(P, "exoneracion_tope_smlmv")} salarios mínimos.</p> : null}
          <p>Fechas para no olvidar: la prima se paga antes del 30 de junio y antes del 20 de diciembre. Las cesantías se consignan al fondo antes del 14 de febrero, y los intereses se le pagan al empleado antes del 31 de enero.</p>
        </>
      }
    >
      <CampoPesos etiqueta="Salario mensual" ayuda={`El mínimo es ${fmtPesos(smlmv)}.`} valor={salario} onCambio={setSalario} />
      <CampoSelect etiqueta="Clase de riesgo (ARL)" valor={arl} onCambio={setArl} opciones={ARL} />
      <CampoSiNo
        etiqueta="Mi negocio tiene la exoneración de aportes"
        ayuda="Para empresas y personas naturales con 2 o más empleados, por salarios de menos de 10 mínimos (no pagas salud del empleador, ICBF ni SENA). Verifícalo con tu contador."
        valor={exonerado}
        onCambio={setExonerado}
      />
    </MarcoCalculadora>
  );
}
