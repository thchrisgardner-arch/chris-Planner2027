"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, Trash2 } from "lucide-react";
import Link from "@/components/Enlace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Asistente } from "@/components/asistentes/Asistente";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import type { CalculoGuardado } from "@/lib/negocio/tipos";
import type { FnGuardar } from "@/components/calculadoras/Guardar";
import { CalcPrecio } from "@/components/calculadoras/CalcPrecio";
import { CalcMargen } from "@/components/calculadoras/CalcMargen";
import { CalcEquilibrio } from "@/components/calculadoras/CalcEquilibrio";
import { CalcIndependiente } from "@/components/calculadoras/CalcIndependiente";
import { CalcFacturacion } from "@/components/calculadoras/CalcFacturacion";
import { fmtPesos } from "@/components/calculadoras/piezas";
import { todayISO } from "@/utils/dates";
import { fechaCorta } from "../comun";
import { CALCULADORAS, calculadoraPorId, calculadoraPorSlug, type InfoCalculadora } from "./registro";
import { useParametros } from "./useParametros";
import { ValidarIdea } from "./ValidarIdea";
import { EntradaFuentes } from "./EntradaFuentes";
import { CalcMedioPago } from "./CalcMedioPago";
import { CalcCostoEmpleado } from "./CalcCostoEmpleado";
import { CalcRecargos } from "./CalcRecargos";
import { CalcLiquidacion } from "./CalcLiquidacion";
import { CalcCredito } from "./CalcCredito";

/** La Caja de herramientas está apagada en este negocio */
function ModuloApagado() {
  const { datos } = useNegocio();
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-[17px] font-bold">La Caja de herramientas está apagada</p>
      <p className="mt-2 text-[13.5px] text-muted">{puede(datos?.yo.rol, "editar_negocio") ? "Puedes encenderla en «Mi negocio», en la sección de módulos." : "Pídele al dueño del negocio que la encienda."}</p>
      {puede(datos?.yo.rol, "editar_negocio") ? (
        <Link href="/negocio/configuracion" className="focus-ring mt-5 inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
          Ir a «Mi negocio»
        </Link>
      ) : null}
    </div>
  );
}

/* ───────── Lista de calculadoras + cálculos guardados ───────── */

