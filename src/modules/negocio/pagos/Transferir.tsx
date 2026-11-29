"use client";

/**
 * Transferir (D4 · DEMO): a una llave Bre-B, a una cuenta o a un colaborador del negocio.
 * Cuatro pasos (a quién, cuánto, confirmar, comprobante). Valida como si fuera de verdad; no mueve dinero.
 */
import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChoiceGroup, Field, Input } from "@/components/ui/Field";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { formatoMonto, leerMonto } from "@/lib/negocio/cartera";
import { BANCOS, DOBLE_CONFIRMACION, NOMBRE_LLAVE, enmascarar, errorMonto, textoDestino, tipoLlave, validarCuenta, type CuentaDestino, type DestinoTransferencia } from "@/lib/negocio/pagosDemo";
import type { DatosSimulacion, SimulacionPago } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { nombreVisible } from "../comun";
import { useCaja } from "../caja/Caja";
import { Avatar } from "../PerfilMiembro";
import { Comprobante, FilaResumen, FranjaDemo, Historial, Pasos, PieDePaso, PuertaDemo, claseSelect, useSimulaciones } from "./piezas";

const PASOS = ["A quién", "Cuánto", "Confirmar", "Comprobante"];

export function Transferir() {
  return (
    <PuertaDemo>
      <Flujo />
    </PuertaDemo>
  );
}

