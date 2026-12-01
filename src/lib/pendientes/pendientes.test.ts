import { describe, expect, it } from "vitest";
import {
  agregarItem,
  alternarHecho,
  alternarItem,
  antiguedad,
  archivadas,
  archivar,
  avisoViejo,
  coincide,
  crear,
  descartarAviso,
  editar,
  editarItem,
  eliminar,
  etiquetas,
  filtrarPorEtiqueta,
  fijar,
  fusionarPendientes,
  migrarPendientes,
  ordenar,
  repasoPendiente,
  restaurar,
  verRepaso,
  type DatosPendientes,
} from "./pendientes";

const HOY = "2026-12-01";
const T = (d: string, h = "10:00") => `${d}T${h}:00.000Z`;
const vacio = (): DatosPendientes => ({ version: 1, notas: [], borrados: {}, avisos: {} });

describe("crear y editar", () => {
  it("crea una nota verde suave, abierta y sin fijar", () => {
    const { datos, nota } = crear(vacio(), { texto: "  Llamar al técnico de la nevera ", etiqueta: " Casa " }, T(HOY));
    expect(nota).toMatchObject({ texto: "Llamar al técnico de la nevera", color: "verde-suave", etiqueta: "Casa", fijado: false, hecho: false, archivado: false });
    expect(datos.notas).toHaveLength(1);
  });
  it("crea con mini lista", () => {
    const { nota } = crear(vacio(), { texto: "Mercado", checklist: ["Huevos", " ", "Café"] }, T(HOY));
    expect(nota.checklist?.map((i) => i.texto)).toEqual(["Huevos", "Café"]);
  });
  it("editar cambia el texto y la fecha de actualización; una etiqueta vacía se quita", () => {
    const { datos, nota } = crear(vacio(), { texto: "A", etiqueta: "Casa" }, T("2026-11-01"));
    const d = editar(datos, nota.id, { texto: "B", etiqueta: "  " }, T(HOY));
    expect(d.notas[0]).toMatchObject({ texto: "B", actualizadoEn: T(HOY) });
    expect(d.notas[0].etiqueta).toBeUndefined();
  });
});

describe("tachar", () => {
  it("marcar y desmarcar como hecha", () => {
    const { datos, nota } = crear(vacio(), { texto: "A" }, T(HOY));
    const hecha = alternarHecho(datos, nota.id, T(HOY, "11:00"));
    expect(hecha.notas[0]).toMatchObject({ hecho: true, hechoEn: T(HOY, "11:00") });
    const otraVez = alternarHecho(hecha, nota.id, T(HOY, "12:00"));
    expect(otraVez.notas[0].hecho).toBe(false);
    expect(otraVez.notas[0].hechoEn).toBeUndefined();
  });
  it("cada ítem de la mini lista se tacha por separado; Enter agrega uno después", () => {
    const { datos, nota } = crear(vacio(), { texto: "Mercado", checklist: ["Huevos", "Café"] }, T(HOY));
    const [huevos, cafe] = nota.checklist!;
    let d = alternarItem(datos, nota.id, huevos.id, T(HOY));
    expect(d.notas[0].checklist!.map((i) => i.hecho)).toEqual([true, false]);
    const r = agregarItem(d, nota.id, "Pan", T(HOY), huevos.id);
    d = r.datos;
    expect(d.notas[0].checklist!.map((i) => i.texto)).toEqual(["Huevos", "Pan", "Café"]);
    d = editarItem(d, nota.id, cafe.id, "", T(HOY));
    expect(d.notas[0].checklist!.map((i) => i.texto)).toEqual(["Huevos", "Pan"]);
  });
});

describe("orden, fijar y filtros", () => {
  const base = () => {
    let d = vacio();
    const a = crear(d, { texto: "Vieja", etiqueta: "Casa" }, T("2026-11-20"));
    d = a.datos;
    const b = crear(d, { texto: "Nueva", etiqueta: "Compras" }, T("2026-11-30"));
    d = b.datos;
    const c = crear(d, { texto: "Fijada", etiqueta: "casa" }, T("2026-11-10"));
    d = fijar(c.datos, c.nota.id, T(HOY));
    const h = crear(d, { texto: "Hecha hoy" }, T("2026-11-25"));
    d = alternarHecho(h.datos, h.nota.id, T(HOY));
    const ayer = crear(d, { texto: "Hecha ayer" }, T("2026-11-25"));
    d = alternarHecho(ayer.datos, ayer.nota.id, T("2026-11-30"));
    return d;
  };
  it("fijadas → abiertas recientes → hechas hoy (las hechas antes no se muestran)", () => {
    expect(ordenar(base().notas, HOY).map((n) => n.texto)).toEqual(["Fijada", "Nueva", "Vieja", "Hecha hoy"]);
  });
  it("etiquetas sin repetir y filtro sin distinguir mayúsculas", () => {
    const d = base();
    expect(etiquetas(d.notas)).toEqual(["Casa", "Compras"]);
    expect(filtrarPorEtiqueta(ordenar(d.notas, HOY), "CASA").map((n) => n.texto)).toEqual(["Fijada", "Vieja"]);
    expect(filtrarPorEtiqueta(d.notas, null)).toHaveLength(5);
  });
  it("buscar en texto, mini lista y etiqueta", () => {
    const { nota } = crear(vacio(), { texto: "Mercado del sábado", etiqueta: "Compras", checklist: ["Plátanos"] }, T(HOY));
    expect(coincide(nota, "platano")).toBe(true);
    expect(coincide(nota, "compras")).toBe(true);
    expect(coincide(nota, "sabado")).toBe(true);
    expect(coincide(nota, "moto")).toBe(false);
  });
});

