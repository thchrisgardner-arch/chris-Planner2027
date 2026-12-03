"use client";

/**
 * «Tus rangos»: rango por músculo (Hierro → Leyenda) y general, el mapa del cuerpo pintado con el color
 * de cada rango (el caparazón de Brote es la espalda), lo que subiste esta semana, el aviso de los
 * músculos olvidados y la celebración cuando sube un rango (una sola vez cada subida).
 * Sube anotando el peso de cada ejercicio en la rutina de abajo.
 */
import { useEffect, useId } from "react";
import { TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Asistente } from "@/components/asistentes/Asistente";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useToday } from "@/hooks/useToday";
import { almacenEntrenos, verRangos } from "@/lib/salud/entrenos";
import { usePerfilFisico } from "@/lib/salud/perfil";
import { GRUPOS, gruposOlvidados, puntajeGeneral, puntajes, rangoDe, subidaSemana, subidasNuevas, type Rango } from "@/lib/salud/fuerza";
import type { Grupo } from "@/lib/salud/entrenamiento";
import { almacenPersonajeEntreno, elegirPersonajeEntreno, NOMBRE_ENTRENO, NOMBRE_NIVEL, nivelPorSemanas, semanasParaSubir, tieneArte } from "@/lib/entrenamiento/personajes";
import { EvolucionCorporal, PersonajeEntreno, SelectorPersonaje } from "./personajes/PersonajeEntreno";
import { useData } from "@/lib/store/DataProvider";
import { habitoDeEntreno } from "@/lib/salud/entrenamiento";
import { marcasDe } from "@/lib/salud/entrenos";
import { semanasCompletasTotales } from "@/lib/salud/semanaEntreno";
import { cn } from "@/utils/cn";

