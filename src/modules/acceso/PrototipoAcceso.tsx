"use client";

/**
 * PROTOTIPO del inicio de sesión de Poku Poku (/acceso). Todo es simulado: no llama a ningún servicio, no envía
 * correos y no guarda nada en el dispositivo. Al terminar abre la App en modo demo.
 * Mismo lenguaje que «¿Dónde trabajas hoy?»: verde de marca, titular enorme y texto siempre en tinta.
 * El acceso local que existía (/login) sigue apagado; esta pantalla no bloquea la App.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { Logo } from "@/components/layout/Logo";
import { GoogleG } from "@/components/ui/GoogleG";
import { ASISTENTE_IDS, type AsistenteId } from "@/lib/asistentes/tipos";
import { cn } from "@/utils/cn";

type Paso = "inicio" | "correo" | "codigo" | "nombre" | "listo";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LARGO = 6;
/** Para poder mostrar cómo se ve el error */
const CODIGO_MALO = "000000";
const ESPERA = 30;

const ESCENA: Record<Paso, { titulo: [string, string]; texto: string; quien: AsistenteId; pose: "feliz" | "orgulloso" | "celebrando" }> = {
  inicio: { titulo: ["Tu vida,", "poku a poku"], texto: "Tu plata, tus hábitos y tus metas en un solo lugar.", quien: "centavo", pose: "feliz" },
  correo: { titulo: ["¿Cuál es", "tu correo?"], texto: "Sirve para entrar y para crear tu cuenta. Sin contraseñas.", quien: "tic", pose: "feliz" },
  codigo: { titulo: ["Revisa", "tu correo"], texto: "Te mandamos un código de 6 números.", quien: "tuerca", pose: "orgulloso" },
  nombre: { titulo: ["¿Cómo te", "llamas?"], texto: "Así te van a saludar tus asistentes.", quien: "brote", pose: "feliz" },
  listo: { titulo: ["Ya estás", "adentro"], texto: "Tu equipo te está esperando.", quien: "centavo", pose: "celebrando" },
};

const boton = "focus-ring inline-flex h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full px-5 text-[15px] font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50";
const negro = cn(boton, "bg-[#0a0a0a] text-white hover:bg-[#2a2a2a]");
const blanco = cn(boton, "bg-white text-[#0a0a0a] hover:bg-[#f1f1f1]");
const enlace = "focus-ring cursor-pointer rounded-full text-[14px] font-medium underline underline-offset-4 disabled:cursor-default disabled:no-underline disabled:opacity-60";
const campo = "h-[52px] w-full rounded-[16px] border-2 border-transparent bg-white px-4 text-[16px] text-[#0a0a0a] outline-none placeholder:text-[#767676] focus:border-[#0a0a0a] aria-invalid:border-[#7a0c0c]";

function Girando() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />;
}

function Apple() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden>
      <path d="M17.05 12.54c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.1-2.01-3.77-2.04-1.6-.16-3.13.94-3.94.94-.82 0-2.07-.92-3.4-.9-1.75.03-3.36 1.02-4.26 2.58-1.82 3.15-.47 7.82 1.3 10.38.87 1.25 1.9 2.66 3.26 2.61 1.31-.05 1.8-.85 3.38-.85 1.58 0 2.02.85 3.4.82 1.41-.02 2.3-1.28 3.16-2.54 1-1.45 1.4-2.86 1.43-2.93-.03-.01-2.75-1.06-2.78-4.16ZM14.45 4.9c.72-.87 1.2-2.08 1.07-3.29-1.03.04-2.28.69-3.02 1.56-.66.77-1.24 2-1.09 3.18 1.15.09 2.32-.58 3.04-1.45Z" />
    </svg>
  );
}

