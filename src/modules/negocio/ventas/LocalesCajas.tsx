"use client";

/**
 * Locales y cajas (D1): cada local con sus cajas, el estado de cada caja (abierta o cerrada y lo que
 * lleva vendido el turno) y el historial de cierres con su cuadre. Lo administran dueño y admin; el
 * contador lo ve en solo lectura.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, LockOpen, MapPin, Pencil, Plus, Store } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { puede } from "@/lib/negocio/permisos";
import { formatoMonto } from "@/lib/negocio/cartera";
import { horaBogota, localesConCajas, textoDiferencia, turnoAbierto, vendidoEnTurno } from "@/lib/negocio/ventas";
import type { CajaParaVender, CajaVenta, Local } from "@/lib/negocio/tipos";
import { fechaCorta, nombreVisible, SoloPara } from "../comun";
import { EtiquetaEstado, claseBotonCobalto, estiloBotonCobalto } from "../ui";
import { ModalAbrirCaja, ModalCerrarCaja } from "./modales";
import { Avatar } from "../PerfilMiembro";
import Link from "@/components/Enlace";

/** D5 · Quién tiene asignado este local (los demás vendedores venden en cualquier caja) */
function Asignados({ localId }: { localId: string }) {
  const { datos } = useNegocio();
  const v = datos?.ventas;
  if (!datos || !v) return null;
  const ids = new Set(v.asignaciones.filter((a) => a.local_id === localId).map((a) => a.miembro_id));
  const personas = datos.miembros.filter((m) => ids.has(m.id) && m.activo !== false);
  if (!personas.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px]">
      <span className="text-muted">Venden aquí:</span>
      {personas.map((m) => (
        <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-bg-2 py-1 pl-1 pr-3">
          <Avatar miembro={m} size={24} />
          {nombreVisible(m.nombre_visible)}
        </span>
      ))}
      <Link href="/negocio/equipo" className="focus-ring rounded-full text-[12.5px] font-medium underline-offset-4 hover:underline">
        Cambiar en Equipo
      </Link>
    </div>
  );
}

export function LocalesCajas() {
  return (
    <SoloPara permiso="ver_dinero">
      <Contenido />
    </SoloPara>
  );
}

