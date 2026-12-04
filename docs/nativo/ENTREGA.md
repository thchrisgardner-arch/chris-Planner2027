# Poku Poku nativa (iPhone y Mac) — entrega

App nativa con Capacitor 9, compilada en la nube. El diseño visual es el mismo de la web; solo se agregó lo necesario
para que funcione como app. Personal y Negocio siguen separados.

Commits (locales, sin subir): `eae95c0` fase 1 · `072ea9c` fase 2 · `e69c789` fase 3 · `31799a7` fase 4 · `0835540` fase 5.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run build:nativo` | Exporta la app como HTML estático en `out/` (para la app nativa). La web no cambia. |
| `npm run build:ios` | `build:nativo` + copia `out/` al proyecto de Xcode (`npx cap sync ios`). |
| `npm run iconos:nativo` | Regenera el ícono y la pantalla de arranque (Centavo) y los instala en el proyecto de Xcode. |

## Archivos

### Configuración y compilación
- `capacitor.config.ts`: id `com.pokupoku.app`, nombre «Poku Poku», barra de estado, arranque y teclado.
- `next.config.ts`: con `NATIVO=1`, exportación estática; CORS de `/api/centavo` y `/api/producto` para la app.
- `scripts/nativo/build.mjs`: build nativa (aparta temporalmente lo que solo es web y siempre lo restaura).
- `scripts/nativo/iconos.mjs`: fuentes del ícono y del arranque.
- `package.json` / `package-lock.json`: plugins de Capacitor y scripts.
- `eslint.config.mjs`: ignora `ios/`.

### Proyecto de Xcode (`ios/`)
- `ios/App/App/CapacitorView.swift`: enrutador que sirve cada página exportada (`/ruta/index.html`).
- `ios/App/App/Info.plist`: idioma español, esquema `pokupoku://`, cifrado exento, textos de permisos.
- `ios/App/App/Assets.xcassets`: ícono y pantalla de arranque.
- Resto: plantilla de Capacitor (Swift Package Manager).

### Código de la app (`src/`)
- `src/lib/nativo/`: todo lo nativo, cargado solo dentro de la app.
  - `plataforma.ts` (`esNativo`), `api.ts` (la app llama a la API de Vercel), `nativo.css` (zonas seguras).
  - `ArranqueNativo.tsx`: arranque (enlaces, datos, barra de estado, links externos en el navegador del sistema).
  - `haptica.ts`: vibración suave al marcar hábito, Pendiente o gimnasio.
  - `archivos.ts`: exportaciones (PDF, CSV, imágenes, respaldo, notas de voz) con la hoja de compartir.
  - `espejoDatos.ts`, `espejoNativo.ts`: copia de los datos en el almacenamiento permanente del dispositivo.
  - `regreso.ts`, `enlacesApp.ts`: regreso del inicio de sesión con `pokupoku://`.
- `src/modules/respaldo/`: respaldo compartido por Configuración y por la pregunta del primer arranque
  («¿Ya usabas Poku Poku? Importa tu respaldo»). El formato del respaldo no cambió.
- `src/modules/negocio/Entrar.tsx`: en la app, entrar con código del correo o Google en el navegador del sistema.
- `src/lib/negocio/rutas.ts` + `src/app/negocio/cliente/page.tsx`: detalle de cliente con `?id=` en la app.
- Rutas solo web (`*.web.ts(x)`): API, pagar, invitación, `/negocio/clientes/[id]`, `/icono/[tam]`.
- Ajustes puntuales: `layout.tsx`, `AppShell.tsx`, `pwa.ts`, `DataProvider.tsx`, `usePendientes.ts`, exportaciones
  (`exportarVoz.ts`, `exportarImagen.ts`, `tarjetaImagen.ts`, `Pagos.tsx`, `pdfCotizacion.ts`), `SettingsPage.tsx`,
  `TarjetaSincronizacion.tsx`, `PreguntaCentavo.tsx`, `ProductLinkFinder.tsx`, `Clientes.tsx`, `piezas.tsx`.

### Nube y documentación
- `.github/workflows/ios.yml`: compila, firma y (con doble candado) sube a TestFlight.
- `docs/nativo/GUIA-IOS.md`: guía paso a paso.

## Tus pasos pendientes

1. **Subir el código a GitHub** (cuando lo decidas). Esto también publica en Vercel los cambios de la API que la app
   necesita (CORS para la app). Sin ese despliegue, el chat de Centavo y el buscador de productos no responden en la app.
2. **Apple Developer**: inscribirte y esperar la activación (guía, paso 1). Avísame cuando esté activa.
3. **Identificador y app**: registrar `com.pokupoku.app` y crear la app en App Store Connect, disponible en Mac
   con Apple silicon (guía, pasos 2 y 3).
4. **Llave de la API** con rol Administrador (guía, paso 4).
5. **GitHub**: los 4 secretos y las variables de Supabase (guía, paso 5).
6. **Supabase**: `pokupoku://**` en Redirect URLs y `{{ .Token }}` en el correo de Magic Link (guía, paso 6).
7. **Primera prueba sin subir**: Actions → «App iOS y Mac» → Run workflow (sin marcar la casilla). Debe terminar en verde
   y dejar el `.ipa`.
8. **TestFlight**: con la cuenta activa, crea la variable `APPLE_CUENTA_ACTIVA = si` y lanza con la casilla marcada
   (o crea la etiqueta `v1.0.0`). Luego invita probadores (guía, paso 8).

## Lo que queda por comprobar en un dispositivo real

Se probó en el navegador emulando la app (rutas, respaldo, copia de datos, código por correo contra un Supabase de
prueba). Falta verlo en iPhone/Mac de verdad: zonas seguras y barra de estado, vibración, hoja de compartir,
regreso desde Safari con `pokupoku://` y que los datos sobrevivan al cerrar la app.
