"use client";

/** «Cerrar el día» (simplificación, punto 5): resumen de Centavo y «Compartir por WhatsApp». */
import { useMemo } from "react";
import { Lock, MessageCircle } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { enlaceWhatsApp, formatoMonto } from "@/lib/negocio/cartera";
import { cierreDelDia, frasesCierre, mensajeCierre } from "@/lib/negocio/cierreDia";
import { filasFiado } from "@/lib/negocio/fiado";
import { nombreMedio } from "@/lib/negocio/ventas";
import type { CajaParaVender } from "@/lib/negocio/tipos";
import { hoyNegocio } from "../cobros/piezas";
import { useCaja } from "../caja/Caja";

export function ModalCerrarDia({ cajasAbiertas, onClose, onCerrarCaja }: { cajasAbiertas: CajaParaVender[]; onClose: () => void; onCerrarCaja: (c: CajaParaVender) => void }) {
  const { datos } = useNegocio();
  const caja = useCaja(datos);
  const hoy = hoyNegocio();
  const cierre = useMemo(() => {
    if (!datos?.ventas) return null;
    const fiados = datos.fiado && datos.cartera && datos.negocio.modulos_activos.fiado ? filasFiado(datos.fiado, datos.cartera.clientes, hoy) : [];
    return cierreDelDia(datos.ventas.ventas, fiados, caja?.eventos ?? [], caja?.disponible ?? null, hoy);
  }, [datos, caja, hoy]);
  if (!datos || !cierre) return null;
  const medios = cierre.ventas.porMedio.filter((m) => m.total > 0).sort((a, b) => b.total - a.total);

  return (
    <Modal open onClose={onClose} title="Cerrar el día" description="Lo que pasó hoy, contado por Centavo.">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-[18px] p-4" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
          <Asistente id="centavo" size={56} decorativo animado pose={cierre.atrasados.cantidad || cierre.proximoPago?.falta ? "preocupado" : "feliz"} />
          <ul className="flex flex-col gap-1.5 text-[14px] leading-snug">
            {frasesCierre(cierre).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
        {medios.length ? (
          <section aria-labelledby="por-medio-dia">
            <h3 id="por-medio-dia" className="mb-2 text-[14px] font-bold">
              Por medio de pago
            </h3>
            <ul className="flex flex-col divide-y divide-line rounded-[16px] bg-bg-2 px-4 text-[14px]">
              {medios.map((m) => (
                <li key={m.medio} className="flex justify-between gap-3 py-2.5">
                  <span>
                    {nombreMedio(m.medio)} <span className="text-muted">· {m.cantidad}</span>
                  </span>
                  <span className="num font-bold">{formatoMonto(m.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {cajasAbiertas.length ? (
          <div className="flex flex-col gap-2">
            {cajasAbiertas.map((c) => (
              <div key={c.caja_id} className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] bg-bg-2 px-4 py-3 text-[14px]">
                <span>{c.caja_nombre} sigue abierta: ciérrala para cuadrar el efectivo.</span>
                <Button size="sm" variant="secondary" onClick={() => onCerrarCaja(c)}>
                  <Lock size={15} /> Cerrar caja
                </Button>
              </div>
            ))}
          </div>
        ) : null}
        <a
          href={enlaceWhatsApp(null, mensajeCierre(cierre, datos.negocio.nombre, hoy))}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium"
          style={{ background: "var(--char-ink)", color: "#fff" }}
        >
          <MessageCircle size={18} /> Compartir por WhatsApp
        </a>
      </div>
    </Modal>
  );
}
