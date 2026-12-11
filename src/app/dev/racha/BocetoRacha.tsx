"use client";

/**
 * Boceto: la racha la muestra el propio personaje. Con más días se va encendiendo:
 * normal → ojos que brillan → ojos de candela → en candela. Si hoy no has anotado nada, se pone bravo:
 * fondo negro, ojos rojos y brazos cruzados. Si pasan días sin abrir la App, la racha queda congelada (hielo).
 */
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ASISTENTE_IDS, type AsistenteId } from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";

export type NivelRacha = "normal" | "brillo" | "ojos-candela" | "candela" | "congelado" | "bravo";

export const NIVELES: { id: NivelRacha; nombre: string; cuando: string }[] = [
  { id: "normal", nombre: "Normal", cuando: "1 a 6 días" },
  { id: "brillo", nombre: "Ojos que brillan", cuando: "Desde 7 días" },
  { id: "ojos-candela", nombre: "Ojos de candela", cuando: "Desde 30 días" },
  { id: "candela", nombre: "En candela", cuando: "Desde 100 días" },
  { id: "congelado", nombre: "Congelada", cuando: "Días sin usar la App" },
  { id: "bravo", nombre: "Bravo", cuando: "Hoy no has anotado nada" },
];

const NOMBRE: Record<AsistenteId, string> = { centavo: "Centavo", brote: "Brote", tuerca: "Tuerca", tic: "Tic", cima: "Cima", antojo: "Antojo" };

export const FONDO: Record<NivelRacha, string> = {
  normal: "bg-card",
  brillo: "bg-[linear-gradient(160deg,#86f27a,#2fbf4f)]",
  "ojos-candela": "bg-[linear-gradient(180deg,#e2501f,#f4a62a_70%,#ffd84d)]",
  candela: "bg-[radial-gradient(circle_at_50%_55%,#ffcf4a,#ff9a1f_55%,#f2780f)]",
  congelado: "bg-[linear-gradient(180deg,#d6f1ff,#6fb6ec)]",
  bravo: "bg-[radial-gradient(circle_at_50%_55%,#1e1e1e,#050505)]",
};

/**
 * El personaje en su nivel de racha. Usa los cuadros de public/asistentes/racha (scripts/racha/cuadros.cjs):
 * el personaje ocupa 640 de 1024 px, abajo y centrado, y arriba queda espacio para las llamas.
 * `size` es el tamaño del personaje; las llamas se salen por encima.
 */
/** Animaciones ya generadas en public/asistentes/racha/video (<id>-<nivel>.mp4) */
const videos = new Set<string>(["antojo-bravo","antojo-brillo","antojo-candela","antojo-congelado","antojo-ojos-candela","brote-bravo","brote-brillo","brote-candela","brote-congelado","brote-ojos-candela","centavo-bravo","centavo-brillo","centavo-candela","centavo-congelado","centavo-ojos-candela","cima-bravo","cima-brillo","cima-candela","cima-congelado","cima-ojos-candela","tic-bravo","tic-brillo","tic-candela","tic-congelado","tic-ojos-candela","tuerca-bravo","tuerca-brillo","tuerca-candela","tuerca-congelado","tuerca-ojos-candela"]);

export function PersonajeRacha({ id, nivel, size = 200 }: { id: AsistenteId; nivel: NivelRacha; size?: number }) {
  if (nivel === "normal") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/asistentes/racha/${id}-base.png`} alt="" width={size} height={size} className="block" />;
  }
  const F = size * 1.6;
  if (videos.has(`${id}-${nivel}`)) {
    // Video de Higgsfield (mismo encuadre que el cuadro); los bordes se funden con el fondo de la tarjeta
    return (
      <span className="relative block" style={{ width: size, height: size }}>
        <video
          src={`/asistentes/racha/video/${id}-${nivel}.mp4?v=2`}
          poster={`/asistentes/racha/${id}-${nivel}-fondo.png`}
          autoPlay
          loop
          muted
          playsInline
          width={F}
          height={F}
          className="pointer-events-none absolute -z-10 max-w-none"
          style={{ left: -0.3 * size, top: -0.5625 * size, maskImage: "radial-gradient(closest-side, #000 78%, transparent)", WebkitMaskImage: "radial-gradient(closest-side, #000 78%, transparent)" }}
        />
      </span>
    );
  }
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/asistentes/racha/${id}-${nivel}.png`} alt="" width={F} height={F} className="pointer-events-none absolute -z-10 max-w-none" style={{ left: -0.3 * size, top: -0.5625 * size }} />
    </span>
  );
}

function Telefono({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <figcaption className="text-[13px] font-medium text-muted">{titulo}</figcaption>
      <div className="relative h-[700px] w-[360px] overflow-hidden rounded-[44px] border-[10px] border-fg bg-canvas">{children}</div>
    </figure>
  );
}

