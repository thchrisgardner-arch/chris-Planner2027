"use client";

/**
 * Costos (D2): cuánto se fue en comisiones este mes, tus tarifas por medio de pago (con plazo de
 * acreditación) y el simulador que compara cuánto te llega por cada medio.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { formatoKpi, formatoMonto } from "@/lib/negocio/cartera";
import { comisionesPorTarifa, simularMedios } from "@/lib/negocio/costos";
import type { TarifaNegocio } from "@/lib/negocio/tipos";
import { CampoPesos, fmtPct, fmtPesos } from "@/components/calculadoras/piezas";
import { cn } from "@/utils/cn";
import { SoloPara, fechaCorta } from "../comun";
import { hoyNegocio } from "../cobros/piezas";
import { EditarTarifa } from "../herramientas/CalcMedioPago";
import { useParametros } from "../herramientas/useParametros";

export function Costos() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos, adaptador } = useNegocio();
  const { toast } = useFeedback();
  const [tarifas, setTarifas] = useState<TarifaNegocio[] | null>(null);
  const [editar, setEditar] = useState<TarifaNegocio | null>(null);
  const [monto, setMonto] = useState(100_000);
  const hoy = hoyNegocio();
  const { P } = useParametros(["iva_general_pct"], hoy);
  const iva = P.iva_general_pct ?? 19;
  const negocioId = datos?.negocio.id ?? null;
  const edita = puede(datos?.yo.rol, "editar_dinero");

  const cargar = useCallback(async () => {
    try {
      setTarifas(await adaptador.tarifasMedioPago(negocioId));
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  }, [adaptador, negocioId, toast]);
  useEffect(() => {
    // Las tarifas se leen en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const mes = useMemo(() => {
    if (!datos?.ventas || !tarifas) return null;
    return comisionesPorTarifa(datos.ventas.ventas, tarifas, `${hoy.slice(0, 7)}-01`, hoy);
  }, [datos, tarifas, hoy]);
  const simulacion = useMemo(() => (tarifas ? simularMedios(monto, tarifas, iva) : []), [tarifas, monto, iva]);
  const mejor = simulacion[0]?.neto ?? 0;

  return (
    <>
      <PageHeader title="Costos" subtitle="Lo que te cobran por recibir pagos: cuánto se fue este mes, tus tarifas y cuánto te llega por cada medio." />

      <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="card animate-in p-5 sm:p-6 xl:col-span-5" aria-labelledby="comisiones-mes">
          <h2 id="comisiones-mes" className="text-[16px] font-bold">
            En comisiones este mes
          </h2>
          <p className={cn("figure mt-4 whitespace-nowrap text-[32px] font-bold sm:text-[44px]", !mes?.comision && "text-dim")} title={formatoMonto(mes?.comision ?? 0)}>
            {formatoKpi(mes?.comision ?? 0)}
          </p>
          <p className="mt-2 text-[13.5px] text-muted">
            {mes?.vendido ? `De ${formatoMonto(mes.vendido)} en ventas: ${fmtPct((mes.comision / mes.vendido) * 100)} se quedó en el camino.` : "Cuando registres ventas con tarjeta o link, aquí ves cuánto te cuestan."}
          </p>
          {mes?.filas.length ? (
            <ul className="mt-4 flex flex-col divide-y divide-line">
              {mes.filas.map((f) => (
                <li key={f.clave} className="flex items-baseline justify-between gap-3 py-2 text-[13.5px]">
                  <span className="min-w-0">
                    {f.nombre}
                    <span className="block text-[12px] text-muted">
                      {f.cantidad} {f.cantidad === 1 ? "venta" : "ventas"} · {formatoMonto(f.vendido)}
                    </span>
                  </span>
                  <span className="num shrink-0 text-right font-bold">
                    {formatoMonto(f.comision)}
                    <span className="block text-[11.5px] font-normal text-muted">{fmtPct(f.pct)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="card animate-in flex flex-col gap-4 p-5 sm:p-6 xl:col-span-7" aria-labelledby="simular">
          <div>
            <h2 id="simular" className="text-[16px] font-bold">
              Simular: ¿cuánto te llega?
            </h2>
            <p className="mt-1 text-[13.5px] text-muted">La misma venta, por cada medio de pago, de lo que más te deja a lo que menos.</p>
          </div>
          <div className="max-w-[280px]">
            <CampoPesos etiqueta="Valor de la venta" valor={monto} onCambio={setMonto} />
          </div>
          {simulacion.length ? (
            <ul className="flex flex-col gap-1.5">
              {simulacion.map((s) => (
                <li key={s.tarifa.clave} className="flex items-center gap-3 rounded-[14px] bg-bg-2 px-3 py-2">
                  <span className="min-w-0 flex-1 text-[13.5px]">
                    {s.tarifa.nombre}
                    <span className="block text-[12px] text-muted">{s.descuento ? `Se van ${fmtPesos(s.descuento)} (${fmtPct(s.costoPct)})` : "Sin costo"}</span>
                  </span>
                  <span className="num shrink-0 text-right text-[15px] font-bold">
                    {fmtPesos(s.neto)}
                    {s.neto < mejor ? <span className="block text-[11.5px] font-normal text-muted">{fmtPesos(mejor - s.neto)} menos</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-[12.5px] text-muted">
            Si tu cliente paga con tarjeta de crédito a cuotas, el banco le financia las cuotas a él: a ti te llega lo mismo que en una sola cuota, según tu tarifa. En Mercado Pago, si esperas 7 o 14 días para recibir la plata, la comisión baja.
          </p>
        </section>
      </div>

      <section className="card animate-in p-5 sm:p-6" aria-labelledby="tarifas">
        <h2 id="tarifas" className="text-[16px] font-bold">
          Tus tarifas
        </h2>
        <p className="mt-1 text-[13.5px] text-muted">De referencia, con su fecha. Corrígelas con lo que de verdad te cobra tu proveedor: así las ventas y la caja cuadran con lo que te llega.</p>
        {tarifas ? (
          <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
            {tarifas.map((t) => (
              <li key={t.clave} className="flex items-center gap-3 rounded-[18px] bg-bg-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium">
                    {t.nombre}
                    {t.propia ? <span className="ml-1.5 text-[12px] font-normal text-muted">(tuya)</span> : null}
                  </p>
                  <p className="text-[12.5px] text-muted">
                    {t.pct || t.fijo ? `${t.pct.toLocaleString("es-CO")} %${t.fijo ? ` + ${fmtPesos(t.fijo)}` : ""}${t.iva_sobre_comision ? " + IVA" : ""}${t.retencion_pct ? ` · retención ${t.retencion_pct.toLocaleString("es-CO")} %` : ""}` : "Sin costo"} ·{" "}
                    {t.propia ? `corregida el ${fechaCorta(t.fecha_referencia)}` : `referencia del ${fechaCorta(t.fecha_referencia)}`}
                  </p>
                </div>
                {edita ? (
                  <>
                    <Button size="icon-sm" variant="ghost" aria-label={`Corregir ${t.nombre}`} onClick={() => setEditar(t)}>
                      <Pencil size={15} />
                    </Button>
                    {t.propia ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Volver a la tarifa de referencia de ${t.nombre}`}
                        onClick={async () => {
                          try {
                            await adaptador.quitarTarifa(negocioId!, t.clave);
                            await cargar();
                          } catch (e) {
                            toast(mensajeDeError(e), "error");
                          }
                        }}
                      >
                        <RotateCcw size={15} />
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 h-40 animate-pulse rounded-[18px] bg-bg-2" aria-busy="true" />
        )}
      </section>

      {editar && negocioId ? (
        <EditarTarifa
          tarifa={editar}
          onCerrar={() => setEditar(null)}
          onGuardar={async (nueva) => {
            await adaptador.guardarTarifa(negocioId, nueva);
            await cargar();
            setEditar(null);
            toast("Tarifa guardada para tu negocio.");
          }}
        />
      ) : null}
    </>
  );
}
