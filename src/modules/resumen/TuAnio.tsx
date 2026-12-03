"use client";

/**
 * «Tu año, poku a poku»: el resumen del año en historias (como el de Spotify), con los datos reales.
 * 1 Intro · 2 Centavo, finanzas · 3 Brote, hábitos · 4 Tu equipo · 5 Tu personaje del año · 6 Tarjeta para compartir.
 * Se avanza tocando (derecha = siguiente, izquierda = anterior) o con las flechas; Escape cierra.
 * Los degradados animados (DegradadoVivo) son exclusivos de este resumen.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Share2, X } from "lucide-react";
import { Asistente } from "@/components/asistentes/Asistente";
import { DegradadoVivo } from "@/components/marca/DegradadoVivo";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import { useGamificacion } from "@/modules/asistentes/Gamificacion";
import { almacenEntrenos } from "@/lib/salud/entrenos";
import { usePerfilFisico } from "@/lib/salud/perfil";
import { PERSONAJES, NOMBRE_PERSONAJE, type EstadoAsistente } from "@/lib/asistentes/catalogo";
import type { AsistenteId } from "@/lib/asistentes/tipos";
import { MESES, mesesEnPalabras, resumenAnio, temporadaResumen, type ResumenAnio } from "@/lib/resumen/anio";
import { formatKpiCOP } from "@/utils/money";
import { cn } from "@/utils/cn";
import { compartirTarjeta } from "./tarjetaImagen";
import "./tu-anio.css";

const TOTAL = 6;

export const AREA: Record<AsistenteId, string> = {
  centavo: "Finanzas",
  brote: "Hábitos",
  tuerca: "Proyectos",
  tic: "Calendario",
  cima: "Objetivos",
  antojo: "Wishlist",
};
export const LEMA: Record<AsistenteId, string> = {
  centavo: "Cuidando cada peso",
  brote: "Constancia pura",
  tuerca: "Manos a la obra",
  tic: "Siempre a tiempo",
  cima: "Directo a la meta",
  antojo: "Antojos con cabeza",
};
/** Fondo suave del círculo del personaje (token --char-*-soft o mezcla) */
const FONDO_CIRCULO: Record<AsistenteId, string> = {
  centavo: "var(--char-yellow-soft)",
  brote: "var(--char-lime-soft)",
  tuerca: "var(--char-cream)",
  tic: "var(--char-white-shade)",
  cima: "var(--char-cream)",
  antojo: "var(--char-white-shade)",
};

