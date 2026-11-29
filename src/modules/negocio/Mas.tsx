"use client";

/**
 * Más (simplificación, punto 1): todo lo que no es del día a día, en tarjetas. Equipo y Tuerca viven aquí,
 * y también la configuración (Mi negocio, Locales y cajas). En el celular, cambiar de espacio y salir.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronRight, LogOut } from "lucide-react";
import Link from "@/components/Enlace";
import { Asistente } from "@/components/asistentes/Asistente";
import { PageHeader } from "@/components/layout/PageHeader";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { leerEspacio, olvidarEleccion } from "@/lib/espacio";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { seccionesNegocio, type ItemNegocio } from "@/lib/negocio/navegacion";
import { puede } from "@/lib/negocio/permisos";
import { ROL_NOMBRE } from "@/lib/negocio/tipos";
import { nombreVisible } from "./comun";
import { Avatar } from "./PerfilMiembro";

const AYUDA: Record<string, string> = {
  "/negocio/inventario": "Lo que tienes y lo que se acaba",
  "/negocio/proveedores": "A quién le compras y lo que les debes",
  "/negocio/clientes": "Tus clientes y su WhatsApp",
  "/negocio/proyectos": "Tareas y cuánto te deja cada uno",
  "/negocio/horas": "Cronómetro y horas del equipo",
  "/negocio/herramientas": "Calculadoras de precio, margen y más",
  "/negocio/equipo": "Quién está, su rol y su foto",
  "/negocio/locales": "Puntos de venta, cajas y cuadres",
  "/negocio/configuracion": "Nombre, módulos, llave Bre-B y cómo te pagan",
};

const GRUPOS: { titulo: string; rutas: string[] }[] = [
  { titulo: "Tu negocio", rutas: ["/negocio/inventario", "/negocio/proveedores", "/negocio/clientes", "/negocio/proyectos", "/negocio/horas", "/negocio/herramientas"] },
  { titulo: "Configuración", rutas: ["/negocio/configuracion", "/negocio/locales"] },
];

export function Mas() {
  const { datos, adaptador, modo, recargar } = useNegocio();
  const { confirm, toast } = useFeedback();
  const router = useRouter();
  const [soloNegocio, setSoloNegocio] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoloNegocio(leerEspacio().soloNegocio);
  }, []);
  if (!datos) return null;
  const items = seccionesNegocio(datos.yo, datos.negocio.modulos_activos).find((s) => s.id === "mas")?.items ?? [];
  const veEquipo = items.some((i) => i.href === "/negocio/equipo");
  const equipo = datos.miembros.filter((m) => m.rol !== "contador");

  return (
    <>
      <PageHeader title="Más" subtitle="Todo lo demás de tu negocio, en un solo lugar." />

      {GRUPOS.map((g) => {
        const lista = g.rutas.map((r) => items.find((i) => i.href === r)).filter((i): i is ItemNegocio => !!i);
        if (!lista.length) return null;
        return (
          <section key={g.titulo} className="mb-5" aria-labelledby={`grupo-${g.titulo}`}>
            <h2 id={`grupo-${g.titulo}`} className="mb-2 text-[15px] font-bold">
              {g.titulo}
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {lista.map((i) => (
                <li key={i.href}>
                  <Tarjeta item={i} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {veEquipo ? (
        <section className="mb-5" aria-labelledby="grupo-equipo">
          <h2 id="grupo-equipo" className="mb-2 text-[15px] font-bold">
            Equipo
          </h2>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <Link href="/negocio/equipo" className="card focus-ring flex items-center gap-4 p-4 transition-colors hover:bg-elev sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold">
                  {equipo.length} {equipo.length === 1 ? "persona" : "personas"}
                </p>
                <ul className="mt-2 flex -space-x-2" aria-label="Personas del equipo">
                  {equipo.slice(0, 6).map((m) => (
                    <li key={m.id} className="rounded-full ring-2 ring-[var(--color-card)]" title={`${nombreVisible(m.nombre_visible)} · ${ROL_NOMBRE[m.rol]}`}>
                      <Avatar miembro={m} size={34} />
                    </li>
                  ))}
                </ul>
              </div>
              <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
            </Link>
            {/* Tuerca, el asistente del negocio */}
            <div className="card flex items-center gap-4 p-4 sm:p-5" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}>
              <Asistente id="tuerca" size={72} decorativo animado pose="feliz" />
              <p className="text-[14px] leading-snug">
                {puede(datos.yo.rol, "gestionar_equipo") ? "Invita a tu equipo y dale a cada quien su rol. Tuerca cuida que cada uno vea solo lo suyo." : "Aquí ves a tu equipo y tu perfil."}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* En el celular no hay menú lateral: cambiar de espacio y salir van aquí */}
      <section className="flex flex-col gap-2 md:hidden" aria-label="Cuenta">
        {soloNegocio ? null : (
          <Link href="/espacio" onClick={() => olvidarEleccion()} className="card focus-ring flex items-center gap-3 p-4 hover:bg-elev">
            <ArrowLeftRight size={20} aria-hidden /> <span className="text-[15px]">Cambiar de espacio</span>
          </Link>
        )}
        {modo === "nube" ? (
          <button
            type="button"
            onClick={async () => {
              if (await confirm({ title: "¿Cerrar sesión del negocio?", description: "Tus datos personales de este dispositivo no se tocan.", confirmLabel: "Cerrar sesión" })) {
                await adaptador.cerrarSesion();
                toast("Sesión cerrada.");
                await recargar();
                router.replace("/negocio/entrar");
              }
            }}
            className="card focus-ring flex cursor-pointer items-center gap-3 p-4 text-left hover:bg-elev"
          >
            <LogOut size={20} aria-hidden /> <span className="text-[15px]">Cerrar sesión</span>
          </button>
        ) : null}
      </section>
    </>
  );
}

function Tarjeta({ item }: { item: ItemNegocio }) {
  const Icono = item.icon;
  return (
    <Link href={item.href} className="card focus-ring flex items-center gap-3 p-4 transition-colors hover:bg-elev">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} aria-hidden>
        <Icono size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{item.label}</span>
        {AYUDA[item.href] ? <span className="block text-[12.5px] text-muted">{AYUDA[item.href]}</span> : null}
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
    </Link>
  );
}
