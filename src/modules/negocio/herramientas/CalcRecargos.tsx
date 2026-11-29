"use client";

/** 7 · Domingos, festivos, nocturnos y horas extra (Tic). Los recargos salen de la fecha del trabajo. */
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { TIPOS_HORA, calcularRecargos, type LineaRecargo, type TipoHora } from "@/lib/calculadoras/recargos";
import { Button } from "@/components/ui/Button";
import { CampoFecha, CampoNumero, CampoPesos, CampoSelect, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, fmtNumero, fmtPct, fmtPesos, useCalculo } from "@/components/calculadoras/piezas";
import { formatoParametro } from "@/lib/negocio/parametros";

type Linea = LineaRecargo & { id: number };

export function CalcRecargos({ P, fecha, onFecha, pie }: { P: Parametros; fecha: string; onFecha: (f: string) => void; pie?: React.ReactNode }) {
  const smlmv = req(P, "smlmv");
  const [salario, setSalario] = useState(smlmv);
  const [lineas, setLineas] = useState<Linea[]>([{ id: 1, tipo: "dominical", personas: 2, dias: 3, horasPorDia: 8 }]);
  const { resultado: r, error } = useCalculo(() => calcularRecargos(salario, lineas, P), [salario, lineas, P]);
  const cambiar = (id: number, c: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.id === id ? { ...l, ...c } : l)));
  const nombreTipo = (t: TipoHora) => TIPOS_HORA.find((x) => x.id === t)!.nombre;

  return (
    <MarcoCalculadora
      personaje="tic"
      titulo="Domingos, festivos y horas extra"
      explicacion="Para planear turnos de Carnaval, Navidad o noches largas: Tic calcula cuánto suman los recargos con la ley vigente en esa fecha."
      pie={pie}
      resultado={
        error || !r ? (
          <ErrorEntrada mensaje={error ?? "Completa los datos."} />
        ) : (
          <>
            <Cifra
              etiqueta="Te cuesta, además del salario"
              valor={fmtPesos(r.total)}
              ayuda={lineas.length === 1 ? `${fmtNumero(lineas[0].dias)} ${lineas[0].dias === 1 ? "día" : "días"} con ${fmtNumero(lineas[0].personas)} ${lineas[0].personas === 1 ? "persona" : "personas"}, ${fmtNumero(lineas[0].horasPorDia, 1)} horas cada día.` : undefined}
            />
            <Detalle
              filas={[
                { etiqueta: "Valor de la hora ordinaria", valor: fmtPesos(r.valorHora) },
                ...r.lineas.map((l) => ({ etiqueta: `${nombreTipo(l.tipo)} · ${fmtNumero(l.horas, 1)} h × ${fmtPct(l.factor * 100, 0)}`, valor: fmtPesos(l.valor) })),
                { etiqueta: "Total", valor: fmtPesos(r.total), fuerte: true },
              ]}
            />
          </>
        )
      }
      avisos={
        <>
          <p>
            Vigente el {fecha.split("-").reverse().join("/")}: recargo dominical o festivo del {fmtPct(req(P, "recargo_dominical_pct"), 0)}, nocturno del {fmtPct(req(P, "recargo_nocturno_pct"), 0)} (de {formatoParametro({ valor: req(P, "inicio_jornada_nocturna"), unidad: "hora" })} a {formatoParametro({ valor: req(P, "fin_jornada_nocturna"), unidad: "hora" })}) y la hora sale de dividir el salario entre {fmtNumero(req(P, "horas_mes_divisor"))} horas.
          </p>
          <p>Dentro de la jornada solo se suma el recargo: la hora ya está en el salario. Si alguien trabaja domingos seguido, también le corresponde un día de descanso compensatorio.</p>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoPesos etiqueta="Salario mensual de cada persona" valor={salario} onCambio={setSalario} />
        <CampoFecha etiqueta="¿Cuándo es el trabajo?" ayuda="Los recargos cambian por fecha." valor={fecha} onCambio={(f) => f && onFecha(f)} />
      </div>
      {lineas.map((l, i) => (
        <fieldset key={l.id} className="flex flex-col gap-3 rounded-[20px] bg-bg-2 p-4">
          <legend className="sr-only">Turno {i + 1}</legend>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <CampoSelect etiqueta={`Turno ${i + 1}`} valor={l.tipo} onCambio={(tipo) => cambiar(l.id, { tipo })} opciones={TIPOS_HORA.map((t) => ({ valor: t.id, nombre: t.nombre }))} />
              <p className="mt-1.5 text-[12px] text-dim">{TIPOS_HORA.find((t) => t.id === l.tipo)!.dentroJornada ? "Dentro de la jornada: solo se suma el recargo." : "Hora extra: se paga completa, con su recargo."}</p>
            </div>
            {lineas.length > 1 ? (
              <Button size="icon-sm" variant="ghost" aria-label={`Quitar el turno ${i + 1}`} onClick={() => setLineas((ls) => ls.filter((x) => x.id !== l.id))}>
                <Trash2 size={16} />
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <CampoNumero etiqueta="Personas" valor={l.personas} onCambio={(personas) => cambiar(l.id, { personas })} decimales={false} />
            <CampoNumero etiqueta="Días" valor={l.dias} onCambio={(dias) => cambiar(l.id, { dias })} decimales={false} />
            <CampoNumero etiqueta="Horas al día" valor={l.horasPorDia} onCambio={(horasPorDia) => cambiar(l.id, { horasPorDia })} />
          </div>
        </fieldset>
      ))}
      <Button variant="secondary" className="self-start" onClick={() => setLineas((ls) => [...ls, { id: Math.max(...ls.map((x) => x.id)) + 1, tipo: "extra_diurna", personas: 1, dias: 1, horasPorDia: 2 }])}>
        <Plus size={16} /> Agregar otro turno
      </Button>
    </MarcoCalculadora>
  );
}
