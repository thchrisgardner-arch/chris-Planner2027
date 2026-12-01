"use client";

import { useState } from "react";
import { Asistente } from "@/components/asistentes/Asistente";
import { ASISTENTE_IDS, EXPRESIONES, EXPRESION_LABEL, MOMENTOS, MOMENTO_LABEL, type AsistenteId } from "@/lib/asistentes/tipos";

/** /dev/personajes/vivo: los 6 con las expresiones y los momentos del rig anterior, sobre el dibujo nuevo */
export function PruebaVivo() {
  const [salto, setSalto] = useState(0);
  const [id, setId] = useState<AsistenteId>("centavo");
  return (
    <div className="min-h-dvh bg-white p-6 text-[#0a0a0a]">
      <h1 className="text-[22px] font-bold">Personajes vivos · prueba</h1>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ASISTENTE_IDS.map((x) => (
          <button key={x} type="button" onClick={() => setId(x)} className={`rounded-full px-3 py-1.5 text-[13px] font-medium capitalize ${x === id ? "bg-black text-white" : "bg-black/10"}`}>
            {x}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[13px] opacity-70">Mueve el cursor: te sigue con la mirada. Parpadea, cambia de postura sola y cada expresión tiene sus ojos y su boca.</p>
      <div className="mt-5 flex items-end gap-6">
        <Asistente id={id} size={260} interactivo entrada="pop" celebrar={salto} nombre={id} />
        <button type="button" onClick={() => setSalto((n) => n + 1)} className="rounded-full bg-black px-4 py-2 text-[13px] font-medium text-white">
          Celebrar (rebote)
        </button>
      </div>
      <h2 className="mt-8 text-[15px] font-bold">Expresiones</h2>
      <div className="mt-3 flex flex-wrap gap-4">
        {EXPRESIONES.map((e) => (
          <figure key={e} className="flex flex-col items-center gap-1">
            <Asistente id={id} size={150} expresion={e} interactivo nombre={id} />
            <figcaption className="text-[12px] opacity-70">{EXPRESION_LABEL[e]}</figcaption>
          </figure>
        ))}
      </div>
      <h2 className="mt-8 text-[15px] font-bold">Momentos</h2>
      <div className="mt-3 flex flex-wrap gap-4">
        {MOMENTOS.map((m) => (
          <figure key={m} className="flex flex-col items-center gap-1">
            <Asistente id={id} size={130} momento={m} interactivo nombre={id} />
            <figcaption className="text-[12px] opacity-70">{MOMENTO_LABEL[m]}</figcaption>
          </figure>
        ))}
      </div>
      <h2 className="mt-8 text-[15px] font-bold">Ícono (48 px y menos)</h2>
      <div className="mt-3 flex items-end gap-4">
        {[32, 40, 48].map((t) => (
          <Asistente key={t} id={id} size={t} nombre={id} />
        ))}
      </div>
    </div>
  );
}
