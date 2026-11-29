import { describe, expect, it } from "vitest";
import { House, Wrench } from "lucide-react";
import { modulosAlCambiarTipo, modulosPorTipo, normalizarModulos } from "./modulos";
import { navegacionNegocio, type ItemNegocio } from "./navegacion";
import { puedeVender } from "./permisos";

describe("módulos según lo que vende el negocio (espejo de negocio.modulos_por_tipo)", () => {
  it("productos: caja del día e inventario, sin cotizaciones", () => {
    const m = modulosPorTipo("productos");
    expect(m.caja_dia && m.inventario).toBe(true);
    expect(m.servicios).toBe(false);
  });
  it("servicios: cotizaciones, sin caja del día ni inventario", () => {
    const m = modulosPorTipo("servicios");
    expect(m.servicios).toBe(true);
    expect(m.caja_dia || m.inventario).toBe(false);
  });
  it("las dos: todo encendido menos «Varios locales», que arranca apagado en todos", () => {
    const { varios_locales, ...resto } = modulosPorTipo("ambos");
    expect(Object.values(resto).every(Boolean)).toBe(true);
    for (const t of ["productos", "servicios", "ambos"] as const) expect(modulosPorTipo(t).varios_locales).toBe(varios_locales);
    expect(varios_locales).toBe(false);
  });
  it("herramientas, fiado y temporada van en todos los tipos", () => {
    for (const t of ["productos", "servicios", "ambos"] as const) {
      const m = modulosPorTipo(t);
      expect(m.herramientas && m.fiado && m.temporada).toBe(true);
    }
  });
});

describe("cambiar «¿Qué vendes?»", () => {
  it("enciende los módulos del tipo nuevo", () => {
    const r = modulosAlCambiarTipo(modulosPorTipo("servicios"), "servicios", "productos");
    expect(r.caja_dia && r.inventario).toBe(true);
    expect(r.servicios).toBe(false);
  });
  it("respeta lo que la persona encendió a mano", () => {
    const actuales = { ...modulosPorTipo("servicios"), inventario: true };
    const r = modulosAlCambiarTipo(actuales, "servicios", "servicios");
    expect(r.inventario).toBe(true);
  });
  it("respeta lo que la persona apagó a mano si el tipo nuevo también lo trae", () => {
    const actuales = { ...modulosPorTipo("productos"), fiado: false };
    const r = modulosAlCambiarTipo(actuales, "productos", "ambos");
    expect(r.fiado).toBe(false);
  });
});

describe("normalizar módulos guardados", () => {
  it("si no hay nada, salen del tipo", () => {
    expect(normalizarModulos(null, "productos")).toEqual(modulosPorTipo("productos"));
  });
  it("lo que falta sale del tipo y lo que no es booleano se ignora", () => {
    const r = normalizarModulos({ fiado: false, caja_dia: "si" }, "productos");
    expect(r.fiado).toBe(false);
    expect(r.caja_dia).toBe(true);
  });
});

describe("navegación por módulo y por rol", () => {
  const items: ItemNegocio[] = [
    { href: "/negocio", label: "Inicio", icon: House, exact: true },
    { href: "/negocio/herramientas", label: "Herramientas", icon: Wrench, modulo: "herramientas" },
    { href: "/negocio/caja-dia", label: "Caja del día", icon: Wrench, modulo: "caja_dia", permiso: "ver_dinero" },
  ];
  const rutas = (...a: Parameters<typeof navegacionNegocio>) => navegacionNegocio(...a).map((i) => i.href);
  it("un módulo apagado no aparece", () => {
    expect(rutas("dueno", { ...modulosPorTipo("productos"), herramientas: false }, items)).toEqual(["/negocio", "/negocio/caja-dia"]);
  });
  it("con el módulo encendido, igual manda el rol", () => {
    expect(rutas("miembro", modulosPorTipo("productos"), items)).toEqual(["/negocio", "/negocio/herramientas"]);
  });
  it("un negocio de servicios no ve la caja del día", () => {
    expect(rutas("dueno", modulosPorTipo("servicios"), items)).toEqual(["/negocio", "/negocio/herramientas"]);
  });
});

describe("«Puede registrar ventas» (espejo de negocio.puede_vender)", () => {
  it("dueño y admin siempre", () => {
    expect(puedeVender({ rol: "dueno", puede_vender: false, activo: true })).toBe(true);
    expect(puedeVender({ rol: "admin", puede_vender: false, activo: true })).toBe(true);
  });
  it("el miembro solo con el permiso", () => {
    expect(puedeVender({ rol: "miembro", puede_vender: false, activo: true })).toBe(false);
    expect(puedeVender({ rol: "miembro", puede_vender: true, activo: true })).toBe(true);
  });
  it("el contador nunca, ni con el permiso", () => {
    expect(puedeVender({ rol: "contador", puede_vender: true, activo: true })).toBe(false);
  });
  it("alguien inactivo no vende", () => {
    expect(puedeVender({ rol: "miembro", puede_vender: true, activo: false })).toBe(false);
  });
});
