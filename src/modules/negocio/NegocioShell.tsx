"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Cloud, LogOut, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw, X } from "lucide-react";
import Link from "@/components/Enlace";
import { Logo, LogoMark } from "@/components/layout/Logo";
import { RielItem } from "@/components/layout/RielItem";
import { isActive } from "@/components/layout/nav";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/misc";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { leerEspacio, olvidarEleccion } from "@/lib/espacio";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { navegacionNegocio, type ItemNegocio } from "@/lib/negocio/navegacion";
import { cambiarRolDemo, personasDemo } from "@/lib/negocio/demo";
import { ROL_NOMBRE, type Rol } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";
import { EtiquetaNegocio, PildoraCobalto } from "./ui";

/** Pantallas del negocio que no necesitan un negocio abierto */
const PUBLICAS = ["/negocio/entrar", "/negocio/crear", "/negocio/invitacion"];
const esPublica = (p: string) => PUBLICAS.some((x) => p === x || p.startsWith(x + "/"));
const RIEL_KEY = "poku:negocio:riel";

export function NegocioShell({ children }: { children: React.ReactNode }) {
  const { estado, datos, error, recargar } = useNegocio();
  const pathname = usePathname();
  const router = useRouter();
  const publica = esPublica(pathname);

  // Sin sesión o sin negocio: a entrar o a crear (las pantallas públicas se muestran igual)
  useEffect(() => {
    if (publica) return;
    if (estado === "sin_sesion") router.replace(`/negocio/entrar?siguiente=${encodeURIComponent(pathname)}`);
    if (estado === "sin_negocio") router.replace("/negocio/crear");
  }, [estado, publica, pathname, router]);

  if (estado === "sin_supabase") return <PantallaSimple><SinNube /></PantallaSimple>;
  if (publica) return <PantallaSimple>{children}</PantallaSimple>;
  if (estado === "error")
    return (
      <PantallaSimple>
        <div className="card mx-auto max-w-md p-8 text-center">
          <p className="text-[17px] font-medium">No se pudo abrir el negocio</p>
          <p className="mt-2 text-[13px] text-muted">{error}</p>
          <Button className="mt-5" onClick={() => recargar()}>
            <RefreshCw size={18} /> Reintentar
          </Button>
        </div>
      </PantallaSimple>
    );
  if (estado !== "listo" || !datos) return <Marco><Esqueleto /></Marco>;
  return <Marco>{children}</Marco>;
}

/* ───────── Marco con riel, encabezado y navegación móvil ───────── */
function Marco({ children }: { children: React.ReactNode }) {
  const { datos, modo } = useNegocio();
  const [expandido, setExpandido] = useState(false);
  const [cajon, setCajon] = useState(false);
  const items = navegacionNegocio(datos?.yo, datos?.negocio.modulos_activos);

  useEffect(() => {
    // Preferencia de este navegador
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpandido(localStorage.getItem(RIEL_KEY) === "1");
  }, []);
  const alternar = () =>
    setExpandido((e) => {
      localStorage.setItem(RIEL_KEY, e ? "0" : "1");
      return !e;
    });
  const cerrarCajon = useCallback(() => setCajon(false), []);

  return (
    <div className="min-h-dvh bg-bg lg:bg-canvas lg:p-4">
      <div className="flex min-h-dvh bg-bg lg:min-h-[calc(100dvh-32px)] lg:rounded-[32px]">
        <aside
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col py-5 transition-[width] duration-250 ease-(--ease-os) md:flex lg:top-4 lg:h-[calc(100dvh-32px)]",
            expandido ? "w-[232px] px-4" : "w-[84px] items-center px-0",
          )}
        >
          <div className={cn("mb-8 flex items-center", expandido ? "justify-between gap-2 px-0.5" : "flex-col gap-4")}>
            <Link href="/negocio" aria-label="Inicio del negocio" className="focus-ring min-w-0 rounded-[12px]">
              {expandido ? <Logo subtitulo="Business" /> : <LogoMark size={40} />}
            </Link>
            <button
              type="button"
              onClick={alternar}
              aria-label={expandido ? "Contraer menú" : "Expandir menú"}
              title={expandido ? "Contraer menú" : "Expandir menú"}
              className="focus-ring grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-fg transition-colors hover:bg-card"
            >
              {expandido ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
            </button>
          </div>
          <div className={cn("flex flex-1 flex-col", !expandido && "items-center")}>
            <ContenidoMenu items={items} expandido={expandido} />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Celular: logo + señal de espacio */}
          <div className="sticky top-0 z-40 flex h-16 items-center gap-2 bg-bg px-4 md:hidden">
            <Link href="/negocio" aria-label="Inicio del negocio" className="mr-auto flex min-w-0 items-center gap-2">
              <LogoMark size={34} />
              <EtiquetaNegocio />
            </Link>
          </div>
          {/* ≥768: nombre del negocio, rol y señal de espacio */}
          <div className="sticky top-0 z-40 hidden md:block lg:-mt-4 lg:bg-canvas lg:pt-4">
            <Encabezado />
          </div>
          {modo === "demo" ? <BarraDemo /> : null}
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-32 pt-5 sm:px-6 md:pb-12 md:pt-4 lg:px-8">{children}</main>
        </div>
      </div>
      <Cajon abierto={cajon} onCerrar={cerrarCajon} items={items} />
      <NavInferior items={items} onMas={() => setCajon(true)} />
    </div>
  );
}

