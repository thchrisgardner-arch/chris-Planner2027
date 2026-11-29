"use client";

/**
 * Página pública de un link de cobro (/pagar/<token>), sin sesión. Muestra lo mínimo para pagar:
 * quién cobra, qué, cuánto y cómo pagar. Poku Poku no recibe la plata: va directo al negocio.
 */
import "@/components/asistentes/asistentes.css";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Copy, ExternalLink, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { formatoMonto } from "@/lib/negocio/cartera";
import { infoMedio } from "@/lib/negocio/cobrar";
import { verLinkPublico } from "@/lib/negocio/linkPublico";
import type { VistaLinkCobro } from "@/lib/negocio/tipos";

const NOMBRE_BOTON: Record<string, string> = { mercadopago: "Pagar con Mercado Pago", wompi: "Pagar con Wompi", bold: "Pagar con Bold" };

export function PaginaPago() {
  const { token } = useParams<{ token: string }>();
  const [vista, setVista] = useState<VistaLinkCobro | null | undefined>(undefined);

  useEffect(() => {
    let vivo = true;
    verLinkPublico(token).then(
      (v) => vivo && setVista(v),
      () => vivo && setVista(null),
    );
    return () => {
      vivo = false;
    };
  }, [token]);

  return (
    <main data-espacio="negocio" className="min-h-dvh bg-canvas px-4 py-6 sm:py-10">
      <div className="mx-auto flex max-w-[520px] flex-col gap-4">
        <Logo />
        {vista === undefined ? (
          <div className="card h-[360px] animate-pulse" aria-busy="true" />
        ) : vista === null ? (
          <section className="card p-8 text-center">
            <p className="text-[18px] font-bold">Este link no existe</p>
            <p className="mt-2 text-[14px] text-muted">Revisa que lo hayas copiado completo o pídele uno nuevo a quien te lo envió.</p>
          </section>
        ) : (
          <Contenido v={vista} />
        )}
        <p className="flex items-center justify-center gap-1.5 text-center text-[12.5px] text-muted">
          <ShieldCheck size={14} aria-hidden /> Pagas directo al negocio. Poku Poku no recibe ni guarda tu dinero.
        </p>
      </div>
    </main>
  );
}

function Contenido({ v }: { v: VistaLinkCobro }) {
  const fecha = v.vence_en ? new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${v.vence_en}T12:00:00Z`)) : null;
  return (
    <>
      <section className="card overflow-hidden p-0" aria-labelledby="cobro">
        <div className="p-6 sm:p-8" style={{ background: "var(--char-cobalt)", color: "var(--char-ink)" }}>
          <p className="text-[14px] font-medium">{v.negocio_nombre} te cobra</p>
          <h1 id="cobro" className="figure mt-2 text-[40px] font-bold leading-none sm:text-[48px]">
            {formatoMonto(v.monto)}
          </h1>
          <p className="mt-3 text-[15px]">Por {v.concepto}</p>
          {fecha && v.estado === "activo" ? <p className="mt-1 text-[13px]">Págalo hasta el {fecha}.</p> : null}
        </div>
        {v.estado !== "activo" ? (
          <div className="p-6 text-center sm:p-8">
            <p className="text-[17px] font-bold">{v.estado === "pagado" ? "Este cobro ya está pagado. ¡Gracias!" : v.estado === "vencido" ? "Este link ya venció" : "Este link fue anulado"}</p>
            {v.estado !== "pagado" ? <p className="mt-2 text-[14px] text-muted">Pídele a {v.negocio_nombre} un link nuevo.</p> : null}
          </div>
        ) : (
          <div className="flex flex-col gap-3 p-5 sm:p-6">
            <h2 className="text-[15px] font-bold">¿Cómo quieres pagar?</h2>
            {v.medios.length ? (
              <ul className="flex flex-col gap-2">
                {v.medios.map((m, i) => (
                  <Medio key={i} m={m} />
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-muted">{v.negocio_nombre} todavía no ha puesto sus medios de pago. Escríbele para saber cómo pagarle.</p>
            )}
            <p className="text-[12.5px] text-muted">Cuando pagues, envíale el comprobante a {v.negocio_nombre}.</p>
          </div>
        )}
      </section>
    </>
  );
}

function Medio({ m }: { m: VistaLinkCobro["medios"][number] }) {
  const info = infoMedio(m.tipo);
  const [copiado, setCopiado] = useState(false);
  if (info.esLink) {
    return (
      <li>
        <a
          href={m.valor}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="focus-ring flex h-14 items-center justify-between gap-3 rounded-[18px] px-5 text-[15px] font-bold"
          style={{ background: "var(--char-cobalt)", color: "var(--char-ink)" }}
        >
          <span>
            {NOMBRE_BOTON[m.tipo] ?? `Pagar con ${info.nombre}`}
            {m.etiqueta ? <span className="block text-[12px] font-normal">{m.etiqueta}</span> : null}
          </span>
          <ExternalLink size={18} aria-hidden />
        </a>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 rounded-[18px] bg-bg-2 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] text-muted">
          {info.nombre}
          {m.etiqueta ? ` · ${m.etiqueta}` : ""}
        </p>
        <p className="num mt-0.5 break-all text-[17px] font-bold">{m.valor}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(m.valor);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1800);
          } catch {
            /* sin portapapeles */
          }
        }}
        className="focus-ring inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-card px-4 text-[13px] font-medium hover:bg-elev"
        aria-label={`Copiar ${info.nombre}`}
      >
        {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? "Copiado" : "Copiar"}
      </button>
    </li>
  );
}
