# Probar Poku Poku en tu iPhone sin cuenta de Apple Developer (Sideloadly, desde Windows)

Mientras Apple activa la cuenta de desarrollador, puedes instalar la app en **tu iPhone** con un `.ipa` de prueba.
Sideloadly lo firma en tu PC con tu Apple ID normal (gratis).

Limitaciones (son de Apple, no de la app):

- **Dura 7 días.** Después la app no abre hasta que la reinstales con Sideloadly (tus datos se conservan si reinstalas
  encima, sin borrarla).
- Solo iPhone (o iPad). **No sirve para Mac**: en Mac hace falta TestFlight.
- Máximo 3 apps instaladas así a la vez con un Apple ID gratuito.
- Es una copia de prueba: sus datos están separados de los de la web y de la futura versión de TestFlight. Para pasarlos
  usa **Configuración → Datos → Exportar respaldo** e importarlo en la otra.

## 1. Conseguir el `.ipa`

1. GitHub → repositorio → **Actions** → **App iOS y Mac** → **Run workflow** (deja la casilla de TestFlight sin marcar).
2. Espera a que termine en verde (15–25 min).
3. Abre esa ejecución → abajo, en **Artifacts**, descarga **PokuPoku-prueba-sin-firmar-…**. Es un `.zip`;
   descomprímelo y queda `PokuPoku-prueba-sin-firmar.ipa`.

Para Negocio (iniciar sesión) el build necesita las variables `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_ANON_KEY` en GitHub (guía principal, paso 5) y `pokupoku://**` en Supabase (paso 6). Lo personal
funciona sin nada de eso.

## 2. Preparar la PC (una sola vez)

1. Instala **iTunes** e **iCloud** descargados de la web de Apple (no las versiones de Microsoft Store; Sideloadly
   funciona mejor con las de la web).
2. Descarga **Sideloadly** desde su sitio oficial, `sideloadly.io`, e instálalo.

## 3. Preparar el iPhone (una sola vez)

1. Conéctalo a la PC con cable → en el iPhone toca **Confiar** y pon tu código.
2. Activa el **Modo de desarrollador**: Configuración → Privacidad y seguridad → **Modo de desarrollador** → activar →
   el iPhone se reinicia → confirma. (Si no aparece la opción, aparece después del primer intento de instalación.)

## 4. Instalar

1. Abre Sideloadly con el iPhone conectado; debe aparecer en **iDevice**.
2. Arrastra `PokuPoku-prueba-sin-firmar.ipa` a la ventana.
3. En **Apple account** escribe tu correo de Apple ID → **Start**.
4. Te pedirá la contraseña de tu Apple ID (y quizá un código de verificación en tu iPhone). La escribes tú; Sideloadly
   la usa solo para pedirle a Apple el certificado gratuito. Si prefieres, usa un Apple ID secundario.
5. Cuando diga **Done**, en el iPhone ve a Configuración → General → **VPN y gestión de dispositivos** → toca tu correo
   → **Confiar**.
6. Abre Poku Poku. La primera vez pregunta «¿Ya usabas Poku Poku?»: puedes importar un respaldo de la web.

## 5. Cada 7 días

Repite el paso 4 con el mismo `.ipa` (o uno más nuevo), sin borrar la app: se renueva y conservas los datos.

## Qué revisar mientras pruebas

- Bordes de pantalla y barra de estado (arriba no debe taparse nada).
- Vibración suave al marcar un hábito, un Pendiente o el gimnasio.
- Exportar (respaldo, PDF de cotización, CSV, imágenes): debe abrir la hoja de compartir.
- Links externos: se abren en el navegador dentro de la app.
- Cerrar la app por completo y volver a abrirla: los datos siguen ahí.
- Negocio: entrar con el código del correo.

## Si algo falla

| Síntoma | Qué hacer |
| --- | --- |
| Sideloadly no ve el iPhone | Reinstala iTunes desde la web de Apple, cambia de cable/puerto y vuelve a tocar «Confiar». |
| «Untrusted Developer» al abrir | Paso 4.5 (confiar en tu correo). |
| «Maximum number of apps» | Borra otra app instalada con Sideloadly; el límite gratuito es 3. |
| La app no abre después de una semana | Venció la firma de 7 días: reinstala (paso 5). |
| El enlace del correo no abre la app | Escribe el código del correo en la pantalla de Negocio. |