export function PrototipoAcceso() {
  const idCampo = useId();
  const [paso, setPaso] = useState<Paso>("inicio");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [espera, setEspera] = useState(0);
  const reloj = useRef<number | undefined>(undefined);
  const titulo = useRef<HTMLHeadingElement>(null);
  const escena = ESCENA[paso];

  useEffect(() => () => window.clearTimeout(reloj.current), []);
  useEffect(() => {
    if (!espera) return;
    const t = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [espera]);

  const ir = (p: Paso) => {
    window.clearTimeout(reloj.current);
    setCargando(null);
    setError(null);
    setPaso(p);
    // En los pasos sin campo, el foco va al título para que el lector de pantalla lo anuncie
    if (p === "inicio" || p === "listo") window.requestAnimationFrame(() => titulo.current?.focus());
  };
  /** Imita lo que tarda un servicio real */
  const simular = (que: string, luego: () => void) => {
    setError(null);
    setCargando(que);
    reloj.current = window.setTimeout(() => {
      setCargando(null);
      luego();
    }, 900);
  };

  const conProveedor = (que: "google" | "apple") =>
    simular(que, () => {
      setNombre("Alex");
      ir("listo");
    });

  const enviarCorreo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(correo.trim())) return setError("Escribe un correo válido.");
    simular("correo", () => {
      setCodigo("");
      setEspera(ESPERA);
      ir("codigo");
    });
  };

  const verificar = (valor: string) => {
    if (valor.length !== LARGO) return setError(`Escribe los ${LARGO} números del código.`);
    simular("codigo", () => {
      if (valor === CODIGO_MALO) {
        setCodigo("");
        setError("Ese código no sirve o ya venció. Inténtalo de nuevo.");
      } else ir("nombre");
    });
  };

  const guardarNombre = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return setError("Escribe tu nombre.");
    ir("listo");
  };

  // Recarga completa: la App elige sus datos (demo o reales) una sola vez, al abrir
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hace falta recargar
  const abrirDemo = () => window.location.assign("/?demo=1");

  const atras: Partial<Record<Paso, Paso>> = { correo: "inicio", codigo: "correo", nombre: "correo" };
  const errorId = `${idCampo}-error`;
  const ayudaCampo = { "aria-invalid": !!error || undefined, "aria-describedby": error ? errorId : undefined };
  const mensajeError = error ? (
    <p id={errorId} role="alert" className="text-[13.5px] font-medium text-[#7a0c0c]">
      {error}
    </p>
  ) : null;

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-8 pt-5 sm:px-6" style={{ background: "var(--color-brand)", color: "var(--char-ink)" }}>
      <header className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-3">
        <Logo grande />
        <span className="rounded-full bg-black/10 px-3.5 py-1.5 text-[13px] font-medium">Prototipo</span>
      </header>

      <div className="mx-auto grid w-full max-w-[1040px] flex-1 grid-cols-[minmax(0,1fr)] content-center items-center gap-6 py-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,420px)] lg:gap-12">
        <section className="text-center lg:text-left" aria-live="polite">
          <h1 ref={titulo} tabIndex={-1} className="text-[44px] font-black uppercase leading-[0.9] tracking-[-0.045em] outline-none! sm:text-[64px] lg:text-[76px]">
            {escena.titulo[0]}
            <br />
            {escena.titulo[1]}
          </h1>
          <p className="mx-auto mt-4 max-w-[420px] text-[16px] leading-snug sm:text-[17px] lg:mx-0">{escena.texto}</p>
          <div className="mt-6 hidden lg:block">
            <Asistente key={paso} id={escena.quien} size={230} decorativo prioridad pose={escena.pose} />
          </div>
        </section>

        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-5 flex justify-center lg:hidden">
            <Asistente key={paso} id={escena.quien} size={136} decorativo prioridad pose={escena.pose} />
          </div>
          <div>
            {atras[paso] ? (
              <button type="button" onClick={() => ir(atras[paso]!)} className="focus-ring -ml-1 mb-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-1 text-[14px] font-medium">
                <ArrowLeft size={18} aria-hidden /> {paso === "correo" ? "Volver" : "Cambiar correo"}
              </button>
            ) : null}

            {paso === "inicio" ? (
              <div className="flex flex-col gap-3">
                <button type="button" className={blanco} disabled={!!cargando} onClick={() => conProveedor("google")}>
                  {cargando === "google" ? <Girando /> : <GoogleG />} Continuar con Google
                </button>
                <button type="button" className={blanco} disabled={!!cargando} onClick={() => conProveedor("apple")}>
                  {cargando === "apple" ? <Girando /> : <Apple />} Continuar con Apple
                </button>
                <button type="button" className={negro} disabled={!!cargando} onClick={() => ir("correo")}>
                  <Mail size={19} aria-hidden /> Continuar con correo
                </button>
                <button type="button" className={cn(enlace, "mt-3 self-center")} disabled={!!cargando} onClick={abrirDemo}>
                  Seguir sin cuenta
                </button>
                <p className="mt-1 text-center text-[13px] leading-snug">Sin cuenta, todo se guarda solo en este dispositivo.</p>
              </div>
            ) : null}

            {paso === "correo" ? (
              <form onSubmit={enviarCorreo} noValidate className="flex flex-col gap-3">
                <label htmlFor={idCampo} className="text-[14px] font-medium">
                  Correo
                </label>
                <input id={idCampo} type="email" inputMode="email" autoComplete="off" autoFocus placeholder="tu@correo.com" value={correo} onChange={(e) => setCorreo(e.target.value)} className={campo} {...ayudaCampo} />
                {mensajeError}
                <button type="submit" className={cn(negro, "mt-2")} disabled={!!cargando}>
                  {cargando ? <Girando /> : null} {cargando ? "Enviando…" : "Enviarme el código"}
                </button>
              </form>
            ) : null}

            {paso === "codigo" ? (
              <form
                noValidate
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  verificar(codigo);
                }}
              >
                <label htmlFor={idCampo} className="text-[14px] leading-snug">
                  Código enviado a <span className="font-medium [overflow-wrap:anywhere]">{correo.trim()}</span>
                </label>
                {/* Un solo campo real encima de las casillas: así funcionan pegar, borrar y el autocompletado del celular */}
                <div className="relative">
                  <input
                    id={idCampo}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={LARGO}
                    value={codigo}
                    readOnly={!!cargando}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, LARGO);
                      setCodigo(v);
                      setError(null);
                      if (v.length === LARGO) verificar(v);
                    }}
                    className="absolute inset-0 z-10 h-full w-full cursor-text text-[16px] opacity-0"
                    {...ayudaCampo}
                  />
                  <div aria-hidden className="grid grid-cols-6 gap-2">
                    {Array.from({ length: LARGO }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "num grid h-14 place-items-center rounded-[16px] border-2 bg-white text-[24px] font-bold transition-colors",
                          error ? "border-[#7a0c0c]" : i === Math.min(codigo.length, LARGO - 1) ? "border-[#0a0a0a]" : "border-transparent",
                        )}
                      >
                        {codigo[i] ?? ""}
                      </span>
                    ))}
                  </div>
                </div>
                {mensajeError}
                <button type="submit" className={cn(negro, "mt-2")} disabled={!!cargando}>
                  {cargando ? <Girando /> : null} {cargando ? "Revisando…" : "Continuar"}
                </button>
                <button type="button" className={cn(enlace, "num mt-2 self-center")} disabled={espera > 0 || !!cargando} onClick={() => setEspera(ESPERA)}>
                  {espera > 0 ? `Pedir otro código en ${espera} s` : "Pedir otro código"}
                </button>
                <p className="rounded-[16px] bg-black/10 px-4 py-3 text-[13px] leading-snug">Prototipo: no se envía ningún correo. Usa 6 números cualquiera, o {CODIGO_MALO} para ver el error.</p>
              </form>
            ) : null}

            {paso === "nombre" ? (
              <form onSubmit={guardarNombre} noValidate className="flex flex-col gap-3">
                <label htmlFor={idCampo} className="text-[14px] font-medium">
                  Tu nombre
                </label>
                <input id={idCampo} autoComplete="off" autoFocus maxLength={40} placeholder="Ej. Alex" value={nombre} onChange={(e) => setNombre(e.target.value)} className={campo} {...ayudaCampo} />
                {mensajeError}
                <button type="submit" className={cn(negro, "mt-2")}>
                  Continuar
                </button>
              </form>
            ) : null}

            {paso === "listo" ? (
              <div className="flex flex-col items-center text-center">
                <p className="text-[24px] font-bold leading-tight [overflow-wrap:anywhere]">¡Hola, {nombre.trim()}!</p>
                <p className="mt-2 text-[15px] leading-snug">Ellos te van a acompañar todos los días.</p>
                <div className="mt-5 grid grid-cols-6 gap-1">
                  {ASISTENTE_IDS.map((id) => (
                    <Asistente key={id} id={id} size={48} animado={false} decorativo pose="feliz" />
                  ))}
                </div>
                <button type="button" className={cn(negro, "mt-6")} onClick={abrirDemo}>
                  Entrar a Poku Poku <ArrowRight size={18} aria-hidden />
                </button>
                <button type="button" className={cn(enlace, "mt-4")} onClick={() => ir("inicio")}>
                  Ver el prototipo otra vez
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
