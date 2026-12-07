import { esCapacitor } from "./plataforma";

/**
 * Vibración suave (solo en las apps de iPhone y Android): al marcar un hábito, un Pendiente o el gym. En ningún otro lugar.
 * En la web y en Windows no hace nada y el plugin ni se descarga.
 */
export function vibrarSuave() {
  if (!esCapacitor()) return;
  void import("@capacitor/haptics")
    .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
    .catch(() => {});
}
