import { describe, expect, it } from "vitest";
import { puede, rolesAsignables } from "./permisos";
import { navegacionNegocio } from "./navegacion";

describe("permisos por rol (espejo de la RLS)", () => {
  it("el miembro nunca ve dinero ni rentabilidad", () => {
    expect(puede("miembro", "ver_dinero")).toBe(false);
    expect(puede("miembro", "ver_rentabilidad")).toBe(false);
    expect(puede("miembro", "gestionar_equipo")).toBe(false);
  });
  it("el contador ve dinero pero no edita, ni ve el equipo ni la rentabilidad", () => {
    expect(puede("contador", "ver_dinero")).toBe(true);
    expect(puede("contador", "editar_dinero")).toBe(false);
    expect(puede("contador", "ver_equipo")).toBe(false);
    expect(puede("contador", "ver_rentabilidad")).toBe(false);
  });
  it("solo el dueño borra el negocio y oculta su sueldo", () => {
    expect(puede("dueno", "borrar_negocio")).toBe(true);
    expect(puede("admin", "borrar_negocio")).toBe(false);
    expect(puede("admin", "ocultar_sueldo")).toBe(false);
  });
  it("nadie puede asignar el rol de dueño", () => {
    expect(rolesAsignables("dueno")).not.toContain("dueno");
    expect(rolesAsignables("miembro")).toEqual([]);
  });
  it("sin rol no se puede nada", () => {
    expect(puede(null, "ver_equipo")).toBe(false);
  });
});

describe("navegación por rol", () => {
  const rutas = (rol: Parameters<typeof navegacionNegocio>[0]) => navegacionNegocio(rol).map((i) => i.href);
  it("todas las rutas del negocio viven bajo /negocio", () => {
    for (const rol of ["dueno", "admin", "miembro", "contador"] as const) {
      expect(rutas(rol).every((h) => h === "/negocio" || h.startsWith("/negocio/"))).toBe(true);
    }
  });
  it("el miembro no ve Configuración", () => {
    expect(rutas("miembro")).not.toContain("/negocio/configuracion");
  });
  it("el contador no ve el equipo, pero sí cobros y clientes", () => {
    expect(rutas("contador")).not.toContain("/negocio/equipo");
    expect(rutas("contador")).toEqual(expect.arrayContaining(["/negocio/cobros", "/negocio/clientes", "/negocio/caja", "/negocio/impuestos"]));
  });
  it("el miembro no ve cobros ni clientes (no ve dinero)", () => {
    expect(rutas("miembro")).not.toContain("/negocio/cobros");
    expect(rutas("miembro")).not.toContain("/negocio/clientes");
    expect(rutas("miembro")).not.toContain("/negocio/caja");
    expect(rutas("miembro")).not.toContain("/negocio/impuestos");
  });
  it("el dueño ve equipo y configuración", () => {
    expect(rutas("dueno")).toEqual(expect.arrayContaining(["/negocio", "/negocio/equipo", "/negocio/configuracion"]));
  });
});
