import { describe, expect, it } from "vitest";
import { FICHAS, type Tono } from "./definiciones";
import { FRASES_ANIMO } from "./frasesAnimo";
import { COSTENO, costenasDe, elegir, fraseAnimo, fraseSituacion, frasesDe, fraseVacio, VARIANTES_ANIMO, VARIANTES_SITUACION, VARIANTES_VACIO } from "./frasesVariantes";
import { ASISTENTE_IDS } from "./tipos";
import type { Animo } from "./animo";

const TONOS: Tono[] = ["seco", "motivador", "tranquilo"];
// Datos de ejemplo con todos los campos que usan las plantillas
const DATOS = new Proxy({ alcanza: "si" } as Record<string, string | number>, { get: (o, k: string) => (k in o ? o[k] : `‹${k}›`) });
const palabras = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("frases de los asistentes", () => {
  it("cada personaje tiene 100 frases", () => {
    for (const id of ASISTENTE_IDS) expect(frasesDe(id).total, id).toBe(100);
  });

  it("cada personaje tiene unas 15 frases costeñas, que cubren todas sus situaciones y ánimos", () => {
    for (const id of ASISTENTE_IDS) {
      expect(costenasDe(id), id).toBeGreaterThanOrEqual(15);
      expect(costenasDe(id), id).toBeLessThanOrEqual(16);
      for (const regla of Object.keys(FICHAS[id].plantillas)) expect(COSTENO[id].situacion[regla]?.length, `${id}.${regla}`).toBeGreaterThan(0);
      for (const animo of Object.keys(FRASES_ANIMO[id])) expect(COSTENO[id].animo[animo as Animo].length).toBeGreaterThan(0);
    }
  });

  it("las variantes solo existen para situaciones y ánimos reales", () => {
    for (const id of ASISTENTE_IDS) {
      for (const regla of Object.keys(VARIANTES_SITUACION[id])) expect(FICHAS[id].plantillas[regla], `${id}.${regla}`).toBeDefined();
      for (const regla of Object.keys(COSTENO[id].situacion)) expect(FICHAS[id].plantillas[regla], `${id}.${regla}`).toBeDefined();
    }
  });

  it("todas las frases salen completas, sin repetirse y cortas", () => {
    for (const id of ASISTENTE_IDS) {
      const todas: string[] = [];
      for (const [regla, p] of Object.entries(FICHAS[id].plantillas)) {
        for (const tono of TONOS) todas.push(p[tono](DATOS), ...(VARIANTES_SITUACION[id][regla]?.[tono] ?? []).map((f) => f(DATOS)));
        todas.push(...(COSTENO[id].situacion[regla] ?? []).map((f) => f(DATOS)));
      }
      for (const [animo, p] of Object.entries(FRASES_ANIMO[id])) {
        for (const tono of TONOS) todas.push(p[tono], ...(VARIANTES_ANIMO[id][animo as Animo]?.[tono] ?? []));
      }
      todas.push(...Object.values(COSTENO[id].animo).flat(), ...TONOS.flatMap((t) => [FICHAS[id].vacio[t], ...(VARIANTES_VACIO[id][t] ?? [])]), ...COSTENO[id].vacio);
      for (const f of todas) {
        expect(f, id).not.toMatch(/undefined|NaN/);
        expect(palabras(f), `${id}: «${f}»`).toBeGreaterThanOrEqual(2);
      }
      // Las originales de presupuestos y gym son más largas; las demás se quedan cortas
      const cortas = todas.filter((f) => !/‹porDia›|‹alcanza›|‹exceso›/.test(f) && !/gym|entrenamiento/i.test(f));
      for (const f of cortas) expect(palabras(f), `${id}: «${f}»`).toBeLessThanOrEqual(16);
      expect(new Set(todas).size, `${id} tiene frases repetidas`).toBe(todas.length);
    }
  });

  it("la frase del día es estable y cambia con el día", () => {
    const a = fraseSituacion("tuerca", "siguiente", "seco", { tarea: "Pintar" }, "2026-12-11");
    expect(fraseSituacion("tuerca", "siguiente", "seco", { tarea: "Pintar" }, "2026-12-11")).toBe(a);
    const dias = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
    expect(new Set(dias.map((d) => fraseSituacion("tuerca", "siguiente", "seco", { tarea: "Pintar" }, d))).size).toBeGreaterThan(1);
    expect(elegir(["x"], "cualquier")).toBe("x");
  });

  it("con «Habla costeño» salen las frases de Barranquilla", () => {
    expect(COSTENO.centavo.animo.radiante).toContain(fraseAnimo("centavo", "radiante", "seco", "2026-12-11", true));
    expect(COSTENO.antojo.vacio).toContain(fraseVacio("antojo", "tranquilo", "2026-12-11", true));
    expect(fraseSituacion("brote", "racha", "seco", { racha: 12, habito: "Leer" }, "2026-12-11", true)).toBe("¡Erda! 12 días seguidos con Leer. Qué molleja.");
  });
});
