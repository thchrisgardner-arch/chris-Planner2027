/**
 * Imagen de la tarjeta del año para compartir en historias (1080 × 1920). Se dibuja en un canvas con los
 * mismos datos de la pantalla; con «Mostrar montos» apagado no aparece ningún valor en pesos.
 * Comparte con el menú del sistema si el navegador permite compartir archivos; si no, la descarga.
 */
import type { ResumenAnio } from "@/lib/resumen/anio";
import { NOMBRE_PERSONAJE, rutasEstado } from "@/lib/asistentes/catalogo";
import { formatKpiCOP } from "@/utils/money";

/** Colores de los tokens de la marca (--char-*), leídos en vivo: ningún color nuevo */
function tokens() {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string, respaldo: string) => s.getPropertyValue(n).trim() || respaldo;
  return {
    TINTA: v("--char-ink", "#0a0a0a"),
    TARJETA: v("--char-ink-shade", "#000000"),
    CREMA: v("--char-cream", "#fbf8ec"),
    LIMA: v("--char-lime", "#5ce65c"),
    LIMA_SUAVE: v("--char-lime-soft", "#cff5cf"),
    AMARILLO: v("--char-yellow", "#ffd84d"),
    GRIS: v("--char-gray", "#a8a8a8"),
    CARBON: v("--char-charcoal", "#2a2a2a"),
  };
}

function cargar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = mal;
    img.src = src;
  });
}

function recortar(g: CanvasRenderingContext2D, texto: string, ancho: number) {
  if (g.measureText(texto).width <= ancho) return texto;
  let t = texto;
  while (t.length > 1 && g.measureText(`${t}…`).width > ancho) t = t.slice(0, -1);
  return `${t}…`;
}

export async function dibujarTarjeta(r: ResumenAnio, montos: boolean): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const { TINTA, TARJETA, CREMA, LIMA, LIMA_SUAVE, AMARILLO, GRIS, CARBON } = tokens();
  const SUAVE = GRIS;
  const fuente = getComputedStyle(document.body).fontFamily || "Inter, sans-serif";
  const f = (peso: number, px: number) => `${peso} ${px}px ${fuente}`;

  g.fillStyle = TINTA;
  g.fillRect(0, 0, W, H);

  // Tarjeta
  const x = 90;
  const y = 200;
  const w = W - 180;
  const h = 1420;
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 56);
  g.clip();
  g.fillStyle = TARJETA;
  g.fillRect(x, y, w, h);

  // Cabecera con manchas (instantánea del degradado vivo)
  const alto = 560;
  g.fillStyle = CARBON;
  g.fillRect(x, y, w, alto);
  const mancha = (cx: number, cy: number, rad: number, color: string) => {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, color);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x, y, w, alto);
  };
  mancha(x + 160, y + 120, 420, LIMA);
  mancha(x + w - 120, y + alto - 80, 380, CREMA);
  mancha(x + w * 0.6, y + 60, 300, LIMA_SUAVE);
  mancha(x + 80, y + alto, 260, AMARILLO);

  // Círculo con el personaje
  const id = r.personaje?.id ?? "brote";
  const cx = x + w / 2;
  const cy = y + alto / 2;
  g.beginPath();
  g.arc(cx, cy, 200, 0, Math.PI * 2);
  g.fillStyle = TINTA;
  g.fill();
  g.beginPath();
  g.arc(cx, cy, 186, 0, Math.PI * 2);
  g.fillStyle = LIMA_SUAVE;
  g.fill();
  try {
    const img = await cargar(rutasEstado(id, "pose:feliz").estatico.png);
    g.save();
    g.beginPath();
    g.arc(cx, cy, 186, 0, Math.PI * 2);
    g.clip();
    g.drawImage(img, cx - 170, cy - 170, 340, 340);
    g.restore();
  } catch {
    /* sin imagen: queda el círculo */
  }

  // Listas
  const col1 = x + 70;
  const col2 = x + w / 2 + 20;
  const anchoCol = w / 2 - 90;
  let yy = y + alto + 110;
  const lista = (titulo: string, items: string[], cx0: number) => {
    g.fillStyle = SUAVE;
    g.font = f(600, 40);
    g.fillText(titulo, cx0, yy);
    g.fillStyle = LIMA;
    g.font = f(800, 44);
    (items.length ? items.slice(0, 5) : ["—"]).forEach((t, k) => g.fillText(recortar(g, `${k + 1} ${t}`, anchoCol), cx0, yy + 70 + k * 62));
  };
  lista("Mis top hábitos", r.habitos.top.map((t) => t.nombre), col1);
  lista("Mis logros", r.logros, col2);

  yy += 70 + 5 * 62 + 60;
  const fz = r.finanzas;
  const ahorro = fz ? (montos ? formatKpiCOP(fz.ahorro) : fz.variacion !== null ? `${fz.variacion >= 0 ? "+" : "−"}${Math.abs(Math.round(fz.variacion))} %` : null) : null;
  const grande = (titulo: string, valor: string, cx0: number) => {
    g.fillStyle = SUAVE;
    g.font = f(600, 40);
    g.fillText(titulo, cx0, yy);
    g.fillStyle = AMARILLO;
    g.font = f(900, 96);
    g.fillText(recortar(g, valor, anchoCol), cx0, yy + 100);
  };
  if (ahorro) grande(montos ? "Ahorré" : "Ahorro", ahorro, col1);
  if (r.personaje) grande("Mi personaje", NOMBRE_PERSONAJE[id], col2);

  // Pie
  g.strokeStyle = CARBON;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(col1, y + h - 130);
  g.lineTo(x + w - 70, y + h - 130);
  g.stroke();
  g.fillStyle = LIMA;
  g.font = f(800, 40);
  g.fillText("Poku Poku", col1, y + h - 60);
  g.textAlign = "right";
  g.fillText(`TU ${r.anio}, POKU A POKU`, x + w - 70, y + h - 60);
  g.restore();

  // Titular
  g.textAlign = "center";
  g.fillStyle = CREMA;
  g.font = f(900, 64);
  g.fillText("Mi año en Poku Poku", W / 2, 130);

  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/png"));
}

export async function compartirTarjeta(r: ResumenAnio, montos: boolean): Promise<"compartida" | "descargada"> {
  const blob = await dibujarTarjeta(r, montos);
  const archivo = new File([blob], `poku-poku-${r.anio}.png`, { type: "image/png" });
  const datos = { files: [archivo], title: `Mi ${r.anio} en Poku Poku` };
  if (typeof navigator !== "undefined" && navigator.share && navigator.canShare?.(datos)) {
    try {
      await navigator.share(datos);
      return "compartida";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "compartida";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = archivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "descargada";
}
