"use client";

/**
 * Celebraciones grandes: subir de nivel, cambiar de etapa, desbloquear un logro o una
 * personalización. Un solo modal recorre la cola (nivel → logro → desbloqueo).
 * Confeti solo aquí: ~40 partículas CSS, 1,5 s, sin librerías y apagado con movimiento reducido.
 */
import { MOMENTO_DE_LUGAR } from "@/lib/asistentes/momentos";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Asistente } from "@/components/asistentes/Asistente";
import { DegradadoVivo } from "@/components/marca/DegradadoVivo";
import { accesorioArte, NOMBRE_ETAPA, type EstadoAsistente } from "@/lib/asistentes/catalogo";
import { Button } from "@/components/ui/Button";
import { useAsistentes } from "@/lib/asistentes/estado";
import { FICHAS, type Tono } from "@/lib/asistentes/definiciones";
import { ACCESORIO_LABEL, type Accesorio, type AsistenteId, type Colores, type Momento } from "@/lib/asistentes/tipos";
import { useGamificacion, type Celebracion } from "./Gamificacion";
import { esSesionDeBienvenida, useTutorialActivo } from "@/modules/tutorial/Tutorial";
import { IconoRacha } from "./Protagonismo";
import { retro, type Retro } from "@/lib/asistentes/sonido";


const VOZ_NIVEL: Record<Tono, (etapa: string, cambio: boolean) => string> = {
  seco: (e, c) => (c ? `Etapa ${e}. Esto ya es otra cosa.` : "Un nivel más. No está mal."),
  motivador: (e, c) => (c ? `Bienvenido a ${e}. Vas con todo.` : "Un nivel más. Sigue así."),
  tranquilo: (e, c) => (c ? `Llegaste a la etapa ${e}.` : "Un paso más, a tu ritmo."),
};
const VOZ_LOGRO: Record<Tono, string> = {
  seco: "Lo conseguiste. Lo anoto.",
  motivador: "Logro desbloqueado. Esto se celebra.",
  tranquilo: "Desbloqueaste un logro.",
};
const VOZ_DESBLOQUEO: Record<Tono, (n: string) => string> = {
  seco: (n) => `${n} te deja usar algo nuevo. Pruébalo.`,
  motivador: (n) => `Tu vínculo con ${n} creció. Estrena algo.`,
  tranquilo: (n) => `Nuevo desbloqueo por tu vínculo con ${n}.`,
};

const VOZ_HITO: Record<Tono, (d: number) => string> = {
  seco: (d) => (d >= 30 ? `${d} días sin fallar. Esto ya es costumbre.` : `${d} días seguidos. Vamos bien.`),
  motivador: (d) => (d >= 30 ? `¡${d} días seguidos! Eres imparable.` : `¡${d} días seguidos! No la sueltes.`),
  tranquilo: (d) => `Llevas ${d} días seguidos registrando.`,
};
const VOZ_REPARADA: Record<Tono, string> = {
  seco: "Racha recuperada. Esta vez la cuidamos.",
  motivador: "¡Tu racha está de vuelta! Ahora a cuidarla.",
  tranquilo: "Recuperaste tu racha.",
};
const VOZ_META: Record<Tono, string> = {
  seco: "Meta del día cumplida. Lo que sigue es ganancia.",
  motivador: "¡Llegaste a tu meta de hoy! Lo que sumes ahora es extra.",
  tranquilo: "Llegaste a tu meta de hoy.",
};
const VOZ_MISIONES: Record<Tono, string> = {
  seco: "Las tres misiones. Día redondo.",
  motivador: "¡Completaste todas las misiones de hoy! Día redondo.",
  tranquilo: "Completaste las tres misiones de hoy.",
};

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const nombreMes = (k: string) => MESES[Number(k.slice(5, 7)) - 1] ?? k;

const COLORES_CONFETI =["var(--char-lime)", "var(--char-yellow)", "var(--char-lime-soft)", "var(--char-yellow-soft)", "var(--char-sand)", "var(--char-charcoal)"];