function Encabezado() {
  const { datos, negocios, elegirNegocio } = useNegocio();
  if (!datos) return <div className="h-[76px] bg-bg lg:rounded-t-[32px]" />;
  return (
    <div className="flex items-center gap-3 bg-bg px-6 pb-2 pt-5 lg:rounded-t-[32px] lg:px-8">
      <EtiquetaNegocio />
      {negocios.length > 1 ? (
        <label className="flex min-w-0 items-center gap-2">
          <span className="sr-only">Negocio abierto</span>
          <select
            value={datos.negocio.id}
            onChange={(e) => elegirNegocio(e.target.value)}
            className="focus-ring h-10 min-w-0 cursor-pointer rounded-full bg-card px-4 text-[15px] font-medium text-fg"
          >
            {negocios.map((n) => (
              <option key={n.id} value={n.id}>
                {n.nombre}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="min-w-0 text-[17px] font-medium">{datos.negocio.nombre}</p>
      )}
      <div className="ml-auto flex items-center gap-2">
        <PildoraCobalto>{ROL_NOMBRE[datos.yo.rol]}</PildoraCobalto>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-elev text-[15px] font-medium" aria-label={`Sesión de ${nombreDe(datos.yo.nombre_visible)}`}>
          {nombreDe(datos.yo.nombre_visible).charAt(0).toUpperCase()}
        </span>
      </div>
    </div>
  );
}

function nombreDe(n: string | null | undefined) {
  return n?.trim() || "Tú";
}

/** Menú: secciones del rol + cambiar de espacio + salir */
function ContenidoMenu({ items, expandido = true, onNavegar }: { items: ItemNegocio[]; expandido?: boolean; onNavegar?: () => void }) {
  const { adaptador, modo, recargar } = useNegocio();
  const { confirm, toast } = useFeedback();
  const router = useRouter();
  const [soloNegocio, setSoloNegocio] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoloNegocio(leerEspacio().soloNegocio);
  }, []);

  return (
    <>
      <nav className={cn("flex flex-col gap-1.5", !expandido && "items-center")} aria-label="Secciones del negocio">
        {items.map((item) => (
          <RielItem key={item.href} item={item} expanded={expandido} onNavigate={onNavegar} />
        ))}
      </nav>
      <div className={cn("mt-auto flex flex-col gap-1.5 pt-6", !expandido && "items-center")}>
        {expandido ? (
          <div className="mb-1 flex items-center gap-1.5 px-1.5">
            <EtiquetaNegocio />
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-elev px-2.5 text-[11.5px] font-medium">
              <Cloud size={12} aria-hidden /> {modo === "demo" ? "Demo" : "En la nube"}
            </span>
          </div>
        ) : null}
        {/* Un dispositivo «solo negocio» no ofrece Personal (P1/C3) */}
        {soloNegocio ? null : (
          <RielItem
            item={{ href: "/espacio", label: "Cambiar de espacio", icon: ArrowLeftRight }}
            expanded={expandido}
            onNavigate={() => {
              olvidarEleccion();
              onNavegar?.();
            }}
          />
        )}
        {modo === "nube" ? (
          <button
            type="button"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            onClick={async () => {
              if (await confirm({ title: "¿Cerrar sesión del negocio?", description: "Tus datos personales de este dispositivo no se tocan.", confirmLabel: "Cerrar sesión" })) {
                await adaptador.cerrarSesion();
                toast("Sesión cerrada.");
                await recargar();
                router.replace("/negocio/entrar");
              }
            }}
            className={cn(
              "focus-ring flex h-11 cursor-pointer items-center gap-3 rounded-full text-fg transition-colors hover:bg-card",
              expandido ? "px-3" : "w-11 justify-center",
            )}
          >
            <LogOut size={20} />
            {expandido ? <span className="text-[14.5px]">Cerrar sesión</span> : null}
          </button>
        ) : null}
      </div>
    </>
  );
}

function Cajon({ abierto, onCerrar, items }: { abierto: boolean; onCerrar: () => void; items: ItemNegocio[] }) {
  const pathname = usePathname();
  useEffect(() => {
    onCerrar();
    // Cerrar al cambiar de ruta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [abierto, onCerrar]);
  return (
    <div className={cn("fixed inset-0 z-[70] md:hidden", abierto ? "pointer-events-auto" : "pointer-events-none")} inert={!abierto}>
      <div aria-hidden onClick={onCerrar} className={cn("absolute inset-0 bg-black/40 transition-opacity duration-250", abierto ? "opacity-100" : "opacity-0")} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menú del negocio"
        className={cn(
          "absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col rounded-r-[28px] bg-bg px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 transition-transform duration-250 ease-(--ease-os)",
          abierto ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-7 flex items-center justify-between px-1.5">
          <Logo subtitulo="Business" />
          <button onClick={onCerrar} aria-label="Cerrar menú" className="focus-ring grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-card text-fg hover:bg-elev">
            <X size={20} />
          </button>
        </div>
        <div className="flex flex-1 flex-col overflow-y-auto">
          <ContenidoMenu items={items} onNavegar={onCerrar} />
        </div>
      </aside>
    </div>
  );
}

function NavInferior({ items, onMas }: { items: ItemNegocio[]; onMas: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación rápida del negocio" className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 md:hidden">
      <div className="flex h-[60px] min-w-0 flex-1 items-center justify-between rounded-full border border-line bg-card/95 p-1.5 backdrop-blur-md">
        {items.slice(0, 4).map((item) => {
          const activo = isActive(pathname, item.href, item.exact);
          const Icono = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={activo ? "page" : undefined}
              aria-label={item.label}
              className={cn(
                "flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full transition-all duration-250 ease-(--ease-os)",
                activo ? "bg-elev px-2.5 text-fg" : "w-[38px] text-fg",
              )}
            >
              <Icono size={22} />
              {activo ? <span className="text-[13px] font-medium">{item.short ?? item.label}</span> : null}
            </Link>
          );
        })}
        <button onClick={onMas} aria-label="Más opciones" className="grid h-12 w-[38px] shrink-0 cursor-pointer place-items-center rounded-full text-fg">
          <Menu size={22} />
        </button>
      </div>
    </nav>
  );
}

/** Demo: aviso y «Ver como» para probar cada rol */
function BarraDemo() {
  const { datos, negocios, recargar, elegirNegocio } = useNegocio();
  const rol = datos?.yo.rol ?? "dueno";
  return (
    <div
      className="mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] px-4 py-2 text-[13px] md:mx-6 lg:mx-8"
      style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }}
    >
      <span className="font-medium">Modo demo</span>
      <span className="hidden sm:inline">En memoria. Nada se guarda.</span>
      <label className="flex items-center gap-2 sm:ml-auto">
        <span>Negocio</span>
        <select
          value={datos?.negocio.id ?? ""}
          onChange={(e) => elegirNegocio(e.target.value)}
          className="focus-ring h-8 cursor-pointer rounded-full bg-bg px-3 text-[13px] font-medium text-fg"
        >
          {negocios.map((n) => (
            <option key={n.id} value={n.id}>
              {n.nombre}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span>Ver como</span>
        <select
          value={rol}
          onChange={async (e) => {
            cambiarRolDemo(e.target.value as Rol);
            await recargar();
          }}
          className="focus-ring h-8 cursor-pointer rounded-full bg-bg px-3 text-[13px] font-medium text-fg"
        >
          {personasDemo().map((p) => (
            <option key={p.rol} value={p.rol}>
              {p.nombre} · {ROL_NOMBRE[p.rol]}
            </option>
          ))}
        </select>
      </label>
      <a href="/negocio?demo=0" className="flex shrink-0 items-center gap-1 font-medium underline-offset-4 hover:underline">
        Salir <X size={14} />
      </a>
    </div>
  );
}

/** Pantallas sin menú (entrar, crear, invitación): logo y señal de espacio */
function PantallaSimple({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas px-4 py-6 sm:py-10">
      <div className="mx-auto flex max-w-[560px] items-center gap-2">
        <Logo subtitulo="Business" />
        <EtiquetaNegocio />
      </div>
      <div className="mx-auto mt-8 max-w-[560px]">{children}</div>
    </div>
  );
}

function SinNube() {
  return (
    <div className="card p-6 sm:p-8">
      <p className="text-[20px] font-bold">Mi negocio necesita la nube</p>
      <p className="mt-2 text-[14px] text-muted">
        Tu equipo comparte el negocio, por eso se guarda en Supabase. Este servidor todavía no tiene la conexión configurada.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <a href="/negocio?demo=1" className="focus-ring inline-flex h-11 items-center rounded-full bg-fg px-5 text-[14px] font-medium text-on-fg">
          Ver el demo del negocio
        </a>
        <Link href="/espacio" className="focus-ring inline-flex h-11 items-center rounded-full bg-card px-5 text-[14px] text-fg hover:bg-elev">
          Volver
        </Link>
      </div>
    </div>
  );
}

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Cargando el negocio">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-3 h-12 w-72" />
      <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-[180px] p-6">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-10 h-10 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
