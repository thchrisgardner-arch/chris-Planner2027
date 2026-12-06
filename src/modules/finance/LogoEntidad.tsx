import { Wallet } from "lucide-react";
import { StoreLogo } from "@/components/ui/StoreLogo";
import { detectStoreInText } from "@/modules/other/stores";

/** Logo de la entidad (banco, tienda) si se reconoce; si no, una billetera */
export function LogoEntidad({ nombre, size = 40 }: { nombre: string; size?: number }) {
  const s = detectStoreInText(nombre);
  if (s) return <StoreLogo store={s} size={size} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-bg-2 text-muted" style={{ width: size, height: size }} aria-hidden>
      <Wallet size={size * 0.45} />
    </span>
  );
}
