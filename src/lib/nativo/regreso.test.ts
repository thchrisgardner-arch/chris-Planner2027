import { describe, expect, it } from "vitest";
import { leerRegreso, urlDeRegreso } from "./regreso";

describe("regreso a la app", () => {
  it("arma la URL de regreso según la plataforma", () => {
    expect(urlDeRegreso("/negocio/entrar?siguiente=%2Fnegocio", false, "https://poku.app")).toBe("https://poku.app/negocio/entrar?siguiente=%2Fnegocio");
    expect(urlDeRegreso("/negocio/entrar?siguiente=%2Fnegocio", true)).toBe("pokupoku://negocio/entrar?siguiente=%2Fnegocio");
  });

  it("lee los tokens del fragmento y deja la ruta limpia", () => {
    const r = leerRegreso("pokupoku://negocio/entrar?siguiente=%2Fnegocio%2Fcaja#access_token=AT&expires_in=3600&refresh_token=RT&token_type=bearer&type=magiclink");
    expect(r).toEqual({ ruta: "/negocio/entrar?siguiente=%2Fnegocio%2Fcaja", accessToken: "AT", refreshToken: "RT" });
  });

  it("lee el código de PKCE y los errores", () => {
    expect(leerRegreso("pokupoku://negocio/entrar?code=abc")).toEqual({ ruta: "/negocio/entrar", code: "abc" });
    const e = leerRegreso("pokupoku://negocio/entrar#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    expect(e).toEqual({ ruta: "/negocio/entrar", error: "Email link is invalid or has expired" });
  });

  it("ignora enlaces que no son de la app y nunca devuelve rutas externas", () => {
    expect(leerRegreso("https://evil.example/negocio")).toBeNull();
    expect(leerRegreso("pokupoku://evil.example:443/x")?.ruta).toBe("/");
    expect(leerRegreso("pokupoku:////evil.example")?.ruta).toBe("/");
  });

  it("sin tokens completos no hay sesión", () => {
    expect(leerRegreso("pokupoku://negocio#access_token=solo")).toEqual({ ruta: "/negocio" });
  });
});