const pctTexto = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))} %`;

export function TuAnio() {
  const router = useRouter();
  const hoy = useToday();
  const { db } = useData();
  const { progreso } = useGamificacion();
  const entrenos = almacenEntrenos.useValor();
  const perfil = usePerfilFisico();
  const anio = temporadaResumen(hoy) ?? Number(hoy.slice(0, 4));
  const r = useMemo(
    () => resumenAnio({ db, progreso, cargas: entrenos.cargas, pesoKg: perfil.pesoKg, anio, hoy }),
    [db, progreso, entrenos.cargas, perfil.pesoKg, anio, hoy],
  );
  const [i, setI] = useState(0);
  const [montos, setMontos] = useState(false);
  const [compartiendo, setCompartiendo] = useState<string | null>(null);

  const cerrar = useCallback(() => router.push("/"), [router]);
  const ir = useCallback((d: number) => setI((x) => Math.max(0, Math.min(TOTAL - 1, x + d))), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight") ir(1);
      if (e.key === "ArrowLeft") ir(-1);
    };
    window.addEventListener("keydown", tecla);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = previo;
    };
  }, [cerrar, ir]);

  const tocar = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input, label")) return;
    const caja = e.currentTarget.getBoundingClientRect();
    ir(e.clientX - caja.left > caja.width / 3 ? 1 : -1);
  };

  const compartir = async () => {
    setCompartiendo("Preparando tu tarjeta…");
    try {
      const resultado = await compartirTarjeta(r, montos);
      setCompartiendo(resultado === "descargada" ? "Listo: la tarjeta quedó en tus descargas." : null);
    } catch {
      setCompartiendo("No se pudo preparar la imagen. Intenta otra vez.");
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={`Tu ${anio}, poku a poku`} className="tu-anio fixed inset-0 z-[150] overflow-hidden">
      <div className="mx-auto flex h-full max-w-[440px] flex-col px-5 pb-6 pt-4">
        {/* Progreso de las historias */}
        <div className="relative z-10 flex gap-1.5" aria-hidden>
          {Array.from({ length: TOTAL }, (_, k) => (
            <div key={k} className="tu-segmento flex-1">
              <span style={{ width: k <= i ? "100%" : "0%" }} />
            </div>
          ))}
        </div>
        <div className="relative z-10 mt-5 flex items-center justify-between">
          <p className="text-[15px] font-extrabold">{i === TOTAL - 1 ? "Tu tarjeta del año" : "Poku Poku"}</p>
          <button type="button" onClick={cerrar} aria-label="Cerrar el resumen del año" className="focus-ring grid h-10 w-10 cursor-pointer place-items-center rounded-full hover:bg-[var(--tu-linea)]">
            <X size={24} />
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{`Historia ${i + 1} de ${TOTAL}`}</p>

        <div className="relative mt-2 min-h-0 flex-1" onClick={tocar}>
          <div key={i} className="tu-entra flex h-full flex-col">
            {i === 0 ? <Intro r={r} onSeguir={() => ir(1)} /> : null}
            {i === 1 ? <Finanzas r={r} /> : null}
            {i === 2 ? <Habitos r={r} /> : null}
            {i === 3 ? <Equipo r={r} /> : null}
            {i === 4 ? <PersonajeAnio r={r} onCompartir={() => ir(1)} /> : null}
            {i === 5 ? (
              <Tarjeta r={r} montos={montos} setMontos={setMontos} onCompartir={compartir} aviso={compartiendo} onOtraVez={() => setI(0)} />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═════ 1 · Intro ═════ */
function Intro({ r, onSeguir }: { r: ResumenAnio; onSeguir: () => void }) {
  return (
    <>
      <div className="tu-desvanece-borde pointer-events-none absolute inset-x-[-90px] top-[-30px] h-[48%]">
        <DegradadoVivo className="tu-manchas" intensidad="suave" grano={false} />
      </div>
      <div className="relative mt-auto">
        <span className="tu-etiqueta text-[var(--tu-lima)]">Tu año, poku a poku</span>
        <h1 className="tu-titular mt-6 text-[clamp(52px,15vw,72px)] uppercase">
          Tu {r.anio}
          <br />
          fue más
          <br />
          <span className="text-[var(--tu-lima)]">poku a</span>
          <br />
          <span className="text-[var(--tu-amarillo)]">poku.</span>
        </h1>
        <p className="mt-6 text-[17px] leading-snug text-[var(--tu-suave)]">
          {r.meses ? `${mesesEnPalabras(r.meses)}, seis personajes` : "Seis personajes"} y todo lo que lograste. Te lo contamos de a poquito.
        </p>
      </div>
      <div className="relative mt-8 grid grid-cols-6 justify-items-center" aria-hidden>
        {PERSONAJES.map((p) => (
          <Asistente key={p} personaje={p} estado={"pose:saludando" as EstadoAsistente} size={50} decorativo />
        ))}
      </div>
      <button type="button" onClick={onSeguir} className="focus-ring relative mt-6 h-14 w-full cursor-pointer rounded-full bg-[var(--tu-lima)] text-[18px] font-extrabold text-[var(--tu-tinta)]">
        Ver mi año
      </button>
    </>
  );
}

/* ═════ 2 · Centavo, finanzas ═════ */
function Finanzas({ r }: { r: ResumenAnio }) {
  const f = r.finanzas;
  return (
    <>
      <div className="tu-desvanece-borde pointer-events-none absolute inset-x-[-60px] bottom-[6%] h-[34%]">
        <DegradadoVivo className="tu-manchas" grano={false} />
      </div>
      <div className="relative flex items-start justify-between gap-3">
        <span className="tu-etiqueta mt-16 whitespace-nowrap text-[var(--tu-amarillo)]">Centavo · Finanzas</span>
        <Asistente personaje="centavo" estado={"pose:celebrando" as EstadoAsistente} size={128} decorativo />
      </div>
      {f ? (
        <div className="relative">
          <p className="mt-2 text-[24px] font-extrabold leading-tight">
            {f.ahorro >= 0 ? (
              <>
                Este año
                <br />
                ahorraste
              </>
            ) : (
              <>
                Este año tu
                <br />
                balance quedó en
              </>
            )}
          </p>
          <p className={cn("tu-titular mt-1 text-[clamp(64px,19vw,92px)]", f.ahorro >= 0 ? "text-[var(--tu-lima)]" : "text-[var(--tu-amarillo)]")}>{formatKpiCOP(f.ahorro)}</p>
          {f.variacion !== null && f.ahorro > 0 ? (
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-[var(--tu-amarillo)] px-4 py-1.5 text-[16px] font-extrabold text-[var(--tu-tinta)]">
              <ArrowUpRight size={18} className={f.variacion < 0 ? "rotate-90" : ""} />
              {Math.abs(Math.round(f.variacion))} % {f.variacion >= 0 ? "más" : "menos"} que en {r.anio - 1}
            </span>
          ) : null}
          <div className="mt-6 grid grid-cols-2 gap-5">
            {f.mejorMes ? (
              <Dato titulo="Tu mejor mes" valor={MESES[f.mejorMes.mes - 1]} detalle={`Ahorraste ${formatKpiCOP(f.mejorMes.ahorro)}`} />
            ) : null}
            {f.categoria ? <Dato titulo="Categoría #1" valor={f.categoria.nombre} detalle={`${f.categoria.pct} % de tus gastos`} /> : null}
          </div>
          {f.hormiga ? (
            <div className="tu-borde mt-6 rounded-[24px] p-5">
              <p className="text-[13px] font-extrabold uppercase tracking-[0.04em] text-[var(--tu-amarillo)]">Tu gasto hormiga del año</p>
              <p className="mt-2 flex items-baseline gap-3">
                <span className="tu-titular text-[56px]">{f.hormiga.veces}</span>
                <span className="text-[24px] font-extrabold lowercase">{f.hormiga.nombre}</span>
              </p>
              <p className="mt-2 text-[16px]">{formatKpiCOP(f.hormiga.total)} en todo el año.</p>
              <p className="mt-2 text-[15px] font-bold text-[var(--tu-lima)]">Centavo: «Sin culpa. Los gustos chiquitos también cuentan».</p>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="relative mt-6 text-[20px] font-bold leading-snug">Este año no registraste movimientos. Cuando lo hagas, Centavo te cuenta en qué se fue la plata.</p>
      )}
      <p className="relative z-10 mt-auto pt-4 text-center text-[15px] font-bold text-[var(--tu-suave)]">Toca para seguir</p>
    </>
  );
}

/* ═════ 3 · Brote, hábitos ═════ */
function Habitos({ r }: { r: ResumenAnio }) {
  const h = r.habitos;
  return (
    <>
      <div className="tu-desvanece-abajo pointer-events-none absolute inset-x-[-40px] top-[-40px] h-[34%]">
        <DegradadoVivo className="tu-manchas" grano={false} />
      </div>
      <div className="relative flex items-start justify-between gap-3">
        <span className="tu-etiqueta mt-14 whitespace-nowrap text-[var(--tu-lima)]">Brote · Hábitos</span>
        <Asistente personaje="brote" estado={"pose:feliz" as EstadoAsistente} size={124} decorativo />
      </div>
      {h.registros ? (
        <div className="relative">
          <p className="mt-2 text-[24px] font-extrabold">Marcaste tus hábitos</p>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="tu-titular text-[clamp(64px,19vw,92px)] text-[var(--tu-lima)]">{h.registros}</span>
            <span className="text-[28px] font-extrabold">veces</span>
          </p>
          <div className="mt-6 grid grid-cols-2 gap-5">
            {r.racha ? <Dato titulo="Tu mejor racha" valor={`${r.racha} ${r.racha === 1 ? "día" : "días"}`} /> : null}
            {h.semanas >= 4 ? <Dato titulo="Semanas cumplidas" valor={`${h.semanasCumplidas} de ${h.semanas}`} /> : null}
            {h.gym ? <Dato titulo="Gimnasio" valor={`${h.gym} ${h.gym === 1 ? "día" : "días"}`} detalle={r.rangoGym ? `Rango ${r.rangoGym}` : undefined} /> : null}
          </div>
          {h.top.length ? (
            <div className="mt-6">
              <p className="text-[13px] font-extrabold uppercase tracking-[0.04em] text-[var(--tu-amarillo)]">Tus hábitos estrella</p>
              <ol className="mt-2 space-y-1 text-[18px] font-bold">
                {h.top.slice(0, 3).map((t, k) => (
                  <li key={t.nombre}>
                    <span className="text-[var(--tu-lima)]">{k + 1}</span> {t.nombre} <span className="font-medium text-[var(--tu-suave)]">· {t.veces}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="relative mt-6 text-[20px] font-bold leading-snug">Este año no marcaste hábitos. Brote te espera con uno chiquito para empezar.</p>
      )}
      <p className="relative z-10 mt-auto pt-4 text-center text-[15px] font-bold text-[var(--tu-suave)]">Toca para seguir</p>
    </>
  );
}

/* ═════ 4 · Tu equipo ═════ */
function Equipo({ r }: { r: ResumenAnio }) {
  const e = r.equipo;
  const filas: { id: AsistenteId; valor: number; texto: string }[] = [
    { id: "tuerca", valor: e.tareas, texto: e.tareas === 1 ? "pendiente cerrado" : "pendientes cerrados" },
    { id: "tic", valor: e.eventos, texto: e.eventos === 1 ? "evento en el calendario" : "eventos en el calendario" },
    { id: "cima", valor: e.objetivos, texto: e.objetivos === 1 ? "objetivo logrado" : "objetivos logrados" },
    { id: "antojo", valor: e.deseos, texto: e.deseos === 1 ? "deseo cumplido" : "deseos cumplidos" },
  ];
  return (
    <>
      <div className="tu-desvanece-borde pointer-events-none absolute inset-x-[-60px] bottom-[6%] h-[30%]">
        <DegradadoVivo className="tu-manchas" grano={false} />
      </div>
      <span className="tu-etiqueta relative mt-6 self-start text-[var(--tu-lima)]">Tu equipo</span>
      <p className="relative mt-4 text-[30px] font-extrabold leading-tight">Y el resto del equipo tampoco se quedó quieto.</p>
      <ul className="relative mt-6 grid grid-cols-2 gap-3">
        {filas.map((f) => (
          <li key={f.id} className="rounded-[22px] bg-[var(--tu-tarjeta)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-[var(--tu-amarillo)]">{NOMBRE_PERSONAJE[f.id]}</span>
              <Asistente personaje={f.id} estado={"pose:feliz" as EstadoAsistente} size={48} decorativo />
            </div>
            <p className="tu-titular mt-2 text-[44px]">{f.valor}</p>
            <p className="mt-1 text-[14px] leading-tight text-[var(--tu-suave)]">{f.texto}</p>
          </li>
        ))}
      </ul>
      {e.proyectos ? <p className="relative mt-4 text-[16px] font-bold text-[var(--tu-lima)]">Y {e.proyectos === 1 ? "un proyecto terminado" : `${e.proyectos} proyectos terminados`}. Tuerca no lo olvida.</p> : null}
      <p className="relative z-10 mt-auto pt-4 text-center text-[15px] font-bold text-[var(--tu-suave)]">Toca para seguir</p>
    </>
  );
}

/* ═════ 5 · Tu personaje del año ═════ */
export function statsPersonaje(id: AsistenteId, r: ResumenAnio): { t: string; v: string; destacar?: boolean }[] {
  const f = r.finanzas;
  const racha = { t: "Racha", v: `${r.racha} d` };
  const meses = { t: "Meses", v: String(r.meses) };
  switch (id) {
    case "centavo":
      return [
        { t: "Ahorro", v: f && f.variacion !== null ? pctTexto(f.variacion) : "—" },
        { t: "Mejor mes", v: f?.mejorMes ? MESES[f.mejorMes.mes - 1].slice(0, 3) : "—" },
        { t: "Hormiga", v: f?.hormiga ? String(f.hormiga.veces) : "—", destacar: true },
      ];
    case "brote":
      return [racha, { t: "Gym", v: String(r.habitos.gym) }, { t: "Rango", v: r.rangoGym ?? "—", destacar: true }];
    case "tuerca":
      return [{ t: "Pendientes", v: String(r.equipo.tareas) }, { t: "Proyectos", v: String(r.equipo.proyectos) }, { ...racha, destacar: true }];
    case "tic":
      return [{ t: "Eventos", v: String(r.equipo.eventos) }, meses, { ...racha, destacar: true }];
    case "cima":
      return [{ t: "Objetivos", v: String(r.equipo.objetivos) }, meses, { ...racha, destacar: true }];
    case "antojo":
      return [{ t: "Deseos", v: String(r.equipo.deseos) }, meses, { ...racha, destacar: true }];
  }
}

function frasePersonaje(id: AsistenteId, r: ResumenAnio): string {
  const f = r.finanzas;
  switch (id) {
    case "centavo":
      return f && f.ahorro > 0 ? `Ahorraste ${formatKpiCOP(f.ahorro)} este año.` : "Llevaste tus cuentas todo el año.";
    case "brote":
      return r.habitos.semanas >= 4 ? `Cumpliste tus hábitos ${r.habitos.semanasCumplidas} de ${r.habitos.semanas} semanas.` : `Marcaste tus hábitos ${r.habitos.registros} veces.`;
    case "tuerca":
      return `Cerraste ${r.equipo.tareas} pendientes.`;
    case "tic":
      return `Tuviste ${r.equipo.eventos} eventos en el calendario.`;
    case "cima":
      return `Lograste ${r.equipo.objetivos} ${r.equipo.objetivos === 1 ? "objetivo" : "objetivos"}.`;
    case "antojo":
      return `Cumpliste ${r.equipo.deseos} ${r.equipo.deseos === 1 ? "deseo" : "deseos"} de tu wishlist.`;
  }
}

function PersonajeAnio({ r, onCompartir }: { r: ResumenAnio; onCompartir: () => void }) {
  const id = r.personaje?.id;
  return (
    <>
      <span className="tu-etiqueta relative mt-4 self-center text-[var(--tu-lima)]">Tu personaje del año</span>
      <p className="relative mt-3 text-center text-[34px] font-black tracking-[-0.03em]">Este año fuiste…</p>
      {id ? (
        <>
          <div className="relative mt-6 flex flex-1 items-center justify-center">
            <div className="tu-desvanece-borde pointer-events-none absolute inset-[-30px]">
              <DegradadoVivo className="tu-manchas" intensidad="fuerte" />
            </div>
            <div className="tu-carta tu-borde relative flex w-[86%] rounded-[30px] p-5 pr-3">
              <div className="min-w-0 flex-1">
                <div className="mx-auto grid aspect-square w-[82%] place-items-center overflow-hidden rounded-full border-[3px] border-[var(--tu-lima)]" style={{ background: FONDO_CIRCULO[id] }}>
                  <Asistente personaje={id} estado={"pose:celebrando" as EstadoAsistente} size={170} />
                </div>
                <p className="tu-titular mt-5 text-[46px] uppercase">{NOMBRE_PERSONAJE[id]}</p>
                <p className="mt-1 text-[18px] font-extrabold text-[var(--tu-lima)]">{LEMA[id]}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--tu-linea)] pt-3">
                  {statsPersonaje(id, r).map((s) => (
                    <div key={s.t} className="min-w-0">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[var(--tu-suave)]">{s.t}</p>
                      <p className={cn("font-black leading-tight", s.v.length > 6 ? "text-[15px]" : "text-[20px]", s.destacar && "text-[var(--tu-amarillo)]")}>{s.v}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="tu-franja ml-3 flex w-11 flex-col items-center justify-between rounded-full py-4 text-[15px] font-black uppercase">
                <span className="[writing-mode:vertical-rl] rotate-180">Poku {r.anio}</span>
                <span className="[writing-mode:vertical-rl] rotate-180">Nº 0{PERSONAJES.indexOf(id) + 1}</span>
              </div>
            </div>
          </div>
          <p className="relative mt-6 text-center text-[18px] leading-snug text-[var(--tu-suave)]">
            {frasePersonaje(id, r)} <strong className="text-[var(--tu-crema)]">{NOMBRE_PERSONAJE[id]} está feliz.</strong>
          </p>
          <button type="button" onClick={onCompartir} className="focus-ring relative mt-5 h-14 w-full cursor-pointer rounded-full bg-[var(--tu-lima)] text-[18px] font-extrabold text-[var(--tu-tinta)]">
            Compartir mi carta
          </button>
        </>
      ) : (
        <p className="relative mt-10 text-center text-[20px] font-bold leading-snug">
          Todavía no hay un favorito. Suma acciones en la app y el próximo año te contamos quién te acompañó más.
        </p>
      )}
    </>
  );
}

/* ═════ 6 · Tarjeta para compartir ═════ */
function Tarjeta({
  r,
  montos,
  setMontos,
  onCompartir,
  aviso,
  onOtraVez,
}: {
  r: ResumenAnio;
  montos: boolean;
  setMontos: (v: boolean) => void;
  onCompartir: () => void;
  aviso: string | null;
  onOtraVez: () => void;
}) {
  const id = r.personaje?.id ?? "brote";
  const f = r.finanzas;
  const ahorro = f ? (montos ? formatKpiCOP(f.ahorro) : f.variacion !== null ? pctTexto(f.variacion) : null) : null;
  return (
    <>
      <div className="relative mx-auto w-full overflow-hidden rounded-[28px] bg-[var(--char-ink-shade)]">
        <div className="relative grid h-[200px] place-items-center">
          <DegradadoVivo className="tu-manchas-grises" intensidad="fuerte" />
          <div className="relative grid h-[150px] w-[150px] place-items-center overflow-hidden rounded-full border-[5px] border-[var(--tu-tinta)]" style={{ background: FONDO_CIRCULO[id] }}>
            <Asistente personaje={id} estado={"pose:feliz" as EstadoAsistente} size={128} decorativo />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-5 p-5">
          <Lista titulo="Mis top hábitos" items={r.habitos.top.map((t) => t.nombre)} vacio="Sin hábitos aún" />
          <Lista titulo="Mis logros" items={r.logros} vacio="Los de este año" />
          {ahorro ? <Grande titulo={montos ? "Ahorré" : "Ahorro"} valor={ahorro} /> : <span />}
          {r.personaje ? <Grande titulo="Mi personaje" valor={NOMBRE_PERSONAJE[id]} /> : null}
        </div>
        <div className="mx-5 flex items-center justify-between border-t border-[var(--tu-linea)] py-3 text-[14px] font-extrabold text-[var(--tu-lima)]">
          <span>Poku Poku</span>
          <span className="uppercase tracking-[0.04em]">Tu año, poku a poku</span>
        </div>
      </div>
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-[22px] bg-[var(--tu-tarjeta)] px-5 py-3">
        <span>
          <span className="block text-[16px] font-extrabold">Mostrar montos</span>
          <span className="block text-[14px] text-[var(--tu-suave)]">{montos ? "Encendido: se ven los valores en pesos" : "Apagado: solo porcentajes y logros"}</span>
        </span>
        <input type="checkbox" checked={montos} onChange={(e) => setMontos(e.target.checked)} className="h-6 w-6 cursor-pointer accent-[var(--tu-lima)]" />
      </label>
      <button type="button" onClick={onCompartir} className="focus-ring mt-3 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--tu-lima)] text-[18px] font-extrabold text-[var(--tu-tinta)]">
        <Share2 size={20} /> Compartir en historias
      </button>
      {aviso ? (
        <p className="mt-2 text-center text-[14px] text-[var(--tu-suave)]" role="status">
          {aviso}
        </p>
      ) : null}
      <button type="button" onClick={onOtraVez} className="focus-ring mt-2 h-11 w-full cursor-pointer rounded-full text-[16px] font-extrabold text-[var(--tu-suave)] hover:text-[var(--tu-crema)]">
        Ver mi año otra vez
      </button>
    </>
  );
}

function Dato({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="min-w-0 border-t border-[var(--tu-linea)] pt-3">
      <p className="text-[15px] font-bold text-[var(--tu-suave)]">{titulo}</p>
      <p className="mt-1 truncate text-[30px] font-black tracking-[-0.02em] first-letter:uppercase">{valor}</p>
      {detalle ? <p className="mt-0.5 text-[15px] text-[var(--tu-suave)]">{detalle}</p> : null}
    </div>
  );
}
function Lista({ titulo, items, vacio }: { titulo: string; items: string[]; vacio: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[14px] font-bold text-[var(--tu-suave)]">{titulo}</p>
      {items.length ? (
        <ol className="mt-1 space-y-0.5 text-[15px] font-extrabold text-[var(--tu-lima)]">
          {items.slice(0, 5).map((t, k) => (
            <li key={`${t}-${k}`} className="truncate">
              {k + 1} {t}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-[15px] font-bold text-[var(--tu-suave)]">{vacio}</p>
      )}
    </div>
  );
}
function Grande({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[14px] font-bold text-[var(--tu-suave)]">{titulo}</p>
      <p className="truncate text-[34px] font-black tracking-[-0.03em] text-[var(--tu-amarillo)]">{valor}</p>
    </div>
  );
}
