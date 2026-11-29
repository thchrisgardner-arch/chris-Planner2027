"use client";

/**
 * /dev/graficas: todos los componentes en Personal y en Negocio, en claro y oscuro, con datos vacíos,
 * normales y extremos (enormes, ceros y negativos). Para aprobar el sistema antes de usarlo en pantallas.
 */
import { useEffect, useState } from "react";
import {
  BarraApilada,
  BarrasPastilla,
  BarrasRango,
  LineaArea,
  LineaTiempoCarriles,
  MedidorSegmentado,
  ProgresoCuotas,
  Sparkline,
  TarjetaProtagonista,
  diaCorto,
  type EspacioGrafica,
} from "@/components/graficas";

type Caso = "normal" | "vacio" | "extremo";

const DIAS = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];

function datosSemana(caso: Caso) {
  if (caso === "vacio") return [];
  const valores = caso === "extremo" ? [0, 9.8e12, -2_500_000, 15, 0, 3e9, 1] : [185_000, 240_000, 132_000, 298_000, 351_000, 412_000, 280_000];
  return DIAS.map((d, i) => ({ etiqueta: diaCorto(d), valor: valores[i], detalle: d, proyectado: caso === "normal" && i === 6 }));
}

function datosCaja(caso: Caso) {
  if (caso === "vacio") return [];
  return Array.from({ length: 31 }, (_, i) => {
    const v = caso === "extremo" ? (i % 2 ? 7e11 : -3e11) : 4_000_000 - i * 260_000 + (i > 20 ? (i - 20) * 520_000 : 0) + (i === 15 ? -1_200_000 : 0);
    return { etiqueta: `${(i % 30) + 1} dic`, valor: v, detalle: `${(i % 30) + 1} de diciembre` };
  });
}

function Columna({ espacio, caso }: { espacio: EspacioGrafica; caso: Caso }) {
  const semana = datosSemana(caso);
  const caja = datosCaja(caso);
  const tarjeta = caso === "extremo" ? { valor: 9.87e12, variacion: 1234.5 } : caso === "vacio" ? { valor: 0, variacion: null } : { valor: 274_500, variacion: -10 };
  const negocio = espacio === "negocio";
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h2 className="text-[20px] font-bold">{negocio ? "Negocio" : "Personal"}</h2>

      <TarjetaProtagonista espacio={espacio} titulo={negocio ? "Vendido hoy" : "Disponible del mes"} valor={tarjeta.valor} variacion={tarjeta.variacion} sparkline={caso === "vacio" ? undefined : semana.map((d) => d.valor)} />

      <div className="card p-5">
        <BarrasPastilla
          espacio={espacio}
          titulo={negocio ? "Ventas de la semana" : "¿En qué se va tu plata?"}
          resumen={caso === "vacio" ? "Sin datos" : "Ventas de la semana: el sábado fue el mejor día, $412.000"}
          datos={semana}
          seleccionado={5}
          periodo="semana"
          periodos={[
            { valor: "dia", texto: "Día" },
            { valor: "semana", texto: "Semana" },
            { valor: "mes", texto: "Mes" },
            { valor: "anio", texto: "Año" },
          ]}
          onPeriodo={() => undefined}
        />
      </div>

      <div className="card p-5">
        <MedidorSegmentado
          espacio={espacio}
          titulo={negocio ? "Cartera al día" : "Meta: viaje a Cartagena"}
          valor={caso === "extremo" ? 1e12 : caso === "vacio" ? 0 : 41}
          maximo={caso === "extremo" ? 3 : caso === "vacio" ? 0 : 100}
          etiqueta={negocio ? "de lo que te deben está al día" : "ahorrado"}
          variacion={caso === "normal" ? 15 : null}
          faltaRayado={!negocio}
        />
      </div>

      <div className="card p-5">
        <LineaArea espacio={espacio} titulo={negocio ? "¿Me alcanza la plata?" : "Saldo del mes"} resumen="Caja proyectada: el 16 de diciembre baja a −$1.360.000 por la nómina" puntos={caja} indiceHoy={caso === "vacio" ? undefined : 4} marcadores={caso === "normal" ? [{ indice: 15, texto: "Nómina" }, { indice: 19, texto: "Prima" }, { indice: 27, texto: "Anticipo de impuestos" }] : []} />
      </div>

      <div className="card p-5">
        <BarraApilada
          espacio={espacio}
          titulo={negocio ? "¿Cómo me pagan?" : "Gastos del mes"}
          resumen="Efectivo es el 43 % de lo vendido"
          partes={
            caso === "vacio"
              ? [
                  { etiqueta: "Efectivo", valor: 0, tono: "tinta" },
                  { etiqueta: "Nequi", valor: 0, tono: "acento" },
                ]
              : caso === "extremo"
                ? [
                    { etiqueta: "Al día", valor: 9e12, tono: "ok" },
                    { etiqueta: "Por vencer", valor: 1, tono: "warn" },
                    { etiqueta: "Vencido", valor: -40, tono: "late" },
                    { etiqueta: "Proyectado", valor: 2e12, tono: "proyectado" },
                  ]
                : [
                    { etiqueta: "Efectivo", valor: 120_000, tono: "tinta" },
                    { etiqueta: "Nequi", valor: 80_000, tono: "acento" },
                    { etiqueta: "Bre-B", valor: 45_000, tono: "acento-suave" },
                    { etiqueta: "Tarjeta", valor: 29_500, tono: "gris" },
                  ]
          }
        />
      </div>

      <div className="card p-5">
        <BarrasRango
          espacio={espacio}
          titulo={negocio ? "Rango de ventas por día" : "Días de gym por semana"}
          resumen="El sábado tiene el rango más alto: de $180.000 a $412.000"
          formato={negocio ? undefined : (v) => `${v}`}
          formatoLargo={negocio ? undefined : (v) => `${v} días`}
          datos={
            caso === "vacio"
              ? []
              : DIAS.map((d, i) => ({ etiqueta: diaCorto(d), min: caso === "extremo" ? -5e9 * i : negocio ? 60_000 + i * 20_000 : i % 3, max: caso === "extremo" ? 1e12 / (i + 1) : negocio ? 160_000 + i * 42_000 : 3 + (i % 3), detalle: d }))
          }
        />
      </div>

      <div className="card p-5">
        <LineaTiempoCarriles
          espacio={espacio}
          titulo={negocio ? "¿Quién está en qué hoy?" : "Tu día"}
          resumen="Sofi lleva 3 horas en la marca de Café La Loma"
          carriles={
            caso === "vacio"
              ? []
              : [
                  { id: "a", nombre: negocio ? "Ana" : "Trabajo", detalle: negocio ? "Directora" : undefined },
                  { id: "s", nombre: negocio ? "Sofi" : "Personal", detalle: negocio ? "Diseñadora" : undefined },
                  { id: "l", nombre: negocio ? "Leo" : "Gym", detalle: negocio ? "Productor" : undefined },
                ]
          }
          bloques={
            caso === "normal"
              ? [
                  { carril: "a", inicio: 8, fin: 9.5, texto: "Revisión", tono: "tinta" },
                  { carril: "s", inicio: 8.5, fin: 11.5, texto: "Café La Loma" },
                  { carril: "l", inicio: 10, fin: 12, texto: "Sesión de fotos", tono: "proyectado" },
                  { carril: "a", inicio: 14, fin: 16, texto: "Llamada con la clínica" },
                ]
              : caso === "extremo"
                ? [{ carril: "s", inicio: -3, fin: 40, texto: "Todo el día y más" }]
                : []
          }
          ahora={caso === "vacio" ? undefined : 11.5}
        />
      </div>

      <div className="card p-5">
        <ProgresoCuotas
          espacio={espacio}
          titulo="Don Carlos · Mercado del mes"
          cuotas={
            caso === "vacio"
              ? []
              : caso === "extremo"
                ? Array.from({ length: 24 }, (_, i) => ({ estado: i < 10 ? ("pagada" as const) : i < 14 ? ("atrasada" as const) : ("pendiente" as const), monto: 9e9 }))
                : [
                    { estado: "pagada", monto: 45_000, fecha: "8 nov" },
                    { estado: "pagada", monto: 45_000, fecha: "15 nov" },
                    { estado: "atrasada", monto: 45_000, fecha: "22 nov" },
                    { estado: "pendiente", monto: 45_000, fecha: "29 nov" },
                  ]
          }
        />
      </div>

      <div className="card flex items-center justify-between gap-4 p-5" data-graf={espacio}>
        <div>
          <p className="text-[13px] text-muted">Sparkline en una tarjeta pequeña</p>
          <p className="figure text-[26px] font-bold">$1,2 M</p>
        </div>
        <div className="graf" data-graf={espacio}>
          <Sparkline valores={caso === "vacio" ? [] : semana.map((d) => d.valor)} etiqueta="Ventas de los últimos 7 días" />
        </div>
      </div>
    </div>
  );
}

