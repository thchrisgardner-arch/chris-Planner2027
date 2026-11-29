/**
 * «Hoy te toca» (simplificación, puntos 3 y 7): TODO lo accionable del negocio en una sola lista, ordenada
 * por urgencia, y cada acción UNA sola vez. Es la única fuente de verdad del inicio: si algo está vencido,
 * aparece aquí (nunca «no hay recordatorios»).
 */
import { addDays, diffDays } from "@/utils/dates";
import { filasCartera, formatoMonto } from "./cartera";
import { ocurrencias, type AlertaCaja } from "./caja";
import { filasFiado } from "./fiado";
import { productosPorAcabarse } from "./inventario";
import { pagosPlaneados } from "./pagos";
import { puede } from "./permisos";
import type { DatosNegocio } from "./tipos";

export type UrgenciaHoy = "late" | "warn" | "ok";

export interface ItemHoy {
  /** Único por acción (para no repetir) */
  id: string;
  tipo: "cobro" | "fiado" | "pago" | "proveedor" | "mercancia" | "tic" | "caja" | "tarea" | "cotizacion" | "paso";
  titulo: string;
  detalle: string;
  urgencia: UrgenciaHoy;
  /** Para ordenar dentro de la misma urgencia (antes = primero) */
  fecha: string;
  href: string;
  /** Texto del botón */
  accion: string;
}

const PESO: Record<UrgenciaHoy, number> = { late: 0, warn: 1, ok: 2 };

