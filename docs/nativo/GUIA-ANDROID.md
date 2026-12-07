# Poku Poku en Android — firma y Google Play

La app de Android se compila en GitHub (flujo **App Android**, `.github/workflows/android.yml`) cada vez que sube una
etiqueta `v*` o cuando lo lanzas a mano desde la pestaña *Actions*.

| Lo que hay en los secretos | Lo que deja el flujo en *Artifacts* |
| --- | --- |
| Nada | `PokuPoku-Android-prueba-…`: APK de prueba (llave de depuración). Se instala en el celular, no sirve para la tienda. |
| La llave de subida (4 secretos) | `PokuPoku-Android-…`: `.aab` para Google Play + `.apk` firmado con la misma llave. |

El flujo **no sube nada** a Google Play: el `.aab` lo subes tú en la Play Console.

## 1. La llave de subida (ya está creada)

Está en `android/llave-privada/` (esa carpeta nunca sube a GitHub, está en `.gitignore`):

- `pokupoku-subida.p12` — la llave (PKCS12, RSA 4096, válida 30 años, alias `pokupoku-subida`).
- `pokupoku-subida.p12.base64.txt` — la misma llave en texto, para el secreto de GitHub.
- `PARA-GITHUB-SECRETS.txt` — los 4 valores para copiar y la huella SHA-256.

**Haz copia de la carpeta completa** en un lugar seguro fuera del PC (memoria USB, gestor de contraseñas, nube privada).
Si se pierde, Google permite cambiar la llave de subida (con Play App Signing la llave que firma la app para los
usuarios la guarda Google), pero es un trámite con soporte que tarda días.

## 2. Poner los 4 secretos en GitHub

Repositorio → **Settings → Secrets and variables → Actions → Secrets → New repository secret**. Copia cada valor de
`PARA-GITHUB-SECRETS.txt`:

| Nombre | Valor |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | todo el contenido de `pokupoku-subida.p12.base64.txt` (una sola línea larga) |
| `ANDROID_KEYSTORE_PASSWORD` | la contraseña |
| `ANDROID_KEY_ALIAS` | `pokupoku-subida` |
| `ANDROID_KEY_PASSWORD` | la misma contraseña |

Desde la siguiente compilación el resumen del flujo dice «Firmar para Google Play: true». Si falta alguno de los 4,
vuelve a dejar el APK de prueba.

> El APK firmado con la llave de subida y el APK de prueba tienen firmas distintas: para pasar de uno a otro en el mismo
> celular hay que desinstalar primero (se pierden los datos locales de Personal; los de Negocio están en la nube).

## 3. Google Play (cuando decidas abrir la cuenta)

1. **Cuenta de desarrollador**: <https://play.google.com/console> — pago único de 25 USD y verificación de identidad.
   Las cuentas personales nuevas deben hacer una **prueba cerrada con al menos 12 personas durante 14 días** antes de
   poder publicar en producción; las cuentas de organización (con D-U-N-S) no tienen ese requisito.
2. **Crear la app**: nombre «Poku Poku», idioma español, app gratuita.
3. **Play App Signing**: al subir el primer `.aab` acepta que Google administre la llave de firma de la app. Nuestra
   llave queda como *llave de subida*.
4. **Prueba interna** (Testing → Internal testing): sube `PokuPoku-<versión>.aab`, agrega los correos de prueba y comparte
   el enlace. Es la forma más rápida de instalarla desde la tienda.
5. **Ficha de la tienda**: icono 512×512, gráfico destacado 1024×500, al menos 2 capturas de teléfono, descripción
   corta (80 caracteres) y larga.
6. **Contenido de la app**: URL de la política de privacidad (la del sitio), cuestionario de **Seguridad de los datos**
   (qué datos se guardan: los de Personal quedan en el teléfono; los de Negocio en Supabase con la cuenta del usuario),
   clasificación de contenido, público objetivo (mayores de 18) y si tiene anuncios (no).
7. **Versiones siguientes**: cada etiqueta nueva (`v1.0.13`, …) deja un `.aab` con un número de versión más alto;
   súbelo como nueva versión en la pista que uses.

## Notas

- `versionCode` = número de ejecución del flujo + `CODIGO_BASE` (en el flujo). Google exige que siempre suba; nunca bajes
  `CODIGO_BASE`.
- El paquete es `com.pokupoku.app`; no se puede cambiar después de la primera subida.
- El inicio de sesión vuelve a la app con el esquema `pokupoku://`, así que no hace falta `assetlinks.json`. El que hay
  en `public/.well-known/` es de la app anterior (LIFE for LIFE, `co.lifeforlife.app`) y no afecta a Poku Poku.
- Probar en el celular antes de subir: la barra de estado y la de navegación, el botón atrás (cierra ventanas, vuelve,
  y en la pantalla de inicio minimiza), iniciar sesión y volver a la app, y exportar el PDF.
