# Poku Poku 2027

Sistema personal para administrar finanzas, proyectos, hábitos, wishlist, objetivos y calendario.
Español · COP · America/Bogota.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:3000
```

## Estado de los datos

| Modo | Cuándo | Dónde se guardan |
|---|---|---|
| **Local** (actual) | Sin variables de Supabase | `localStorage` de este navegador. No hay nube ni sincronización entre dispositivos. |
| **Supabase** | Con `.env.local` configurado | PostgreSQL con Auth y RLS: cada persona ve solo sus datos. |

La app indica el modo activo en el menú lateral y en Configuración.

### Conectar Supabase (lo que falta)

1. Crear un proyecto en supabase.com.
2. En **SQL Editor**, ejecutar `supabase/migrations/0001_life_os.sql` (22 tablas, RLS y triggers).
3. Copiar `.env.example` a `.env.local` y completar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Reiniciar `npm run dev`. Aparece `/login` (correo + contraseña) y los datos pasan a la nube.
5. Para desplegar en Vercel, agregar las mismas dos variables en el proyecto.

Los datos guardados en modo local no se migran solos: expórtalos desde Configuración → *Exportar mis datos (JSON)*.

### Espacio «Mi negocio» (Supabase, esquema `negocio`)

Personal sigue local. **Mi negocio** se guarda en el mismo proyecto de Supabase, pero en un esquema aparte (`negocio`), con reglas de acceso por rol. Plan completo: [docs/negocio/PLAN-ARQUITECTURA.md](docs/negocio/PLAN-ARQUITECTURA.md).

1. En **SQL Editor**, ejecutar en orden `supabase/migrations/1001_negocio_base.sql`, `1002_negocio_cobros.sql`, `1003_negocio_caja.sql`, `1004_negocio_modulos.sql`, `1005_referencia_valores.sql`, `1006_negocio_herramientas.sql`, `1007_negocio_fiado.sql`, `1008_negocio_ventas.sql`, `1009_negocio_cobrar.sql`, `1010_negocio_equipo_perfil.sql`, `1011_negocio_pagos_demo.sql`, `1012_negocio_asignaciones.sql`, `1013_negocio_inventario.sql` y `1014_negocio_cotizaciones.sql` (se pueden ejecutar más de una vez; 1002 crea el bucket privado `negocio` para el QR de cobro; 1004 crea el esquema global `referencia` con los parámetros legales, 1005 carga sus valores y las tarifas de referencia de los medios de pago, 1006 guarda las tarifas que cada negocio corrige y sus cálculos guardados, 1007 crea el fiado y los abonos, con las reglas del mostrador, 1008 crea locales, cajas, turnos con cuadre y ventas, y 1009 crea «Cómo te pagan» y los links de cobro, con su página pública `/pagar/<token>` sin sesión, y 1010 agrega al equipo la foto, el cargo, la fecha de ingreso y la fecha de nacimiento; las fotos van en `negocio/<negocio>/equipo/` y el contador no las ve, y 1011 crea el módulo «Recargar y Transferir (demo)» con su historial de simulaciones, que no es dinero y no toca la caja, y 1012 asigna a cada vendedor su local o sus cajas: quien no tiene asignaciones vende en cualquier caja, y 1013 crea el inventario: productos con su costo aparte, existencias que solo cambia el servidor, proveedores, deudas con «Pago a proveedor» y ventas con productos, y 1014 completa las cotizaciones: número consecutivo, totales del servidor, estados y «aprobar», que crea el proyecto y sus cobros).
2. **Exponer el esquema a la API** (sin esto la app no ve el negocio):
   **Project Settings → API → Data API → Exposed schemas** → agregar `negocio` y `referencia` → **Save**.
3. En **Authentication → Providers**, dejar activo **Email** (enlace mágico) y, si se quiere, **Google**.
4. En **Authentication → URL Configuration**, agregar a *Redirect URLs* `http://localhost:5229/negocio/entrar` y la URL de producción `…/negocio/entrar`.
5. Probar las reglas sin nube: `npm run test:db` (incluye las pruebas de roles del negocio).
6. **Parámetros legales** (salario mínimo, UVT, recargos y usura): la fuente única es `supabase/datos/parametros-legales.json`. Si cambias un valor, corre `npm run datos:parametros` para regenerar la migración 1005. Para editarlos desde la app (`/negocio/admin/parametros`) hace falta ser admin de plataforma; el primero se agrega a mano en el SQL Editor:
   `insert into referencia.admins_plataforma (user_id) values ('<id del usuario en Authentication>');`
   Cada diciembre hay que cargar los valores del año siguiente, y la tasa de usura cada mes.