describe("archivar, restaurar y eliminar", () => {
  it("archivar la saca de la cuadrícula y la desfija; restaurar la devuelve", () => {
    const { datos, nota } = crear(vacio(), { texto: "A" }, T(HOY));
    const d = archivar(fijar(datos, nota.id, T(HOY)), nota.id, T(HOY));
    expect(ordenar(d.notas, HOY)).toEqual([]);
    expect(archivadas(d.notas)[0]).toMatchObject({ archivado: true, fijado: false });
    expect(ordenar(restaurar(d, nota.id, T(HOY)).notas, HOY)).toHaveLength(1);
  });
  it("eliminar deja marca para que la nube no la resucite", () => {
    const { datos, nota } = crear(vacio(), { texto: "A" }, T("2026-11-01"));
    const local = eliminar(datos, nota.id, T(HOY));
    expect(local.notas).toEqual([]);
    expect(fusionarPendientes(local, datos).notas).toEqual([]);
  });
});

describe("Tuerca: aviso de 30 días y repaso semanal", () => {
  it("avisa la más antigua de más de 30 días, una a la vez", () => {
    let d = crear(vacio(), { texto: "Llave del baño" }, T("2026-10-28")).datos; // 34 días
    d = crear(d, { texto: "Devolver el taladro" }, T("2026-10-25")).datos; // 37 días
    d = crear(d, { texto: "Reciente" }, T("2026-11-20")).datos;
    const a = avisoViejo(d, HOY);
    expect(a?.nota.texto).toBe("Devolver el taladro");
    expect(a?.dias).toBe(37);
  });
  it("descartado no vuelve en 14 días para esa nota", () => {
    const { datos, nota } = crear(vacio(), { texto: "Llave del baño" }, T("2026-10-28"));
    const d = descartarAviso(datos, nota.id, HOY);
    expect(avisoViejo(d, HOY)).toBeNull();
    expect(avisoViejo(d, "2026-12-14")).toBeNull();
    expect(avisoViejo(d, "2026-12-15")?.nota.id).toBe(nota.id);
  });
  it("las hechas y archivadas no avisan", () => {
    const { datos, nota } = crear(vacio(), { texto: "A" }, T("2026-10-01"));
    expect(avisoViejo(alternarHecho(datos, nota.id, T(HOY)), HOY)).toBeNull();
    expect(avisoViejo(archivar(datos, nota.id, T(HOY)), HOY)).toBeNull();
  });
  it("repaso los domingos, una sola vez", () => {
    const d = crear(vacio(), { texto: "A" }, T(HOY)).datos;
    expect(repasoPendiente(d, "2026-12-06")).toBe(true); // domingo
    expect(repasoPendiente(d, "2026-12-07")).toBe(false);
    expect(repasoPendiente(verRepaso(d, "2026-12-06"), "2026-12-06")).toBe(false);
    expect(repasoPendiente(vacio(), "2026-12-06")).toBe(false);
  });
});

describe("datos guardados y nube", () => {
  it("migrar descarta basura y pone valores por defecto", () => {
    const d = migrarPendientes({ notas: [{ id: "a", texto: "A", color: "rojo" }, { id: 3 }, null], avisos: { a: HOY, b: 4 } });
    expect(d.notas).toHaveLength(1);
    expect(d.notas[0].color).toBe("verde-suave");
    expect(d.avisos).toEqual({ a: HOY });
  });
  it("fusionar: gana la versión editada más tarde", () => {
    const { datos, nota } = crear(vacio(), { texto: "A" }, T("2026-11-01"));
    const local = editar(datos, nota.id, { texto: "Local" }, T(HOY, "09:00"));
    const remoto = editar(datos, nota.id, { texto: "Remoto" }, T(HOY, "10:00"));
    expect(fusionarPendientes(local, remoto).notas[0].texto).toBe("Remoto");
  });
  it("antigüedad en palabras", () => {
    expect(antiguedad(T(HOY), HOY)).toBe("hoy");
    expect(antiguedad(T("2026-11-30"), HOY)).toBe("ayer");
    expect(antiguedad(T("2026-11-26"), HOY)).toBe("hace 5 días");
    expect(antiguedad(T("2026-10-28"), HOY)).toBe("hace 4 semanas");
  });
});
