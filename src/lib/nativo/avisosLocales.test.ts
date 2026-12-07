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

const textos = (p: ReturnType<typeof planAvisos>) => p.map((a) => `${a.cuando.getDate()} ${a.cuando.getHours()} ${a.title}`);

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
    expect(plan[0].title).toBe("Tic");
    expect(plan[0].body).toContain("1 gasto fijo vence");
    expect(plan[0].cuando.getHours()).toBe(8);
  });

  it("ids únicos y sin resumen no programa nada", () => {
    const plan = planAvisos(base(), new Date(2026, 11, 7, 6, 0));
    expect(new Set(plan.map((a) => a.id)).size).toBe(plan.length);
    expect(planAvisos(null, new Date())).toEqual([]);
  });
});
