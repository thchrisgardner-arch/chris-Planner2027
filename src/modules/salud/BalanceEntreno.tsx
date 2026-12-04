"use client";

/**
 * «Tu balance» de entrenamiento, debajo de la semana: % de las últimas 8 semanas (tocar una barra lleva
 * a esa semana), cumplimiento del mes, semanas completas seguidas, mejor racha, el día que más cuesta
 * (con 4 semanas de datos) y un mensaje de Brote sin culpa.
 */
import { Card } from "@/components/ui/Card";
import { Asistente } from "@/components/asistentes/Asistente";
import { BarrasPastilla } from "@/components/graficas";
import { useAsistentes } from "@/lib/asistentes/estado";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import type { MarcasHabito } from "@/lib/salud/entrenos";
import {
  cumplimientoMes,
  diaQueMasFallas,
  mensajeBalance,
  rachaSemanasEntreno,
  semanasRecientes,
  textoDiaQueMasFallas,
  tituloSemana,
} from "@/lib/salud/semanaEntreno";
import type { Habit } from "@/types/db";
import { parseISO } from "@/utils/dates";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function BalanceEntreno({ habito, marcas, viendo, onIr }: { habito: Habit; marcas: MarcasHabito; viendo: string; onIr: (lunes: string) => void }) {
  const { db } = useData();
  const today = useToday();
  const brote = useAsistentes().estado.ajustes.brote;
  if (!today) return null;

  const semanas = semanasRecientes(habito, db.habit_logs, today, marcas);
  const racha = rachaSemanasEntreno(habito, db.habit_logs, today, marcas);
  const mes = cumplimientoMes(habito, db.habit_logs, today, marcas);
  const falla = diaQueMasFallas(habito, db.habit_logs, today, marcas);
  const mensaje = mensajeBalance(habito, db.habit_logs, today, marcas);
  const datos = semanas.map((s) => {
    const d = parseISO(s.lunes);
    const c = s.conteo;
    return {
      // Solo el número (en celular no caben más); la fecha completa va en el globo y en la tabla
      etiqueta: String(d.getUTCDate()),
      valor: c.pct ?? 0,
      detalle: `${tituloSemana(s.lunes)}: ${c.pct === null ? "en pausa" : `${c.mostrados} de ${c.meta}${c.extra ? ` + ${c.extra} extra` : ""}`}${s.lunes === viendo ? " (la que estás viendo)" : ""}`,
    };
  });
  const resumen = `Últimas 8 semanas: ${semanas
    .map((s) => {
      const d = parseISO(s.lunes);
      return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}: ${s.conteo.pct === null ? "en pausa" : `${s.conteo.pct} %`}`;
    })
    .join(", ")}`;

  const indicadores: { valor: string; texto: string }[] = [
    { valor: mes === null ? "—" : `${mes} %`, texto: "Cumplimiento del mes" },
    { valor: String(racha.actual), texto: racha.actual === 1 ? "Semana completa seguida" : "Semanas completas seguidas" },
    { valor: String(racha.mejor), texto: racha.mejor === 1 ? "Mejor racha (semana)" : "Mejor racha (semanas)" },
  ];

  return (
    // .lado: en escritorio ancho va al lado de «Tus rangos» (EntrenamientoPanel)
    <Card className="lado">
      <h2 className="text-[18px] font-bold">Tu balance</h2>
      <p className="mt-0.5 text-[13px] text-muted">Toca una barra para ver esa semana.</p>
      <div className="mt-3">
        <BarrasPastilla
          espacio="personal"
          resumen={resumen}
          datos={datos}
          seleccionado={semanas.length - 1}
          onSeleccionar={(i) => onIr(semanas[i].lunes)}
          formato={(v) => `${Math.round(v)} %`}
          formatoLargo={(v) => `${Math.round(v)} %`}
          alto={170}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {indicadores.map((x) => (
          <div key={x.texto} className="min-w-0 rounded-[18px] bg-bg px-3 py-3 sm:px-4">
            <p className="figure num text-[22px] sm:text-[26px]">{x.valor}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted sm:text-[12.5px]">{x.texto}</p>
          </div>
        ))}
      </div>
      {falla !== null ? <p className="mt-2.5 rounded-[16px] bg-bg px-4 py-2.5 text-[13.5px]">{textoDiaQueMasFallas(falla)}.</p> : null}

      <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-bg-2 p-3" role="status">
        {brote.activo ? <Asistente id="brote" size={52} pose="feliz" colores={brote.colores} accesorio={brote.accesorio} decorativo /> : null}
        <p className="min-w-0 flex-1 text-[14px] leading-snug">
          <span className="font-medium">{brote.nombre}:</span> {mensaje}
        </p>
      </div>
    </Card>
  );
}
