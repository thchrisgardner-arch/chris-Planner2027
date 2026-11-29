"use client";

/** 4 · ¿Cuánto me llega de verdad? (Antojo). Tarifas de referencia con fecha, editables por el negocio. */
import { useEffect, useMemo, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { req, type Parametros } from "@/lib/calculadoras/comun";
import { calcularMedioPago } from "@/lib/calculadoras/medioPago";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import type { TarifaNegocio } from "@/lib/negocio/tipos";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CampoNumero, CampoPesos, CampoSelect, CampoSiNo, Cifra, Detalle, ErrorEntrada, MarcoCalculadora, claseBotonAccion, estiloBotonAccion, fmtPct, fmtPesos, useCalculo } from "@/components/calculadoras/piezas";
import { fechaCorta } from "../comun";

export function CalcMedioPago({ P, pie }: { P: Parametros; pie?: React.ReactNode }) {
  const { adaptador, datos } = useNegocio();
  const { toast } = useFeedback();
  const [tarifas, setTarifas] = useState<TarifaNegocio[] | null>(null);
  const [clave, setClave] = useState("datafono_bold");
  const [monto, setMonto] = useState(100_000);
  const [editando, setEditando] = useState<TarifaNegocio | null>(null);
  const negocioId = datos?.negocio.id ?? null;
  const edita = puede(datos?.yo.rol, "editar_dinero");

  const cargar = useMemo(
    () => () =>
      adaptador.tarifasMedioPago(negocioId).then(
        (t) => setTarifas(t),
        (e) => toast(mensajeDeError(e), "error"),
      ),
    [adaptador, negocioId, toast],
  );
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const t = tarifas?.find((x) => x.clave === clave) ?? tarifas?.[0] ?? null;
  const iva = req(P, "iva_general_pct");
  const { resultado: r, error } = useCalculo(() => (t ? calcularMedioPago(monto, t, iva) : null), [monto, t, iva]);

  return (
    <MarcoCalculadora
      personaje="antojo"
      titulo="¿Cuánto me llega de verdad?"
      explicacion="Antes de aceptar tarjeta o link de pago, mira cuánto se queda en el camino y cuánto te llega a ti."
      pie={pie}
      resultado={
        error || !r || !t ? (
          <ErrorEntrada mensaje={error ?? "Cargando tarifas…"} />
        ) : (
          <>
            <Cifra etiqueta="Te llega" valor={fmtPesos(r.neto)} ayuda={r.descuentoTotal ? `Se quedan ${fmtPesos(r.descuentoTotal)} en el camino (${fmtPct(r.costoPct)} de la venta).` : "No te descuentan nada."} />
            <Detalle
              filas={[
                { etiqueta: "Venta", valor: fmtPesos(monto) },
                { etiqueta: `Comisión (${fmtPct(t.pct, 2)}${t.fijo ? ` + ${fmtPesos(t.fijo)}` : ""})`, valor: `−${fmtPesos(r.comision)}` },
                ...(r.ivaComision ? [{ etiqueta: `IVA de la comisión (${fmtPct(iva, 0)})`, valor: `−${fmtPesos(r.ivaComision)}` }] : []),
                ...(r.retenciones ? [{ etiqueta: `Retenciones (${fmtPct(t.retencion_pct, 2)})`, valor: `−${fmtPesos(r.retenciones)}` }] : []),
                { etiqueta: "Te llega", valor: fmtPesos(r.neto), fuerte: true },
              ]}
            />
          </>
        )
      }
      acciones={
        edita && t ? (
          <>
            <Button variant="secondary" onClick={() => setEditando(t)}>
              <Pencil size={16} /> Corregir esta tarifa
            </Button>
            {t.propia ? (
              <Button
                variant="ghost"
                onClick={async () => {
                  try {
                    await adaptador.quitarTarifa(negocioId!, t.clave);
                    await cargar();
                    toast("Volviste a la tarifa de referencia.");
                  } catch (e) {
                    toast(mensajeDeError(e), "error");
                  }
                }}
              >
                <RotateCcw size={16} /> Usar la de referencia
              </Button>
            ) : null}
          </>
        ) : null
      }
      avisos={
        t ? (
          <p>
            {t.propia ? `Tarifa corregida por tu negocio el ${fechaCorta(t.fecha_referencia)}.` : `Tarifa de referencia del ${fechaCorta(t.fecha_referencia)}: ${t.fuente}`} Las comisiones cambian seguido: confírmalas con tu banco o proveedor.
          </p>
        ) : null
      }
    >
      <CampoPesos etiqueta="¿De cuánto es la venta?" valor={monto} onCambio={setMonto} />
      {tarifas ? (
        <CampoSelect etiqueta="¿Cómo te pagan?" valor={t?.clave ?? clave} onCambio={setClave} opciones={tarifas.map((x) => ({ valor: x.clave, nombre: x.propia ? `${x.nombre} (tuya)` : x.nombre }))} />
      ) : null}
      {editando && negocioId ? (
        <EditarTarifa
          tarifa={editando}
          onCerrar={() => setEditando(null)}
          onGuardar={async (nueva) => {
            await adaptador.guardarTarifa(negocioId, nueva);
            await cargar();
            setEditando(null);
            toast("Tarifa guardada para tu negocio.");
          }}
        />
      ) : null}
    </MarcoCalculadora>
  );
}

export function EditarTarifa({ tarifa, onCerrar, onGuardar }: { tarifa: TarifaNegocio; onCerrar: () => void; onGuardar: (t: Omit<TarifaNegocio, "propia" | "fecha_referencia" | "fuente">) => Promise<void> }) {
  const [pct, setPct] = useState(tarifa.pct);
  const [fijo, setFijo] = useState(tarifa.fijo);
  const [iva, setIva] = useState(tarifa.iva_sobre_comision);
  const [ret, setRet] = useState(tarifa.retencion_pct);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      open
      onClose={onCerrar}
      title={`Tu tarifa de ${tarifa.nombre}`}
      description="Pon lo que de verdad te cobra tu proveedor. Queda guardada solo para tu negocio."
      footer={
        <>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <button
            type="button"
            className={claseBotonAccion}
            style={estiloBotonAccion}
            onClick={async () => {
              if (![pct, fijo, ret].every((v) => Number.isFinite(v) && v >= 0) || pct >= 100 || ret >= 100) return setError("Revisa los valores: van de 0 en adelante y los porcentajes, por debajo de 100.");
              try {
                await onGuardar({ clave: tarifa.clave, medio: tarifa.medio, nombre: tarifa.nombre, pct, fijo, iva_sobre_comision: iva, retencion_pct: ret });
              } catch (e) {
                setError(mensajeDeError(e));
              }
            }}
          >
            Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoNumero etiqueta="Comisión" valor={pct} onCambio={setPct} unidad="%" />
          <CampoPesos etiqueta="Valor fijo por venta" valor={fijo} onCambio={setFijo} />
        </div>
        <CampoNumero etiqueta="Retenciones que te descuentan" ayuda="Retefuente, reteIVA o reteICA, en % de la venta. 0 si no te descuentan." valor={ret} onCambio={setRet} unidad="%" />
        <CampoSiNo etiqueta="Me cobran IVA sobre la comisión" valor={iva} onCambio={setIva} />
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