export function Herramientas() {
  const { datos, adaptador } = useNegocio();
  const { toast, confirm } = useFeedback();
  const [guardados, setGuardados] = useState<CalculoGuardado[]>([]);
  const negocioId = datos?.negocio.id;
  const gestor = puede(datos?.yo.rol, "editar_dinero");

  const cargar = useCallback(async () => {
    if (!negocioId || !gestor) return setGuardados([]);
    try {
      setGuardados(await adaptador.calculosGuardados(negocioId));
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  }, [adaptador, negocioId, gestor, toast]);
  useEffect(() => {
    // Los cálculos guardados se leen en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  if (datos && !datos.negocio.modulos_activos.herramientas) return <ModuloApagado />;

  return (
    <>
      <PageHeader title="Caja de herramientas" subtitle="Calculadoras para decidir precios, sueldos y créditos con números claros. Con los valores legales vigentes y sin hojas de cálculo." />
      <EntradaFuentes />
      <ValidarIdea />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CALCULADORAS.map((c) => (
          <li key={c.id}>
            <Link href={`/negocio/herramientas/${c.slug}`} className="card animate-in focus-ring flex h-full items-center gap-4 p-5 transition-colors hover:bg-elev">
              <Asistente id={c.personaje} size={52} decorativo animado={false} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-bold leading-snug">{c.nombre}</span>
                <span className="mt-0.5 block text-[13px] text-muted">{c.ayuda}</span>
              </span>
              <ChevronRight size={18} className="shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>

      {gestor ? (
        <section className="mt-8" aria-labelledby="guardados">
          <h2 id="guardados" className="mb-3 text-[18px] font-bold">
            Tus cálculos guardados
          </h2>
          {guardados.length ? (
            <ul className="card flex flex-col divide-y divide-line p-2">
              {guardados.map((g) => (
                <li key={g.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium">{g.nombre}</p>
                    <p className="text-[12.5px] text-muted">
                      {calculadoraPorId(g.calculadora).nombre} · {fechaCorta(g.created_at)}
                    </p>
                  </div>
                  {resumen(g) ? <p className="num shrink-0 text-[16px] font-bold">{resumen(g)}</p> : null}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Borrar ${g.nombre}`}
                    onClick={async () => {
                      if (!(await confirm({ title: `¿Borrar «${g.nombre}»?`, description: "Solo se borra el cálculo guardado.", confirmLabel: "Borrar", destructive: true }))) return;
                      try {
                        await adaptador.borrarCalculo(g.id);
                        await cargar();
                      } catch (e) {
                        toast(mensajeDeError(e), "error");
                      }
                    }}
                  >
                    <Trash2 size={16} />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card p-6 text-[14px] text-muted">Cuando una calculadora te sirva, toca «Guardar en mi negocio» y la encuentras aquí.</p>
          )}
        </section>
      ) : null}
    </>
  );
}

/** La cifra principal de un cálculo guardado */
function resumen(g: CalculoGuardado): string | null {
  const r = g.resultado as Record<string, number>;
  const v = r.precioSugerido ?? r.ventasMes ?? r.total ?? r.neto;
  return typeof v === "number" ? fmtPesos(v) : null;
}

/* ───────── Una calculadora ───────── */

export function Herramienta() {
  const { slug } = useParams<{ slug: string }>();
  const info = calculadoraPorSlug(slug);
  const { datos } = useNegocio();
  if (!info) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-bold">Esa herramienta no existe</p>
        <Link href="/negocio/herramientas" className="focus-ring mt-5 inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
          Ver todas
        </Link>
      </div>
    );
  }
  if (datos && !datos.negocio.modulos_activos.herramientas) return <ModuloApagado />;
  return <Contenido key={info.id} info={info} />;
}

function Contenido({ info }: { info: InfoCalculadora }) {
  const { datos, adaptador } = useNegocio();
  const { toast } = useFeedback();
  const [fecha, setFecha] = useState(todayISO());
  const { cargando, error, P, faltan } = useParametros(info.claves, fecha);
  const negocioId = datos?.negocio.id;

  const onGuardar: FnGuardar | undefined =
    negocioId && puede(datos?.yo.rol, "editar_dinero")
      ? async (d) => {
          try {
            await adaptador.guardarCalculo(negocioId, { calculadora: info.id, ...d });
            toast("Guardado. Lo encuentras en la Caja de herramientas.");
          } catch (e) {
            toast(mensajeDeError(e), "error");
            throw e;
          }
        }
      : undefined;

  const pie = info.claves.length ? (
    <p>
      Valores legales vigentes el {fechaCorta(fecha)}.{" "}
      <Link href="/negocio/admin/parametros" className="underline underline-offset-4">
        Ver de dónde salen
      </Link>
    </p>
  ) : null;

  return (
    <>
      <Link href="/negocio/herramientas" className="focus-ring mb-3 inline-flex h-9 items-center gap-1.5 rounded-full pr-3 text-[14px] font-medium text-muted hover:text-fg">
        <ArrowLeft size={16} /> Caja de herramientas
      </Link>
      {error ? (
        <div className="card p-6 text-center">
          <p className="text-[15px] font-medium">No se pudieron cargar los valores legales</p>
          <p className="mt-1 text-[13px] text-muted">{error}</p>
        </div>
      ) : cargando ? (
        <div className="card h-[420px] animate-pulse" aria-busy="true" />
      ) : faltan.length ? (
        <div className="card mx-auto max-w-lg p-8 text-center">
          <p className="text-[17px] font-bold">Faltan valores legales para esta fecha</p>
          <p className="mt-2 text-[13.5px] text-muted">
            No hay valor vigente el {fechaCorta(fecha)} para: {faltan.join(", ")}. Preferimos no calcular con un número inventado. Avísale al equipo de Poku Poku.
          </p>
          {fecha !== todayISO() ? (
            <Button className="mt-5" onClick={() => setFecha(todayISO())}>
              Calcular con la fecha de hoy
            </Button>
          ) : null}
        </div>
      ) : (
        <Calculadora info={info} P={P} fecha={fecha} onFecha={setFecha} onGuardar={onGuardar} pie={pie} gastosFijos={gastosFijosMes(datos)} />
      )}
    </>
  );
}

function Calculadora({ info, P, fecha, onFecha, onGuardar, pie, gastosFijos }: { info: InfoCalculadora; P: Record<string, number>; fecha: string; onFecha: (f: string) => void; onGuardar?: FnGuardar; pie: React.ReactNode; gastosFijos?: number }) {
  switch (info.id) {
    case "precio":
      return <CalcPrecio P={P} onGuardar={onGuardar} pie={pie} />;
    case "margen":
      return <CalcMargen pie={pie} />;
    case "equilibrio":
      return <CalcEquilibrio onGuardar={onGuardar} pie={pie} gastosFijosIniciales={gastosFijos} />;
    case "medio_pago":
      return <CalcMedioPago P={P} pie={pie} />;
    case "independiente":
      return <CalcIndependiente P={P} pie={pie} />;
    case "costo_empleado":
      return <CalcCostoEmpleado P={P} pie={pie} onGuardar={onGuardar} />;
    case "recargos":
      return <CalcRecargos P={P} fecha={fecha} onFecha={onFecha} pie={pie} />;
    case "liquidacion":
      return <CalcLiquidacion P={P} fecha={fecha} onFecha={onFecha} pie={pie} />;
    case "facturacion":
      return <CalcFacturacion P={P} pie={pie} />;
    case "credito":
      return <CalcCredito P={P} pie={pie} />;
  }
}

/** Gastos fijos mensuales de la caja (para arrancar el punto de equilibrio con números reales), en pesos */
function gastosFijosMes(datos: ReturnType<typeof useNegocio>["datos"]): number | undefined {
  const movs = datos?.finanzas?.movimientos.filter((m) => m.tipo === "gasto" && m.es_fijo && m.moneda === "COP");
  if (!movs?.length) return undefined;
  const veces = { mensual: 1, quincenal: 2, semanal: 52 / 12, anual: 1 / 12 } as const;
  return Math.round(movs.reduce((t, m) => t + (m.monto / 100) * (m.recurrencia ? veces[m.recurrencia] : 1), 0));
}
