"use client";

/**
 * C5 · Vender con productos: buscar, tocar para agregar y ajustar cantidades. El total sale del precio
 * de cada producto; el servidor lo vuelve a calcular con el precio guardado y descuenta el inventario.
 */
import { useMemo, useState } from "react";
import { Minus, Plus, Search, X } from "lucide-react";
import { Input } from "@/components/ui/Field";
import { formatoMonto } from "@/lib/negocio/cartera";
import { UNIDADES, formatoCantidad, leerCantidad, totalItems } from "@/lib/negocio/inventario";
import type { ProductoParaVender } from "@/lib/negocio/tipos";
import { cn } from "@/utils/cn";

export interface LineaCarrito {
  producto_id: string;
  /** Texto que escribe la persona («1,5»); se lee al vender */
  cantidad: string;
}

export function cantidadesValidas(lineas: LineaCarrito[]): { producto_id: string; cantidad: number }[] | null {
  const r = lineas.map((l) => ({ producto_id: l.producto_id, cantidad: leerCantidad(l.cantidad) ?? 0 }));
  return r.length && r.every((x) => x.cantidad > 0) ? r : null;
}

export function totalCarrito(lineas: LineaCarrito[], productos: ProductoParaVender[]): number {
  return totalItems(
    lineas.map((l) => ({ producto_id: l.producto_id, cantidad: Math.max(0, leerCantidad(l.cantidad) ?? 0) })),
    productos,
  );
}

export function Carrito({ productos, lineas, onCambio }: { productos: ProductoParaVender[]; lineas: LineaCarrito[]; onCambio: (l: LineaCarrito[]) => void }) {
  const [busqueda, setBusqueda] = useState("");
  const encontrados = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    const base = q ? productos.filter((p) => p.nombre.toLocaleLowerCase("es").includes(q)) : productos;
    return base.slice(0, 8);
  }, [busqueda, productos]);

  const agregar = (id: string) => {
    const ya = lineas.find((l) => l.producto_id === id);
    if (ya) onCambio(lineas.map((l) => (l.producto_id === id ? { ...l, cantidad: String((leerCantidad(l.cantidad) ?? 0) + 1).replace(".", ",") } : l)));
    else onCambio([...lineas, { producto_id: id, cantidad: "1" }]);
    setBusqueda("");
  };
  const cambiar = (id: string, cantidad: string) => onCambio(lineas.map((l) => (l.producto_id === id ? { ...l, cantidad } : l)));
  const sumar = (id: string, delta: number) => {
    const l = lineas.find((x) => x.producto_id === id);
    const nueva = Math.max(0, (leerCantidad(l?.cantidad ?? "0") ?? 0) + delta);
    if (nueva <= 0) onCambio(lineas.filter((x) => x.producto_id !== id));
    else cambiar(id, String(nueva).replace(".", ","));
  };

  if (!productos.length) {
    return <p className="rounded-[16px] bg-bg-2 p-4 text-[13.5px] text-muted">Todavía no hay productos. El dueño o un administrador los crea en Inventario.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Buscar producto</span>
        <Search size={17} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto" className="pl-11" autoComplete="off" />
      </label>
      <ul className="flex flex-wrap gap-2" aria-label="Productos">
        {encontrados.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => agregar(p.id)} className="focus-ring flex cursor-pointer flex-col items-start rounded-[14px] bg-elev px-3 py-2 text-left hover:bg-line-strong">
              <span className="text-[13.5px] font-medium">{p.nombre}</span>
              <span className={cn("text-[12px]", p.existencias <= 0 ? "text-danger" : "text-muted")}>
                {formatoMonto(p.precio)} · {p.existencias <= 0 ? "agotado" : `quedan ${formatoCantidad(p.existencias, p.unidad)}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {lineas.length ? (
        <ul className="flex flex-col gap-2 rounded-[16px] bg-bg-2 p-3" aria-label="En esta venta">
          {lineas.map((l) => {
            const p = productos.find((x) => x.id === l.producto_id);
            if (!p) return null;
            const cant = leerCantidad(l.cantidad);
            const decimales = UNIDADES.find((u) => u.id === p.unidad)?.decimales;
            return (
              <li key={l.producto_id} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 basis-[140px]">
                  <span className="block text-[14px] font-medium">{p.nombre}</span>
                  <span className="block text-[12px] text-muted">
                    {formatoMonto(p.precio)} c/u{cant !== null && cant > p.existencias ? ` · solo hay ${formatoCantidad(Math.max(0, p.existencias), p.unidad)}` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => sumar(p.id, -1)} className="focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-card" aria-label={`Quitar uno de ${p.nombre}`}>
                    <Minus size={15} />
                  </button>
                  <Input
                    value={l.cantidad}
                    onChange={(e) => cambiar(p.id, e.target.value)}
                    inputMode={decimales ? "decimal" : "numeric"}
                    aria-label={`Cantidad de ${p.nombre}`}
                    className={cn("h-9 w-16 px-2 text-center text-[15px] font-bold", (cant === null || cant <= 0) && "ring-2 ring-[var(--color-danger)]")}
                  />
                  <button type="button" onClick={() => sumar(p.id, 1)} className="focus-ring grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-card" aria-label={`Agregar uno de ${p.nombre}`}>
                    <Plus size={15} />
                  </button>
                </span>
                <span className="num w-[92px] text-right text-[14.5px] font-bold">{formatoMonto(Math.round(p.precio * Math.max(0, cant ?? 0)))}</span>
                <button type="button" onClick={() => onCambio(lineas.filter((x) => x.producto_id !== p.id))} className="focus-ring grid h-8 w-8 cursor-pointer place-items-center rounded-full text-muted hover:bg-card" aria-label={`Sacar ${p.nombre} de la venta`}>
                  <X size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">Toca un producto para agregarlo.</p>
      )}
    </div>
  );
}
