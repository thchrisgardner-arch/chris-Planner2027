import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App nativa de iPhone y Mac (Apple silicon). La app va empaquetada dentro del binario: webDir es la
 * exportación estática de `npm run build:nativo`. Sin secretos aquí: este archivo se sube al repo.
 */
const config: CapacitorConfig = {
  appId: "com.pokupoku.app",
  appName: "Poku Poku",
  webDir: "out",
  ios: {
    // El contenido llega hasta los bordes; las áreas seguras las maneja el CSS (env(safe-area-inset-*))
    contentInset: "never",
    backgroundColor: "#f4f4f2",
    scheme: "Poku Poku",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    // Pantalla nativa mínima en el verde de marca: enseguida la tapa la bienvenida animada (BienvenidaIOS)
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      backgroundColor: "#5ce65c",
      showSpinner: false,
    },
    StatusBar: {
      // Texto oscuro sobre el fondo claro de la app; la barra no tapa el contenido
      style: "LIGHT",
      backgroundColor: "#f4f4f2",
      overlaysWebView: true,
    },
    Keyboard: {
      // La vista se encoge con el teclado: los campos de abajo (captura rápida, chat) quedan visibles
      resize: "native",
      resizeOnFullScreen: true,
    },
  },
};

export default config;
