"use client";

/**
 * «Tus rangos»: tu personaje de entrenamiento en el nivel de tu cuerpo (sube con las semanas completas de gym)
 * y tu rango general (un solo trofeo, Hierro → Leyenda), con lo que subiste esta semana y la celebración
 * cuando sube un rango (una sola vez cada subida). «Cambiar personaje» abre la elección en una ventana.
 * Sube anotando el peso de cada ejercicio en la rutina de abajo.
 */
import { useEffect, useState } from "react";
import { Repeat } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Asistente } from "@/components/asistentes/Asistente";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useToday } from "@/hooks/useToday";
import { almacenEntrenos, verRangos } from "@/lib/salud/entrenos";
import { usePerfilFisico } from "@/lib/salud/perfil";
import { GRUPOS, puntajeGeneral, puntajes, rangoDe, subidaSemana, subidasNuevas, type Rango } from "@/lib/salud/fuerza";
import { almacenPersonajeEntreno, elegirPersonajeEntreno, NOMBRE_ENTRENO, NOMBRE_NIVEL, nivelPorSemanas, semanasParaSubir } from "@/lib/entrenamiento/personajes";
import { EvolucionCorporal, PersonajeEntreno, SelectorPersonaje } from "./personajes/PersonajeEntreno";
import { useData } from "@/lib/store/DataProvider";
import { habitoDeEntreno } from "@/lib/salud/entrenamiento";
import { marcasDe } from "@/lib/salud/entrenos";
import { semanasCompletasTotales } from "@/lib/salud/semanaEntreno";

/** Trofeo de la liga (arte aprobado, public/trofeos/<liga>.webp). La división se lee en el nombre de al lado */
function Trofeo({ rango, size }: { rango: Rango; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/trofeos/${rango.liga.id}.webp`} alt="" aria-hidden width={size} height={size} className="shrink-0 object-contain" draggable={false} />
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
  const [eligiendo, setEligiendo] = useState(false);

  // La primera vez se guardan los rangos actuales sin celebrar (solo se celebran las subidas de ahí en adelante)
  useEffect(() => {
    if (!p || !sinVistos) return;
    verRangos(Object.fromEntries([...GRUPOS.map((g) => [g.id, rangoDe(p[g.id].puntaje).clave]), ["general", rangoDe(puntajeGeneral(p)).clave]]));
  }, [p, sinVistos]);

  if (!today || !p) return null;
  const general = puntajeGeneral(p);
  const rGeneral = rangoDe(general);
  const semana = subidaSemana(datos.cargas, pesoKg, today);
  const nuevas = sinVistos ? [] : subidasNuevas(p, datos.rangosVistos);
  const nada = Object.keys(datos.cargas).length === 0;
  // El cuerpo crece con la constancia: cada 4 semanas completas de gym (acumuladas) sube un nivel
  const habitoGym = habitoDeEntreno(db.habits);
  const semanasGym = habitoGym ? semanasCompletasTotales(habitoGym, db.habit_logs, today, marcasDe(habitoGym.id, datos)) : 0;
  const nivel = nivelPorSemanas(semanasGym);
  const faltanSemanas = semanasParaSubir(semanasGym);

  return (
    // .lado: en escritorio ancho va al lado de «Tu balance» (EntrenamientoPanel)
    <Card className="lado">
      <h2 className="text-[18px] font-bold">Tus rangos</h2>
      <p className="mt-0.5 text-[13px] text-muted">Suben con tu progreso, tu constancia y tu fuerza para tu peso. Nunca bajan.</p>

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

      <div className="mt-4 grid grid-cols-1 items-center gap-5 rounded-[22px] bg-bg p-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="mx-auto grid h-[190px] w-[170px] place-items-center">
          {/* El personaje que elegiste, en el nivel de tu cuerpo (placeholder «Arte pendiente» hasta tener su SVG) */}
          <PersonajeEntreno id={personaje} nivel={nivel} size={170} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Trofeo rango={rGeneral} size={88} />
            <div className="min-w-0">
              <p className="text-[13px] text-muted">Tu rango</p>
              <p className="text-[28px] font-bold leading-tight">{rGeneral.nombre}</p>
              <p className="num text-[13px] text-muted">
                {general} pts{semana.general > 0 ? <span className="font-medium text-fg"> · +{semana.general} esta semana</span> : null}
              </p>
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-elev" role="progressbar" aria-label="Avance hacia el siguiente rango" aria-valuenow={Math.round(rGeneral.avance * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full" style={{ width: `${Math.round(rGeneral.avance * 100)}%`, background: rGeneral.liga.sombra }} />
          </div>
          <p className="num mt-1.5 text-[12.5px] text-muted">{rGeneral.faltan === null ? "Rango máximo" : rGeneral.faltan === 1 ? "Falta 1 pt para el siguiente rango" : `Faltan ${rGeneral.faltan} pts para el siguiente rango`}</p>
          <p className="mt-3 text-[13px]">
            <span className="font-medium">{NOMBRE_ENTRENO[personaje]}</span>
            <span className="text-muted">
              {" "}
              · nivel {nivel}, {NOMBRE_NIVEL[nivel].toLowerCase()} · {semanasGym} {semanasGym === 1 ? "semana completa" : "semanas completas"} de gym{faltanSemanas !== null ? ` · faltan ${faltanSemanas} para subir` : ""}
            </span>
          </p>
          <Button variant="secondary" className="mt-3 bg-card" onClick={() => setEligiendo(true)}>
            <Repeat size={16} /> Cambiar personaje
          </Button>
        </div>
      </div>

      <Modal open={eligiendo} onClose={() => setEligiendo(false)} title="Cambiar personaje" description="Tu personaje crece con tus semanas completas de gym." size="lg">
        <SelectorPersonaje actual={personaje} nivel={nivel} onElegir={elegirPersonajeEntreno} />
        <div className="mt-4">
          <EvolucionCorporal id={personaje} nivel={nivel} />
        </div>
      </Modal>

      <p className="mt-3 text-[12.5px] text-muted">
        {nada ? "Toca un ejercicio de tu rutina y anota el peso para empezar a subir." : "Anota el peso de cada ejercicio en tu rutina: tu mejor serie del día."} Pronto podrás comparar tu rango con tus amigos
        (solo se comparte tu rango, tu puntaje y tu apodo).
      </p>
    </Card>
  );
}
