"use client";

/**
 * <Personaje nombre="centavo" pose="celebrando" tamano={128} />
 *
 * Personajes en vector limpio (aprobados el 2026-12-01): un SVG por pose en public/personajes/svg/<nombre>/<pose>.svg,
 * generados con scripts/personajes-limpio (ver docs/personajes/CONTINUAR.md). Cada pose ya trae sus destellos,
 * burbujas, gotas y "z z z"; aquí solo se anima el cuerpo entero (flotar, salto, balanceo…).
 * Dimensiones fijas (sin saltos de layout), carga diferida y precarga opcional (`prioridad`).
 */
import "./personajes.css";
import { Asistente } from "@/components/asistentes/Asistente";
import { ESTADO_DE_POSE_VIEJA } from "@/lib/asistentes/mapeoLegado";

export const NOMBRES_PERSONAJE = ["centavo", "brote", "tuerca", "tic", "cima", "antojo"] as const;
export type NombrePersonaje = (typeof NOMBRES_PERSONAJE)[number];
export const POSES_PERSONAJE = ["feliz", "celebrando", "saludando", "pensando", "preocupado", "dormido", "trabajando", "icono"] as const;
export type PosePersonaje = (typeof POSES_PERSONAJE)[number];

export const POSE_LABEL: Record<PosePersonaje, string> = {
  feliz: "feliz",
  celebrando: "celebrando",
  saludando: "saludando",
  pensando: "pensando",
  preocupado: "preocupado",
  dormido: "dormido",
  trabajando: "trabajando",
  icono: "",
};

/** Archivo de la pose (los SVG escalan sin perder calidad: no hacen falta varios tamaños) */
export const urlPersonaje = (nombre: NombrePersonaje, pose: PosePersonaje) => `/personajes/svg/${nombre}/${pose}.svg`;

export interface PersonajeProps {
  nombre: NombrePersonaje;
  pose?: PosePersonaje;
  tamano?: number;
  /** Contorno blanco para fondos oscuros */
  borde?: boolean;
  /** Precarga y carga inmediata (poses del inicio) */
  prioridad?: boolean;
  animado?: boolean;
  /** Decorativo junto a un texto que ya lo nombra */
  decorativo?: boolean;
  /** Texto alternativo propio (p. ej. el nombre que la persona le puso al asistente) */
  alt?: string;
  /** Cambia para disparar un rebote (p. ej. al celebrar) */
  rebote?: number;
  className?: string;
}

/**
 * Ahora dibuja el GIF animado aprobado (public/asistentes) con el mismo componente que <Asistente>;
 * la pose vieja se traduce en lib/asistentes/mapeoLegado.ts.
 */
export function Personaje({ nombre, pose = "feliz", tamano = 128, borde, prioridad, animado = true, decorativo, alt, rebote, className }: PersonajeProps) {
  return (
    <Asistente
      personaje={nombre}
      estado={ESTADO_DE_POSE_VIEJA[pose]}
      tamano={tamano}
      borde={borde}
      prioridad={prioridad}
      animado={animado}
      decorativo={decorativo}
      nombre={alt}
      celebrar={rebote}
      className={className}
    />
  );
}
