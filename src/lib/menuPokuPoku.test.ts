import { describe, expect, it } from "vitest";
import { enlaceDonar, enlaceResena } from "./menuPokuPoku";

const todo = {
  appStore: "https://apps.apple.com/co/app/poku-poku/id123",
  playStore: "https://play.google.com/store/apps/details?id=com.pokupoku.app",
  whatsapp: "+57 300 123 4567",
  donar: "https://checkout.wompi.co/l/abc",
};

describe("menú Poku Poku", () => {
  it("la reseña va a la tienda de cada celular", () => {
    expect(enlaceResena("ios", todo)).toBe("https://apps.apple.com/co/app/poku-poku/id123?action=write-review");
    expect(enlaceResena("android", todo)).toBe(todo.playStore);
  });
  it("sin tienda, o en escritorio, la reseña va al WhatsApp de soporte", () => {
    expect(enlaceResena("ios", { whatsapp: todo.whatsapp })).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/);
    expect(enlaceResena("windows", todo)).toMatch(/^https:\/\/wa\.me\//);
    expect(enlaceResena("web", {})).toBeNull();
  });
  it("la donación solo sale en la web y en Windows", () => {
    expect(enlaceDonar("web", todo)).toBe(todo.donar);
    expect(enlaceDonar("windows", todo)).toBe(todo.donar);
    expect(enlaceDonar("ios", todo)).toBeNull();
    expect(enlaceDonar("android", todo)).toBeNull();
    expect(enlaceDonar("web", {})).toBeNull();
    expect(enlaceDonar("web", { donar: "http://inseguro" })).toBeNull();
  });
});
