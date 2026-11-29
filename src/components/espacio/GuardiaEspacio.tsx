"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { destinoAlAbrirPersonal, eleccionDeEstaPestana, leerEspacio } from "@/lib/espacio";

/**
 * Guardia del espacio Personal. Antes de montar NADA de Personal (ni sus datos) decide si este
 * dispositivo debe ir al negocio o a «¿Dónde trabajas hoy?». En un dispositivo «solo negocio»
 * ninguna URL de Personal llega a pintarse.
 */
export function GuardiaEspacio({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get("demo") === "1" ? "?demo=1" : "";
    const destino = destinoAlAbrirPersonal(leerEspacio(), eleccionDeEstaPestana(), params.get("espacio") === "negocio");
    if (destino === "negocio") router.replace(`/negocio${demo}`);
    else if (destino === "elegir") router.replace("/espacio");
    // Personal: decidido en el navegador, por eso se marca aquí
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setListo(true);
  }, [router]);

  return listo ? <>{children}</> : <div className="min-h-dvh bg-bg lg:bg-canvas" aria-busy="true" />;
}
