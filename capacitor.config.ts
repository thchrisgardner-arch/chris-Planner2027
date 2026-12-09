import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App nativa de iPhone, Mac (Apple silicon) y Android. La app va empaquetada dentro del binario: webDir es la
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
  android: {
    backgroundColor: "#f4f4f2",
  },
  plugins: {
    // Android de borde a borde: el contenido va detrás de las barras del sistema y las áreas seguras las maneja el
    // CSS (env(safe-area-inset-*)), igual que en iPhone. «cover» desde el arranque para que nada salte.
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
    // Avisos que programa el teléfono (lib/nativo/avisosLocales). En Android, icono de un color y acento verde marca
    LocalNotifications: {
      smallIcon: "ic_stat_poku",
      iconColor: "#5CE65C",
    },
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
    // «Continuar con Google» nativo (lib/nativo/google). Solo Google y Apple: sin SDK de Facebook ni Twitter
    SocialLogin: {
      providers: { google: true, apple: true, facebook: false, twitter: false },
      logLevel: 1,
    },
  },
};

export default config;
