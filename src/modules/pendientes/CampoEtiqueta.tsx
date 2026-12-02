"use client";

/**
 * Campo de etiqueta con desplegable propio (no el del navegador): muestra primero las etiquetas
 * que ya usas y después una lista de sugeridas. Filtra mientras escribes y permite crear una nueva.
 * La lista va dentro del flujo del modal (el cuerpo del modal recorta lo que flota).
 */
import { useId, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Tag, X } from "lucide-react";
import { cn } from "@/utils/cn";

const SUGERIDAS = [
  "Personal",
  "Casa",
  "Trabajo",
  "Compras",
  "Mercado",
  "Salud",
  "Finanzas",
  "Familia",
  "Estudio",
  "Moto",
  "Carro",
  "Mascotas",
  "Trámites",
  "Viajes",
  "Regalos",
  "Ejercicio",
];

const norm = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

export function CampoEtiqueta({
  valor,
  onCambio,
  usadas,
  etiqueta,
  autoFocus,
}: {
  valor: string;
  onCambio: (v: string) => void;
  usadas: string[];
  etiqueta: string;
  autoFocus?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [filtrar, setFiltrar] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const id = useId();

  const vistas = new Set(usadas.map(norm));
  const extra = SUGERIDAS.filter((s) => !vistas.has(norm(s)));
  const q = filtrar ? norm(valor) : "";
  const tuyas = usadas.filter((s) => norm(s).includes(q));
  const otras = extra.filter((s) => norm(s).includes(q));
  const opciones = [...tuyas, ...otras];
  const existe = !q || [...usadas, ...SUGERIDAS].some((s) => norm(s) === q);
  const crear = !existe ? valor.trim() : null;
  const total = opciones.length + (crear ? 1 : 0);

  const elegir = (v: string) => {
    onCambio(v);
    setAbierto(false);
    setFiltrar(false);
    setActiva(-1);
  };

  const fila = (s: string, i: number) => {
    const sel = norm(s) === norm(valor);
    return (
      <li key={s} role="option" aria-selected={sel} id={`${id}-o${i}`}>
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => elegir(s)}
          onMouseEnter={() => setActiva(i)}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[14.5px] text-fg transition-colors",
            activa === i ? "bg-elev" : "hover:bg-elev",
          )}
        >
          <Tag size={15} className="shrink-0 text-muted" />
          <span className="flex-1 truncate">{s}</span>
          {sel ? <Check size={16} strokeWidth={2.4} className="shrink-0" /> : null}
        </button>
      </li>
    );
  };

  return (
    <div>
      <label htmlFor={`${id}-c`} className="mb-2 block text-[13px] text-muted">
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={`${id}-c`}
          ref={campo}
          value={valor}
          maxLength={24}
          autoFocus={autoFocus}
          autoComplete="off"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={`${id}-l`}
          aria-activedescendant={abierto && activa >= 0 ? `${id}-o${activa}` : undefined}
          placeholder="Casa, Compras, Moto…"
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onChange={(e) => {
            onCambio(e.target.value);
            setFiltrar(true);
            setAbierto(true);
            setActiva(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAbierto(true);
              setActiva((a) => (a + 1) % Math.max(total, 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiva((a) => (a <= 0 ? total - 1 : a - 1));
            } else if (e.key === "Enter" && abierto && activa >= 0) {
              e.preventDefault();
              elegir(activa < opciones.length ? opciones[activa] : (crear ?? valor));
            } else if (e.key === "Escape" && abierto) {
              e.preventDefault();
              e.stopPropagation();
              setAbierto(false);
            }
          }}
          className="focus-ring h-11 w-full rounded-full border border-line-strong bg-bg pl-4 pr-20 text-[14px]"
        />
        <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
          {valor ? (
            <button
              type="button"
              aria-label="Quitar etiqueta"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onCambio("");
                setFiltrar(false);
                campo.current?.focus();
              }}
              className="focus-ring grid h-8 w-8 cursor-pointer place-items-center rounded-full text-muted hover:bg-elev hover:text-fg"
            >
              <X size={16} />
            </button>
          ) : null}
          <button
            type="button"
            aria-label={abierto ? "Cerrar lista" : "Ver etiquetas"}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (abierto) setAbierto(false);
              else {
                setFiltrar(false);
                campo.current?.focus();
                setAbierto(true);
              }
            }}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-fg hover:bg-elev"
          >
            <ChevronDown size={18} className={cn("transition-transform", abierto && "rotate-180")} />
          </button>
        </div>
      </div>

      {abierto && total ? (
        <div className="mt-2 max-h-[260px] overflow-y-auto rounded-[20px] border border-line bg-bg p-1.5 animate-in">
          <ul id={`${id}-l`} role="listbox" aria-label="Etiquetas">
            {crear ? (
              <li role="option" aria-selected={false} id={`${id}-o${opciones.length}`}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => elegir(crear)}
                  onMouseEnter={() => setActiva(opciones.length)}
                  className={cn(
                    "flex h-10 w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[14.5px] text-fg transition-colors",
                    activa === opciones.length ? "bg-elev" : "hover:bg-elev",
                  )}
                >
                  <Plus size={15} className="shrink-0" />
                  <span className="flex-1 truncate">
                    Crear «<b className="font-semibold">{crear}</b>»
                  </span>
                </button>
              </li>
            ) : null}
            {tuyas.length ? <li className="px-3 pb-1 pt-2 text-[12px] text-muted" role="presentation">Tus etiquetas</li> : null}
            {tuyas.map((s, i) => fila(s, i))}
            {otras.length ? <li className="px-3 pb-1 pt-2 text-[12px] text-muted" role="presentation">Sugeridas</li> : null}
            {otras.map((s, i) => fila(s, tuyas.length + i))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
