# Poku Poku en iPhone y Mac — guía paso a paso

La app nativa se compila en la nube, en un Mac de GitHub (flujo `.github/workflows/ios.yml`). No necesitas un Mac.
El mismo build sirve para iPhone y para Mac con chip Apple (M1 o posterior).

Resumen de lo que vas a hacer una sola vez:

1. Inscribirte en el Apple Developer Program.
2. Registrar el identificador de la app (`com.pokupoku.app`).
3. Crear la app en App Store Connect.
4. Crear una llave de la API de App Store Connect.
5. Guardar secretos y variables en GitHub.
6. Ajustar Supabase para que el inicio de sesión vuelva a la app.
7. Lanzar el flujo y probar en TestFlight.

> Seguridad: la llave `.p8`, el Team ID y los IDs de la llave **solo** van en GitHub → Secrets. Nunca en el código, en
> un commit, en un chat ni en un correo. El flujo escribe la llave en un archivo temporal del Mac de la nube y la borra
> al terminar.

---

## 1. Apple Developer Program

1. Entra a <https://developer.apple.com/programs/enroll/> con tu Apple ID (debe tener verificación en dos pasos).
2. Elige **Individual** (a tu nombre) u **Organización** (pide número D-U-N-S de la empresa; tarda más).
3. Paga la cuota anual (99 USD). La activación suele tardar de unas horas a 2 días.
4. Cuando llegue el correo de bienvenida, entra a <https://developer.apple.com/account> → **Membership details** y
   anota el **Team ID** (10 caracteres, p. ej. `AB12CD34EF`).

**Avísame cuando la cuenta esté activa.** Hasta entonces nada se sube a TestFlight (ver paso 5, `APPLE_CUENTA_ACTIVA`).

## 2. Identificador de la app (App ID)

1. <https://developer.apple.com/account/resources/identifiers/list> → botón **+**.
2. **App IDs** → **App** → Continuar.
3. Descripción: `Poku Poku`. Bundle ID: **Explicit** → `com.pokupoku.app`.
4. Capacidades: no hace falta marcar ninguna. Continuar → Registrar.

Los certificados y perfiles **no** los creas tú: la firma es automática desde la nube con la llave del paso 4.

## 3. Crear la app en App Store Connect

1. <https://appstoreconnect.apple.com> → **Apps** → **+** → **Nueva app**.
2. Plataforma: **iOS**. Nombre: `Poku Poku` (si está ocupado, prueba `Poku Poku: Hábitos` o similar; el nombre en el
   iPhone sigue siendo «Poku Poku»). Idioma principal: **Español (México)**. Bundle ID: `com.pokupoku.app`.
   SKU: `pokupoku`. Acceso: **Acceso completo**.
3. Para que también corra en Mac: en la app → **Precios y disponibilidad** → sección
   **Apps para iPhone y iPad en Mac con Apple silicon** → déjala **disponible**. Así TestFlight también la ofrece en Mac.

## 4. Llave de la API de App Store Connect

1. App Store Connect → **Usuarios y acceso** → **Integraciones** → **API de App Store Connect** → **Llaves del equipo**.
   (La primera vez pide solicitar acceso a la API: acéptalo.)
2. **Generar llave** (botón +). Nombre: `GitHub Poku Poku`. Rol: **Administrador** (lo necesita la firma en la nube para
   crear el certificado de distribución y el perfil).
3. Descarga el archivo `AuthKey_XXXXXXXXXX.p8`. **Solo se puede descargar una vez**: guárdalo en tu gestor de contraseñas.
4. Anota en la misma página:
   - **ID de la llave** (Key ID, 10 caracteres).
   - **ID del emisor** (Issuer ID, un UUID largo arriba de la tabla).

Si alguna vez se filtra, revócala en esa misma pantalla y crea otra.

## 5. Secretos y variables en GitHub

Repositorio en GitHub → **Settings** → **Secrets and variables** → **Actions**.

### Pestaña «Secrets» (privados)

| Nombre | Valor |
| --- | --- |
| `APPLE_TEAM_ID` | El Team ID del paso 1 |
| `APPSTORE_API_KEY_ID` | El Key ID del paso 4 |
| `APPSTORE_API_ISSUER_ID` | El Issuer ID del paso 4 |
| `APPSTORE_API_KEY_P8` | El contenido completo del `.p8` (ábrelo con el Bloc de notas y copia todo, incluidas las líneas `-----BEGIN PRIVATE KEY-----` y `-----END PRIVATE KEY-----`) |

### Pestaña «Variables» (no secretas)

| Nombre | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | La URL del proyecto de Supabase de Negocio (la misma que en Vercel) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | La llave *anon* de Supabase (es pública por diseño; nunca pongas la *service_role*) |
| `NEXT_PUBLIC_API_BASE` | Opcional. Por defecto `https://chris-planner2027.vercel.app` |
| `NEXT_PUBLIC_WHATSAPP_SOPORTE` | Opcional, igual que en la web |
| `APPLE_CUENTA_ACTIVA` | Escribe `si` **solo** cuando la cuenta de Apple Developer esté activa y quieras subir a TestFlight |

Cómo decide el flujo:

- **Sin los 4 secretos:** compila para iPhone sin firmar y deja un `.ipa` de prueba para instalar con Sideloadly
  ([PROBAR-SIDELOADLY.md](PROBAR-SIDELOADLY.md)). No sube nada.