function Flujo() {
  const { datos, adaptador } = useNegocio();
  const caja = useCaja(datos);
  const { lista, cargar } = useSimulaciones("transferencia");
  const [paso, setPaso] = useState(0);
  const [destino, setDestino] = useState<DestinoTransferencia>("llave");
  const [llave, setLlave] = useState("");
  const [nombre, setNombre] = useState("");
  const [colaborador, setColaborador] = useState<string | null>(null);
  const [cuenta, setCuenta] = useState<CuentaDestino>({ banco: "", tipo: "ahorros", numero: "", titular: "" });
  const [montoTxt, setMontoTxt] = useState("");
  const [concepto, setConcepto] = useState("");
  const [revisado, setRevisado] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [hecha, setHecha] = useState<SimulacionPago | null>(null);
  if (!datos) return null;

  const companeros = datos.miembros.filter((m) => m.activo !== false && m.id !== datos.yo.id);
  const elegido = companeros.find((m) => m.id === colaborador) ?? null;
  const llaveOk = tipoLlave(llave);
  const monto = leerMonto(montoTxt);
  const doble = (monto ?? 0) > DOBLE_CONFIRMACION;

  /** Lo que se guarda (números enmascarados) */
  const datosDestino = (): DatosSimulacion => {
    const base = { concepto: concepto.trim() || undefined };
    if (destino === "cuenta") return { ...base, destino, banco: cuenta.banco, tipo_cuenta: cuenta.tipo, numero: enmascarar(cuenta.numero), titular: cuenta.titular.trim() };
    const llaveVisible = llaveOk ? (llaveOk.tipo === "celular" || llaveOk.tipo === "documento" ? enmascarar(llaveOk.valor) : llaveOk.valor) : "";
    const titular = destino === "contacto" ? nombreVisible(elegido?.nombre_visible) : nombre.trim() || undefined;
    return { ...base, destino, llave: llaveVisible, tipo_llave: llaveOk?.tipo, titular };
  };

  const validarPaso1 = () => {
    const e: Record<string, string> = {};
    if (destino === "contacto" && !elegido) e.colaborador = "Elige a quién le transfieres.";
    if (destino !== "cuenta" && !llaveOk) e.llave = "Revisa la llave: celular, correo, documento o una alfanumérica que empiece por @.";
    if (destino === "cuenta") Object.assign(e, validarCuenta(cuenta));
    setErrores(e);
    if (!Object.keys(e).length) setPaso(1);
  };

  const validarPaso2 = () => {
    const m = errorMonto(monto, "transferencia");
    setErrores(m ? { monto: m } : {});
    if (!m) {
      setRevisado(false);
      setPaso(2);
    }
  };

  const transferir = async () => {
    if (!monto) return;
    if (doble && !revisado) return setErrores({ revisado: "Confirma que revisaste el destino y el valor." });
    setEnviando(true);
    try {
      const s = await adaptador.registrarSimulacion(datos.negocio.id, { tipo: "transferencia", monto, datos: datosDestino() });
      setHecha(s);
      setPaso(3);
      void cargar();
    } catch (e) {
      setErrores({ general: mensajeDeError(e) });
    } finally {
      setEnviando(false);
    }
  };

  const reiniciar = () => {
    setPaso(0);
    setLlave("");
    setNombre("");
    setColaborador(null);
    setCuenta({ banco: "", tipo: "ahorros", numero: "", titular: "" });
    setMontoTxt("");
    setConcepto("");
    setErrores({});
    setHecha(null);
  };

  const resumen = { tipo: "transferencia" as const, datos: datosDestino() };

  return (
    <>
      <PageHeader title="Transferir" subtitle="A una llave Bre-B, a una cuenta o a alguien de tu equipo." />
      <div className="mx-auto max-w-2xl">
        <FranjaDemo />
        <Pasos actual={paso} nombres={PASOS} />

        {paso === 0 ? (
          <div className="card p-5 sm:p-6">
            <ChoiceGroup<DestinoTransferencia>
              value={destino}
              onChange={(v) => {
                setDestino(v);
                setErrores({});
              }}
              options={[
                { value: "llave", label: "Llave Bre-B" },
                { value: "cuenta", label: "Cuenta bancaria" },
                { value: "contacto", label: "Alguien del equipo" },
              ]}
            />
            <div className="mt-5 flex flex-col gap-4">
              {destino === "contacto" ? (
                <div>
                  <p className="mb-2 text-[13px] text-muted">¿A quién?</p>
                  {companeros.length ? (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {companeros.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            onClick={() => setColaborador(m.id)}
                            aria-pressed={colaborador === m.id}
                            className={cn("focus-ring flex w-full cursor-pointer items-center gap-3 rounded-[14px] p-3 text-left transition-colors", colaborador === m.id ? "bg-fg text-on-fg" : "bg-elev hover:bg-line-strong")}
                          >
                            <Avatar miembro={m} size={36} />
                            <span className="min-w-0">
                              <span className="block text-[14.5px] font-medium">{nombreVisible(m.nombre_visible)}</span>
                              {m.cargo ? <span className={cn("block text-[12.5px]", colaborador === m.id ? "opacity-80" : "text-muted")}>{m.cargo}</span> : null}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[14px] text-muted">Todavía no hay más personas en tu equipo.</p>
                  )}
                  {errores.colaborador ? <p className="mt-1.5 text-[12px] text-danger">{errores.colaborador}</p> : null}
                  <p className="mt-2 text-[12px] text-dim">Los proveedores llegan con el módulo de inventario.</p>
                </div>
              ) : null}

              {destino !== "cuenta" ? (
                <Field label={destino === "contacto" ? "Su llave Bre-B" : "Llave Bre-B"} error={errores.llave} hint={llaveOk ? `Llave reconocida: ${NOMBRE_LLAVE[llaveOk.tipo]}` : "Celular, correo, documento o una alfanumérica como @minegocio."}>
                  {(id) => <Input id={id} value={llave} onChange={(e) => setLlave(e.target.value)} autoComplete="off" placeholder="Ej.: 300 123 4567 o @elprado" />}
                </Field>
              ) : null}

              {destino === "llave" ? (
                <Field label="Nombre de quien recibe (opcional)" hint="Con la conexión real, el banco mostraría el nombre del titular de la llave.">
                  {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} />}
                </Field>
              ) : null}

              {destino === "cuenta" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Banco" error={errores.banco}>
                    {(id) => (
                      <select id={id} value={cuenta.banco} onChange={(e) => setCuenta({ ...cuenta, banco: e.target.value })} className={claseSelect}>
                        <option value="">Elige el banco</option>
                        {BANCOS.map((b) => (
                          <option key={b}>{b}</option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] text-muted">Tipo de cuenta</span>
                    <ChoiceGroup<CuentaDestino["tipo"]> value={cuenta.tipo} onChange={(v) => setCuenta({ ...cuenta, tipo: v })} options={[{ value: "ahorros", label: "Ahorros" }, { value: "corriente", label: "Corriente" }]} />
                  </div>
                  <Field label="Número de cuenta" error={errores.numero}>
                    {(id) => <Input id={id} value={cuenta.numero} inputMode="numeric" autoComplete="off" onChange={(e) => setCuenta({ ...cuenta, numero: e.target.value })} />}
                  </Field>
                  <Field label="Titular" error={errores.titular}>
                    {(id) => <Input id={id} value={cuenta.titular} maxLength={60} onChange={(e) => setCuenta({ ...cuenta, titular: e.target.value })} />}
                  </Field>
                </div>
              ) : null}
            </div>
            <PieDePaso onSeguir={validarPaso1} />
          </div>
        ) : null}

        {paso === 1 ? (
          <div className="card p-5 sm:p-6">
            <p className="text-[13.5px] text-muted">Para {textoDestino(resumen)}</p>
            <Field label="Valor" error={errores.monto} hint={monto ? formatoMonto(monto) : "Entre $1.000 y $10.000.000."} className="mt-4">
              {(id) => <Input id={id} value={montoTxt} inputMode="numeric" autoComplete="off" onChange={(e) => setMontoTxt(e.target.value)} placeholder="$0" className="h-16 text-[28px] font-bold" />}
            </Field>
            {caja ? (
              <p className="mt-2 text-[13px] text-muted">
                Disponible en caja: <strong className="font-bold text-fg">{formatoMonto(caja.disponible)}</strong> (solo como referencia)
              </p>
            ) : null}
            <Field label="Concepto (opcional)" className="mt-4">
              {(id) => <Input id={id} value={concepto} maxLength={80} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej.: Pedido de la semana" />}
            </Field>
            <PieDePaso onAtras={() => setPaso(0)} onSeguir={validarPaso2} />
          </div>
        ) : null}

        {paso === 2 && monto ? (
          <div className="card p-5 sm:p-6">
            <dl>
              <FilaResumen etiqueta="Para">{textoDestino(resumen)}</FilaResumen>
              <FilaResumen etiqueta="Cómo">{destino === "cuenta" ? "Transferencia a cuenta" : "Bre-B, llega al instante"}</FilaResumen>
              {concepto.trim() ? <FilaResumen etiqueta="Concepto">{concepto.trim()}</FilaResumen> : null}
              <FilaResumen etiqueta="Costo">{destino === "cuenta" ? "El que cobre tu banco" : "$0 con Bre-B"}</FilaResumen>
              <FilaResumen etiqueta="Valor" fuerte>
                {formatoMonto(monto)}
              </FilaResumen>
            </dl>
            {doble ? (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[14px] bg-elev p-4 text-[14px]">
                <input type="checkbox" checked={revisado} onChange={(e) => setRevisado(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--color-fg)]" />
                <span>
                  Es un valor alto. Confirmo que revisé el destino y los <strong className="font-bold">{formatoMonto(monto)}</strong>.
                </span>
              </label>
            ) : null}
            {errores.revisado || errores.general ? (
              <p className="mt-2 text-[13px] text-danger" role="alert">
                {errores.revisado ?? errores.general}
              </p>
            ) : null}
            <PieDePaso onAtras={() => setPaso(1)} onSeguir={transferir} textoSeguir={enviando ? "Simulando…" : "Transferir (demo)"} deshabilitado={enviando || (doble && !revisado)} />
          </div>
        ) : null}

        {paso === 3 && hecha ? (
          <Comprobante
            simulacion={hecha}
            onOtra={reiniciar}
            onAnotada={() => {
              setHecha({ ...hecha, movimiento_id: "anotado" });
              void cargar();
            }}
          />
        ) : null}

        <Historial lista={lista} titulo="Tus últimas transferencias de demo" />
      </div>
    </>
  );
}