function Confeti({ semilla }: { semilla: number }) {
  const piezas = useMemo(() => {
    // Pseudoaleatorio determinista por pieza (sin estado mutable)
    const r = (i: number, k: number) => {
      const x = Math.sin(i * 12.9898 + k * 78.233 + semilla * 3.7) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 40 }, (_, i) => ({
      left: r(i, 1) * 100,
      delay: r(i, 2) * 0.35,
      dur: 1.1 + r(i, 3) * 0.4,
      rot: r(i, 4) * 360,
      drift: (r(i, 5) - 0.5) * 80,
      w: 6 + r(i, 6) * 6,
      h: 8 + r(i, 7) * 8,
      color: COLORES_CONFETI[i % COLORES_CONFETI.length],
      redondo: r(i, 8) > 0.6,
    }));
  }, [semilla]);
  return (
    <div className="confeti pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {piezas.map((p, i) => (
        <span
          key={i}
          className="confeti-pieza absolute top-0"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.redondo ? p.w : p.h,
              borderRadius: p.redondo ? 999 : 2,
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              "--rot": `${p.rot}deg`,
              "--drift": `${p.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Subir de nivel: estrella de cinco puntas (se redondea con un trazo grueso de esquinas redondas) */
function puntosEstrella(ext: number, int: number): string {
  return Array.from({ length: 10 }, (_, k) => {
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? int : ext;
    return `${(Math.cos(ang) * r).toFixed(1)},${(Math.sin(ang) * r).toFixed(1)}`;
  }).join(" ");
}
const ESTRELLA = puntosEstrella(88, 44);

/** Estrellas grandes y translúcidas que flotan en el fondo verde */
const ESTRELLAS_FONDO = [
  { x: "-6%", y: "4%", tam: 150, giro: -14, retraso: 0.25 },
  { x: "74%", y: "-4%", tam: 120, giro: 18, retraso: 0.4 },
  { x: "-4%", y: "56%", tam: 130, giro: 10, retraso: 0.55 },
  { x: "72%", y: "52%", tam: 170, giro: -8, retraso: 0.35 },
];

/** Destellos de cuatro puntas que titilan */
const DESTELLOS = [
  { x: "22%", y: "28%", tam: 22, retraso: 0.6 },
  { x: "72%", y: "70%", tam: 26, retraso: 0.8 },
  { x: "64%", y: "22%", tam: 16, retraso: 1 },
  { x: "30%", y: "74%", tam: 18, retraso: 1.2 },
];

export function CapaCelebraciones() {
  const g = useGamificacion();
  const { estado } = useAsistentes();
  const router = useRouter();
  const [i, setI] = useState(0);
  // Subir de etapa de vínculo: primero celebra y a los 1,6 s aparece la etapa nueva animada
  const [faseEtapa, setFaseEtapa] = useState(-1);
  useEffect(() => {
    const t = setTimeout(() => setFaseEtapa(i), 1600);
    return () => clearTimeout(t);
  }, [i]);
  const panel = useRef<HTMLDivElement>(null);
  const cola = g.celebraciones;
  // Espera a que se cierre el pop-up diario de racha
  const tutorial = useTutorialActivo();
  // (en la sesión de bienvenida ese pop-up no sale, así que no hay que esperarlo)
  const saludoEnPantalla = g.saludoVisible && !esSesionDeBienvenida();
  const abierta = cola.length > 0 && i < cola.length && !saludoEnPantalla && !tutorial;
  const c: Celebracion | undefined = cola[i];

  const cerrar = () => {
    setI(0);
    g.cerrarCelebraciones();
  };
  const siguiente = () => (i + 1 < cola.length ? setI(i + 1) : cerrar());

  // Sonido y vibración una sola vez por celebración, cuando aparece en pantalla
  const sonada = useRef<Celebracion | null>(null);
  const visible = abierta ? c : undefined;
  const ajustes = g.progreso.ajustes;
  useEffect(() => {
    if (!visible || sonada.current === visible) return;
    sonada.current = visible;
    const tipo: Retro = visible.tipo === "balance" && !visible.verde ? "negativo" : visible.tipo === "hito" || visible.tipo === "reparada" ? "racha" : "celebracion";
    retro(tipo, ajustes);
  }, [visible, ajustes]);

  // Foco atrapado y Escape
  useEffect(() => {
    if (!abierta) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setI(0);
        g.cerrarCelebraciones();
      }
      if (e.key === "Tab" && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>("button, a[href]")];
        if (!f.length) return;
        const primero = f[0];
        const ultimo = f[f.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [abierta, i, g]);

  if (!abierta || !c || typeof document === "undefined") return null;

  // Quién celebra y qué se muestra
  let id: AsistenteId = estado.principal;
  let titulo = "";
  let sub = "";
  let etiqueta = "";
  let accesorio: Accesorio | undefined;
  let colores: Colores | undefined;
  let probar: string | null = null;
  let confeti = true;
  let pose: "celebrando" | "triste" = "celebrando";
  let momento: Momento | undefined = c.tipo === "nivel" ? MOMENTO_DE_LUGAR["subir-nivel"] : undefined;
  if (c.tipo === "hito") {
    etiqueta = `Hito de racha · +${c.xp} XP`;
    titulo = `${c.dias} días de racha`;
    sub = VOZ_HITO[estado.ajustes[id].tono](c.dias);
  } else if (c.tipo === "reparada") {
    etiqueta = "Racha reparada";
    titulo = `${c.dias} ${c.dias === 1 ? "día" : "días"} de racha`;
    sub = VOZ_REPARADA[estado.ajustes[id].tono];
  } else if (c.tipo === "meta") {
    etiqueta = "Meta diaria cumplida · +10 XP";
    titulo = `${c.meta} XP hoy`;
    sub = VOZ_META[estado.ajustes[id].tono];
  } else if (c.tipo === "ahorro") {
    id = "centavo";
    momento = "euforico";
    etiqueta = `Meta de ahorro · +${c.xp} XP`;
    titulo = "Meta cumplida";
    sub = "Llegaste al monto que te propusiste. Ahorrar así no es suerte, es constancia.";
    probar = "/finanzas?tab=ahorros";
  } else if (c.tipo === "misiones") {
    etiqueta = "Misiones del día · +20 XP";
    titulo = "Las 3 misiones";
    sub = VOZ_MISIONES[estado.ajustes[id].tono];
  } else if (c.tipo === "balance") {
    id = "centavo";
    const mes = nombreMes(c.mes);
    if (c.verde) {
      etiqueta = `Mes en verde · +${c.xp} XP`;
      titulo = `${mes} en verde`;
      sub = "Ganaste más de lo que gastaste. Así se construye.";
    } else {
      confeti = false;
      pose = "triste";
      etiqueta = `Mes en rojo · −${Math.abs(c.xp)} XP`;
      titulo = `${mes} en rojo`;
      sub = "Gastaste más de lo que entró. Tu nivel no baja, pero este mes toca recuperar.";
    }
    probar = "/finanzas";
  } else if (c.tipo === "nivel") {
    titulo = `Nivel ${c.nivel}`;
    etiqueta = c.cambioEtapa ? "Nueva etapa" : "Subiste de nivel";
    sub = VOZ_NIVEL[estado.ajustes[id].tono](c.etapa, c.cambioEtapa);
  } else if (c.tipo === "logro") {
    if (c.logro.asistente !== "todos") id = c.logro.asistente;
    titulo = c.logro.titulo;
    etiqueta = "Logro desbloqueado";
    sub = `${VOZ_LOGRO[estado.ajustes[id].tono]} ${c.logro.condicion}.`;
  } else if (c.tipo === "coronacion") {
    // Fase 5: vínculo 10, el asistente llega a Rey y se sienta en su trono
    id = c.asistente;
    const a = estado.ajustes[id];
    momento = MOMENTO_DE_LUGAR.coronacion;
    etiqueta = "Coronación · Vínculo 10";
    titulo = `${a.nombre}, leyenda de ${FICHAS[id].modulo.toLowerCase()}`;
    sub = `Llegaron juntos a lo más alto. ${a.nombre} ya tiene su corona y su trono.`;
    probar = `/configuracion?seccion=asistentes&asis=${id}`;
  } else if (c.tipo === "etapa") {
    id = c.asistente;
    const a = estado.ajustes[id];
    etiqueta = `Nueva etapa · Vínculo ${c.etapa === "crece" ? 4 : 7}`;
    titulo = `${a.nombre} ${c.etapa === "crece" ? "crece" : "ya es experto"}`;
    sub = `Su vínculo contigo subió a la etapa ${NOMBRE_ETAPA[c.etapa]}. Así se verá en tu inicio.`;
    probar = `/configuracion?seccion=asistentes&asis=${id}`;
  } else if (c.tipo === "closet") {
    accesorio = c.acc;
    etiqueta = `Nuevo en el clóset · ${c.condicion}`;
    titulo = ACCESORIO_LABEL[c.acc];
    sub = "Ya puedes ponérselo a cualquiera de tus asistentes.";
    probar = `/configuracion?seccion=asistentes&asis=${id}`;
  } else {
    id = c.asistente;
    const a = estado.ajustes[id];
    titulo = c.item.label;
    etiqueta = `Vínculo ${c.item.vinculo} con ${a.nombre}`;
    sub = VOZ_DESBLOQUEO[a.tono](a.nombre);
    probar = `/configuracion?seccion=asistentes&asis=${id}`;
  }
  const a = estado.ajustes[id];
  const etapaNueva = c.tipo === "etapa" ? c.etapa : c.tipo === "coronacion" ? ("leyenda" as const) : null;
  const artePieza = c.tipo === "closet" ? accesorioArte(c.acc) : null;
  const estadoArte: EstadoAsistente | undefined = artePieza
    ? `closet:${artePieza}`
    : etapaNueva
      ? faseEtapa === i
        ? `vinculo:${etapaNueva}`
        : "pose:celebrando"
      : undefined;

  // Subir de nivel: pantalla completa. Arriba, escena verde con estrellas y la mascota;
  // abajo, el número que rueda del nivel anterior al nuevo.
  if (c.tipo === "nivel") {
    return createPortal(
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebracion-titulo"
        aria-describedby="celebracion-sub"
        className="nivel-fondo fixed inset-0 z-[95] flex flex-col overflow-hidden bg-bg text-center"
      >
        {/* Arriba: fondo verde con rayos de sol, estrellas que flotan, la estrella grande y la mascota */}
        <div className="nivel-escena relative flex h-[56%] min-h-[330px] items-center justify-center overflow-hidden" key={`e-${i}`}>
          <DegradadoVivo paleta="celebracion" intensidad="fuerte" />
          <span className="nivel-sol" aria-hidden />
          {ESTRELLAS_FONDO.map((s, k) => (
            <svg key={k} className="nivel-estrella-fondo absolute" viewBox="-100 -100 200 200" width={s.tam} height={s.tam} style={{ left: s.x, top: s.y, "--retraso": `${s.retraso}s`, "--giro": `${s.giro}deg` } as React.CSSProperties} aria-hidden>
              <polygon points={ESTRELLA} fill="rgb(255 255 255 / 0.2)" stroke="rgb(255 255 255 / 0.2)" strokeWidth="26" strokeLinejoin="round" />
            </svg>
          ))}
          {/* Estrella grande y redondeada detrás de la mascota: borde blanco y relleno verde claro (la mascota resalta) */}
          <svg className="nivel-boom absolute" viewBox="-120 -120 240 240" width="350" height="350" aria-hidden>
            <polygon points={ESTRELLA} fill="#ffffff" stroke="#ffffff" strokeWidth="52" strokeLinejoin="round" />
            <polygon points={ESTRELLA} fill="color-mix(in srgb, var(--color-brand) 45%, #ffffff)" stroke="color-mix(in srgb, var(--color-brand) 45%, #ffffff)" strokeWidth="26" strokeLinejoin="round" />
            <polygon points={ESTRELLA} transform="scale(0.72)" fill="rgb(255 255 255 / 0.35)" stroke="rgb(255 255 255 / 0.35)" strokeWidth="20" strokeLinejoin="round" />
          </svg>
          {DESTELLOS.map((d, k) => (
            <span key={k} className="nivel-destello absolute" style={{ left: d.x, top: d.y, "--retraso": `${d.retraso}s` } as React.CSSProperties} aria-hidden>
              <svg viewBox="-10 -10 20 20" width={d.tam} height={d.tam}>
                <path d="M0-10C1 -2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10z" fill="#ffffff" />
              </svg>
            </span>
          ))}
          <div className="nivel-mascota relative mt-6">
            <Asistente id={id} size={200} pose="celebrando" momento={momento} colores={a.colores} accesorio={a.accesorio} mostrarProp={a.mostrarProp} nombre={a.nombre} celebrar={i + 1} />
          </div>
          {/* Borde de abajo en zigzag, como una grieta que da paso al blanco */}
          <svg className="nivel-grieta absolute inset-x-0 bottom-[-1px] w-full" viewBox="0 0 400 60" preserveAspectRatio="none" height="64" aria-hidden>
            <polygon points="0,60 0,30 30,44 58,14 84,40 120,22 150,48 182,10 214,38 246,20 272,46 306,16 338,40 368,24 400,36 400,60" fill="var(--color-bg)" />
          </svg>
        </div>

        {/* Abajo: el número grande en verde y el cierre */}
        <div className="flex flex-1 flex-col items-center px-6 pb-8">
          <h2 id="celebracion-titulo" className="sr-only">
            Nivel {c.nivel}
          </h2>
          <div className="num relative h-[120px] overflow-hidden text-[120px] font-bold leading-[120px] tracking-[-0.04em]" aria-hidden key={`n-${i}`}>
            <div className="nivel-numero" style={{ color: "var(--color-brand)" }}>
              <div className="nivel-rodillo flex flex-col">
                <span>{c.anterior ?? c.nivel - 1}</span>
                <span>{c.nivel}</span>
              </div>
            </div>
          </div>
          <p className="nivel-aparece mt-2 text-[20px] font-bold leading-snug" style={{ color: "var(--color-brand)" }}>
            {c.cambioEtapa ? `Nueva etapa: ${c.etapa}` : `Subiste al nivel ${c.nivel}`}
          </p>
          <p id="celebracion-sub" className="nivel-aparece mx-auto mt-1 max-w-[320px] text-[15px] text-muted" style={{ "--retraso": "1.85s" } as React.CSSProperties}>
            {sub}
          </p>
          {cola.length > 1 ? (
            <p className="nivel-aparece mt-2 text-[12px] text-dim" aria-live="polite" style={{ "--retraso": "1.9s" } as React.CSSProperties}>
              {i + 1} de {cola.length}
            </p>
          ) : null}
          <div className="nivel-aparece mt-auto w-full max-w-[340px] pt-5" style={{ "--retraso": "2s" } as React.CSSProperties}>
            <Button variant="primary" data-autofocus onClick={siguiente} className="w-full">
              {i + 1 < cola.length ? "Siguiente" : "Continuar"}
            </Button>
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[3px] animate-in" onClick={cerrar} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebracion-titulo"
        aria-describedby="celebracion-sub"
        className="relative w-full max-w-[440px] overflow-hidden rounded-[28px] bg-bg px-6 pb-6 pt-4 text-center animate-in"
      >
        {confeti ? <Confeti key={`${i}-${cola.length}`} semilla={i + 1} /> : null}
        <div className={`relative mx-auto -mb-2 flex justify-center ${c.tipo === "coronacion" ? "pt-10" : ""}`}>
          <Asistente
            key={`${id}-${i}`}
            id={id}
            size={c.tipo === "coronacion" ? 210 : 240}
            pose={pose}
            momento={momento}
            colores={colores ?? a.colores}
            accesorio={accesorio ?? a.accesorio}
            estado={estadoArte}
            mostrarProp={a.mostrarProp}
            nombre={a.nombre}
            celebrar={i + 1}
          />
          {c.tipo === "hito" || c.tipo === "reparada" ? (
            <span className="absolute bottom-6 right-[18%] grid place-items-center" aria-hidden>
              <IconoRacha size={72} />
            </span>
          ) : null}
        </div>
        <p className={`relative text-[13px] font-medium ${c.tipo === "balance" && !c.verde ? "text-danger" : "text-brand-soft"}`}>{etiqueta}</p>
        <h2 id="celebracion-titulo" className="relative mt-1 text-[34px] leading-tight tracking-[-0.02em]">
          {titulo}
        </h2>
        <p id="celebracion-sub" className="relative mx-auto mt-2 max-w-[320px] text-[15px] text-muted">
          {sub}
        </p>
        {cola.length > 1 ? (
          <p className="relative mt-3 text-[12px] text-dim" aria-live="polite">
            {i + 1} de {cola.length}
          </p>
        ) : null}
        <div className="relative mt-5 flex flex-wrap justify-center gap-2">
          {probar ? (
            <Button
              variant="secondary"
              className="bg-card"
              onClick={() => {
                cerrar();
                router.push(probar!);
              }}
            >
              {c.tipo === "balance" ? "Ver finanzas" : "Probarlo"}
            </Button>
          ) : null}
          <Button variant="primary" data-autofocus onClick={siguiente}>
            {i + 1 < cola.length ? "Siguiente" : "Continuar"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
