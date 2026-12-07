import { esCapacitor } from "./plataforma";

/**
 * Entrega un archivo a la persona. En la web y en Windows, la descarga de siempre. En las apps de iPhone/Mac y
 * Android, el WebView no descarga: se guarda en la caché de la app y se abre la hoja de compartir del sistema
 * (Guardar en Archivos o en Drive, AirDrop, WhatsApp…). Devuelve false si la persona cerró la hoja sin elegir nada.
 */
export async function entregarArchivo(blob: Blob, nombre: string): Promise<boolean> {
  if (!esCapacitor()) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
  const { uri } = await Filesystem.writeFile({ path: `compartir/${nombre}`, data: await aBase64(blob), directory: Directory.Cache, recursive: true });
  try {
    await Share.share({ title: nombre, files: [uri] });
    return true;
  } catch (e) {
    // Cerrar la hoja sin compartir no es un error
    if (/cancel/i.test(e instanceof Error ? e.message : String(e))) return false;
    throw e;
  }
}

/** Contenido del blob en base64 (sin el prefijo data:) */
function aBase64(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result).replace(/^data:[^,]*,/, ""));
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(blob);
  });
}
