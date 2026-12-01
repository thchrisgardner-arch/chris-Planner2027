"use client";

import { useState } from "react";
import { NOMBRES_PERSONAJE, POSES_PERSONAJE, Personaje } from "@/components/personajes/Personaje";

const FONDOS = [
  { id: "claro", label: "Claro", cls: "bg-white text-[#0a0a0a]" },
  { id: "lima", label: "Lima", cls: "bg-[#5ce65c] text-[#0a0a0a]" },
  { id: "oscuro", label: "Oscuro", cls: "bg-[#0e0e0e] text-white" },
] as const;

/** /dev/personajes: los 6 personajes en todas las poses, con animación, sobre fondo claro, lima y oscuro. */
export function HojaPersonajes() {
  const [fondo, setFondo] = useState<(typeof FONDOS)[number]["id"]>("claro");
  const [animado, setAnimado] = useState(true);
  const f = FONDOS.find((x) => x.id === fondo)!;
  return (
    <div className={`min-h-dvh p-6 ${f.cls}`}>
      <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px]">
        {FONDOS.map((x) => (
          <button key={x.id} onClick={() => setFondo(x.id)} className={`rounded-full px-3 py-1.5 font-medium ${fondo === x.id ? "bg-[#0a0a0a] text-white ring-2 ring-white" : "bg-black/10"}`}>
            {x.label}
          </button>
        ))}
        <button onClick={() => setAnimado((v) => !v)} className="ml-2 rounded-full bg-black/10 px-3 py-1.5 font-medium">
          {animado ? "Pausar" : "Animar"}
        </button>
      </div>
      <table className="border-separate border-spacing-2">
        <thead>
          <tr>
            <th />
            {POSES_PERSONAJE.map((p) => (
              <th key={p} className="text-[12px] font-medium opacity-70">
                {p === "icono" ? "ícono" : p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NOMBRES_PERSONAJE.map((n) => (
            <tr key={n}>
              <th className="pr-2 text-left text-[13px] font-bold capitalize">{n}</th>
              {POSES_PERSONAJE.map((p) => (
                <td key={p} className="p-2 text-center align-bottom">
                  <Personaje nombre={n} pose={p} tamano={p === "icono" ? 64 : 120} animado={animado} borde={fondo === "oscuro"} prioridad={n === "centavo"} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 flex items-end gap-4">
        {[32, 48, 64, 128].map((t) => (
          <Personaje key={t} nombre="centavo" pose="icono" tamano={t} borde={fondo === "oscuro"} />
        ))}
        <span className="text-[12px] opacity-70">Ícono en 32, 48, 64 y 128 px</span>
      </div>
    </div>
  );
}
