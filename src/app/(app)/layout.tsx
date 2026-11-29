import { AppShell } from "@/components/layout/AppShell";
import { ProveedoresPersonal } from "@/components/providers/ProveedoresPersonal";
import { GuardiaEspacio } from "@/components/espacio/GuardiaEspacio";

// El contenido depende de datos privados que se cargan en el navegador (local o Supabase),
// por eso no se valida la navegación instantánea con prerender.
export const instant = false;

/** Espacio Personal. La guardia decide antes de mostrar nada si este dispositivo debe ir a Negocio. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <GuardiaEspacio>
      <ProveedoresPersonal>
        <AppShell>{children}</AppShell>
      </ProveedoresPersonal>
    </GuardiaEspacio>
  );
}
