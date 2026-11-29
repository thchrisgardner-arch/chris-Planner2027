"use client";

/**
 * Carga en diferido: lo de adentro se monta cuando está por entrar en pantalla (las gráficas debajo del
 * pliegue no cuestan nada al abrir la página). Mientras tanto ocupa su alto, para que nada salte.
 */
import { useEffect, useRef, useState } from "react";

export function Diferido({
  alto,
  className,
  children,
}: {
  alto: number;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const io = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return (
    <div
      ref={ref}
      className={className}
      style={visible ? undefined : { minHeight: alto }}
    >
      {visible ? children : null}
    </div>
  );
}
