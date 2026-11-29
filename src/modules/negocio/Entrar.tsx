"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { getSupabase } from "@/lib/supabase";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Solo rutas internas del negocio (nunca una URL externa que venga en el enlace) */
function destinoSeguro(siguiente: string | null): string {
  return siguiente && /^\/negocio(\/|$|\?)/.test(siguiente) ? siguiente : "/negocio";
}

/**
 * Entrar al espacio Negocio: enlace mágico por correo o Google (Supabase Auth). Personal sigue sin
 * cuenta: esta sesión es solo para el negocio y no enciende la sincronización de Personal.
 */
export function Entrar() {
  const { estado, recargar } = useNegocio();
  const router = useRouter();
  const params = useSearchParams();
  const destino = destinoSeguro(params.get("siguiente"));
  const [correo, setCorreo] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [cargando, setCargando] = useState<"correo" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ya con sesión (o al volver del enlace mágico / Google): seguir
  useEffect(() => {
    if (estado === "listo" || estado === "sin_negocio") router.replace(estado === "sin_negocio" && destino === "/negocio" ? "/negocio/crear" : destino);
  }, [estado, destino, router]);

  const volverA = () => `${window.location.origin}/negocio/entrar?siguiente=${encodeURIComponent(destino)}`;

  const enviarEnlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(correo.trim())) {
      setError("Escribe un correo válido.");
      return;
    }
    setCargando("correo");
    setError(null);
    try {
      const { error: err } = await (await getSupabase()).auth.signInWithOtp({ email: correo.trim(), options: { emailRedirectTo: volverA() } });
      if (err) throw err;
      setEnviado(true);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(null);
    }
  };

  const conGoogle = async () => {
    setCargando("google");
    setError(null);
    try {
      const { error: err } = await (await getSupabase()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: volverA() } });
      if (err) throw err;
    } catch (err) {
      setError(mensajeDeError(err));
      setCargando(null);
    }
  };

  if (estado === "cargando") return <div className="card h-[280px] animate-pulse" aria-busy="true" />;

  return (
    <div className="card p-6 sm:p-8">
      <h1 className="text-[26px] font-bold leading-tight">Entra a tu negocio</h1>
      <p className="mt-2 text-[14px] text-muted">Tu equipo comparte este espacio, por eso necesita una cuenta. Lo personal sigue en tu dispositivo, sin cuenta.</p>

      {enviado ? (
        <div className="mt-6 rounded-[20px] p-4" style={{ background: "var(--char-cobalt-soft)", color: "var(--char-cobalt-ink)" }} role="status">
          <p className="font-medium">Revisa tu correo</p>
          <p className="mt-1 text-[14px]">Te mandamos un enlace a {correo.trim()}. Ábrelo en este dispositivo y entras directo.</p>
          <button type="button" onClick={() => recargar()} className="focus-ring mt-3 cursor-pointer text-[13.5px] font-medium underline underline-offset-4">
            Ya lo abrí
          </button>
        </div>
      ) : (
        <form onSubmit={enviarEnlace} className="mt-6 flex flex-col gap-4">
          <Field label="Correo" error={error}>
            {(id) => <Input id={id} type="email" autoComplete="email" inputMode="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tu@correo.com" />}
          </Field>
          <button type="submit" disabled={!!cargando} className={claseBotonCobalto} style={estiloBotonCobalto}>
            <Mail size={18} /> {cargando === "correo" ? "Enviando…" : "Enviarme un enlace"}
          </button>
        </form>
      )}

      <div className="my-5 flex items-center gap-3 text-[12.5px] text-dim">
        <span className="h-px flex-1 bg-line" /> o <span className="h-px flex-1 bg-line" />
      </div>
      <Button className="w-full" onClick={conGoogle} loading={cargando === "google"}>
        <GoogleG /> Continuar con Google
      </Button>
    </div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