function Contenido() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const edita = puede(datos?.yo.rol, "editar_negocio");
  const [cajasVenta, setCajasVenta] = useState<CajaParaVender[]>([]);
  const [local, setLocal] = useState<Local | true | null>(null);
  const [cajaNueva, setCajaNueva] = useState<Local | null>(null);
  const [abrir, setAbrir] = useState<string | null>(null);
  const [cerrar, setCerrar] = useState<CajaParaVender | null>(null);
  const v = datos?.ventas;
  const negocioId = datos?.negocio.id;

  const cargarCajas = useCallback(async () => {
    if (!negocioId || !edita) return;
    try {
      setCajasVenta((await adaptador.mostradorVentas(negocioId)).cajas);
    } catch {
      /* el contador no abre cajas: no hace falta */
    }
  }, [adaptador, negocioId, edita]);
  useEffect(() => {
    // Las cajas para abrir y cerrar se leen en el navegador (nube o demo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarCajas();
  }, [cargarCajas]);

  const grupos = useMemo(() => (v ? localesConCajas(v.locales, v.cajas) : []), [v]);
  const actualizar = async () => {
    await Promise.all([recargar(), cargarCajas()]);
  };
  const nombreDe = (userId: string | null) => nombreVisible(datos?.miembros.find((m) => m.user_id === userId)?.nombre_visible, "Alguien del equipo");

  if (!datos) return null;
  if (!datos.negocio.modulos_activos.caja_dia || !datos.negocio.modulos_activos.varios_locales) {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-[17px] font-bold">{datos.negocio.modulos_activos.caja_dia ? "«Varios locales y cajas» está apagado" : "El módulo de caja del día está apagado"}</p>
        <p className="mt-2 text-[13.5px] text-muted">Enciéndelo en «Mi negocio», en la sección de módulos.</p>
      </div>
    );
  }
  if (!v) return null;
  const cierres = v.turnos.filter((t) => t.cerrado_en).slice(0, 8);
  const nombreCaja = (id: string) => {
    const c = v.cajas.find((x) => x.id === id);
    const l = v.locales.find((x) => x.id === c?.local_id);
    return c ? (v.locales.length > 1 ? `${l?.nombre} · ${c.nombre}` : c.nombre) : "Caja";
  };

  return (
    <>
      <PageHeader title="Locales y cajas" subtitle="Tus puntos de venta, sus cajas y el cuadre de cada turno.">
        {edita ? (
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={() => setLocal(true)}>
            <Plus size={18} /> Nuevo local
          </button>
        ) : null}
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {grupos.map(({ local: l, cajas }) => (
          <section key={l.id} className="card animate-in flex flex-col gap-4 p-5 sm:p-6" aria-labelledby={`local-${l.id}`}>
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
                <Store size={20} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={`local-${l.id}`} className="text-[17px] font-bold">
                  {l.nombre}
                  {!l.activo ? <span className="ml-2 text-[12px] font-normal text-muted">(desactivado)</span> : null}
                </h2>
                {l.direccion ? (
                  <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
                    <MapPin size={13} aria-hidden /> {l.direccion}
                  </p>
                ) : null}
                {l.horario ? <p className="text-[12.5px] text-muted">{l.horario}</p> : null}
              </div>
              {edita ? (
                <Button size="icon-sm" variant="ghost" aria-label={`Editar ${l.nombre}`} onClick={() => setLocal(l)}>
                  <Pencil size={15} />
                </Button>
              ) : null}
            </div>
            <ul className="flex flex-col gap-2">
              {cajas.map((c) => (
                <FilaCaja key={c.id} caja={c} edita={edita} onAbrir={() => setAbrir(c.id)} onCerrar={() => setCerrar(cajasVenta.find((x) => x.caja_id === c.id) ?? null)} nombreDe={nombreDe} />
              ))}
            </ul>
            <Asignados localId={l.id} />
            {edita ? (
              <Button size="sm" variant="ghost" className="self-start" onClick={() => setCajaNueva(l)}>
                <Plus size={15} /> Agregar caja
              </Button>
            ) : null}
          </section>
        ))}
      </div>

      <section className="card animate-in mt-3 p-5 sm:p-6" aria-labelledby="cierres">
        <h2 id="cierres" className="text-[16px] font-bold">
          Últimos cierres
        </h2>
        {cierres.length ? (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {cierres.map((t) => {
              const d = textoDiferencia(t.diferencia);
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[14px]">
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{nombreCaja(t.caja_id)}</span>
                    <span className="block text-[12.5px] text-muted">
                      {fechaCorta(t.cerrado_en)} · {horaBogota(t.abierto_en)} a {horaBogota(t.cerrado_en!)} · cerró {nombreDe(t.cerrado_por)}
                      {t.nota ? ` · «${t.nota}»` : ""}
                    </span>
                  </span>
                  <span className="num text-right text-[13px] text-muted">
                    Contado {formatoMonto(t.contado_efectivo ?? 0)}
                    <span className="block">Esperado {formatoMonto(t.esperado_efectivo ?? 0)}</span>
                  </span>
                  <EtiquetaEstado estado={d.estado}>{d.texto}</EtiquetaEstado>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-[14px] text-muted">Cuando cierres una caja, aquí ves su cuadre: lo contado contra lo esperado.</p>
        )}
      </section>

      {local ? (
        <ModalLocal
          local={local === true ? null : local}
          onClose={() => setLocal(null)}
          onGuardar={async (d) => {
            try {
              if (local === true) {
                const id = await adaptador.crearLocal(datos.negocio.id, d);
                await adaptador.crearCaja(datos.negocio.id, id, "Caja 1");
              } else await adaptador.actualizarLocal(local.id, d);
              await actualizar();
              setLocal(null);
              toast(local === true ? `Listo: «${d.nombre}» con su Caja 1.` : "Local guardado.");
            } catch (e) {
              toast(mensajeDeError(e), "error");
            }
          }}
        />
      ) : null}
      {cajaNueva ? (
        <ModalNombre
          titulo={`Nueva caja en ${cajaNueva.nombre}`}
          inicial={`Caja ${v.cajas.filter((c) => c.local_id === cajaNueva.id).length + 1}`}
          onClose={() => setCajaNueva(null)}
          onGuardar={async (nombre) => {
            try {
              await adaptador.crearCaja(datos.negocio.id, cajaNueva.id, nombre);
              await actualizar();
              setCajaNueva(null);
            } catch (e) {
              toast(mensajeDeError(e), "error");
            }
          }}
        />
      ) : null}
      {abrir ? <ModalAbrirCaja cajas={cajasVenta} cajaInicial={abrir} onClose={() => setAbrir(null)} onListo={() => void actualizar()} /> : null}
      {cerrar ? <ModalCerrarCaja caja={cerrar} varios={v.locales.length > 1} onClose={() => setCerrar(null)} onListo={() => void actualizar()} /> : null}
    </>
  );
}

function FilaCaja({ caja, edita, onAbrir, onCerrar, nombreDe }: { caja: CajaVenta; edita: boolean; onAbrir: () => void; onCerrar: () => void; nombreDe: (u: string | null) => string }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const v = datos!.ventas!;
  const turno = turnoAbierto(caja, v.turnos);
  const vendido = turno ? vendidoEnTurno(turno, v.ventas) : null;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[18px] bg-bg-2 p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card">{turno ? <LockOpen size={16} aria-hidden /> : <Lock size={16} className="text-muted" aria-hidden />}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] font-bold">
          {caja.nombre}
          {!caja.activa ? <span className="ml-2 text-[12px] font-normal text-muted">(desactivada)</span> : null}
        </p>
        <p className="text-[12.5px] text-muted">
          {turno ? `Abierta por ${nombreDe(turno.abierto_por)} desde las ${horaBogota(turno.abierto_en)} · base ${formatoMonto(turno.base_efectivo)}` : "Cerrada"}
        </p>
      </div>
      {vendido ? (
        <p className="num text-right text-[14px] font-bold">
          {formatoMonto(vendido.total)}
          <span className="block text-[11.5px] font-normal text-muted">
            {vendido.cantidad} {vendido.cantidad === 1 ? "venta" : "ventas"} en el turno
          </span>
        </p>
      ) : null}
      {edita && caja.activa ? (
        turno ? (
          <Button size="sm" variant="secondary" onClick={onCerrar}>
            Cerrar caja
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onAbrir}>
            Abrir caja
          </Button>
        )
      ) : null}
      {edita && !turno ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            try {
              await adaptador.actualizarCaja(caja.id, { activa: !caja.activa });
              await recargar();
            } catch (e) {
              toast(mensajeDeError(e), "error");
            }
          }}
        >
          {caja.activa ? "Desactivar" : "Activar"}
        </Button>
      ) : null}
    </li>
  );
}

