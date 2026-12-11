import Link from "next/link";
import { Asistente } from "@/components/asistentes/Asistente";

// Página para direcciones que no existen (reemplaza la de Next, que sale en inglés)
export default function NoEncontrada() {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-6 py-16 text-center">
      <div className="flex max-w-[420px] flex-col items-center">
        <Asistente id="brote" size={140} pose="preocupado" decorativo />
        <h1 className="mt-6 text-[28px] font-bold leading-tight tracking-[-0.02em]">Esta página no existe</h1>
        <p className="mt-2 text-[15px] text-muted">Puede que el enlace esté mal escrito o que la página ya no esté. Tus datos siguen intactos.</p>
        <Link
          href="/"
          className="focus-ring mt-6 inline-flex h-11 items-center rounded-full bg-fg px-6 text-[15px] font-medium text-bg hover:opacity-90"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