7. **Caja de herramientas** (`/negocio/herramientas`): las funciones de cálculo son puras y viven en `src/lib/calculadoras/`. Las calculadoras de precio, margen, punto de equilibrio, seguridad social e IVA/facturación (`src/components/calculadoras/`) no dependen de ningún espacio, así que se pueden llevar a la web; una regla de ESLint lo vigila.

Las claves van solo en `.env.local` y en las variables del entorno de despliegue, nunca en el código ni en commits. Invitaciones por correo: preparadas pero apagadas hasta tener dominio propio (`NEXT_PUBLIC_NEGOCIO_INVITACION_CORREO=1` para activarlas); hoy se comparten por enlace o WhatsApp.

Demo sin nube ni cuenta: `http://localhost:5229/?demo=1&espacio=negocio` («Estudio Ejemplo», de servicios, y «Tienda Doña Rosa», miscelánea de productos; con selector de negocio y «Ver como» para probar cada rol).

## Arquitectura

```
src/
  app/            rutas (App Router). (app)/ comparte el shell con sidebar
  components/     ui/ (design system), layout/ (sidebar, header, navegación móvil), charts/, providers/
  modules/        dashboard, finance, projects, habits, other (wishlist, objetivos, calendario, configuración)
                  cada módulo tiene sus constantes, cálculos (selectors) y formularios
  hooks/          useToday (fecha Bogotá), useNotifications (avisos calculados)
  lib/            supabase.ts, store/DataProvider (estado + persistencia)
  services/       DataAdapter: localAdapter y supabaseAdapter con el mismo contrato
  types/          entidades (coinciden con el SQL)
  utils/          dinero, fechas, cn
supabase/migrations/   esquema SQL
```

**Reglas financieras**

- Los importes se manejan como pesos enteros en el cliente y como `numeric(14,2)` en la base de datos: nunca hay errores de redondeo por punto flotante.
- El saldo de una cuenta no se guarda: se calcula como saldo inicial + ingresos − gastos ± transferencias completadas.
- Una transferencia es un único registro con cuenta origen y destino. No cuenta como ingreso ni como gasto.
- Los movimientos *pendientes* no afectan el saldo.
- Las tarjetas de crédito guardan la deuda como saldo negativo.

## Fases

**Entrega 1 (lista):** shell responsive, dashboard con 9 widgets, Finanzas (resumen, movimientos con filtros y CSV, cuentas, transferencias, ahorros), Proyectos (lista y Kanban, tareas y subtareas), Hábitos (rachas, semana y mes), Wishlist, Objetivos 2027, Calendario (mes, semana, día) y Configuración (perfil, categorías, exportar y borrar datos).

**Wishlist con enlace:** al pegar el enlace de un producto, `GET /api/producto?url=` lo lee en el servidor (`src/services/linkPreview.ts`) y completa nombre, precio e imagen con los datos Open Graph / JSON-LD de la página. Solo acepta http/https públicos (valida cada redirección contra IPs privadas), con tiempo límite y tamaño máximo. Probado: Falabella, Alkosto, IKEA y Homecenter (sin imagen). Mercado Libre pide verificación anti-bots y su API ahora exige credenciales: se informa y se completa a mano.

**Siguiente fase:** presupuestos con alertas al 80 % y 100 %, deudas y pagos, análisis financiero con proyecciones, entrenamiento, plan de comidas y lista de mercado, hitos de objetivos, foto de perfil, notificaciones persistentes. Las tablas ya existen en el SQL.
