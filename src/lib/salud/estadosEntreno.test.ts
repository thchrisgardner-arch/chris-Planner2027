/**
 * Entrenamiento con estados: «Fui», «No fui», «Pausa» y «Sin marcar». Porcentaje, días extra,
 * pausas y su límite, racha al editar semanas pasadas, XP solo hasta 7 días atrás y migración.
 */
import { describe, expect, it } from "vitest";
import { emptyDatabase, type Database, type Habit, type HabitLog } from "../../types/db";
import { streak } from "../../modules/habits/selectors";
import { progresoVacio, reconciliar } from "../asistentes/progreso";
import { almacenEntrenos, LIMITE_PAUSAS_MES, migrarEntrenos, pausasEnMes, type MarcasHabito } from "./entrenos";
import {
  conteoSemana,
  cumplimientoMes,
  daXp,
  diaQueMasFallas,
  diasDeSemana,
  diasSinMarcar,
  estadoDia,
  mensajeBalance,
  opcionesDia,
  rachaSemanasEntreno,
  resumenSemana,
  semanaCompleta,
  semanasRecientes,
  textoDiaQueMasFallas,
  tituloSemana,
} from "./semanaEntreno";

// Rutina de 6 días (lunes a sábado); hoy jueves 26 de noviembre de 2026 (semana del 23)
const HOY = "2026-11-26";
const habit: Habit = { id: "h", user_id: "u", created_at: "2026-09-01T12:00:00Z", name: "Entrenar", color: "#000", days: [0, 1, 2, 3, 4, 5] };
const log = (date: string, creado = `${date}T12:00:00Z`): HabitLog => ({ id: `h-${date}`, user_id: "u", created_at: creado, habit_id: "h", date });
const logs = (fechas: string[]) => fechas.map((d) => log(d));
const fecha = (lunes: string, k: number) => {
  const d = new Date(`${lunes}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + k);
  return d.toISOString().slice(0, 10);
};
const semanaPasada = "2026-11-16";

describe("estados de cada día", () => {
  it("fui, no fui, pausa, sin marcar y descanso", () => {
    const marcas: MarcasHabito = { "2026-11-24": { estado: "no_fui", motivo: "trabajo" }, "2026-11-25": { estado: "pausa", motivo: "enfermo" } };
    const d = diasDeSemana(habit, logs(["2026-11-23"]), "2026-11-23", HOY, marcas);
    expect(d.map(estadoDia)).toEqual(["fui", "no_fui", "pausa", "pendiente", "proximo", "proximo", "descanso"]);
    expect(d[1].motivo).toBe("trabajo");
    const pasada = diasDeSemana(habit, [], semanaPasada, HOY);
    expect(estadoDia(pasada[0])).toBe("sin_marcar");
  });

  it("si un día tiene registro, es «Fui» aunque quede una marca vieja", () => {
    const d = diasDeSemana(habit, logs(["2026-11-24"]), "2026-11-23", HOY, { "2026-11-24": { estado: "no_fui" } });
    expect(d[1].estado).toBe("fui");
  });

  it("los días futuros solo admiten «Pausa»", () => {
    const d = diasDeSemana(habit, [], "2026-11-23", HOY);
    expect(opcionesDia(d[4])).toEqual({ fui: false, noFui: false, pausa: true, quitar: false });
    expect(opcionesDia(d[0])).toMatchObject({ fui: true, noFui: true, pausa: true });
    // Domingo de descanso: solo «Fui» (extra)
    const pasada = diasDeSemana(habit, [], semanaPasada, HOY);
    expect(opcionesDia(pasada[6])).toEqual({ fui: true, noFui: false, pausa: false, quitar: false });
  });

  it("días sin marcar de una semana pasada", () => {
    const d = diasDeSemana(habit, logs([semanaPasada, fecha(semanaPasada, 1)]), semanaPasada, HOY, { [fecha(semanaPasada, 2)]: { estado: "no_fui" } });
    expect(diasSinMarcar(d).map((x) => x.dia)).toEqual([3, 4, 5]);
  });
});

describe("porcentaje de la semana", () => {
  it("fui ÷ (días de rutina − pausas)", () => {
    const marcas: MarcasHabito = { [fecha(semanaPasada, 6)]: { estado: "no_fui" } };
    const d = diasDeSemana(habit, logs([0, 1, 2, 3].map((k) => fecha(semanaPasada, k))), semanaPasada, HOY, marcas);
    expect(resumenSemana(habit, d, HOY)).toBe("4 de 6 · 67 %");
  });

  it("las pausas bajan la meta y no cuentan en contra", () => {
    const marcas: MarcasHabito = { [fecha(semanaPasada, 4)]: { estado: "pausa" }, [fecha(semanaPasada, 5)]: { estado: "pausa" } };
    const d = diasDeSemana(habit, logs([0, 1, 2, 3].map((k) => fecha(semanaPasada, k))), semanaPasada, HOY, marcas);
    expect(conteoSemana(habit, d)).toMatchObject({ hechos: 4, meta: 4, pct: 100, pausas: 2 });
    expect(semanaCompleta(habit, d)).toBe(true);
  });

  it("los días extra suman, pero el % no pasa de 100", () => {
    const d = diasDeSemana(habit, logs([0, 1, 2, 3, 4, 5, 6].map((k) => fecha(semanaPasada, k))), semanaPasada, HOY);
    expect(resumenSemana(habit, d, HOY)).toBe("6 de 6 + 1 extra · 100 %");
    // Un extra en domingo compensa un día que no fue
    const conFalta = diasDeSemana(habit, logs([0, 1, 2, 3, 4, 6].map((k) => fecha(semanaPasada, k))), semanaPasada, HOY, { [fecha(semanaPasada, 5)]: { estado: "no_fui" } });
    expect(conteoSemana(habit, conFalta)).toMatchObject({ hechos: 6, meta: 6, pct: 100 });
  });

  it("una semana toda en pausa no tiene porcentaje", () => {
    const marcas = Object.fromEntries([0, 1, 2, 3, 4, 5].map((k) => [fecha(semanaPasada, k), { estado: "pausa" as const }]));
    const d = diasDeSemana(habit, [], semanaPasada, HOY, marcas);
    expect(conteoSemana(habit, d).pct).toBeNull();
    expect(resumenSemana(habit, d, HOY)).toBe("Semana en pausa");
    expect(semanaCompleta(habit, d)).toBe(false);
  });

  it("título del navegador de semanas", () => {
    expect(tituloSemana("2026-11-23")).toBe("Semana del 23 al 29 de nov");
    expect(tituloSemana("2026-12-28")).toBe("Semana del 28 de dic al 3 de ene");
  });
});

describe("límite de pausas", () => {
  it("cuenta las pausas del mes", () => {
    const marcas: MarcasHabito = {
      "2026-11-02": { estado: "pausa" },
      "2026-11-03": { estado: "pausa" },
      "2026-11-04": { estado: "no_fui" },
      "2026-10-30": { estado: "pausa" },
    };
    expect(pausasEnMes(marcas, "2026-11")).toBe(2);
    expect(LIMITE_PAUSAS_MES).toBe(7);
  });
});

describe("rachas", () => {
  const completa = (lunes: string) => [0, 1, 2, 3, 4, 5].map((k) => fecha(lunes, k));

  it("«No fui» rompe la racha diaria; «Pausa» no", () => {
    // Lunes a miércoles entrenados; martes 24 en pausa en vez de entrenado
    const conPausa = logs(["2026-11-23", "2026-11-25", "2026-11-26"]);
    expect(streak(habit, conPausa, HOY, new Set(["2026-11-24"]))).toBe(3);
    expect(streak(habit, conPausa, HOY, new Set())).toBe(2);
  });

  it("editar una semana pasada recalcula la racha de semanas", () => {
    const base = [...completa("2026-11-02"), ...completa("2026-11-09"), ...completa("2026-11-16").slice(0, 5)];
    // Al semana del 16 le falta el sábado 21: corta la racha
    expect(rachaSemanasEntreno(habit, logs(base), HOY)).toEqual({ actual: 0, mejor: 2 });
    // Marcar el sábado como «Pausa» la completa
    expect(rachaSemanasEntreno(habit, logs(base), HOY, { "2026-11-21": { estado: "pausa" } })).toEqual({ actual: 3, mejor: 3 });
    // Marcarlo como «No fui» la deja incompleta
    expect(rachaSemanasEntreno(habit, logs(base), HOY, { "2026-11-21": { estado: "no_fui" } })).toEqual({ actual: 0, mejor: 2 });
  });

  it("una semana toda en pausa no rompe la racha de semanas", () => {
    const pausa = Object.fromEntries([0, 1, 2, 3, 4, 5].map((k) => [fecha("2026-11-09", k), { estado: "pausa" as const }]));
    const l = logs([...completa("2026-11-02"), ...completa("2026-11-16")]);
    expect(rachaSemanasEntreno(habit, l, HOY, pausa)).toEqual({ actual: 2, mejor: 2 });
  });
});

describe("balance", () => {
  it("últimas 8 semanas, con la actual al final", () => {
    const s = semanasRecientes(habit, logs(["2026-11-23"]), HOY);
    expect(s).toHaveLength(8);
    expect(s[7]).toMatchObject({ lunes: "2026-11-23", actual: true });
    expect(s[0].lunes).toBe("2026-10-05");
  });

  it("cumplimiento del mes sin contar pausas ni días que no han pasado", () => {
    // Noviembre: rutina lunes a sábado. Hasta el miércoles 25 pasaron 21 días de rutina; hoy no cuenta hasta que vaya
    const l = logs(["2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(cumplimientoMes(habit, l, HOY)).toBe(Math.round((3 / 21) * 100));
    expect(cumplimientoMes(habit, l, HOY, { "2026-11-05": { estado: "pausa" } })).toBe(Math.round((3 / 20) * 100));
  });

  it("el día que más falla, solo con 4 semanas de datos", () => {
    const sinDomingo = (lunes: string) => [0, 1, 2, 3, 4].map((k) => fecha(lunes, k)); // falta el sábado
    expect(diaQueMasFallas(habit, logs(sinDomingo("2026-11-16")), HOY)).toBeNull(); // 2 semanas
    const l = logs(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"].flatMap(sinDomingo));
    expect(diaQueMasFallas(habit, l, HOY)).toBe(5);
    expect(textoDiaQueMasFallas(5)).toBe("Los sábados te cuestan más");
    expect(textoDiaQueMasFallas(6)).toBe("Los domingos te cuestan más");
  });

  it("Brote habla sin culpa", () => {
    // El sábado 21 no se pudo
    const l = logs([0, 1, 2, 3, 4].map((k) => fecha(semanaPasada, k)).concat(["2026-11-23"]));
    expect(mensajeBalance(habit, l, HOY, { "2026-11-21": { estado: "no_fui" } })).toBe("El sábado no se pudo. Esta semana vamos por 6.");
    const pausa = Object.fromEntries([0, 1, 2, 3, 4, 5].map((k) => [fecha("2026-11-23", k), { estado: "pausa" as const }]));
    expect(mensajeBalance(habit, [], HOY, pausa)).toMatch(/^Semana en pausa/);
  });
});

describe("XP solo hasta 7 días atrás", () => {
  const db = (l: HabitLog[]): Database => ({ ...emptyDatabase(), habits: [habit], habit_logs: l });
  const inicio = () => {
    const p = progresoVacio();
    return { ...p, ui: { ...p.ui, iniciado: "2026-10-01" } };
  };
  const xpHabitos = (p: ReturnType<typeof progresoVacio>) => p.eventos.filter((e) => e.tipo === "habito").length;

  it("daXp: hoy y hasta 7 días atrás", () => {
    expect(daXp("2026-11-19", HOY)).toBe(true);
    expect(daXp("2026-11-18", HOY)).toBe(false);
  });

  it("marcar hoy un día de hace 10 días corrige el historial, pero no da XP", () => {
    const viejo = log("2026-11-16", "2026-11-26T15:00:00Z");
    const reciente = log("2026-11-24", "2026-11-26T15:00:00Z");
    const p = reconciliar(inicio(), db([viejo, reciente]), HOY, "brote").next;
    expect(xpHabitos(p)).toBe(1);
  });

  it("el bono de una semana vieja que se completa editándola no se da", () => {
    const vieja = [0, 1, 2, 3, 4, 5].map((k) => log(fecha("2026-11-09", k), "2026-11-26T15:00:00Z"));
    const p = reconciliar(inicio(), db(vieja), HOY, "brote").next;
    expect(p.eventos.filter((e) => e.tipo === "semana-entreno")).toHaveLength(0);
  });

  it("lo que ya se había ganado no se quita", () => {
    const viejo = log("2026-11-16", "2026-11-26T15:00:00Z");
    const ganado = { ...inicio(), eventos: [{ id: "e", tipo: "habito" as const, xp: 5, fecha: "2026-11-16", refId: `hl:${viejo.id}`, asistente: "brote" as const }] };
    const p = reconciliar(ganado, db([viejo]), HOY, "brote").next;
    expect(p.eventos.some((e) => e.refId === `hl:${viejo.id}`)).toBe(true);
  });
});

describe("migración de datos", () => {
  it("la versión 1 (solo detalles) pasa a la 2 sin inventar «No fui»", () => {
    const v1 = { version: 1, detalles: { "2026-11-20": { tipo: "pierna", minutos: 45 } } };
    expect(migrarEntrenos(v1)).toEqual({ version: 3, detalles: v1.detalles, marcas: {}, cargas: {}, rangosVistos: {} });
  });
  it("limpia marcas inválidas y conserva las buenas", () => {
    const v2 = {
      version: 2,
      detalles: {},
      marcas: { h: { "2026-11-21": { estado: "no_fui", motivo: "trabajo" }, "2026-11-22": { estado: "fui" }, malo: { estado: "pausa" }, "2026-11-23": { estado: "pausa", motivo: "inventado" } } },
    };
    expect(migrarEntrenos(v2).marcas).toEqual({ h: { "2026-11-21": { estado: "no_fui", motivo: "trabajo" }, "2026-11-23": { estado: "pausa" } } });
  });
  it("sin nada guardado, empieza vacío", () => {
    expect(almacenEntrenos.leer()).toEqual({ version: 3, detalles: {}, marcas: {}, cargas: {}, rangosVistos: {} });
  });
});
