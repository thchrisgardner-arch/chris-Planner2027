"use client";

/**
 * Bienvenida animada de la app de iPhone/Mac (prima de la de Windows, src-tauri/bienvenida.html): fondo verde,
 * el logo centrado y debajo los 6 personajes animados que pasan uno tras otro, sin más textos. Se ve al abrir la app,
 * antes de entrar, y se va sola cuando pasaron los 6 (o con un toque).
 *
 * Va en el HTML estático (el layout solo la monta en la build de iPhone), así se pinta de una vez tras la
 * pantalla nativa, sin esperar a React. Una sola vez por apertura: si la página se recarga dentro de la misma
 * sesión, el script de arriba la esconde antes de pintar.
 */
import { useEffect, useState } from "react";

/** Cada personaje se queda este tiempo (igual que en Windows) */
const TURNO_MS = 900;
/** Al pasar los 6 se va sola */
const DURACION_MS = TURNO_MS * 6;
const SALIDA_MS = 450;
const VISTA = "poku:bienvenida-vista";

const PERSONAJES = [
  "/asistentes/animaciones/centavo/closet/centavo-05-capa.webp",
  "/asistentes/animaciones/brote/entrenamiento/brote-09-elevaciones-laterales-con-mancuernas.webp",
  "/asistentes/animaciones/antojo/closet/antojo-05-capa.webp",
  "/asistentes/animaciones/tic/closet/tic-05-capa.webp",
  "/asistentes/animaciones/cima/closet/cima-05-capa.webp",
  "/asistentes/animaciones/tuerca/closet/tuerca-05-capa.webp",
];

// Antes de pintar: si ya se vio en esta apertura, no aparece (sessionStorage se borra al cerrar la app)
const SCRIPT_YA_VISTA = `try{if(sessionStorage.getItem("${VISTA}"))document.documentElement.classList.add("bienvenida-vista")}catch(e){}`;

export function BienvenidaIOS() {
  const [actual, setActual] = useState(0);
  const [saliendo, setSaliendo] = useState(false);
  const [cerrada, setCerrada] = useState(false);

  useEffect(() => {
    // Ya vista en esta apertura: el CSS la deja escondida (html.bienvenida-vista) y no se anima nada
    if (document.documentElement.classList.contains("bienvenida-vista")) return;
    try {
      sessionStorage.setItem(VISTA, "1");
    } catch {}
    // La pantalla nativa se quita ya: la bienvenida ocupa su lugar con el mismo verde
    void import("@capacitor/splash-screen").then(({ SplashScreen }) => SplashScreen.hide({ fadeOutDuration: 150 })).catch(() => {});

    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rotar = quieto ? undefined : setInterval(() => setActual((a) => (a + 1) % PERSONAJES.length), TURNO_MS);
    const irse = setTimeout(() => setSaliendo(true), DURACION_MS);
    return () => {
      if (rotar) clearInterval(rotar);
      clearTimeout(irse);
    };
  }, []);

  useEffect(() => {
    if (!saliendo) return;
    const t = setTimeout(() => setCerrada(true), SALIDA_MS);
    return () => clearTimeout(t);
  }, [saliendo]);

  if (cerrada) return null;

  return (
    <div
      className={`bienvenida-ios${saliendo ? " saliendo" : ""}`}
      role="dialog"
      aria-label="Poku Poku"
      onClick={() => setSaliendo(true)}
    >
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_YA_VISTA }} />
      <div className="bi-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/centavo-icono.png" alt="" />
        Poku Poku
      </div>
      <div className="bi-escena" aria-hidden="true">
        <div className="bi-piso" />
        {PERSONAJES.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className={i === actual ? "visible" : undefined} />
        ))}
      </div>
    </div>
  );
}
