"use client";

/**
 * Datos del espacio Negocio. Se monta SOLO en /negocio/layout: ningún componente de Personal lo
 * tiene arriba, y ningún componente de Negocio tiene arriba el DataProvider de Personal.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { guardarEspacio } from "@/lib/espacio";
import { mensajeDeError, type AdaptadorNegocio, type ModoNegocio } from "./adaptador";
import { adaptadorDemo } from "./demo";
import { adaptadorNube } from "./adaptadorNube";
import type { DatosNegocio, ResumenNegocio, Sesion } from "./tipos";

export type EstadoNegocio = "cargando" | "sin_supabase" | "sin_sesion" | "sin_negocio" | "listo" | "error";

interface ValorNegocio {
  estado: EstadoNegocio;
  modo: ModoNegocio;
  adaptador: AdaptadorNegocio;
  sesion: Sesion | null;
  negocios: ResumenNegocio[];
  datos: DatosNegocio | null;
  error: string | null;
  recargar(): Promise<void>;
  elegirNegocio(id: string): void;
}

const ContextoNegocio = createContext<ValorNegocio | null>(null);

const CLAVE_DEMO = "poku:negocio-demo";
const CLAVE_ACTIVO = "poku:negocio-activo";

/** ¿Demo del negocio? ?demo=1 lo enciende en la pestaña, ?demo=0 lo apaga (no lee claves de Personal) */
function enDemo(): boolean {
  const q = new URLSearchParams(window.location.search).get("demo");
  if (q === "1") window.sessionStorage.setItem(CLAVE_DEMO, "1");
  if (q === "0") window.sessionStorage.removeItem(CLAVE_DEMO);
  return window.sessionStorage.getItem(CLAVE_DEMO) === "1";
}

function leerActivo(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_ACTIVO);
  } catch {
    return null;
  }
}

export function NegocioDataProvider({ children }: { children: React.ReactNode }) {
  // El adaptador se decide en la primera pintura del navegador (demo o nube), antes de cualquier efecto
  const [adaptador, setAdaptador] = useState<AdaptadorNegocio>(() => (typeof window !== "undefined" && enDemo() ? adaptadorDemo : adaptadorNube));
  // Lo que se pinta depende de `modo`: arranca en «nube» igual que en el servidor (sin desajuste de
  // hidratación) y se corrige al cargar
  const [modo, setModo] = useState<ModoNegocio>("nube");
  const [estado, setEstado] = useState<EstadoNegocio>("cargando");
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [negocios, setNegocios] = useState<ResumenNegocio[]>([]);
  const [datos, setDatos] = useState<DatosNegocio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activo, setActivo] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    const demo = enDemo();
    const a = demo ? adaptadorDemo : adaptadorNube;
    setAdaptador(a);
    setModo(a.modo);
    if (!demo && !isSupabaseConfigured) {
      setEstado("sin_supabase");
      return;
    }
    try {
      const s = await a.sesion();
      setSesion(s);
      if (!s) {
        setEstado("sin_sesion");
        return;
      }
      const lista = await a.misNegocios();
      setNegocios(lista);
      if (!demo) guardarEspacio({ tieneNegocio: lista.length > 0 });
      if (!lista.length) {
        setDatos(null);
        setEstado("sin_negocio");
        return;
      }
      const preferido = activo ?? leerActivo();
      const id = lista.some((n) => n.id === preferido) ? preferido! : lista[0].id;
      setDatos(await a.cargar(id));
      setError(null);
      setEstado("listo");
    } catch (e) {
      setError(mensajeDeError(e));
      setEstado("error");
    }
  }, [activo]);

  useEffect(() => {
    // Carga inicial en el navegador (sesión, demo y negocio activo solo se conocen aquí)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar();
  }, [recargar]);

  const elegirNegocio = useCallback((id: string) => {
    try {
      window.localStorage.setItem(CLAVE_ACTIVO, id);
    } catch {
      /* nada */
    }
    setActivo(id);
  }, []);

  const valor = useMemo<ValorNegocio>(
    () => ({ estado, modo, adaptador, sesion, negocios, datos, error, recargar, elegirNegocio }),
    [estado, modo, adaptador, sesion, negocios, datos, error, recargar, elegirNegocio],
  );
  return <ContextoNegocio.Provider value={valor}>{children}</ContextoNegocio.Provider>;
}

export function useNegocio(): ValorNegocio {
  const v = useContext(ContextoNegocio);
  if (!v) throw new Error("useNegocio debe usarse dentro del espacio Negocio (NegocioDataProvider).");
  return v;
}
