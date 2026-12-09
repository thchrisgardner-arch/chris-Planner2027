"use client";

/**
 * Selector de categoría con la opción «+ Agregar categoría…» al final: abre un campo para escribir una
 * nueva, la guarda en las categorías propias (las mismas de Configuración) y la deja elegida.
 */
import { useState } from "react";
import { Input, Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { useData } from "@/lib/store/DataProvider";
import { useFeedback } from "@/components/providers/FeedbackProvider";

const NUEVA = "__nueva_categoria__";

export function SelectCategoria({
  id,
  value,
  onChange,
  categorias,
  kind,
  conVacio = false,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  categorias: string[];
  kind: "gasto" | "ingreso";
  /** Muestra «Selecciona…» como primera opción */
  conVacio?: boolean;
}) {
  const { insert } = useData();
  const { toast } = useFeedback();
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);

  const guardar = async () => {
    const n = nombre.trim();
    if (!n) return setError("Escribe un nombre.");
    const existente = categorias.find((c) => c.toLowerCase() === n.toLowerCase());
    if (existente) {
      onChange(existente);
    } else {
      await insert("transaction_categories", { name: n, kind });
      onChange(n);
      toast(`Categoría «${n}» creada.`);
    }
    setNombre("");
    setError(null);
    setCreando(false);
  };

  if (creando) {
    return (
      <div className="flex flex-col gap-1.5">
        {/* El campo va arriba a todo el ancho (la columna puede ser angosta) y los botones debajo */}
        <div className="flex flex-col gap-2">
          <Input
            id={id}
            autoFocus
            value={nombre}
            placeholder="Nombre de la categoría"
            aria-invalid={!!error}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              // Enter guarda la categoría sin enviar el formulario del movimiento
              if (e.key === "Enter") {
                e.preventDefault();
                void guardar();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setCreando(false);
              }
            }}
            className="w-full"
          />
          <div className="flex gap-2">
            <Button type="button" variant="primary" size="sm" onClick={() => void guardar()}>
              Agregar
            </Button>
            <Button type="button" size="sm" onClick={() => setCreando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <Select
      id={id}
      value={value}
      onChange={(e) => {
        if (e.target.value === NUEVA) {
          setCreando(true);
          return;
        }
        onChange(e.target.value);
      }}
    >
      {conVacio ? <option value="">Selecciona…</option> : null}
      {categorias.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
      <option value={NUEVA}>+ Agregar categoría…</option>
    </Select>
  );
}
