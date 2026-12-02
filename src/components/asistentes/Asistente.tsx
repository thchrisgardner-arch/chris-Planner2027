"use client";

/**
 * <Asistente personaje="brote" estado="expresion:feliz" tamano="md" />
 *
 * Personajes aprobados (512 px, fondo transparente, public/asistentes). Animado: WebP animado con GIF de respaldo.
 * Con prefers-reduced-motion o animado={false}: la estática (WebP con PNG de respaldo).
 * Estados: expresion · pose · closet · vinculo · ejercicio (lib/asistentes/catalogo.ts).
 * Ancho y alto fijos: no hay saltos de layout. Carga diferida salvo `prioridad` (el personaje principal del inicio).
 * Como máximo un personaje grande (lg o hero) por pantalla.
 *
 * API anterior (rig SVG): <Asistente id="brote" size={96} momento="aprobando" /> sigue funcionando; los nombres
 * viejos se traducen en lib/asistentes/mapeoLegado.ts. Ángulo, ojos, boca y colores ya vienen dibujados: se aceptan
 * y se ignoran. Accesorio y crecimiento solo cuentan con `presencia`.
 */
import "@/components/personajes/personajes.css";
import { useEffect, useState, type RefObject } from "react";
import { cn } from "@/utils/cn";
import {
  accesorioArte,
  ESCALA_VINCULO,
  etapaVinculo,
  etiquetaAsistente,
  NOMBRE_PERSONAJE,
  rutasEstado,
  type EstadoAsistente,
  type EtapaVinculo,
  type Personaje,
} from "@/lib/asistentes/catalogo";
import { estadoLegado } from "@/lib/asistentes/mapeoLegado";
import type { Accesorio, Angulo, AsistenteId, BocaVariante, Colores, Expresion, Momento, OjosVariante, Pose } from "@/lib/asistentes/tipos";
import { useCrecimiento, type EtapaCrecimiento } from "@/lib/asistentes/crecimiento";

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
  /**
   * Lugar de presencia (avatar del inicio, saludo, editor): en reposo se ve con el accesorio del clóset
   * que tiene puesto (`accesorio`) o, si no tiene, con el dibujo de su etapa de vínculo.
   */
  presencia?: boolean;
  /** «vinculo:*»: dibuja cada etapa a su escala (Inicial más pequeño, Leyenda completo) para que se note el crecimiento */
  escalaVinculo?: boolean;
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
  /** Accesorio puesto (clave del clóset); solo se dibuja con `presencia` */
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
  /** Etapa de vínculo; por defecto la del contexto de gamificación. Solo cuenta con `presencia` */
  crecimiento?: EtapaCrecimiento;
}

const px = (t: Tamano | number | undefined, size: number | undefined) => (typeof t === "number" ? t : t ? TAMANOS[t] : (size ?? 96));

/** Estados «de reposo»: en los lugares de presencia se cambian por el accesorio puesto o la etapa de vínculo */
const REPOSO = new Set<string>(["expresion:neutral", "expresion:feliz", "pose:feliz", "pose:icono", "pose:saludando"]);

export function Asistente(props: AsistenteProps) {
  const { personaje: p, id, estado: estadoProp, tamano, size, pose, expresion, momento, animado: animadoProp = true, prioridad, borde, celebrar, nombre, decorativo, entrada, className } = props;
  const personaje: Personaje = p ?? id ?? "brote";
  const lado = px(tamano, size);
  const etapaCtx = useCrecimiento(personaje);
  const etapa = props.crecimiento ?? etapaCtx;
  let estado = estadoProp ?? estadoLegado({ personaje, momento, expresion: pose ?? expresion ?? null, size: lado });
  // Presencia (avatar del inicio, saludo, editor): con el accesorio del clóset puesto o, si no, con su etapa de vínculo.
  // Las reacciones (celebrar, apenado, dormido…) se ven tal cual.
  if (props.presencia && REPOSO.has(estado)) {
    const acc = accesorioArte(props.accesorio);
    if (acc) estado = `closet:${acc}`;
    else if (etapa !== "inicial") estado = `vinculo:${etapaVinculo(etapa)}`;
  }
  const rutas = rutasEstado(personaje, estado);
  const animado = animadoProp && estado !== "vinculo:leyenda-silueta";
  const etiqueta = decorativo ? undefined : etiquetaAsistente(personaje, estado, nombre);
  const escala = props.escalaVinculo && estado.startsWith("vinculo:") ? ESCALA_VINCULO[estado.slice(8) as EtapaVinculo] : 1;

  return (
    <span
      className={cn("pj", entrada ? `pj-entra-${entrada}` : "pj-entra", animado && "pj-animado", borde && "pj-borde", estado === "vinculo:leyenda-silueta" && "pj-silueta", className)}
      style={{ width: lado, height: lado }}
      data-personaje={personaje}
      data-estado={estado}
      role={etiqueta ? "img" : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : true}
    >
      <span
        key={`${estado}-${celebrar ?? 0}`}
        className={cn("pj-pose block h-full w-full", celebrar ? "pj-rebote" : null)}
        style={escala !== 1 ? { transform: `scale(${escala})`, transformOrigin: "50% 100%" } : undefined}
      >
        <picture className="pj-cuerpo">
          {animado ? (
            <>
              <source media="(prefers-reduced-motion: reduce)" type="image/webp" srcSet={rutas.estatico.webp} />
              <source media="(prefers-reduced-motion: reduce)" srcSet={rutas.estatico.png} />
              <source type="image/webp" srcSet={rutas.animado.webp} />
            </>
          ) : (
            <source type="image/webp" srcSet={rutas.estatico.webp} />
          )}
          <img
            className="pj-img"
            src={animado ? rutas.animado.gif : rutas.estatico.png}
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
