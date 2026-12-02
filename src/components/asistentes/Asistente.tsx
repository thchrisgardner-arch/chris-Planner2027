"use client";

/**
 * <Asistente personaje="brote" estado="expresion:feliz" tamano="md" />
 *
 * Personajes animados aprobados (GIF de 512 px con fondo transparente, public/asistentes). Se sirve el WebP animado
 * y el GIF queda de respaldo; con prefers-reduced-motion o animado={false}, el póster estático (primer cuadro).
 * Ancho y alto fijos: no hay saltos de layout. Carga diferida salvo `prioridad` (el personaje principal del inicio).
 * Como máximo un personaje grande (lg o hero) por pantalla.
 *
 * API anterior (rig SVG): <Asistente id="brote" size={96} momento="aprobando" /> sigue funcionando; los nombres
 * viejos se traducen en lib/asistentes/mapeoLegado.ts. Ángulo, ojos, boca, colores, accesorio y crecimiento ya
 * vienen dibujados en el GIF: se aceptan y se ignoran.
 */
import "@/components/personajes/personajes.css";
import { useEffect, useState, type RefObject } from "react";
import { cn } from "@/utils/cn";
import { etiquetaAsistente, NOMBRE_PERSONAJE, rutasEstado, type EstadoAsistente, type Personaje } from "@/lib/asistentes/catalogo";
import { estadoLegado } from "@/lib/asistentes/mapeoLegado";
import type { Accesorio, Angulo, AsistenteId, BocaVariante, Colores, Expresion, Momento, OjosVariante, Pose } from "@/lib/asistentes/tipos";
import type { EtapaCrecimiento } from "@/lib/asistentes/crecimiento";

export const TAMANOS = { icono: 32, sm: 72, md: 120, lg: 200, hero: 280 } as const;
export type Tamano = keyof typeof TAMANOS;

const AREA: Record<Personaje, string> = { centavo: "finanzas", brote: "hábitos", tuerca: "proyectos", tic: "calendario", cima: "objetivos", antojo: "wishlist" };

export interface AsistenteProps {
  /* ── API nueva ── */
  personaje?: Personaje;
  /** «expresion:feliz», «pose:celebrando», «ejercicio:plancha»… */
  estado?: EstadoAsistente;
  /** icono 32 · sm 72 · md 120 · lg 200 · hero 280 (o px) */
  tamano?: Tamano | number;
  /** Por defecto true. false = póster estático */
  animado?: boolean;
  /** Carga inmediata y precarga (solo el personaje principal del inicio) */
  prioridad?: boolean;
  /** Contorno blanco para fondos oscuros */
  borde?: boolean;
  /* ── API anterior (se mantiene) ── */
  id?: AsistenteId;
  size?: number;
  pose?: Pose;
  expresion?: Expresion;
  momento?: Momento;
  /** Cambia para disparar un rebote (p. ej. al celebrar) */
  celebrar?: number;
  /** Nombre propio que la persona le puso */
  nombre?: string;
  /** Decorativo junto a un texto que ya lo nombra */
  decorativo?: boolean;
  /** Cómo aparece: escala con rebote, asomándose desde abajo o cayendo desde arriba */
  entrada?: "pop" | "asomarse" | "caer";
  className?: string;
  /** @deprecated ya vienen en el GIF */
  colores?: Colores;
  /** @deprecated */
  accesorio?: Accesorio;
  /** @deprecated */
  mostrarProp?: boolean;
  /** @deprecated */
  fx?: boolean;
  /** @deprecated */
  interactivo?: boolean;
  /** @deprecated */
  angulo?: Angulo | "auto";
  /** @deprecated */
  ojos?: OjosVariante | "auto";
  /** @deprecated */
  boca?: BocaVariante | "auto";
  /** @deprecated */
  mirarHacia?: RefObject<HTMLElement | null>;
  /** @deprecated */
  crecimiento?: EtapaCrecimiento;
}

const px = (t: Tamano | number | undefined, size: number | undefined) => (typeof t === "number" ? t : t ? TAMANOS[t] : (size ?? 96));

export function Asistente(props: AsistenteProps) {
  const { personaje: p, id, estado: estadoProp, tamano, size, pose, expresion, momento, animado = true, prioridad, borde, celebrar, nombre, decorativo, entrada, className } = props;
  const personaje: Personaje = p ?? id ?? "brote";
  const lado = px(tamano, size);
  const estado = estadoProp ?? estadoLegado({ personaje, momento, expresion: pose ?? expresion ?? null, size: lado });
  const rutas = rutasEstado(personaje, estado);
  const etiqueta = decorativo ? undefined : etiquetaAsistente(personaje, estado, nombre);

  return (
    <span
      className={cn("pj", entrada ? `pj-entra-${entrada}` : "pj-entra", animado && "pj-animado", borde && "pj-borde", className)}
      style={{ width: lado, height: lado }}
      data-personaje={personaje}
      data-estado={estado}
      role={etiqueta ? "img" : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : true}
    >
      <span key={`${estado}-${celebrar ?? 0}`} className={cn("pj-pose block h-full w-full", celebrar ? "pj-rebote" : null)}>
        <picture className="pj-cuerpo">
          {animado ? (
            <>
              <source media="(prefers-reduced-motion: reduce)" srcSet={rutas.poster} />
              <source type="image/webp" srcSet={rutas.webp} />
            </>
          ) : null}
          <img
            className="pj-img"
            src={animado ? rutas.gif : rutas.poster}
            alt={etiqueta ?? ""}
            width={lado}
            height={lado}
            loading={prioridad ? "eager" : "lazy"}
            fetchPriority={prioridad ? "high" : undefined}
            decoding="async"
            draggable={false}
          />
        </picture>
      </span>
    </span>
  );
}

export function asistenteLabel(id: AsistenteId, nombre?: string) {
  return `${nombre ?? NOMBRE_PERSONAJE[id]}, asistente de ${AREA[id]}`;
}

/**
 * Reacción a un evento: true apenas cambia `disparo` (menos de 300 ms, en el mismo render) y vuelve a false
 * a los `ms` (unos 3 s), para regresar al estado de ánimo.
 */
export function useReaccionBreve(disparo: number | undefined, ms = 3000): boolean {
  const [visto, setVisto] = useState(disparo);
  const [activo, setActivo] = useState(false);
  if (disparo !== visto) {
    setVisto(disparo);
    setActivo(!!disparo);
  }
  useEffect(() => {
    if (!activo) return;
    const t = setTimeout(() => setActivo(false), ms);
    return () => clearTimeout(t);
  }, [activo, disparo, ms]);
  return activo;
}
