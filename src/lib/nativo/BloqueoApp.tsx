"use client";

/**
 * Pantalla de bloqueo de las apps de iPhone y Android (ver lib/nativo/bloqueo). Tapa todo hasta que la persona se
 * identifica con Face ID, huella o la clave del teléfono. Va debajo de la bienvenida animada, así la animación se ve
 * y al terminar queda el bloqueo.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Fingerprint, Lock, ScanFace } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { debeBloquear, disponibilidad, leerBloqueo, verificar, type Biometria } from "./bloqueo";
import { esCapacitor } from "./plataforma";

// Se lee una sola vez, al abrir la app: activar el bloqueo en Configuración no bloquea en ese momento
let alAbrir: boolean | null = null;
const activoAlAbrir = () => (alAbrir ??= leerBloqueo().activo);
const sinCambios = () => () => {};

export function BloqueoApp() {
  // Al abrir la app: bloqueada si el bloqueo está activo (en el HTML estático, nunca)
  const inicial = useSyncExternalStore(sinCambios, activoAlAbrir, () => false);
  const [estado, setEstado] = useState<"inicio" | "abierta" | "bloqueada">("inicio");
  const bloqueada = estado === "bloqueada" || (estado === "inicio" && inicial);
  const [biometria, setBiometria] = useState<Biometria>("clave");
  const [fallo, setFallo] = useState(false);
  const verificando = useRef(false);
  const salio = useRef<number | null>(null);
  const tapada = useRef(false);
  useEffect(() => {
    tapada.current = bloqueada;
  }, [bloqueada]);

  const desbloquear = useCallback(async () => {
    if (verificando.current) return;
    verificando.current = true;
    setFallo(false);
    const ok = await verificar();
    // El cuadro de Face ID hace que iOS marque la app como inactiva y activa otra vez: se ignora ese vaivén
    setTimeout(() => (verificando.current = false), 800);
    if (ok) {
      salio.current = null;
      setEstado("abierta");
    } else setFallo(true);
  }, []);

  // Pide el desbloqueo apenas se muestra la pantalla
  useEffect(() => {
    if (!bloqueada || !esCapacitor()) return;
    void disponibilidad()
      .then((d) => setBiometria(d.biometria))
      .catch(() => {});
    // Con la app en segundo plano no se pide nada: se pide al volver
    if (document.visibilityState !== "visible") return;
    const t = setTimeout(() => void desbloquear(), 350);
    return () => clearTimeout(t);
  }, [bloqueada, desbloquear]);

  // Al salir y volver a la app
  useEffect(() => {
    if (!esCapacitor()) return;
    let quitar: (() => void) | null = null;
    let vivo = true;
    void import("@capacitor/app").then(async ({ App }) => {
      const escucha = await App.addListener("appStateChange", ({ isActive }) => {
        if (verificando.current) return;
        const c = leerBloqueo();
        if (!isActive) {
          if (c.activo && salio.current === null) salio.current = Date.now();
          // «Apenas salgas»: tapa ya, así la vista de apps recientes no muestra tus datos
          if (c.activo && c.tras === 0) setEstado("bloqueada");
          return;
        }
        if (tapada.current || debeBloquear(c, salio.current, Date.now())) {
          setEstado("bloqueada");
          setTimeout(() => void desbloquear(), 350);
        } else salio.current = null;
      });
      if (vivo) quitar = () => void escucha.remove();
      else void escucha.remove();
    });
    return () => {
      vivo = false;
      quitar?.();
    };
  }, [desbloquear]);

  if (!bloqueada) return null;
  const Icono = biometria === "face-id" || biometria === "rostro" ? ScanFace : biometria === "clave" ? Lock : Fingerprint;
  return (
    <div className="bloqueo-app fixed inset-0 z-[2147482000] flex flex-col items-center justify-center gap-6 bg-bg px-8 text-center" aria-live="polite">
      <LogoMark size={72} />
      <div>
        <p className="text-[22px] font-bold tracking-[-0.02em] text-fg">Poku Poku está bloqueada</p>
        <p className="mt-1.5 text-[14.5px] text-muted">{fallo ? "No se pudo verificar. Inténtalo otra vez." : "Tus datos siguen aquí, a salvo."}</p>
      </div>
      <button
        type="button"
        onClick={() => void desbloquear()}
        className="focus-ring inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-fg px-6 text-[15px] font-medium text-on-fg"
      >
        <Icono size={20} /> Desbloquear
      </button>
    </div>
  );
}
