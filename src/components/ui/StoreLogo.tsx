"use client";

import { useState } from "react";
import {
  siAdidas,
  siClaude,
  siGoogle,
  siApple,
  siFigma,
  siHandm,
  siIkea,
  siKfc,
  siMax,
  siMcdonalds,
  siMovistar,
  siNetflix,
  siNike,
  siNotion,
  siSamsung,
  siSpotify,
  siStarbucks,
  siUber,
  siYoutube,
  siZara,
  type SimpleIcon,
} from "simple-icons";
import { cn } from "@/utils/cn";
import type { Store } from "@/modules/other/stores";

/** Logotipos vectoriales oficiales (Simple Icons, CC0) por id de tienda */
const VECTORES: Record<string, SimpleIcon> = {
  adidas: siAdidas,
  claude: siClaude,
  google: siGoogle,
  apple: siApple,
  figma: siFigma,
  hm: siHandm,
  ikea: siIkea,
  kfc: siKfc,
  max: siMax,
  mcdonalds: siMcdonalds,
  movistar: siMovistar,
  netflix: siNetflix,
  nike: siNike,
  notion: siNotion,
  samsung: siSamsung,
  spotify: siSpotify,
  starbucks: siStarbucks,
  uber: siUber,
  youtube: siYoutube,
  zara: siZara,
};

/** Tinta legible sobre el color de la marca: negro sobre colores claros, blanco sobre oscuros */
function tintaSobre(hex: string): string {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return l > 0.45 ? "#0a0a0a" : "#ffffff";
}

/**
 * Logo de la tienda en un recuadro a color: el color de la marca ocupa todo el recuadro (nunca
 * fondo blanco) y encima va su logotipo vectorial, su ícono oficial o su inicial.
 */
export function StoreLogo({ store, size = 32, className }: { store: Store; size?: number; className?: string }) {
  const [attempt, setAttempt] = useState(0);
  const vector = VECTORES[store.id];
  const src = vector ? undefined : store.icons[attempt];
  const tinta = tintaSobre(store.color);

  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center overflow-hidden rounded-[28%]", className)}
      style={{ width: size, height: size, background: store.color }}
      title={store.name}
    >
      {store.logo?.modo === "silueta" ? (
        // Logotipo en un solo tono (blanco o negro según el color de la marca) usando el SVG como máscara
        <span
          role="img"
          aria-label={store.name}
          style={{
            width: "78%",
            height: "70%",
            background: tinta,
            WebkitMask: `url(${store.logo.src}) center / contain no-repeat`,
            mask: `url(${store.logo.src}) center / contain no-repeat`,
          }}
        />
      ) : store.logo?.modo === "icono" ? (
        // Ícono oficial cuadrado: ocupa todo el recuadro (un poco ampliado para no dejar esquinas)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={store.logo.src} alt={store.name} className="h-full w-full scale-[1.08] object-cover" />
      ) : store.logo ? (
        // Ícono que ya trae su propio fondo de color: tal cual
        // eslint-disable-next-line @next/next/no-img-element
        <img src={store.logo.src} alt={store.name} className="h-[86%] w-[86%] object-contain" />
      ) : vector ? (
        <svg viewBox="0 0 24 24" role="img" aria-label={store.name} fill={tinta} style={{ width: size * 0.62, height: size * 0.62 }}>
          <path d={vector.path} />
        </svg>
      ) : src ? (
        // Ícono oficial servido por la tienda (dominio externo, por eso <img>): ocupa todo el recuadro
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt={store.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setAttempt((a) => a + 1)}
        />
      ) : (
        <span aria-label={store.name} className="font-semibold leading-none" style={{ color: tinta, fontSize: size * 0.44 }}>
          {store.name.charAt(0)}
        </span>
      )}
    </span>
  );
}