/** Trofeo de la liga: copa con asas, pie y base, con brillo; la división (III, II, I) va grabada en la copa */
function Trofeo({ rango, size }: { rango: Rango; size: number }) {
  const id = useId().replace(/:/g, "");
  const { color, sombra } = rango.liga;
  const grabado = rango.division ? ["", "I", "II", "III"][rango.division] : "★";
  return (
    <svg viewBox="0 0 48 52" width={size} height={(size * 52) / 48} aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={`t${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={color} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={sombra} />
        </linearGradient>
      </defs>
      {/* Asas */}
      <path d="M11 9 H5 Q3 9 3 12 Q3 22 13 24" fill="none" stroke={sombra} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M37 9 H43 Q45 9 45 12 Q45 22 35 24" fill="none" stroke={sombra} strokeWidth="3.5" strokeLinecap="round" />
      {/* Copa */}
      <path d="M9 5 H39 V14 Q39 30 24 32 Q9 30 9 14 Z" fill={`url(#t${id})`} stroke={sombra} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14 9 V15 Q14 22 18 26" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      {/* Pie y base */}
      <rect x="21" y="31" width="6" height="7" fill={sombra} />
      <rect x="14" y="38" width="20" height="5" rx="1.5" fill={`url(#t${id})`} stroke={sombra} strokeWidth="1.5" />
      <rect x="10" y="43" width="28" height="7" rx="2" fill="var(--char-charcoal)" />
      <text x="24" y="21" textAnchor="middle" fontSize={rango.division === 3 ? 9 : 10} fontWeight="800" fill="#0a0a0a" opacity="0.75" fontFamily="Inter, sans-serif">
        {grabado}
      </text>
    </svg>
  );
}

function Insignia({ rango, grande = false }: { rango: Rango; grande?: boolean }) {
  return (
    <span className={cn("inline-flex items-center font-bold", grande ? "gap-2 text-[17px]" : "gap-1.5 text-[13.5px]")}>
      <Trofeo rango={rango} size={grande ? 52 : 34} />
      {rango.nombre}
    </span>
  );
}

/** Mapa del cuerpo: Brote de frente, cada músculo con el color de su rango */
function MapaMuscular({ rangos }: { rangos: Record<Grupo, Rango> }) {
  const c = (g: Grupo) => rangos[g].liga.color;
  const s = (g: Grupo) => rangos[g].liga.sombra;
  return (
    <svg viewBox="0 0 200 224" className="h-full w-full" role="img" aria-label={`Mapa del cuerpo: ${GRUPOS.map((g) => `${g.nombre} ${rangos[g.id].nombre}`).join(", ")}`}>
      {/* Espalda = el caparazón */}
      <ellipse cx="142" cy="118" rx="48" ry="56" fill={c("espalda")} stroke={s("espalda")} strokeWidth="2" />
      <ellipse cx="164" cy="138" rx="30" ry="40" fill="#0a0a0a" opacity="0.08" />
      {/* Piernas */}
      <rect x="70" y="172" width="22" height="40" rx="11" fill={c("pierna")} stroke={s("pierna")} strokeWidth="2" />
      <rect x="108" y="172" width="22" height="40" rx="11" fill={c("pierna")} stroke={s("pierna")} strokeWidth="2" />
      <ellipse cx="81" cy="214" rx="15" ry="6" fill="var(--char-sand)" />
      <ellipse cx="119" cy="214" rx="15" ry="6" fill="var(--char-sand)" />
      {/* Cuerpo */}
      <rect x="46" y="34" width="108" height="148" rx="52" fill="var(--color-elev)" />
      {/* Pecho y abdomen */}
      <rect x="60" y="100" width="80" height="26" rx="13" fill={c("pecho")} stroke={s("pecho")} strokeWidth="2" />
      <ellipse cx="100" cy="152" rx="30" ry="22" fill={c("core")} stroke={s("core")} strokeWidth="2" />
      {/* Hombros y brazos */}
      <circle cx="50" cy="106" r="15" fill={c("hombro")} stroke={s("hombro")} strokeWidth="2" />
      <circle cx="150" cy="106" r="15" fill={c("hombro")} stroke={s("hombro")} strokeWidth="2" />
      <rect x="28" y="118" width="20" height="46" rx="10" fill={c("brazos")} stroke={s("brazos")} strokeWidth="2" />
      <rect x="152" y="118" width="20" height="46" rx="10" fill={c("brazos")} stroke={s("brazos")} strokeWidth="2" />
      {/* Cara */}
      <circle cx="84" cy="70" r="8" fill="var(--char-white)" />
      <circle cx="116" cy="70" r="8" fill="var(--char-white)" />
      <circle cx="85" cy="71" r="4.4" fill="var(--char-ink)" />
      <circle cx="117" cy="71" r="4.4" fill="var(--char-ink)" />
      <path d="M92 84 Q100 90 108 84" fill="none" stroke="var(--char-ink)" strokeWidth="3" strokeLinecap="round" />
      {/* Hoja */}
      <path d="M150 34 Q152 22 158 14" fill="none" stroke="var(--char-lime-shade)" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="148" cy="14" rx="11" ry="6" fill="var(--char-lime)" transform="rotate(-25 148 14)" />
      <ellipse cx="168" cy="12" rx="11" ry="6" fill="var(--char-lime-shade)" transform="rotate(20 168 12)" />
    </svg>
  );
}

export function RangosMusculo() {
  const today = useToday();
  const datos = almacenEntrenos.useValor();
  const pesoKg = usePerfilFisico().pesoKg;
  const brote = useAsistentes().estado.ajustes.brote;
  const personaje = almacenPersonajeEntreno.useValor().personaje;
  const { db } = useData();
  const p = today ? puntajes(datos.cargas, pesoKg, today) : null;
  const sinVistos = Object.keys(datos.rangosVistos).length === 0;

  // La primera vez se guardan los rangos actuales sin celebrar (solo se celebran las subidas de ahí en adelante)
  useEffect(() => {
    if (!p || !sinVistos) return;
    verRangos(Object.fromEntries([...GRUPOS.map((g) => [g.id, rangoDe(p[g.id].puntaje).clave]), ["general", rangoDe(puntajeGeneral(p)).clave]]));
  }, [p, sinVistos]);

  if (!today || !p) return null;
  const rangos = Object.fromEntries(GRUPOS.map((g) => [g.id, rangoDe(p[g.id].puntaje)])) as Record<Grupo, Rango>;
  const general = puntajeGeneral(p);
  const rGeneral = rangoDe(general);
  const semana = subidaSemana(datos.cargas, pesoKg, today);
  const olvidados = gruposOlvidados(p, today);
  const nuevas = sinVistos ? [] : subidasNuevas(p, datos.rangosVistos);
  const nada = Object.keys(datos.cargas).length === 0;
  // El cuerpo crece con la constancia: cada 4 semanas completas de gym (acumuladas) sube un nivel
  const habitoGym = habitoDeEntreno(db.habits);
  const semanasGym = habitoGym ? semanasCompletasTotales(habitoGym, db.habit_logs, today, marcasDe(habitoGym.id, datos)) : 0;
  const nivel = nivelPorSemanas(semanasGym);
  const faltanSemanas = semanasParaSubir(semanasGym);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold">Tus rangos</h2>
          <p className="mt-0.5 text-[13px] text-muted">Suben con tu progreso, tu constancia y tu fuerza para tu peso. Nunca bajan.</p>
        </div>
        <div className="flex items-center gap-2.5 sm:block sm:text-right">
          <Insignia rango={rGeneral} grande />
          <p className="num text-[12.5px] text-muted sm:mt-1">
            {general} pts{semana.general > 0 ? <span className="font-medium text-fg"> · +{semana.general} esta semana</span> : null}
          </p>
        </div>
      </div>

      {nuevas.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[18px] p-3" style={{ background: "color-mix(in oklab, var(--char-lime) 22%, transparent)" }} role="status">
          {brote.activo ? <Asistente id="brote" size={56} pose="celebrando" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
          <div className="min-w-[170px] flex-1">
            <p className="text-[15px] font-bold">
              {nuevas.length === 1 ? `¡${nuevas[0].nombre} subió a ${nuevas[0].rango.nombre}!` : `¡Subiste de rango en ${nuevas.length === 2 ? "2 grupos" : `${nuevas.length} grupos`}!`}
            </p>
            {nuevas.length > 1 ? <p className="text-[13px] text-muted">{nuevas.map((n) => `${n.nombre}: ${n.rango.nombre}`).join(" · ")}</p> : null}
          </div>
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => verRangos(Object.fromEntries(nuevas.map((n) => [n.id, n.rango.clave])))}>
            ¡Genial!
          </Button>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="mx-auto grid h-[190px] w-[170px] place-items-center">
          {/* Con el arte aprobado, el personaje elegido en su nivel; mientras tanto, el mapa del cuerpo de siempre */}
          {tieneArte(personaje, nivel) ? <PersonajeEntreno id={personaje} nivel={nivel} size={170} /> : <MapaMuscular rangos={rangos} />}
        </div>
        <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {GRUPOS.map((g) => {
            const r = rangos[g.id];
            const sube = semana.porGrupo[g.id];
            return (
              <li key={g.id} className="rounded-[16px] bg-bg px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-medium">{g.nombre}</span>
                  <Insignia rango={r} />
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elev" role="progressbar" aria-label={`${g.nombre}: avance hacia el siguiente rango`} aria-valuenow={Math.round(r.avance * 100)} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full" style={{ width: `${Math.round(r.avance * 100)}%`, background: r.liga.sombra }} />
                </div>
                <p className="num mt-1 flex flex-wrap gap-x-2 text-[11.5px] text-muted">
                  <span>{r.faltan === null ? "Rango máximo" : r.faltan === 1 ? "Falta 1 pt" : `Faltan ${r.faltan} pts`}</span>
                  {sube > 0 ? (
                    <span className="inline-flex items-center gap-0.5 font-medium text-fg">
                      <TrendingUp size={12} /> +{sube}
                    </span>
                  ) : null}
                  {olvidados.includes(g.id) ? <span>· hace 3 semanas sin entrenarlo</span> : null}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <section className="mt-5 rounded-[22px] bg-bg p-4" aria-labelledby="tu-personaje-entreno">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="tu-personaje-entreno" className="text-[16px] font-bold">
            Tu personaje
          </h3>
          <p className="text-[13px] text-muted">
            {NOMBRE_ENTRENO[personaje]} · nivel {nivel}, {NOMBRE_NIVEL[nivel].toLowerCase()} · {semanasGym} {semanasGym === 1 ? "semana completa" : "semanas completas"} de gym{faltanSemanas !== null ? ` · faltan ${faltanSemanas} para subir` : ""}
          </p>
        </div>
        <div className="mt-3">
          <SelectorPersonaje actual={personaje} nivel={nivel} onElegir={elegirPersonajeEntreno} />
        </div>
        <div className="mt-4">
          <EvolucionCorporal id={personaje} nivel={nivel} />
        </div>
      </section>

      <p className="mt-3 text-[12.5px] text-muted">
        {nada ? "Toca un ejercicio de tu rutina y anota el peso para empezar a subir." : "Anota el peso de cada ejercicio en tu rutina: tu mejor serie del día."} Pronto podrás comparar tu rango con tus amigos
        (solo se comparte tu rango, tu puntaje y tu apodo).
      </p>
    </Card>
  );
}
