"use client";

/**
 * Personaje vivo: el dibujo aprobado en vector limpio con la cara aparte y animada, y el cuerpo con los
 * movimientos del rig anterior (respirar, ladearse, girar, agacharse, ponerse de puntillas, asomarse, gesto),
 * las entradas (pop, asomarse, caer) y el rebote al celebrar.
 *
 * Cuerpo: public/personajes/svg/<nombre>/<pose>.cuerpo.svg (la pose sin ojos ni boca, scripts/personajes-limpio/caras.cjs).
 * Cara: ./caras/<nombre>.json (anclas y piezas originales) → <Cara>.
 * Si una pose no tiene cara separada (Antojo, Tic celebrando), se ve su dibujo tal cual con los movimientos del cuerpo.
 */
import "./personajes.css";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { Cara, type CaraGenerada, type DatosCara } from "./Cara";
import { urlPersonaje, type NombrePersonaje, type PosePersonaje } from "./Personaje";
import centavo from "./caras/centavo.json";
import brote from "./caras/brote.json";
import tuerca from "./caras/tuerca.json";
import tic from "./caras/tic.json";
import cima from "./caras/cima.json";
import antojo from "./caras/antojo.json";

export interface AjustesCara {
  /** Sin boca de tinta (Tic tiene pico): la cara generada no dibuja boca */
  sinBoca: boolean;
  /** La boca va siempre la original (Tuerca: nariz y dientes son parte de ella) */
  bocaFija: boolean;
  /** Los ojos no son de tinta (Antojo): solo se anima el cuerpo */
  sinCara: boolean;
}
type ArchivoCaras = { _ajustes: AjustesCara } & Record<string, DatosCara | AjustesCara>;
const CARAS = { centavo, brote, tuerca, tic, cima, antojo } as unknown as Record<NombrePersonaje, ArchivoCaras>;

/** Cara separada de una pose (o null si esa pose queda con su cara dibujada) */
export function datosCara(nombre: NombrePersonaje, pose: PosePersonaje): DatosCara | null {
  return (CARAS[nombre]?.[pose] as DatosCara | undefined) ?? null;
}
export const ajustesCara = (nombre: NombrePersonaje): AjustesCara => CARAS[nombre]?._ajustes ?? { sinBoca: false, bocaFija: false, sinCara: true };

const NOMBRE: Record<NombrePersonaje, string> = { centavo: "Centavo", brote: "Brote", tuerca: "Tuerca", tic: "Tic", cima: "Cima", antojo: "Antojo" };
type Mov = "reposo" | "ladeado" | "ladeado-der" | "giro" | "agachado" | "puntillas" | "asoma" | "gesto";
const MOVS: Mov[] = ["ladeado", "ladeado-der", "giro", "agachado", "puntillas", "asoma", "gesto"];

export interface PersonajeVivoProps {
  nombre: NombrePersonaje;
  pose?: PosePersonaje;
  tamano?: number;
  /** null = la cara aprobada de la pose; si no, ojos y boca de la expresión pedida */
  cara?: CaraGenerada | null;
  animado?: boolean;
  /** Sigue el cursor con la mirada */
  interactivo?: boolean;
  /** Movimiento propio del momento en reposo */
  idleMov?: "respira" | "asiente" | "rebota" | "flota";
  entrada?: "pop" | "asomarse" | "caer";
  rebote?: number;
  decorativo?: boolean;
  alt?: string;
  className?: string;
}

function useReducir() {
  const [r, setR] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setR(mq.matches);
    f();
    mq.addEventListener?.("change", f);
    return () => mq.removeEventListener?.("change", f);
  }, []);
  return r;
}

export function PersonajeVivo({ nombre, pose = "feliz", tamano = 128, cara = null, animado = true, interactivo = false, idleMov, entrada, rebote, decorativo, alt, className }: PersonajeVivoProps) {
  const datos = datosCara(nombre, pose);
  const ajustes = ajustesCara(nombre);
  const ref = useRef<HTMLSpanElement>(null);
  const reducir = useReducir();
  const vivo = animado && !reducir;
  const [mirada, setMirada] = useState<[number, number]>([0, 0]);
  const [mov, setMov] = useState<Mov>("reposo");

  // Mirada que sigue el cursor (como el rig anterior)
  useEffect(() => {
    if (!interactivo || !vivo || typeof window === "undefined") return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.4);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 260);
        setMirada([(dx / d) * k, (dy / d) * k]);
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [interactivo, vivo]);

  // Sin cursor: de vez en cuando mira a un lado y vuelve
  useEffect(() => {
    if (interactivo || !vivo) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setMirada((m) => (m[0] || m[1] ? [0, 0] : [Math.random() > 0.5 ? 0.8 : -0.8, (Math.random() - 0.5) * 0.6]));
      t = setTimeout(tick, 2200 + Math.random() * 3000);
    };
    t = setTimeout(tick, 1500 + Math.random() * 2500);
    return () => clearTimeout(t);
  }, [interactivo, vivo]);

  // Movimientos variados en reposo, cada personaje a su ritmo (los del rig anterior)
  useEffect(() => {
    if (!vivo || pose === "dormido") return;
    let t: ReturnType<typeof setTimeout>;
    let i = 0;
    const tick = () => {
      i += 1;
      setMov((prev) => (prev !== "reposo" ? "reposo" : MOVS[Math.floor(Math.random() * MOVS.length)]));
      t = setTimeout(tick, i % 2 ? 2200 + Math.random() * 1800 : 4000 + Math.random() * 4000);
    };
    t = setTimeout(tick, 2500 + Math.random() * 4000);
    return () => clearTimeout(t);
  }, [vivo, pose]);

  const etiqueta = decorativo ? undefined : (alt ?? NOMBRE[nombre]);
  return (
    <span
      ref={ref}
      className={cn("pj", entrada ? `pj-entra-${entrada}` : "pj-entra", `pj-p-${pose}`, vivo && "pj-animado", className)}
      style={{ width: tamano, height: tamano }}
      data-personaje={nombre}
      data-pose={pose}
    >
      <span key={`${pose}-${rebote ?? 0}`} className={cn("pj-pose block h-full w-full", rebote ? "pj-rebote" : null)}>
        <span className={cn("pj-cuerpo", idleMov && vivo ? `pj-idle-${idleMov}` : null)}>
          <span className={cn("pj-mov", `pj-mov-${mov}`)}>
            {datos ? (
              <svg viewBox={datos.vb.join(" ")} className="pj-img" role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true}>
                <image href={`/personajes/svg/${nombre}/${pose}.cuerpo.svg`} x={0} y={0} width={datos.vb[2]} height={datos.vb[3]} />
                <Cara datos={datos} ajustes={ajustes} generada={cara} mirada={vivo ? mirada : [0, 0]} parpadeo={vivo} />
              </svg>
            ) : (
              // Pose sin cara separada: su dibujo tal cual, pero con los movimientos del cuerpo
              // eslint-disable-next-line @next/next/no-img-element
              <img className="pj-img" src={urlPersonaje(nombre, pose)} alt={etiqueta ?? ""} aria-hidden={etiqueta ? undefined : true} width={tamano} height={tamano} loading="lazy" decoding="async" draggable={false} />
            )}
          </span>
        </span>
      </span>
    </span>
  );
}
