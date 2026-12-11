import { describe, expect, it } from "vitest";
import type { EstadoAvisos } from "@/lib/avisos/almacen";
import { planAvisos } from "./avisosLocales";

const voces: EstadoAvisos["voces"] = {
  centavo: { nombre: "Centavo", modo: "en-el-momento" },
  brote: { nombre: "Brote", modo: "en-el-momento" },
  tic: { nombre: "Tic", modo: "en-el-momento" },
};

const base = (cambios: Partial<EstadoAvisos> = {}): EstadoAvisos => ({
  version: 2,
  fecha: "2026-12-07",
  racha: 5,
  hechoHoy: false,
  habitosPendientes: 2,
  tareasPendientes: 0,
  asistente: "Centavo",
  principal: "centavo",
  voces,
  recordatorios: { habitos: 19, agenda: 8, racha: true, gastos: null },
  hoy: { eventos: 1, primerEvento: "10:00", pagosVencen: 1, pagosVencidos: 0, habitos: 3 },
  manana: { eventos: 0, primerEvento: null, pagosVencen: 0, pagosVencidos: 0, habitos: 3 },
  ...cambios,
});

const diarios = (p: ReturnType<typeof planAvisos>) => p.filter((a) => a.tag !== "lifeos-regreso");
const textos = (p: ReturnType<typeof planAvisos>) => diarios(p).map((a) => `${a.cuando.getDate()} ${a.cuando.getHours()} ${a.title}`);

describe("avisos programados en el teléfono", () => {
  it("de hoy solo programa las horas que aún no pasan, y suma las de mañana", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 12, 0));
    // Hoy: 7 p. m. Brote y 8 p. m. racha. Mañana: 8 a. m. sin agenda (nada), 7 p. m. Brote (3 programados)
    expect(textos(plan)).toEqual(["7 19 Brote", "7 20 Centavo", "8 19 Brote"]);
    expect(plan[0].url).toBe("/salud?vista=habitos");
  });

  it("si ya cumpliste, no avisa", () => {
    const plan = planAvisos(base({ habitosPendientes: 0, hechoHoy: true }), new Date(2026, 11, 7, 12, 0));
    expect(textos(plan)).toEqual(["8 19 Brote", "8 20 Centavo"]);
  });

  it("temprano en la mañana incluye la agenda de Tic", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 6, 30));
    expect(diarios(plan)[0].title).toBe("Tic");
    expect(diarios(plan)[0].body).toContain("1 gasto fijo vence");
    expect(diarios(plan)[0].cuando.getHours()).toBe(8);
  });

  it("ids únicos y sin resumen no programa nada", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 6, 0));
    expect(new Set(plan.map((a) => a.id)).size).toBe(plan.length);
    expect(planAvisos(null, new Date())).toEqual([]);
  });
});

describe("avisos para volver", () => {
  const regreso = (p: ReturnType<typeof planAvisos>) => p.filter((a) => a.tag === "lifeos-regreso").map((a) => `${a.cuando.getMonth() + 1}-${a.cuando.getDate()} ${a.cuando.getHours()} ${a.title}`);

  it("a los 2, 4, 7 y 14 días, cada asistente a su hora", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 12, 0));
    // gastos apagado (null) → Centavo a las 9 p. m.; Brote a la de hábitos (7 p. m.); Tic a la de agenda (8 a. m.)
    expect(regreso(plan)).toEqual(["12-9 21 Centavo", "12-11 19 Brote", "12-14 8 Tic", "12-21 21 Centavo"]);
    expect(plan.find((a) => a.tag === "lifeos-regreso")!.url).toBe("/?captura=1");
  });

  it("si un asistente está en «Nunca», lo dice el principal", () => {
    const plan = planAvisos(base({ voces: { ...voces, tic: { nombre: "Tic", modo: "nunca" } } }), new Date(2026, 11, 7, 12, 0));
    expect(regreso(plan)[2]).toBe("12-14 21 Centavo");
  });

  it("usa el nombre que la persona le puso al asistente", () => {
    const plan = planAvisos(base({ voces: { ...voces, brote: { nombre: "Matica", modo: "en-el-momento" } } }), new Date(2026, 11, 7, 12, 0));
    expect(regreso(plan)[1]).toBe("12-11 19 Matica");
  });

  it("con el interruptor apagado no programa ninguno", () => {
    const plan = planAvisos(base({ recordatorios: { habitos: 19, agenda: 8, racha: true, gastos: null, regreso: false } }), new Date(2026, 11, 7, 12, 0));
    expect(regreso(plan)).toEqual([]);
  });

  it("cabe en el límite de iPhone (64 pendientes) con ids únicos", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 6, 0));
    expect(plan.length).toBeLessThanOrEqual(64);
    expect(new Set(plan.map((a) => a.id)).size).toBe(plan.length);
  });
});