function ModalLocal({ local, onClose, onGuardar }: { local: Local | null; onClose: () => void; onGuardar: (d: { nombre: string; direccion: string | null; horario: string | null; activo?: boolean }) => Promise<void> }) {
  const [nombre, setNombre] = useState(local?.nombre ?? "");
  const [direccion, setDireccion] = useState(local?.direccion ?? "");
  const [horario, setHorario] = useState(local?.horario ?? "");
  const [activo, setActivo] = useState(local?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      open
      onClose={onClose}
      title={local ? `Editar ${local.nombre}` : "Nuevo local"}
      description={local ? undefined : "Un punto de venta: la tienda, una sucursal, el puesto del Carnaval… Arranca con su Caja 1."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button
            type="button"
            className={claseBotonCobalto}
            style={estiloBotonCobalto}
            onClick={() => {
              if (!nombre.trim()) return setError("Ponle un nombre al local.");
              void onGuardar({ nombre: nombre.trim(), direccion: direccion.trim() || null, horario: horario.trim() || null, ...(local ? { activo } : {}) });
            }}
          >
            Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: Puesto del Carnaval" autoFocus />}</Field>
        <Field label="Dirección (opcional)">{(id) => <Input id={id} value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={160} placeholder="Ej.: Cra. 43 #70-15, Barranquilla" />}</Field>
        <Field label="Horario (opcional)">{(id) => <Input id={id} value={horario} onChange={(e) => setHorario(e.target.value)} maxLength={120} placeholder="Ej.: Lunes a sábado, 7 a. m. a 9 p. m." />}</Field>
        {local ? (
          <label className="flex cursor-pointer items-center gap-3 text-[14px]">
            <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="h-[18px] w-[18px] cursor-pointer accent-[#0a0a0a]" />
            Local activo (si lo desactivas, sus cajas no aparecen para vender)
          </label>
        ) : null}
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function ModalNombre({ titulo, inicial, onClose, onGuardar }: { titulo: string; inicial: string; onClose: () => void; onGuardar: (n: string) => Promise<void> }) {
  const [nombre, setNombre] = useState(inicial);
  return (
    <Modal
      open
      onClose={onClose}
      title={titulo}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} disabled={!nombre.trim()} onClick={() => void onGuardar(nombre.trim())}>
            Guardar
          </button>
        </>
      }
    >
      <Field label="Nombre de la caja">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={40} autoFocus />}</Field>
    </Modal>
  );
}
