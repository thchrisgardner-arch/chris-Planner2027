"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
import { claseBotonAccion, estiloBotonAccion } from "./piezas";

export interface DatosGuardar {
  nombre: string;
  entradas: Record<string, unknown>;
  resultado: Record<string, unknown>;
}

export type FnGuardar = (d: DatosGuardar) => Promise<void>;

/** «Guardar en mi negocio»: pide un nombre corto y guarda entradas + resultado */
export function GuardarEnNegocio({ sugerido, entradas, resultado, onGuardar, etiqueta = "Guardar en mi negocio" }: { sugerido: string; entradas: Record<string, unknown>; resultado: Record<string, unknown> | null; onGuardar: FnGuardar; etiqueta?: string }) {
  const [nombre, setNombre] = useState(sugerido);
  const [estado, setEstado] = useState<"listo" | "guardando" | "guardado">("listo");
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!resultado || !nombre.trim()) return;
        setEstado("guardando");
        try {
          await onGuardar({ nombre: nombre.trim(), entradas, resultado });
          setEstado("guardado");
        } catch {
          setEstado("listo");
        }
      }}
    >
      <label className="min-w-[180px] flex-1">
        <span className="sr-only">Nombre del cálculo</span>
        <input
          className="focus-ring h-11 w-full rounded-[14px] bg-bg-2 px-4 text-[14px]"
          value={nombre}
          maxLength={120}
          onChange={(e) => {
            setNombre(e.target.value);
            setEstado("listo");
          }}
          placeholder="Ej.: Precio del almuerzo"
        />
      </label>
      <button type="submit" disabled={!resultado || !nombre.trim() || estado === "guardando"} className={claseBotonAccion} style={estiloBotonAccion}>
        {estado === "guardado" ? <Check size={18} /> : <Save size={18} />}
        {estado === "guardado" ? "Guardado" : estado === "guardando" ? "Guardando…" : etiqueta}
      </button>
    </form>
  );
}
