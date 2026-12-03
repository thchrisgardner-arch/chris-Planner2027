/**
 * Arranca el espejo de datos en la app nativa (ver espejoDatos.ts). Se llama una vez desde ArranqueNativo.
 *  1. Lee el archivo del espejo. Si localStorage se vació (falta la marca) y el archivo tiene datos: restaura y recarga.
 *  2. Si no, pone la marca y desde ahí copia localStorage al archivo tras cada cambio (agrupado en 0,5 s) y al
 *     pasar la app a segundo plano.
 * Antes del paso 1 nunca se escribe, y nunca se escribe una copia sin la marca: un almacenamiento vacío no
 * puede pisar un archivo bueno.
 */
import { ARCHIVOS_ESPEJO, debeRestaurar, fotografiar, leerFoto, MARCA_ESPEJO, masReciente, restaurarEn } from "./espejoDatos";

let iniciado = false;
let listo = false;
let temporizador: ReturnType<typeof setTimeout> | null = null;
let cola: Promise<unknown> = Promise.resolve();
let turno = 0;

export async function iniciarEspejo() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  const ls = window.localStorage;

  // Cualquier escritura en localStorage (de cualquier parte de la app) programa una copia
  const proto = Storage.prototype;
  const setItem = proto.setItem;
  const removeItem = proto.removeItem;
  const clear = proto.clear;
  proto.setItem = function (k: string, v: string) {
    setItem.call(this, k, v);
    if (this === ls) programar();
  };
  proto.removeItem = function (k: string) {
    removeItem.call(this, k);
    if (this === ls) programar();
  };
  proto.clear = function () {
    clear.call(this);
    if (this === ls) programar();
  };

  const leer = async (path: string) => {
    try {
      const r = await Filesystem.readFile({ path, directory: Directory.Library, encoding: Encoding.UTF8 });
      return leerFoto(typeof r.data === "string" ? r.data : null);
    } catch {
      return null;
    }
  };
  const [a, b] = await Promise.all(ARCHIVOS_ESPEJO.map(leer));
  const foto = masReciente(a, b);
  turno = foto === b && b ? 0 : 1;

  if (foto && debeRestaurar(ls, foto)) {
    restaurarEn(ls, foto);
    window.location.reload();
    return;
  }
  if (ls.getItem(MARCA_ESPEJO) === null) setItem.call(ls, MARCA_ESPEJO, new Date().toISOString());

  const escribir = async (texto: string) => {
    const path = ARCHIVOS_ESPEJO[turno];
    turno = 1 - turno;
    await Filesystem.writeFile({ path, data: texto, directory: Directory.Library, encoding: Encoding.UTF8, recursive: true });
  };
  guardarAhora = () => {
    if (temporizador) clearTimeout(temporizador);
    temporizador = null;
    // Sin la marca, el almacenamiento se vació por fuera: nunca se pisa el archivo bueno (al abrir se restaura)
    if (ls.getItem(MARCA_ESPEJO) === null) return;
    const texto = JSON.stringify(fotografiar(ls, new Date().toISOString()));
    cola = cola.then(() => escribir(texto)).catch(() => {});
  };
  listo = true;
  guardarAhora();

  // Al pasar a segundo plano se guarda ya (iOS puede cerrar la app sin avisar)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") guardarAhora();
  });
  const { App } = await import("@capacitor/app");
  void App.addListener("appStateChange", ({ isActive }) => {
    if (!isActive) guardarAhora();
  });
}

let guardarAhora = () => {};

function programar() {
  if (!listo) return;
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => guardarAhora(), 500);
}
