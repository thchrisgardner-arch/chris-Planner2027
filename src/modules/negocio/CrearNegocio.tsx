"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, Input, ChoiceGroup } from "@/components/ui/Field";
import { guardarEspacio, elegirEspacio } from "@/lib/espacio";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { TIPO_NEGOCIO, type TipoNegocio, type TipoVenta } from "@/lib/negocio/tipos";
import { TRATAMIENTO_ACEPTO, TRATAMIENTO_ES_BORRADOR, TRATAMIENTO_PARRAFOS, TRATAMIENTO_TITULO, TRATAMIENTO_VERSION } from "@/lib/negocio/tratamiento";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";
import { QueVendes } from "./QueVendes";

/** Crear negocio: nombre, ¿qué vendes?, tipo, moneda base COP y aceptación del tratamiento de datos. */
export function CrearNegocio() {
  const { estado, adaptador, recargar, elegirNegocio, modo } = useNegocio();
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [tipoVenta, setTipoVenta] = useState<TipoVenta>("productos");
  const [tipo, setTipo] = useState<TipoNegocio>("tienda");
  const [acepto, setAcepto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (estado === "sin_sesion") router.replace("/negocio/entrar?siguiente=%2Fnegocio%2Fcrear");
  }, [estado, router]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("Ponle un nombre a tu negocio.");
      return;
    }
    if (!acepto) {
      setError("Para seguir, acepta cómo se tratan los datos de tus clientes.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const id = await adaptador.crearNegocio(nombre.trim(), tipo, TRATAMIENTO_VERSION, tipoVenta);
      if (modo === "nube") guardarEspacio({ tieneNegocio: true });
      elegirEspacio("negocio", false);
      elegirNegocio(id);
      await recargar();
      router.replace("/negocio");
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };

  if (estado === "cargando") return <div className="card h-[420px] animate-pulse" aria-busy="true" />;

  return (
    <form onSubmit={crear} className="card flex flex-col gap-5 p-6 sm:p-8">
      <div>
        <h1 className="text-[26px] font-bold leading-tight">Crea tu negocio</h1>
        <p className="mt-2 text-[14px] text-muted">Es un espacio aparte de lo personal. Después invitas a tu equipo.</p>
      </div>
      <Field label="Nombre del negocio">
        {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Ej.: Tienda Doña Rosa" autoFocus />}
      </Field>
      <QueVendes
        valor={tipoVenta}
        onCambio={(t) => {
          setTipoVenta(t);
          // Sugiere un tipo que encaje (la persona lo puede cambiar abajo)
          if (t === "productos" && !["tienda", "comidas", "catalogo", "artesanias", "otro"].includes(tipo)) setTipo("tienda");
          if (t === "servicios" && ["tienda", "comidas", "catalogo"].includes(tipo)) setTipo("estudio");
        }}
      />
      <p className="-mt-2 text-[12.5px] text-muted">Según lo que vendas te mostramos unas herramientas u otras. Lo puedes cambiar después en «Mi negocio».</p>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-muted">Tipo de negocio</span>
        <ChoiceGroup value={tipo} onChange={setTipo} options={TIPO_NEGOCIO.map((t) => ({ value: t.id, label: t.nombre }))} />
      </div>
      <p className="text-[13px] text-muted">
        Moneda base: <span className="font-medium text-fg">pesos colombianos (COP)</span>
      </p>

      <section className="rounded-[20px] bg-bg-2 p-4" aria-labelledby="tratamiento">
        <h2 id="tratamiento" className="text-[15px] font-bold">
          {TRATAMIENTO_TITULO}
          {TRATAMIENTO_ES_BORRADOR ? <span className="ml-2 rounded-full bg-elev px-2 py-0.5 text-[11px] font-medium text-muted">Borrador en revisión</span> : null}
        </h2>
        <div className="mt-2 flex flex-col gap-2 text-[13.5px] leading-relaxed text-muted">
          {TRATAMIENTO_PARRAFOS.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <label className="mt-3 flex cursor-pointer items-start gap-3 text-[14px]">
          <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-[#0a0a0a]" />
          <span>{TRATAMIENTO_ACEPTO}</span>
        </label>
      </section>

      {error ? (
        <p className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={guardando} className={claseBotonCobalto} style={estiloBotonCobalto}>
        {guardando ? "Creando…" : "Crear mi negocio"}
      </button>
    </form>
  );
}
