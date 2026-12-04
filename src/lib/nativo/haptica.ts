import { esIOS } from "./plataforma";

/**
 * Vibración suave (solo en la app de iPhone): al marcar un hábito, un Pendiente o el gym. En ningún otro lugar.
 * En la web y en Windows no hace nada y el plugin ni se descarga.
 */
export function vibrarSuave() {
  if (!esIOS()) return;
  void import("@capacitor/haptics")
    .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
    .catch(() => {});
}