/** «Arriendo de la oficina» → «arriendo de la oficina» (sin tocar siglas como «DIAN») */
const minuscula = (s: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const dias = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
const cuando = (fecha: string, hoy: string) => {
  const d = diffDays(fecha, hoy);
  return d < 0 ? `venció hace ${dias(-d)}` : d === 0 ? "es hoy" : d === 1 ? "es mañana" : `en ${dias(d)}`;
};

export function hoyTeToca(datos: DatosNegocio, hoy: string, alertasCaja: AlertaCaja[] = []): ItemHoy[] {
  const items: ItemHoy[] = [];
  const rol = datos.yo.rol;
  const gestor = puede(rol, "editar_dinero");
  const m = datos.negocio.modulos_activos;

  // Plata en riesgo: la caja no alcanza
  for (const a of alertasCaja.slice(0, 1)) {
    items.push({
      id: `caja-${a.fecha}`,
      tipo: "caja",
      titulo: `Te faltarían ${formatoMonto(a.falta)} para ${a.gasto.toLowerCase()}`,
      detalle: `${a.fecha === hoy ? "Hoy" : `El ${a.fecha.slice(8, 10)}/${a.fecha.slice(5, 7)}`}${a.siNoPaga ? `, si ${a.siNoPaga} no paga` : ""} · revisa la caja proyectada`,
      urgencia: a.nivel,
      fecha: a.fecha,
      href: "/negocio/caja",
      accion: "Ver la caja",
    });
  }

  // Cobros vencidos o por vencer (cada cobro una vez)
  if (datos.cartera) {
    for (const f of filasCartera(datos.cartera, hoy)) {
      if (f.semaforo === "ok") continue;
      const vence = f.cobro.vence_en ?? hoy;
      items.push({
        id: `cobro-${f.cobro.id}`,
        tipo: "cobro",
        titulo: `Cobrarle ${formatoMonto(f.saldo, f.cobro.moneda)} a ${f.cliente?.nombre ?? "tu cliente"}`,
        detalle: `${f.cobro.concepto} · ${f.semaforo === "late" ? `${dias(f.mora)} de mora` : `vence ${cuando(vence, hoy).replace(/^es /, "")}`}`,
        urgencia: f.semaforo,
        fecha: vence,
        href: "/negocio/me-deben?ver=cobros",
        accion: gestor ? "Recordarle" : "Ver",
      });
    }
  }

  // Cuotas de fiado atrasadas o próximas (cada fiado una vez)
  if (datos.fiado && datos.cartera && m.fiado) {
    for (const f of filasFiado(datos.fiado, datos.cartera.clientes, hoy)) {
      const s = f.estado.semaforo;
      if (!s || s === "ok" || !f.estado.proxima) continue;
      const cuota = f.estado.atrasado || f.estado.proxima.monto;
      items.push({
        id: `fiado-${f.fiado.id}`,
        tipo: "fiado",
        titulo: `${f.cliente?.nombre ?? "Tu cliente"}: cuota de ${formatoMonto(cuota)}`,
        detalle: `${f.fiado.concepto} · ${f.estado.texto}`,
        urgencia: s,
        fecha: f.estado.proxima.fecha,
        href: "/negocio/me-deben?ver=fiado",
        accion: gestor ? "Recordarle" : "Ver",
      });
    }
  }

  // Pagos que vienen: gastos fijos (nómina, arriendo…) de los próximos 7 días
  if (datos.finanzas && gestor) {
    for (const mov of datos.finanzas.movimientos) {
      if (!mov.es_fijo || mov.tipo !== "gasto") continue;
      for (const fecha of ocurrencias(mov.fecha, mov.recurrencia, hoy, addDays(hoy, 7))) {
        items.push({
          id: `pago-${mov.id}-${fecha}`,
          tipo: "pago",
          titulo: `Pagar ${minuscula(mov.descripcion?.trim() || mov.categoria)}: ${formatoMonto(mov.monto, mov.moneda)}`,
          detalle: cuando(fecha, hoy) === "es hoy" ? "Es hoy" : `Toca ${cuando(fecha, hoy)}`,
          urgencia: diffDays(fecha, hoy) <= 1 ? "warn" : "ok",
          fecha,
          href: "/negocio/caja",
          accion: "Ver",
        });
      }
    }
  }

  // Nómina de los próximos 7 días (y la atrasada) y la prima desde 30 días antes
  if (datos.pagos && gestor) {
    for (const p of pagosPlaneados(datos.pagos.empleados, datos.pagos.pagos, [], [], hoy, 30)) {
      if (p.pagado || (p.tipo === "nomina" && p.fecha > addDays(hoy, 7))) continue;
      const d = diffDays(p.fecha, hoy);
      items.push({
        id: `nomina-${p.id}`,
        tipo: "pago",
        titulo: p.tipo === "prima" ? `Prima de ${p.quien}: ${formatoMonto(p.monto)}` : `Pagarle ${formatoMonto(p.monto)} a ${p.quien}`,
        detalle: `${p.concepto} · ${cuando(p.fecha, hoy)}`,
        urgencia: d < 0 ? "late" : d <= (p.tipo === "prima" ? 7 : 1) ? "warn" : "ok",
        fecha: p.fecha,
        href: "/negocio/pagos",
        accion: "Pagar",
      });
    }
  }

  // Deudas con proveedores vencidas o de esta semana
  if (datos.inventario && gestor && m.inventario) {
    for (const d of datos.inventario.deudas) {
      if (d.pagado_en || !d.vence_en || d.vence_en > addDays(hoy, 7)) continue;
      const prov = datos.inventario.proveedores.find((p) => p.id === d.proveedor_id)?.nombre ?? "tu proveedor";
      items.push({
        id: `proveedor-${d.id}`,
        tipo: "proveedor",
        titulo: `Pagarle ${formatoMonto(d.monto)} a ${prov}`,
        detalle: `${d.concepto} · ${cuando(d.vence_en, hoy)}`,
        urgencia: d.vence_en < hoy ? "late" : diffDays(d.vence_en, hoy) <= 2 ? "warn" : "ok",
        fecha: d.vence_en,
        href: "/negocio/pagos",
        accion: "Pagar",
      });
    }
  }

  // Pedir mercancía: UN solo ítem con todo lo que se acaba
  if (datos.inventario && m.inventario && gestor) {
    const bajos = productosPorAcabarse(datos.inventario.productos);
    if (bajos.length) {
      const agotados = bajos.filter((p) => p.existencias <= 0).length;
      items.push({
        id: "mercancia",
        tipo: "mercancia",
        titulo: bajos.length === 1 ? `Pedir ${bajos[0].nombre.toLowerCase()}` : `Pedir mercancía: ${bajos.length} productos`,
        detalle: bajos.slice(0, 4).map((p) => p.nombre).join(", ") + (agotados ? ` · ${agotados === 1 ? "1 agotado" : `${agotados} agotados`}` : ""),
        urgencia: agotados ? "warn" : "ok",
        fecha: hoy,
        href: "/negocio/inventario",
        accion: "Pedir",
      });
    }
  }

  // Fechas de Tic (impuestos) de los próximos 15 días
  if (datos.finanzas) {
    for (const f of datos.finanzas.fechas) {
      if (f.fecha < hoy || f.fecha > addDays(hoy, 15)) continue;
      items.push({
        id: `tic-${f.id}`,
        tipo: "tic",
        titulo: f.nombre,
        detalle: `Fecha con la DIAN · ${cuando(f.fecha, hoy)}`,
        urgencia: diffDays(f.fecha, hoy) <= 3 ? "warn" : "ok",
        fecha: f.fecha,
        href: "/negocio/impuestos",
        accion: "Ver",
      });
    }
  }

  // Servicios: mis tareas atrasadas o de hoy, y cotizaciones enviadas que vencen
  if (datos.proyectos && m.servicios) {
    for (const t of datos.proyectos.tareas) {
      if (t.estado === "hecha" || !t.vence_en || t.responsable_id !== datos.yo.id || t.vence_en > addDays(hoy, 1)) continue;
      items.push({
        id: `tarea-${t.id}`,
        tipo: "tarea",
        titulo: t.titulo,
        detalle: `${datos.proyectos.proyectos.find((p) => p.id === t.proyecto_id)?.nombre ?? "Tarea"} · ${cuando(t.vence_en, hoy)}`,
        urgencia: t.vence_en < hoy ? "late" : "warn",
        fecha: t.vence_en,
        href: t.proyecto_id ? `/negocio/proyectos?p=${t.proyecto_id}` : "/negocio/proyectos",
        accion: "Ver",
      });
    }
    for (const c of datos.proyectos.cotizaciones) {
      if (c.estado !== "enviada" || !c.validez_hasta || c.validez_hasta > addDays(hoy, 3)) continue;
      const cliente = datos.cartera?.clientes.find((x) => x.id === c.cliente_id)?.nombre ?? "tu cliente";
      items.push({
        id: `cotizacion-${c.id}`,
        tipo: "cotizacion",
        titulo: `Preguntarle a ${cliente} por la cotización`,
        detalle: `${formatoMonto(c.total, c.moneda)} · ${c.validez_hasta < hoy ? "ya venció" : `vence ${cuando(c.validez_hasta, hoy).replace(/^es /, "")}`}`,
        urgencia: c.validez_hasta < hoy ? "late" : "ok",
        fecha: c.validez_hasta,
        href: "/negocio/cotizaciones",
        accion: "Ver",
      });
    }
  }

  // Primeros pasos: solo lo que falta (cuando está todo listo, desaparecen)
  if (puede(rol, "gestionar_equipo")) {
    if (!datos.negocio.llave_breb) items.push({ id: "paso-breb", tipo: "paso", titulo: "Agrega tu llave Bre-B", detalle: "Para que los cobros por WhatsApp digan cómo pagarte", urgencia: "ok", fecha: "9999", href: "/negocio/configuracion", accion: "Agregar" });
    if (datos.cartera && !datos.cartera.clientes.length) items.push({ id: "paso-clientes", tipo: "paso", titulo: "Agrega tus clientes", detalle: "Para fiarles y cobrarles por WhatsApp", urgencia: "ok", fecha: "9999", href: "/negocio/clientes", accion: "Agregar" });
    if (datos.miembros.length < 2 && !datos.invitaciones.some((i) => !i.aceptada_en && !i.revocada_en)) items.push({ id: "paso-equipo", tipo: "paso", titulo: "Invita a tu equipo", detalle: "Cada quien con su rol: solo ve lo suyo", urgencia: "ok", fecha: "9999", href: "/negocio/equipo", accion: "Invitar" });
  }

  // Cada acción una vez, y de lo más urgente a lo menos
  const vistos = new Set<string>();
  return items
    .filter((i) => (vistos.has(i.id) ? false : (vistos.add(i.id), true)))
    .sort((a, b) => PESO[a.urgencia] - PESO[b.urgencia] || a.fecha.localeCompare(b.fecha));
}