export function BocetoRacha() {
  const [id, setId] = useState<AsistenteId>("centavo");
  return (
    <main className="min-h-screen bg-bg px-8 py-10">
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">La racha la lleva tu personaje · boceto</h1>
      <p className="mt-1 text-[14px] text-muted">Mientras más días seguidos, más se enciende. Si hoy no anotas nada, se pone bravo.</p>

      <div className="mt-5 flex flex-wrap gap-1.5">
        {ASISTENTE_IDS.map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setId(x)}
            className={cn("focus-ring rounded-full px-3.5 py-1.5 text-[13px] font-medium", x === id ? "bg-fg text-bg" : "bg-card hover:bg-elev")}
          >
            {NOMBRE[x]}
          </button>
        ))}
      </div>

      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {NIVELES.map((n) => (
          <div key={n.id} className={cn("isolate flex flex-col items-center overflow-hidden rounded-[24px] px-3 pt-28 pb-4 text-center", FONDO[n.id])}>
            <PersonajeRacha id={id} nivel={n.id} size={150} />
            <p className={cn("mt-3 text-[15px] font-bold", n.id === "normal" ? "text-fg" : n.id === "congelado" ? "text-[#0b3a5c]" : "text-white")}>{n.nombre}</p>
            <p className={cn("text-[12.5px]", n.id === "normal" ? "text-muted" : n.id === "congelado" ? "text-[#0b3a5c]/75" : "text-white/80")}>{n.cuando}</p>
          </div>
        ))}
      </section>

      <div className="mt-10 flex flex-wrap gap-8">
        {/* 1 · Saludo con racha alta */}
        <Telefono titulo="1 · Saludo del día con 142 días">
          <div className={cn("isolate flex h-full flex-col items-center px-6 pt-14 pb-8 text-center", FONDO.candela)}>
            <p className="text-[15px] font-medium text-white/90">{NOMBRE[id]} está en candela</p>
            <p className="mt-1 text-[104px] font-black leading-[0.9] tracking-[-0.04em] text-white">142</p>
            <p className="text-[22px] font-medium text-white">días seguidos</p>
            <div className="mt-auto">
              <PersonajeRacha id={id} nivel="candela" size={200} />
            </div>
            <p className="mt-4 text-[14px] text-white/90">Sigue así y en 223 días llegas al año completo.</p>
            <Button className="mt-5 w-full bg-white text-[#0a0a0a] hover:bg-white/90">Seguir</Button>
          </div>
        </Telefono>

        {/* 2 · Ojos que se encienden: subida de nivel */}
        <Telefono titulo="2 · Subió de nivel a los 30 días">
          <div className={cn("isolate flex h-full flex-col items-center px-6 pt-14 pb-8 text-center", FONDO["ojos-candela"])}>
            <p className="text-[15px] font-medium text-white/90">¡Nuevo nivel de racha!</p>
            <p className="mt-1 text-[104px] font-black leading-[0.9] tracking-[-0.04em] text-white">30</p>
            <p className="text-[22px] font-medium text-white">Ojos de candela</p>
            <div className="mt-auto">
              <PersonajeRacha id={id} nivel="ojos-candela" size={200} />
            </div>
            <p className="mt-4 text-[14px] text-white/90">30 días seguidos. A los 100, {NOMBRE[id]} se prende entero.</p>
            <Button className="mt-5 w-full bg-white text-[#0a0a0a] hover:bg-white/90">Seguir</Button>
          </div>
        </Telefono>

        {/* 3 · Bravo: hoy no has anotado nada */}
        <Telefono titulo="3 · Hoy no has anotado nada">
          <div className={cn("isolate flex h-full flex-col items-center px-6 pt-14 pb-8 text-center", FONDO.bravo)}>
            <p className="text-[15px] font-medium text-white/80">Son las 8 p. m.</p>
            <p className="mt-1 text-[104px] font-black leading-[0.9] tracking-[-0.04em] text-white">29</p>
            <p className="text-[22px] font-medium text-white">días en riesgo</p>
            <div className="mt-auto">
              <PersonajeRacha id={id} nivel="bravo" size={200} />
            </div>
            <p className="mt-4 text-[14px] text-white/80">{NOMBRE[id]} no se va a mover de ahí hasta que anotes algo hoy.</p>
            <Button className="mt-5 w-full bg-white text-[#0a0a0a] hover:bg-white/90">Anotar algo ahora</Button>
          </div>
        </Telefono>

        {/* 4 · Racha congelada: días sin usar la App */}
        <Telefono titulo="4 · Volvió tras 3 días sin entrar">
          <div className={cn("isolate flex h-full flex-col items-center px-6 pt-14 pb-8 text-center", FONDO.congelado)}>
            <p className="text-[15px] font-medium text-[#0b3a5c]/80">Tu racha se congeló</p>
            <p className="mt-1 text-[104px] font-black leading-[0.9] tracking-[-0.04em] text-[#0b3a5c]">47</p>
            <p className="text-[22px] font-medium text-[#0b3a5c]">días guardados</p>
            <div className="mt-auto">
              <PersonajeRacha id={id} nivel="congelado" size={200} />
            </div>
            <p className="mt-4 text-[14px] text-[#0b3a5c]/80">Anota algo hoy y {NOMBRE[id]} se descongela.</p>
            <Button className="mt-5 w-full bg-[#0b3a5c] text-white hover:bg-[#0b3a5c]/90">Descongelar</Button>
          </div>
        </Telefono>
      </div>
    </main>
  );
}
