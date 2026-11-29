import { describe, expect, it } from "vitest";
import { modulosPorTipo } from "./modulos";
import { seccionDe, seccionesNegocio } from "./navegacion";

const tienda = modulosPorTipo("productos");
const estudio = modulosPorTipo("servicios");
const ids = (s: ReturnType<typeof seccionesNegocio>) => s.map((x) => x.id);
const de = (s: ReturnType<typeof seccionesNegocio>, id: string) => s.find((x) => x.id === id);

describe("5 secciones", () => {
  it("la dueña de una tienda ve las 5, con sus páginas", () => {
    const s = seccionesNegocio("dueno", tienda);
    expect(ids(s)).toEqual(["inicio", "vender", "me_deben", "mi_plata", "mas"]);
    expect(de(s, "vender")!.items.map((i) => i.href)).toEqual(["/negocio/ventas", "/negocio/cobrar"]);
    expect(de(s, "me_deben")!.href).toBe("/negocio/me-deben");
    expect(de(s, "mi_plata")!.items.map((i) => i.href)).toEqual(["/negocio/caja", "/negocio/pagos", "/negocio/costos", "/negocio/impuestos"]);
    expect(de(s, "mas")!.href).toBe("/negocio/mas");
  });
  it("en un estudio de servicios, Vender lleva a cobrar por link y cotizaciones", () => {
    const s = seccionesNegocio("dueno", estudio);
    expect(de(s, "vender")!.items.map((i) => i.href)).toEqual(["/negocio/cobrar", "/negocio/cotizaciones"]);
    expect(de(s, "mas")!.items.map((i) => i.href)).toEqual(expect.arrayContaining(["/negocio/proyectos", "/negocio/horas", "/negocio/equipo"]));
  });
  it("Locales y cajas solo aparece con «Varios locales»", () => {
    expect(de(seccionesNegocio("dueno", tienda), "mas")!.items.map((i) => i.href)).not.toContain("/negocio/locales");
    expect(de(seccionesNegocio("dueno", { ...tienda, varios_locales: true }), "mas")!.items.map((i) => i.href)).toContain("/negocio/locales");
  });
  it("el vendedor: vender, su fiado y Más; sin Mi plata", () => {
    const s = seccionesNegocio({ rol: "miembro", puede_vender: true, activo: true }, tienda);
    expect(ids(s)).toEqual(["inicio", "vender", "me_deben", "mas"]);
    expect(de(s, "me_deben")!.href).toBe("/negocio/fiado");
  });
  it("la miembro de un estudio: inicio y Más (sus proyectos y horas)", () => {
    const s = seccionesNegocio({ rol: "miembro", puede_vender: false, activo: true }, estudio);
    expect(ids(s)).toEqual(["inicio", "mas"]);
  });
  it("el contador ve la plata pero no el equipo", () => {
    const s = seccionesNegocio("contador", tienda);
    expect(ids(s)).toEqual(["inicio", "vender", "me_deben", "mi_plata", "mas"]);
    expect(de(s, "mas")!.items.map((i) => i.href)).not.toContain("/negocio/equipo");
  });
  it("cada ruta cae en su sección", () => {
    expect(seccionDe("/negocio")).toBe("inicio");
    expect(seccionDe("/negocio/fiado")).toBe("me_deben");
    expect(seccionDe("/negocio/cobros")).toBe("me_deben");
    expect(seccionDe("/negocio/herramientas/precio")).toBe("mas");
    expect(seccionDe("/negocio/locales")).toBe("mas");
    expect(seccionDe("/negocio/mas")).toBe("mas");
    expect(seccionDe("/negocio/ventas")).toBe("vender");
    expect(seccionDe("/negocio/impuestos")).toBe("mi_plata");
  });
});
