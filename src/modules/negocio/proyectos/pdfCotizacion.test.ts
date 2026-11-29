import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { armarCotizacionPdf } from "./pdfCotizacion";
import type { Cliente, Cotizacion, CotizacionItem } from "@/lib/negocio/tipos";

const cot: Cotizacion = {
  id: "c1",
  negocio_id: "n",
  cliente_id: "k",
  numero: 4,
  estado: "enviada",
  moneda: "COP",
  incluye_iva: true,
  iva_pct: 19,
  validez_hasta: "2026-12-05",
  condiciones: "50 % para empezar y 50 % al entregar. Incluye dos rondas de cambios.",
  subtotal: 240_000_000,
  iva: 45_600_000,
  total: 285_600_000,
  proyecto_id: null,
  created_at: "2026-11-15T15:00:00.000Z",
};
const items: CotizacionItem[] = [{ id: "i1", cotizacion_id: "c1", descripcion: "Video institucional de 60 segundos", cantidad: 1, valor_unitario: 240_000_000, orden: 0 }];
const cliente = { id: "k", nombre: "Ferretería Norte", whatsapp: "+573002223344", correo: null, tipo_documento: "nit", documento: "900123456-7" } as Cliente;

describe("PDF de la cotización", () => {
  it("se arma con número, cliente, ítems y total", async () => {
    const { doc, archivo } = await armarCotizacionPdf(cot, items, { nombre: "Estudio Ejemplo", llave_breb: "@estudioejemplo" }, cliente);
    expect(archivo).toBe("COT-0004 Estudio Ejemplo - Ferretería Norte.pdf");
    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(2000);
    // Para revisarlo a ojo: PDF_MUESTRA=ruta npx vitest run pdfCotizacion
    if (process.env.PDF_MUESTRA) writeFileSync(process.env.PDF_MUESTRA, Buffer.from(bytes));
  });
});
