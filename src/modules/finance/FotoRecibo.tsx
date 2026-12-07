"use client";

/**
 * Foto del recibo en el formulario del movimiento (al crearlo o al editarlo).
 * Se guarda como las imágenes de los proyectos (comprimida, en el dispositivo y con la copia en la nube si está
 * activa) y queda vinculada al movimiento. Si el movimiento tiene proyecto, también se ve en su galería; si no,
 * `proyectoId` queda vacío y solo se ve aquí.
 * Al crear, las fotos esperan en el formulario y se guardan cuando el movimiento ya tiene id.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useData } from "@/lib/store/DataProvider";
import { espacio, guardarArchivo, leerEspacio, nuevoId, useEspacio, type ImagenProyecto } from "@/lib/proyectos/espacio";
import { comprimir, pedirPersistencia } from "@/lib/proyectos/imagenes";
import { useArchivoUrl } from "@/modules/proyectos/Imagenes";

const MAX_RECIBOS = 4;

const esDe = (img: ImagenProyecto, txId: string) => !!img.vinculos?.some((v) => v.tabla === "transactions" && v.id === txId);

/** Guarda las fotos elegidas y las vincula al movimiento. Devuelve cuántas se guardaron. */
export async function guardarRecibos(archivos: File[], txId: string, proyectoId: string | null) {
  if (!archivos.length) return 0;
  void pedirPersistencia();
  let ok = 0;
  for (const f of archivos) {
    try {
      const { blob, ancho, alto, original } = await comprimir(f);
      const id = nuevoId("img");
      await guardarArchivo(id, blob);
      espacio.agregarImagen({
        id,
        proyectoId: proyectoId ?? "",
        nombre: "Recibo",
        descripcion: "Recibo",
        ancho,
        alto,
        creada: new Date().toISOString(),
        bytes: blob.size,
        original,
        vinculos: [{ tabla: "transactions", id: txId }],
      });
      ok++;
    } catch {
      /* una foto que no se pudo leer no frena las demás */
    }
  }
  return ok;
}

/** Quita el recibo del movimiento; si no está en ningún proyecto ni en otro registro, se borra */
async function quitarRecibo(img: ImagenProyecto, txId: string) {
  const otros = (img.vinculos ?? []).filter((v) => !(v.tabla === "transactions" && v.id === txId));
  if (!img.proyectoId && !otros.length) await espacio.borrarImagen(img.id);
  else espacio.desvincularImagen(img.id, { tabla: "transactions", id: txId });
}

/** Borra los recibos sin proyecto cuyo movimiento ya no existe (se borró el movimiento o su cuenta) */
export function LimpiarRecibos() {
  const { db, mode, status } = useData();
  const vivos = useMemo(() => new Set(db.transactions.map((t) => t.id)), [db.transactions]);
  useEffect(() => {
    if (status !== "ready" || mode === "demo") return;
    const huerfanas = leerEspacio().imagenes.filter(
      (i) => !i.proyectoId && i.vinculos?.length && i.vinculos.every((v) => v.tabla === "transactions" && !vivos.has(v.id)),
    );
    for (const i of huerfanas) void espacio.borrarImagen(i.id);
  }, [vivos, mode, status]);
  return null;
}

function Miniatura({ url, etiqueta, onQuitar }: { url: string | null; etiqueta: string; onQuitar: () => void }) {
  return (
    <li className="relative">
      <a href={url ?? undefined} target="_blank" rel="noreferrer" className="focus-ring block h-16 w-20 overflow-hidden rounded-[12px] bg-bg-2" aria-label={`Abrir ${etiqueta}`}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : null}
      </a>
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar ${etiqueta}`}
        className="focus-ring absolute -right-1.5 -top-1.5 grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-fg text-on-fg"
      >
        <X size={13} />
      </button>
    </li>
  );
}

function Guardada({ img, txId }: { img: ImagenProyecto; txId: string }) {
  const url = useArchivoUrl(img.id);
  return <Miniatura url={url} etiqueta="recibo" onQuitar={() => void quitarRecibo(img, txId)} />;
}

function Pendiente({ archivo, onQuitar }: { archivo: File; onQuitar: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(archivo);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [archivo]);
  return <Miniatura url={url} etiqueta="foto nueva del recibo" onQuitar={onQuitar} />;
}

export function CampoRecibo({ txId, proyectoId, pendientes, onPendientes }: { txId?: string; proyectoId?: string | null; pendientes: File[]; onPendientes: (f: File[]) => void }) {
  const e = useEspacio();
  const { mode } = useData();
  const { toast } = useFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  const guardadas = txId ? e.imagenes.filter((i) => esDe(i, txId)) : [];
  const total = guardadas.length + pendientes.length;
  const demo = mode === "demo";

  const elegir = async (lista: FileList | null) => {
    const fotos = [...(lista ?? [])].filter((f) => f.type.startsWith("image/")).slice(0, MAX_RECIBOS - total);
    if (input.current) input.current.value = "";
    if (!fotos.length) return;
    if (!txId) {
      onPendientes([...pendientes, ...fotos]);
      return;
    }
    // Editando: se guardan de una vez
    setCargando(true);
    const ok = await guardarRecibos(fotos, txId, proyectoId ?? null);
    setCargando(false);
    if (ok < fotos.length) toast("No se pudo agregar una de las fotos.", "error");
  };

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">Foto del recibo (opcional)</p>
      <ul className="flex flex-wrap items-center gap-2.5">
        {guardadas.map((img) => (
          <Guardada key={img.id} img={img} txId={txId!} />
        ))}
        {pendientes.map((f, i) => (
          <Pendiente key={`${f.name}-${f.lastModified}-${i}`} archivo={f} onQuitar={() => onPendientes(pendientes.filter((_, k) => k !== i))} />
        ))}
        {total < MAX_RECIBOS ? (
          <li>
            <button
              type="button"
              disabled={demo || cargando}
              onClick={() => input.current?.click()}
              className="focus-ring flex h-16 cursor-pointer items-center gap-2 rounded-[12px] bg-bg-2 px-4 text-[13.5px] font-medium text-fg transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera size={18} /> {total ? "Otra foto" : "Agregar foto"}
            </button>
          </li>
        ) : null}
      </ul>
      {demo ? <p className="mt-1.5 text-[12px] text-dim">En modo demo no se guardan fotos.</p> : null}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(ev) => void elegir(ev.target.files)} />
    </div>
  );
}