- **Con los secretos, sin `APPLE_CUENTA_ACTIVA = si`:** firma y deja el `.ipa` como artefacto descargable. No sube.
- **Con los secretos y `APPLE_CUENTA_ACTIVA = si`:** sube a TestFlight, pero solo si es una etiqueta `v…` o un
  lanzamiento manual con la casilla **Subir a TestFlight** marcada.

## 6. Supabase (inicio de sesión de Negocio)

En el panel de Supabase del proyecto de Negocio:

1. **Authentication** → **URL Configuration** → **Redirect URLs** → agrega `pokupoku://**`.
   Deja también las URLs de la web que ya existen.
2. **Authentication** → **Email Templates** → **Magic Link**: agrega el código al correo para que en la app se pueda
   escribir a mano. Por ejemplo, debajo del enlace:

   ```html
   <p>¿Estás en la app de iPhone o Mac? Escribe este código: <strong>{{ .Token }}</strong></p>
   ```

3. Si usas **Google**: no hace falta tocar nada en Google; Supabase vuelve a `pokupoku://` gracias al paso 1.

En la app nativa, «Entrar a tu negocio» manda el correo; puedes abrir el enlace en el mismo iPhone/Mac o escribir el
código. Lo personal sigue sin cuenta y nunca se mezcla con Negocio.

## 7. Compilar y probar

### Lanzarlo a mano

GitHub → **Actions** → **App iOS y Mac** → **Run workflow**:

- **Versión**: p. ej. `1.0.0`.
- **Subir a TestFlight**: márcala solo cuando quieras subir (y `APPLE_CUENTA_ACTIVA` valga `si`).

Tarda unos 15–25 minutos. El resumen del flujo muestra la versión, el número de build y si firmó o subió.
Si no subió, el `.ipa` firmado queda en **Artifacts** durante 14 días.

### Con una etiqueta (versión nueva)

```powershell
git tag v1.0.1
```

```powershell
git push origin v1.0.1
```

La versión sale de la etiqueta (`v1.0.1` → `1.0.1`). Ojo: con `APPLE_CUENTA_ACTIVA = si`, una etiqueta **sí sube**.

### Números de versión

- **Versión** (la que ve la gente): la de la etiqueta o la que escribas.
- **Build**: automático, el número de ejecución del flujo; siempre crece. Si algún día Apple rechaza un build por número
  repetido, sube `BUILD_BASE` al principio de `ios.yml` (p. ej. a `100`).

## 8. TestFlight

Después de subir, Apple procesa el build (5–30 min) y aparece en App Store Connect → tu app → **TestFlight**.
La pregunta de cifrado ya va respondida en la app (`ITSAppUsesNonExemptEncryption = NO`), así que no queda bloqueado.

### Probadores internos (tú y tu equipo, sin revisión de Apple)

1. TestFlight → **Pruebas internas** → **+** → crea un grupo (p. ej. «Equipo»).
2. Agrega personas que ya sean usuarios de tu App Store Connect (hasta 100). Activa **distribución automática** para que
   reciban cada build nuevo.
3. Cada persona recibe un correo; instala la app **TestFlight** y acepta la invitación.

### Probadores externos (cualquiera con correo o enlace)

1. TestFlight → **Pruebas externas** → **+** → crea un grupo.
2. Agrega el build. El primero pasa una **revisión beta de Apple** (normalmente menos de 1 día); pide una descripción
   de qué probar, un correo de contacto y, si Negocio pide cuenta, una cuenta de prueba para el revisor.
3. Invita por correo o activa el **enlace público** (hasta 10 000 probadores).

### En iPhone

Instala **TestFlight** desde el App Store → abre la invitación → **Instalar**.

### En Mac con chip Apple

1. Instala **TestFlight** desde el Mac App Store (macOS 12 o posterior, Mac con M1 o posterior).
2. Entra con el mismo Apple ID invitado → Poku Poku aparece → **Instalar**.
3. Requiere que el paso 3.3 (disponible en Mac con Apple silicon) esté activado.

## 9. Si algo falla

| Síntoma | Qué hacer |
| --- | --- |
| El flujo queda en cola mucho tiempo o dice que no hay máquina `macos-26` | En `ios.yml` cambia `runs-on: macos-26` por `runs-on: macos-15`. Si esa imagen no trae Xcode 26, cambia `xcode-version: latest-stable` por la versión 26 que liste la imagen (Apple exige compilar con el SDK de iOS 26). |
| `No Accounts` / `No signing certificate` | Revisa que la llave tenga rol **Administrador** y que los 4 secretos estén bien copiados (el `.p8` completo). |
| `No profiles for 'com.pokupoku.app'` | Falta el paso 2 o el Bundle ID no coincide. |
| `The bundle version must be higher` | Sube `BUILD_BASE` en `ios.yml`. |
| «Versión no válida» | Usa números como `1.0.0`; las etiquetas, como `v1.0.0`. |
| En la app, al entrar a Negocio: «Esta versión de la app no tiene la nube configurada» | Faltan las variables `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Vuelve a lanzar el flujo. |
| El enlace del correo abre Safari en vez de la app | Falta `pokupoku://**` en Supabase (paso 6.1). Mientras, usa el código del correo. |

## 10. Antes de publicar en el App Store (más adelante)

TestFlight no lo exige todo, pero el App Store sí:

- **Política de privacidad** (URL pública) y el cuestionario **Privacidad de la app**: lo personal se guarda solo en el
  dispositivo; Negocio guarda correo y datos del negocio en Supabase.
- Capturas de pantalla de iPhone (6,9") y, si la ofreces en Mac, revisarla allí.
- Descripción, palabras clave, categoría (Productividad) y clasificación por edad.
