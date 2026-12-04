"use client";

/**
 * «Tus rangos»: tu personaje de entrenamiento en el nivel de tu cuerpo (sube con las semanas completas de gym)
 * y tu rango general (un solo trofeo, Hierro → Leyenda), con lo que subiste esta semana y la celebración
 * cuando sube un rango (una sola vez cada subida). «Cambiar personaje» abre la elección en una ventana.
 * Sube anotando el peso de cada ejercicio en la rutina de abajo.
 */
import { useEffect, useState } from "react";
import { Repeat } from "lucide-react";
import { cn } from "@/utils/cn";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Asistente } from "@/components/asistentes/Asistente";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useToday } from "@/hooks/useToday";
import { almacenEntrenos, verRangos } from "@/lib/salud/entrenos";
import { usePerfilFisico } from "@/lib/salud/perfil";
import { GRUPOS, LIGAS, puntajeGeneral, puntajes, rangoDe, subidaSemana, subidasNuevas, type Rango } from "@/lib/salud/fuerza";
import { almacenPersonajeEntreno, elegirPersonajeEntreno, NIVELES_CORPORALES, NOMBRE_ENTRENO, NOMBRE_NIVEL, nivelPorSemanas, semanasParaSubir } from "@/lib/entrenamiento/personajes";
import { EvolucionCorporal, PersonajeEntreno, SelectorPersonaje } from "./personajes/PersonajeEntreno";
import { useData } from "@/lib/store/DataProvider";
import { habitoDeEntreno } from "@/lib/salud/entrenamiento";
import { marcasDe } from "@/lib/salud/entrenos";
import { semanasCompletasTotales } from "@/lib/salud/semanaEntreno";

/** Trofeo de la liga (arte aprobado, public/trofeos/<liga>.webp). La división se lee en el nombre de al lado */
function Trofeo({ liga, size, className }: { liga: Rango["liga"]["id"]; size: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/trofeos/${liga}.webp`} alt="" aria-hidden width={size} height={size} className={cn("shrink-0 object-contain", className)} draggable={false} />
  );
}

/** Las 7 ligas en fila: las alcanzadas a color, la actual marcada, las que faltan apagadas */
function Escalera({ actual }: { actual: Rango }) {
  const i = LIGAS.findIndex((l) => l.id === actual.liga.id);
  return (
    <ol className="flex items-end justify-between gap-1" aria-label={`Ligas: vas en ${actual.liga.nombre}, ${i + 1} de ${LIGAS.length}`}>
      {LIGAS.map((l, j) => (
        <li key={l.id} className="flex flex-col items-center gap-1" title={l.nombre}>
          <Trofeo liga={l.id} size={j === i ? 30 : 22} className={cn(j > i && "opacity-30 grayscale")} />
          <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", j === i ? "bg-fg" : "bg-transparent")} />
        </li>
      ))}
    </ol>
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
  const siguiente = rGeneral.faltan !== null ? rangoDe(general + rGeneral.faltan).nombre : null;
  const faltanSemanas = semanasParaSubir(semanasGym);

  return (
    // .lado: en escritorio ancho va al lado de «Tu balance» (EntrenamientoPanel)
    <Card className="lado">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold">Tus rangos</h2>
          <p className="mt-0.5 text-[13px] text-muted">Suben con tu progreso, tu constancia y tu fuerza para tu peso. Nunca bajan.</p>
        </div>
        <Button size="sm" variant="secondary" className="bg-bg" onClick={() => setEligiendo(true)}>
          <Repeat size={15} /> Cambiar personaje
        </Button>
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

      <div className="mt-4 grid grid-cols-1 items-center gap-5 rounded-[22px] bg-bg p-5 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        {/* Tu personaje, grande, parado sobre su sombra; debajo su nombre y el nivel de su cuerpo */}
        <div className="flex flex-col items-center">
          <div className="relative grid h-[250px] w-[230px] place-items-end justify-items-center">
            <span aria-hidden className="absolute bottom-1 h-5 w-40 rounded-[50%] bg-fg/10" />
            <div className="relative">
              <PersonajeEntreno id={personaje} nivel={nivel} size={230} />
            </div>
          </div>
          <p className="mt-2 text-[16px] font-bold">{NOMBRE_ENTRENO[personaje]}</p>
          <p className="text-[12.5px] text-muted">
            Nivel {nivel} · {NOMBRE_NIVEL[nivel]}
          </p>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Trofeo liga={rGeneral.liga.id} size={40} />
            <div className="min-w-0">
              <p className="text-[12.5px] text-muted">Tu rango</p>
              <p className="figure text-[32px]">{rGeneral.nombre}</p>
            </div>
          </div>
          <p className="mt-2 text-[13px] text-muted">
            <span className="figure text-[18px] text-fg">{general}</span> pts
            {semana.general > 0 ? <span className="font-medium text-fg"> · +{semana.general} esta semana</span> : null}
          </p>

          {/* Hacia el siguiente rango */}
          <div className="mt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[12.5px] [&>span]:whitespace-nowrap">
              <span className="font-medium">{siguiente ? `Hacia ${siguiente}` : "Rango máximo"}</span>
              {rGeneral.faltan !== null ? <span className="num text-muted">{rGeneral.faltan === 1 ? "falta 1 pt" : `faltan ${rGeneral.faltan} pts`}</span> : null}
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-elev" role="progressbar" aria-label="Avance hacia el siguiente rango" aria-valuenow={Math.round(rGeneral.avance * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(2, Math.round(rGeneral.avance * 100))}%` }} />
            </div>
          </div>

          {/* Las 7 ligas */}
          <div className="mt-4 rounded-[16px] bg-card px-3 pt-2.5 pb-1.5">
            <Escalera actual={rGeneral} />
          </div>

          {/* El cuerpo de tu personaje: sube cada 4 semanas completas de gym */}
          <div className="mt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[12.5px] [&>span]:whitespace-nowrap">
              <span className="font-medium">Cuerpo · nivel {nivel} de {NIVELES_CORPORALES.length}</span>
              <span className="num text-muted">
                {faltanSemanas !== null ? (faltanSemanas === 1 ? "falta 1 semana de gym" : `faltan ${faltanSemanas} semanas de gym`) : "nivel máximo"}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-5 gap-1" aria-hidden>
              {NIVELES_CORPORALES.map((n) => (
                <span key={n} className={cn("h-2.5 rounded-full", n <= nivel ? "bg-fg" : "bg-elev")} />
              ))}
            </div>
          </div>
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
