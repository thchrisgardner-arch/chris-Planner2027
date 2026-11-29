"use client";

/**
 * Recargar (D4 · DEMO): celular, paquete de datos o tarjeta Transmetro.
 * Tres pasos (qué, número y valor, confirmar) y el comprobante. Valida como si fuera de verdad; no mueve dinero.
 */
import { useState } from "react";
import { Bus, Smartphone, Wifi } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { MONTOS_RAPIDOS, OPERADORES, TIPOS_RECARGA, enmascarar, errorMonto, normalizarCelular, normalizarTarjeta, textoDestino, type Operador, type TipoRecarga } from "@/lib/negocio/pagosDemo";
import type { DatosSimulacion, SimulacionPago } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { Comprobante, FilaResumen, FranjaDemo, Historial, Pasos, PieDePaso, PuertaDemo, useSimulaciones } from "./piezas";

const PASOS = ["Qué", "Número y valor", "Confirmar"];
const ICONO: Record<TipoRecarga, React.ReactNode> = { celular: <Smartphone size={22} />, datos: <Wifi size={22} />, transporte: <Bus size={22} /> };

export function Recargar() {
  return (
    <PuertaDemo>
      <Flujo />
    </PuertaDemo>
  );
}

function Flujo() {
  const { datos, adaptador } = useNegocio();
  const { lista, cargar } = useSimulaciones("recarga");
  const [paso, setPaso] = useState(0);
  const [tipo, setTipo] = useState<TipoRecarga>("celular");
  const [operador, setOperador] = useState<Operador>("claro");
  const [numero, setNumero] = useState("");
  const [rapido, setRapido] = useState<string>(String(MONTOS_RAPIDOS[1]));
  const [otro, setOtro] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [hecha, setHecha] = useState<SimulacionPago | null>(null);
  if (!datos) return null;

  const esTarjeta = tipo === "transporte";
  const numeroOk = esTarjeta ? normalizarTarjeta(numero) : normalizarCelular(numero);
  const monto = rapido === "otro" ? leerMonto(otro) : Number(rapido);
  const datosDestino: DatosSimulacion = { recarga: tipo, operador: esTarjeta ? undefined : operador, numero: numeroOk ? enmascarar(numeroOk) : undefined };

  const validarPaso2 = () => {
    const e: Record<string, string> = {};
    if (!numeroOk) e.numero = esTarjeta ? "El número de la tarjeta tiene entre 8 y 16 dígitos." : "Escribe un celular de 10 dígitos que empiece por 3.";
    const m = errorMonto(monto, "recarga");
    if (m) e.monto = m;
    setErrores(e);
    if (!Object.keys(e).length) setPaso(2);
  };

  const recargar = async () => {
    if (!monto) return;
    setEnviando(true);
    try {
      const s = await adaptador.registrarSimulacion(datos.negocio.id, { tipo: "recarga", monto, datos: datosDestino });
      setHecha(s);
      void cargar();
    } catch (e) {
      setErrores({ general: mensajeDeError(e) });
    } finally {
      setEnviando(false);
    }
  };

  const reiniciar = () => {
    setPaso(0);
    setNumero("");
    setRapido(String(MONTOS_RAPIDOS[1]));
    setOtro("");
    setErrores({});
    setHecha(null);
  };

  return (
    <>
      <PageHeader title="Recargar" subtitle="Celular, paquete de datos o tarjeta Transmetro." />
      <div className="mx-auto max-w-2xl">
        <FranjaDemo />
        {hecha ? null : <Pasos actual={paso} nombres={PASOS} />}

        {paso === 0 ? (
          <div className="card p-5 sm:p-6">
            <ul className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="¿Qué quieres recargar?">
              {TIPOS_RECARGA.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={tipo === t.id}
                    onClick={() => setTipo(t.id)}
                    className={cn("focus-ring flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-[14px] p-4 text-left transition-colors", tipo === t.id ? "bg-fg text-on-fg" : "bg-elev hover:bg-line-strong")}
                  >
                    {ICONO[t.id]}
                    <span className="text-[14.5px] font-bold">{t.nombre}</span>
                    <span className={cn("text-[12.5px]", tipo === t.id ? "opacity-80" : "text-muted")}>{t.ayuda}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!esTarjeta ? (
              <div className="mt-5">
                <p className="mb-2 text-[13px] text-muted">Operador</p>
                <ChoiceGroup<Operador> value={operador} onChange={setOperador} options={OPERADORES.map((o) => ({ value: o.id, label: o.nombre }))} />
              </div>
            ) : null}
            <PieDePaso onSeguir={() => setPaso(1)} />
          </div>
        ) : null}

        {paso === 1 ? (
          <div className="card p-5 sm:p-6">
            <Field label={esTarjeta ? "Número de la tarjeta" : "Número de celular"} error={errores.numero}>
              {(id) => <Input id={id} value={numero} inputMode="numeric" autoComplete="off" onChange={(e) => setNumero(e.target.value)} placeholder={esTarjeta ? "Está al respaldo de la tarjeta" : "300 123 4567"} />}
            </Field>
            <div className="mt-5">
              <p className="mb-2 text-[13px] text-muted">Valor</p>
              <ChoiceGroup<string>
                value={rapido}
                onChange={setRapido}
                options={[...MONTOS_RAPIDOS.map((m) => ({ value: String(m), label: formatoMonto(m) })), { value: "otro", label: "Otro valor" }]}
              />
              {rapido === "otro" ? (
                <Field label="¿Cuánto?" hint={monto ? formatoMonto(monto) : "Entre $1.000 y $200.000."} className="mt-3">
                  {(id) => <Input id={id} value={otro} inputMode="numeric" autoComplete="off" onChange={(e) => setOtro(e.target.value)} placeholder="$0" className="text-[20px] font-bold" />}
                </Field>
              ) : null}
              {errores.monto ? <p className="mt-1.5 text-[12px] text-danger">{errores.monto}</p> : null}
            </div>
            <PieDePaso onAtras={() => setPaso(0)} onSeguir={validarPaso2} />
          </div>
        ) : null}

        {paso === 2 && monto && !hecha ? (
          <div className="card p-5 sm:p-6">
            <dl>
              <FilaResumen etiqueta="Recarga">{textoDestino({ tipo: "recarga", datos: datosDestino })}</FilaResumen>
              <FilaResumen etiqueta="Costo">$0</FilaResumen>
              <FilaResumen etiqueta="Valor" fuerte>
                {formatoMonto(monto)}
              </FilaResumen>
            </dl>
            {errores.general ? (
              <p className="mt-2 text-[13px] text-danger" role="alert">
                {errores.general}
              </p>
            ) : null}
            <PieDePaso onAtras={() => setPaso(1)} onSeguir={recargar} textoSeguir={enviando ? "Simulando…" : "Recargar (demo)"} deshabilitado={enviando} />
          </div>
        ) : null}

        {hecha ? (
          <Comprobante
            simulacion={hecha}
            onOtra={reiniciar}
            onAnotada={() => {
              setHecha({ ...hecha, movimiento_id: "anotado" });
              void cargar();
            }}
          />
        ) : null}

        <Historial lista={lista} titulo="Tus últimas recargas de demo" />
      </div>
    </>
  );
}
