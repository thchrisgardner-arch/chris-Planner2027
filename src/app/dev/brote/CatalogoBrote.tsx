"use client";

import { useState } from "react";
import { EscenaBrote } from "@/components/asistentes/accion/motor";
import { ESCENAS_HABITO } from "@/components/asistentes/accion/escenas";
import { Asistente } from "@/components/asistentes/Asistente";
import { ejerciciosBrote, extrasBrote } from "@/lib/asistentes/catalogo";

export function CatalogoBrote() {
  const todas = [["Tomar agua", ESCENAS_HABITO.agua] as const, ["Leer", ESCENAS_HABITO.leer] as const];
  const [ver, setVer] = useState<string | null>(null);
  const sel = todas.find(([n]) => n === ver)?.[1];
  return (
    <div className="mx-auto max-w-[1200px] p-6">
      <h1 className="text-[24px] font-bold">Brote en acción · {ejerciciosBrote.length} ejercicios, {extrasBrote.length} extras y {todas.length} escenas</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[...ejerciciosBrote.map((e) => ["ejercicio", e] as const), ...extrasBrote.map((e) => ["extra", e] as const)].map(([tipo, e]) => (
          <div key={`${tipo}-${e.slug}`} className="card flex flex-col items-center p-3">
            <Asistente personaje="brote" estado={`${tipo}:${e.slug}`} tamano="lg" />
            <span className="mt-1 text-center text-[13px] font-medium">{e.nombre}</span>
          </div>
        ))}
      </div>
      {sel ? (
        <div className="card mt-4 p-4" data-detalle={ver}>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-bold">{ver}</p>
            <button type="button" className="rounded-full bg-bg px-3 py-1 text-[13px]" onClick={() => setVer(null)}>
              Cerrar
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-4">
            <EscenaBrote escena={sel} size={440} />
            {sel.poses.map((p, i) => (
              <div key={i} className="text-center">
                <EscenaBrote escena={{ ...sel, poses: [p] }} size={260} />
                <p className="text-[12px] text-muted">Pose {i + 1}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {todas.map(([nombre, e]) => (
          <button type="button" key={nombre} onClick={() => setVer(nombre)} className="card flex flex-col items-center p-3" data-escena={nombre}>
            <EscenaBrote escena={e} size={220} />
            <span className="mt-1 text-center text-[13px] font-medium">{nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
