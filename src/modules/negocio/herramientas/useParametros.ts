"use client";

/**
 * Valores legales de una calculadora, vigentes en la fecha del cálculo, leídos de
 * referencia.parametros_legales (nube) o de la copia del demo. Nada quemado en el código.
 */
import { useEffect, useMemo, useState } from "react";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { parametrosEnFecha } from "@/lib/calculadoras/parametros";
import type { Parametros } from "@/lib/calculadoras/comun";
import type { ParametroLegal } from "@/lib/negocio/tipos";

export interface EstadoParametros {
  cargando: boolean;
  error: string | null;
  P: Parametros;
  faltan: string[];
  lista: ParametroLegal[];
}

export function useParametros(claves: readonly string[], fecha: string): EstadoParametros {
  const { adaptador } = useNegocio();
  const [lista, setLista] = useState<ParametroLegal[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    adaptador.parametrosLegales().then(
      (l) => vivo && setLista(l),
      (e) => vivo && setError(mensajeDeError(e)),
    );
    return () => {
      vivo = false;
    };
  }, [adaptador]);

  const clavesTexto = claves.join(",");
  return useMemo(() => {
    if (!lista) return { cargando: !error, error, P: {}, faltan: [], lista: [] };
    const { P, faltan } = parametrosEnFecha(lista, clavesTexto ? clavesTexto.split(",") : [], fecha);
    return { cargando: false, error, P, faltan, lista };
  }, [lista, error, clavesTexto, fecha]);
}
