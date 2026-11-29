"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";

const MAX_BYTES = 2 * 1024 * 1024;

/** QR de cobro (imagen guardada). No hay integración bancaria: es solo la imagen que ya tienes. */
export function QrCobro() {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast, confirm } = useFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  if (!datos) return null;
  const qr = datos.cartera?.qrUrl ?? null;

  const elegir = async (archivo: File | undefined) => {
    if (!archivo) return;
    if (!archivo.type.startsWith("image/")) return toast("Elige una imagen (PNG o JPG).", "error");
    if (archivo.size > MAX_BYTES) return toast("La imagen pesa más de 2 MB. Prueba con una captura más liviana.", "error");
    setSubiendo(true);
    try {
      await adaptador.subirQr(datos.negocio.id, archivo);
      await recargar();
      toast("QR guardado. Lo verás al cobrar.");
    } catch (e) {
      toast(mensajeDeError(e), "error");
    } finally {
      setSubiendo(false);
      if (input.current) input.current.value = "";
    }
  };
  const quitar = async () => {
    if (!(await confirm({ title: "¿Quitar el QR de cobro?", confirmLabel: "Quitar", destructive: true }))) return;
    try {
      await adaptador.quitarQr(datos.negocio.id);
      await recargar();
    } catch (e) {
      toast(mensajeDeError(e), "error");
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">QR de cobro (opcional)</span>
      <div className="flex flex-wrap items-center gap-3">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR de cobro guardado" className="h-20 w-20 rounded-[12px] bg-white object-contain" />
        ) : null}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void elegir(e.target.files?.[0])} aria-label="Elegir imagen del QR" />
        <Button type="button" onClick={() => input.current?.click()} loading={subiendo}>
          <ImagePlus size={16} /> {qr ? "Cambiar QR" : "Subir QR"}
        </Button>
        {qr ? (
          <Button type="button" variant="ghost" onClick={quitar} aria-label="Quitar el QR de cobro">
            <Trash2 size={16} />
          </Button>
        ) : null}
      </div>
      <p className="text-[12px] text-dim">La imagen del QR que te da tu banco o billetera. Solo la ven el dueño, los administradores y el contador.</p>
    </div>
  );
}
