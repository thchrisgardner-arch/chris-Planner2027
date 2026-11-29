"use client";

/** Perfil de una persona del equipo: foto, cargo, fecha de ingreso y fecha de nacimiento. */
import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useNegocio } from "@/lib/negocio/NegocioDataProvider";
import { mensajeDeError } from "@/lib/negocio/adaptador";
import { leerMonto } from "@/lib/negocio/cartera";
import { puede } from "@/lib/negocio/permisos";
import { edad, tiempoEnEquipo } from "@/lib/negocio/perfil";
import type { CambiosPerfil, Miembro } from "@/lib/negocio/tipos";
import { todayISO } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { nombreVisible } from "./comun";
import { claseBotonCobalto, estiloBotonCobalto } from "./ui";

/** Foto redonda o la inicial si no hay foto */
export function Avatar({ miembro, size = 40 }: { miembro: Pick<Miembro, "nombre_visible" | "foto_url">; size?: number }) {
  const nombre = nombreVisible(miembro.nombre_visible);
  return miembro.foto_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={miembro.foto_url} alt={`Foto de ${nombre}`} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-elev font-medium" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {nombre.charAt(0).toUpperCase()}
    </span>
  );
}

/** «Diseñadora junior · 8 meses en el equipo · 25 años» */
export function DetallePerfil({ miembro }: { miembro: Miembro }) {
  const hoy = todayISO();
  const tiempo = tiempoEnEquipo(miembro.fecha_ingreso ?? miembro.unido_en.slice(0, 10), hoy);
  const anios = edad(miembro.fecha_nacimiento, hoy);
  const partes = [miembro.cargo, tiempo ? (tiempo === "Desde hoy" ? "Llegó hoy" : `${tiempo} en el equipo`) : null, anios !== null ? `${anios} años` : null].filter(Boolean);
  return partes.length ? <p className="text-[12.5px] text-muted">{partes.join(" · ")}</p> : null;
}

/** Reduce la foto a 320 px en JPEG (pesa poco y carga rápido en el celular) */
async function reducirFoto(archivo: File): Promise<Blob> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error("No se pudo leer la foto."));
      i.src = url;
    });
    const lado = Math.min(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    // Recorte cuadrado al centro
    canvas.getContext("2d")!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 320, 320);
    return await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo preparar la foto."))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ModalPerfil({ miembro, onClose }: { miembro: Miembro; onClose: () => void }) {
  const { datos, adaptador, recargar } = useNegocio();
  const { toast } = useFeedback();
  const archivo = useRef<HTMLInputElement>(null);
  const esYo = miembro.id === datos?.yo.id;
  const gestor = puede(datos?.yo.rol, "gestionar_equipo") && (miembro.rol !== "dueno" || esYo);
  const [cargo, setCargo] = useState(miembro.cargo ?? "");
  // N4: costo por hora para la rentabilidad de los proyectos (solo dueño y admin, con el módulo de proyectos)
  const conCosto = gestor && !!datos?.proyectos && datos.negocio.modulos_activos.servicios && miembro.rol !== "contador";
  const costoActual = datos?.proyectos?.costos.find((c) => c.miembro_id === miembro.id)?.costo_hora ?? null;
  const [costo, setCosto] = useState(costoActual !== null ? String(costoActual / 100) : "");
  const [ingreso, setIngreso] = useState(miembro.fecha_ingreso ?? "");
  const [nacimiento, setNacimiento] = useState(miembro.fecha_nacimiento ?? "");
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hoy = todayISO();

  const foto = async (f: File | undefined) => {
    if (!f || !datos) return;
    if (!f.type.startsWith("image/")) return setError("Elige una imagen (JPG o PNG).");
    setSubiendo(true);
    setError(null);
    try {
      await adaptador.subirFotoMiembro(datos.negocio.id, miembro.id, await reducirFoto(f));
      await recargar();
      toast("Foto lista.");
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setSubiendo(false);
    }
  };

  const guardar = async () => {
    if (!datos) return;
    if (nacimiento && nacimiento > hoy) return setError("La fecha de nacimiento no puede ser en el futuro.");
    if (ingreso && ingreso > hoy) return setError("La fecha de ingreso no puede ser en el futuro.");
    const cambios: CambiosPerfil = { fecha_nacimiento: nacimiento || null };
    if (gestor) Object.assign(cambios, { cargo: cargo.trim() || null, fecha_ingreso: ingreso || null });
    const nuevoCosto = costo.trim() ? leerMonto(costo) : null;
    if (conCosto && costo.trim() && nuevoCosto === null) return setError("Revisa el costo por hora.");
    try {
      await adaptador.actualizarPerfil(datos.negocio.id, miembro.id, cambios);
      if (conCosto && nuevoCosto !== costoActual) await adaptador.guardarCostoMiembro(datos.negocio.id, miembro.id, nuevoCosto);
      await recargar();
      toast("Perfil guardado.");
      onClose();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={esYo ? "Tu perfil" : `Perfil de ${nombreVisible(miembro.nombre_visible)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <button type="button" className={claseBotonCobalto} style={estiloBotonCobalto} onClick={guardar}>
            Guardar
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar miembro={miembro} size={72} />
          <div className="flex flex-wrap gap-2">
            <input ref={archivo} type="file" accept="image/*" className="sr-only" onChange={(e) => void foto(e.target.files?.[0])} />
            <Button variant="secondary" onClick={() => archivo.current?.click()} disabled={subiendo}>
              <Camera size={16} /> {subiendo ? "Subiendo…" : miembro.foto_url ? "Cambiar foto" : "Agregar foto"}
            </Button>
            {miembro.foto_url ? (
              <Button
                variant="ghost"
                onClick={async () => {
                  try {
                    await adaptador.quitarFotoMiembro(datos!.negocio.id, miembro.id);
                    await recargar();
                  } catch (e) {
                    setError(mensajeDeError(e));
                  }
                }}
              >
                <Trash2 size={16} /> Quitar
              </Button>
            ) : null}
          </div>
        </div>
        <div className={cn("grid grid-cols-1 gap-4", gestor && "sm:grid-cols-2")}>
          {gestor ? (
            <>
              <Field label="Cargo">{(id) => <Input id={id} value={cargo} onChange={(e) => setCargo(e.target.value)} maxLength={60} placeholder="Ej.: Vendedor de mostrador" />}</Field>
              <Field label="Entró al negocio el" hint="De aquí sale el tiempo en el equipo.">
                {(id) => <Input id={id} type="date" value={ingreso} max={hoy} onChange={(e) => setIngreso(e.target.value)} />}
              </Field>
            </>
          ) : miembro.cargo ? (
            <p className="text-[14px]">
              <span className="text-muted">Cargo:</span> {miembro.cargo}
            </p>
          ) : null}
          {conCosto ? (
            <Field label="Costo por hora (opcional)" hint="Sueldo y prestaciones entre las horas del mes. Sirve para saber cuánto te deja cada proyecto. Solo lo ven el dueño y los administradores.">
              {(id) => <Input id={id} value={costo} onChange={(e) => setCosto(e.target.value)} inputMode="numeric" placeholder="$ 32.000" />}
            </Field>
          ) : null}
          <Field label="Fecha de nacimiento" hint="Solo la ven el dueño, los administradores y la propia persona.">
            {(id) => <Input id={id} type="date" value={nacimiento} max={hoy} onChange={(e) => setNacimiento(e.target.value)} />}
          </Field>
        </div>
        {error ? (
          <p className="text-[13px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
