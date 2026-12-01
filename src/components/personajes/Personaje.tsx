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
import { preload } from "react-dom";
import { cn } from "@/utils/cn";

export const NOMBRES_PERSONAJE = ["centavo", "brote", "tuerca", "tic", "cima", "antojo"] as const;
export type NombrePersonaje = (typeof NOMBRES_PERSONAJE)[number];
export const POSES_PERSONAJE = ["feliz", "celebrando", "saludando", "pensando", "preocupado", "dormido", "trabajando", "icono"] as const;
export type PosePersonaje = (typeof POSES_PERSONAJE)[number];

const NOMBRE: Record<NombrePersonaje, string> = { centavo: "Centavo", brote: "Brote", tuerca: "Tuerca", tic: "Tic", cima: "Cima", antojo: "Antojo" };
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

export function Personaje({ nombre, pose = "feliz", tamano = 128, borde, prioridad, animado = true, decorativo, alt: altPropio, rebote, className }: PersonajeProps) {
  const src = urlPersonaje(nombre, pose);
  if (prioridad) preload(src, { as: "image", fetchPriority: "high" });
  const alt = decorativo ? "" : (altPropio ?? (pose === "icono" ? NOMBRE[nombre] : `${NOMBRE[nombre]} ${POSE_LABEL[pose]}`));

  return (
    <span
      className={cn("pj pj-entra", `pj-p-${pose}`, animado && "pj-animado", borde && "pj-borde", className)}
      style={{ width: tamano, height: tamano }}
      data-personaje={nombre}
      data-pose={pose}
    >
      <span key={`${pose}-${rebote ?? 0}`} className={cn("pj-pose block h-full w-full", rebote ? "pj-rebote" : null)}>
        <span className="pj-cuerpo">
          <img
            className="pj-img"
            src={src}
            alt={alt}
            aria-hidden={decorativo || undefined}
            width={tamano}
            height={tamano}
            loading={prioridad ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={prioridad ? "high" : undefined}
            draggable={false}
          />
        </span>
      </span>
    </span>
  );
}
