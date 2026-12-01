import { describe, expect, it } from "vitest";
import { agregarEvento, progresoVacio, reconciliar } from "@/lib/asistentes/progreso";
import { emptyDatabase } from "@/types/db";

const HOY = "2026-12-01";

describe("XP de los pendientes", () => {
  it("+2 XP por nota tachada, máximo 10 XP al día", () => {
    let p = progresoVacio();
    const ganados: number[] = [];
    for (let k = 0; k < 7; k++) {
      const r = agregarEvento(p, "pendiente", `pd:nota${k}`, HOY, "tuerca");
      p = r.next;
      ganados.push(r.ev?.xp ?? 0);
    }
    expect(ganados).toEqual([2, 2, 2, 2, 2, 0, 0]);
    // Al día siguiente vuelve a sumar
    expect(agregarEvento(p, "pendiente", "pd:otra", "2026-12-02", "tuerca").ev?.xp).toBe(2);
  });

  it("la misma nota nunca suma dos veces (tachar, destachar y volver a tachar)", () => {
    const p = agregarEvento(progresoVacio(), "pendiente", "pd:a", HOY, "tuerca").next;
    expect(agregarEvento(p, "pendiente", "pd:a", HOY, "tuerca").ev).toBeNull();
  });

  it("la reconciliación con la base de datos no borra el XP de los pendientes", () => {
    const p = agregarEvento(progresoVacio(), "pendiente", "pd:a", HOY, "tuerca").next;
    const { next } = reconciliar(p, emptyDatabase(), HOY, "tuerca");
    expect(next.eventos.some((e) => e.refId === "pd:a")).toBe(true);
  });
});