export function Catalogo() {
  const [tema, setTema] = useState<"light" | "dark">("light");
  const [caso, setCaso] = useState<Caso>("normal");
  useEffect(() => {
    const raiz = document.documentElement;
    const antes = raiz.dataset.theme;
    raiz.dataset.theme = tema;
    return () => {
      if (antes) raiz.dataset.theme = antes;
      else delete raiz.dataset.theme;
    };
  }, [tema]);

  return (
    <main className="min-h-dvh bg-bg px-4 py-6 text-fg sm:px-8">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="text-[32px] font-bold tracking-[-0.02em]">Sistema de gráficas</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">Solo tokens existentes; rayas = proyectado o todavía no ha pasado; los estados siempre con texto. Cada gráfica tiene «Ver como tabla» y respeta el movimiento reducido.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["light", "dark"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTema(t)} aria-pressed={tema === t} className="focus-ring h-10 cursor-pointer rounded-full px-4 text-[14px] font-medium" style={tema === t ? { background: "var(--color-fg)", color: "var(--color-on-fg)" } : { background: "var(--color-card)" }}>
              {t === "light" ? "Claro" : "Oscuro"}
            </button>
          ))}
          <span className="w-4" />
          {(["normal", "vacio", "extremo"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCaso(c)} aria-pressed={caso === c} className="focus-ring h-10 cursor-pointer rounded-full px-4 text-[14px] font-medium" style={caso === c ? { background: "var(--color-fg)", color: "var(--color-on-fg)" } : { background: "var(--color-card)" }}>
              {c === "normal" ? "Datos normales" : c === "vacio" ? "Vacíos" : "Extremos (enormes, ceros y negativos)"}
            </button>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <Columna espacio="personal" caso={caso} />
          <div data-espacio="negocio">
            <Columna espacio="negocio" caso={caso} />
          </div>
        </div>
      </div>
    </main>
  );
}
