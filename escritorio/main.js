/** Poku Poku (Personal) para Windows. El código compartido está en app.js */
// La app se llamaba «LIFE for LIFE»: la carpeta de datos (sesión, datos locales, ventana) se conserva
// con ese nombre para que el cambio a «Poku Poku» no deje a nadie sin sus datos.
require("./app").iniciar({ appId: "co.lifeforlife.app", titulo: "Poku Poku", carpetaDatos: "LIFE for LIFE", ruta: "", icono: "icon.png" });
