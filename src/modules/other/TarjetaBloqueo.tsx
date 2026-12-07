"use client";

/**
 * Configuración → Datos → Bloqueo de la app (solo en las apps de iPhone y Android). Para activarlo hay que
 * identificarse una vez: así se comprueba que Face ID, la huella o la clave del teléfono funcionan.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { Fingerprint, Lock, ScanFace } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import {
  BLOQUEO_DEFECTO,
  disponibilidad,
  guardarBloqueo,
  leerBloqueo,
  NOMBRE_BIOMETRIA,
  OPCIONES_TRAS,
  suscribirBloqueo,
  verificar,
  type Disponible,
  type TrasSegundos,
} from "@/lib/nativo/bloqueo";
import { esAndroid, esCapacitor } from "@/lib/nativo/plataforma";

export function TarjetaBloqueo() {
  const config = useSyncExternalStore(suscribirBloqueo, leerBloqueo, () => BLOQUEO_DEFECTO);
  const { toast } = useFeedback();
  const [disp, setDisp] = useState<Disponible | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!esCapacitor()) return;
    void disponibilidad()
      .then(setDisp)
      .catch(() => setDisp({ disponible: false, biometria: "clave" }));
  }, []);

  if (!esCapacitor()) return null;

  const nombre = disp ? NOMBRE_BIOMETRIA[disp.biometria] : "Face ID o huella";
  const Icono = disp?.biometria === "face-id" || disp?.biometria === "rostro" ? ScanFace : disp?.biometria === "clave" ? Lock : Fingerprint;

  const cambiarActivo = async (activo: boolean) => {
    setOcupado(true);
    try {
      // Activar y desactivar piden identificarse: nadie con el teléfono en la mano puede quitarlo
      if (!(await verificar(activo ? "Activa el bloqueo de Poku Poku" : "Quita el bloqueo de Poku Poku"))) {
        toast("No se pudo verificar. El bloqueo quedó como estaba.", "error");
        return;
      }
      guardarBloqueo({ ...config, activo });
      toast(activo ? "Bloqueo activado" : "Bloqueo desactivado");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Bloqueo de la app" subtitle="Pide tu identidad para abrir Poku Poku" />
      {disp && !disp.disponible ? (
        <p className="rounded-[20px] bg-bg-2 p-4 text-[14px] text-muted">
          {esAndroid()
            ? "Tu teléfono no tiene huella ni bloqueo de pantalla. Configúralo en Ajustes → Seguridad y vuelve aquí."
            : "Tu iPhone no tiene Face ID, Touch ID ni código. Configúralo en Ajustes y vuelve aquí."}
        </p>
      ) : (
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3 rounded-[20px] bg-bg-2 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card text-fg">
                <Icono size={18} />
              </span>
              <div>
                <p className="text-[14.5px] font-medium">Desbloquear con {nombre}</p>
                <p className="text-[13px] text-muted">Si falla, entras con la clave del teléfono. Poku Poku no guarda ninguna clave.</p>
              </div>
            </div>
            <Switch checked={config.activo} onChange={(v) => void cambiarActivo(v)} label="Bloqueo de la app" disabled={ocupado || !disp} />
          </div>
          {config.activo ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-bg-2 p-4">
              <div className="min-w-0 flex-1 basis-[180px]">
                <p className="text-[14.5px] font-medium">Volver a pedirlo</p>
                <p className="text-[13px] text-muted">Al abrir la app siempre se pide.</p>
              </div>
              <div className="w-[220px] shrink-0">
                <Select aria-label="Cuándo volver a pedir el desbloqueo" value={String(config.tras)} onChange={(e) => guardarBloqueo({ ...config, tras: Number(e.target.value) as TrasSegundos })}>
                  {OPCIONES_TRAS.map((o) => (
                    <option key={o.value} value={String(o.value)}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}
