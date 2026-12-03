import { esNativo } from "./plataforma";

/**
 * Vibración suave (solo en la app nativa): al marcar un hábito, un Pendiente o el gym. En ningún otro lugar.
 * En la web no hace nada y el plugin ni se descarga.
 */
export function vibrarSuave() {
  if (!esNativo()) return;
  void import("@capacitor/haptics")
    .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
    .catch(() => {});
}
