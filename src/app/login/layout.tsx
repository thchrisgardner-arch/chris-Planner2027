import { ProveedoresPersonal } from "@/components/providers/ProveedoresPersonal";
import { GuardiaEspacio } from "@/components/espacio/GuardiaEspacio";

/** /login pertenece al espacio Personal (cuenta local o sincronización). */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <GuardiaEspacio>
      <ProveedoresPersonal>{children}</ProveedoresPersonal>
    </GuardiaEspacio>
  );
}
