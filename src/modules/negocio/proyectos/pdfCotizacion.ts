/**
 * PDF de la cotización (N4) con el nombre del negocio, en el navegador (jsPDF ya está instalado).
 * Negro, grises y una línea verde de marca; cifras en negrita. Se carga solo cuando se descarga.
 */
import { formatoMonto } from "@/lib/negocio/cartera";
import { entregarArchivo } from "@/lib/nativo/archivos";
import { numeroCotizacion } from "@/lib/negocio/proyectos";
import type { Cliente, Cotizacion, CotizacionItem, Negocio } from "@/lib/negocio/tipos";

const VERDE: [number, number, number] = [92, 230, 92];
const NEGRO: [number, number, number] = [10, 10, 10];
const GRIS: [number, number, number] = [95, 99, 104];

const fechaLarga = (iso: string) => new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00-05:00` : iso));

const cantidad = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });

export async function descargarCotizacionPdf(c: Cotizacion, items: CotizacionItem[], negocio: Pick<Negocio, "nombre" | "llave_breb">, cliente: Cliente | null) {
  const { doc, archivo } = await armarCotizacionPdf(c, items, negocio, cliente);
  await entregarArchivo(doc.output("blob"), archivo);
}

/** Arma el PDF (sin descargarlo): sirve para descargar y para las pruebas */
export async function armarCotizacionPdf(c: Cotizacion, items: CotizacionItem[], negocio: Pick<Negocio, "nombre" | "llave_breb">, cliente: Cliente | null) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const p = new jsPDF({ unit: "pt", format: "letter" });
  const ancho = p.internal.pageSize.getWidth();
  const alto = p.internal.pageSize.getHeight();
  const m = 48;
  const num = numeroCotizacion(c.numero);

  // Encabezado: negocio y número
  p.setFillColor(...VERDE).rect(0, 0, ancho, 8, "F");
  p.setTextColor(...NEGRO).setFont("helvetica", "bold").setFontSize(22).text(negocio.nombre, m, m + 22, { maxWidth: ancho - m * 2 - 160 });
  p.setFont("helvetica", "bold").setFontSize(12).text("Cotización", ancho - m, m + 8, { align: "right" });
  p.setFont("helvetica", "bold").setFontSize(18).text(num, ancho - m, m + 28, { align: "right" });
  p.setFont("helvetica", "normal").setFontSize(10).setTextColor(...GRIS);
  p.text(`Fecha: ${fechaLarga(c.created_at)}`, ancho - m, m + 46, { align: "right" });
  if (c.validez_hasta) p.text(`Válida hasta: ${fechaLarga(c.validez_hasta)}`, ancho - m, m + 60, { align: "right" });

  // Para quién
  let y = m + 96;
  p.setFont("helvetica", "bold").setFontSize(10).setTextColor(...GRIS).text("PARA", m, y);
  p.setFont("helvetica", "bold").setFontSize(13).setTextColor(...NEGRO).text(cliente?.nombre ?? "Cliente", m, y + 17);
  p.setFont("helvetica", "normal").setFontSize(10).setTextColor(...GRIS);
  const datos = [cliente?.documento ? `${cliente.tipo_documento === "nit" ? "NIT" : "Documento"} ${cliente.documento}` : null, cliente?.correo, cliente?.whatsapp].filter(Boolean) as string[];
  datos.forEach((d, i) => p.text(d, m, y + 33 + i * 13));
  y += 40 + datos.length * 13;

  // Ítems
  autoTable(p, {
    startY: y,
    margin: { left: m, right: m },
    head: [["Descripción", "Cantidad", "Valor unitario", "Total"]],
    body: items.map((i) => [i.descripcion, cantidad(i.cantidad), formatoMonto(i.valor_unitario, c.moneda), formatoMonto(Math.round(i.cantidad * i.valor_unitario), c.moneda)]),
    styles: { font: "helvetica", fontSize: 10, textColor: NEGRO, cellPadding: { top: 7, bottom: 7, left: 6, right: 6 }, lineColor: [227, 228, 230], lineWidth: { bottom: 0.6 } },
    headStyles: { fillColor: [241, 242, 243], textColor: NEGRO, fontStyle: "bold" },
    columnStyles: { 1: { halign: "right", cellWidth: 64 }, 2: { halign: "right", cellWidth: 104 }, 3: { halign: "right", cellWidth: 104, fontStyle: "bold" } },
    theme: "plain",
    // Los encabezados de las cifras van a la derecha, como sus valores
    didParseCell: (d) => {
      if (d.section === "head" && d.column.index > 0) d.cell.styles.halign = "right";
    },
  });
  y = (p as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // Totales
  const fila = (etiqueta: string, valor: string, fuerte = false) => {
    p.setFont("helvetica", fuerte ? "bold" : "normal").setFontSize(fuerte ? 14 : 10.5).setTextColor(...(fuerte ? NEGRO : GRIS));
    p.text(etiqueta, ancho - m - 200, y);
    p.setTextColor(...NEGRO).setFont("helvetica", "bold").text(valor, ancho - m, y, { align: "right" });
    y += fuerte ? 24 : 17;
  };
  fila("Subtotal", formatoMonto(c.subtotal, c.moneda));
  if (c.incluye_iva) fila(`IVA ${c.iva_pct.toLocaleString("es-CO")} %`, formatoMonto(c.iva, c.moneda));
  p.setDrawColor(...VERDE).setLineWidth(2).line(ancho - m - 200, y - 10, ancho - m, y - 10);
  y += 6;
  fila("Total", formatoMonto(c.total, c.moneda), true);

  // Condiciones y cómo pagar
  y += 10;
  if (c.condiciones?.trim()) {
    p.setFont("helvetica", "bold").setFontSize(10).setTextColor(...GRIS).text("CONDICIONES", m, y);
    p.setFont("helvetica", "normal").setFontSize(10).setTextColor(...NEGRO);
    const lineas = p.splitTextToSize(c.condiciones.trim(), ancho - m * 2);
    p.text(lineas, m, y + 16);
    y += 24 + lineas.length * 13;
  }
  if (negocio.llave_breb) {
    p.setFont("helvetica", "bold").setFontSize(10).setTextColor(...GRIS).text("CÓMO PAGAR", m, y);
    p.setFont("helvetica", "normal").setFontSize(10).setTextColor(...NEGRO).text(`Llave Bre-B: ${negocio.llave_breb}`, m, y + 16);
  }

  // Pie
  p.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...GRIS).text(`${negocio.nombre} · ${num} · Hecho con Poku Poku Business`, m, alto - 28);

  const archivo = `${num} ${negocio.nombre}${cliente ? ` - ${cliente.nombre}` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, "");
  return { doc: p, archivo };
}
