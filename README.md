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

1. En **SQL Editor**, ejecutar **en orden** las migraciones del negocio (todas se pueden ejecutar más de una vez):

   | Migración | Qué hace |
   |---|---|
   | `1001_negocio_base.sql` | Negocios, equipo con roles, invitaciones, clientes, cotizaciones, proyectos, cobros, caja e impuestos, con su RLS |
   | `1002_negocio_cobros.sql` | Pagos de cobros y el bucket privado `negocio` (QR de cobro) |
   | `1003_negocio_caja.sql` | Saldo de caja y bolsillo de impuestos |
   | `1004_negocio_modulos.sql` | «¿Qué vendes?», módulos y el esquema global `referencia` (parámetros legales) |
   | `1005_referencia_valores.sql` | Valores legales y tarifas de referencia de los medios de pago |
   | `1006_negocio_herramientas.sql` | Tarifas propias y cálculos guardados |
   | `1007_negocio_fiado.sql` | Fiado y abonos, con las reglas del mostrador |
   | `1008_negocio_ventas.sql` | Locales, cajas, turnos con cuadre y ventas |
   | `1009_negocio_cobrar.sql` | «Cómo te pagan» y links de cobro (página pública `/pagar/<token>`) |
   | `1010_negocio_equipo_perfil.sql` | Foto, cargo, fecha de ingreso y nacimiento del equipo (el contador no ve fotos ni edades) |
   | `1011_negocio_pagos_demo.sql` | Histórico: la deshace la 1015 (hay que correrla igual, va antes) |
   | `1012_negocio_asignaciones.sql` | Dónde vende cada vendedor |
   | `1013_negocio_inventario.sql` | Productos, existencias, proveedores, deudas y ventas con productos |
   | `1014_negocio_cotizaciones.sql` | Número consecutivo, totales del servidor, estados y «aprobar» (crea el proyecto y sus cobros) |
   | `1015_negocio_simplificacion.sql` | Quita Recargar y Transferir y agrega el módulo «Varios locales» (apagado por defecto) |
   | `1016_negocio_pagos.sql` | Pagos: nómina (salarios privados), pagos marcados que crean el gasto «Nómina» y la llave o cuenta de los proveedores como referencia. Poku Poku no mueve dinero |
2. **Exponer el esquema a la API** (sin esto la app no ve el negocio):
   **Project Settings → API → Data API → Exposed schemas** → agregar `negocio` y `referencia` → **Save**.
3. En **Authentication → Providers**, dejar activo **Email** (enlace mágico) y, si se quiere, **Google**.
4. En **Authentication → URL Configuration**, agregar a *Redirect URLs* `http://localhost:5229/negocio/entrar` y la URL de producción `…/negocio/entrar`.
5. Probar las reglas sin nube: `npm run test:db` (incluye las pruebas de roles del negocio: crear negocio, invitar, vender, fiar, abonar, anular y aislamiento entre negocios).
   **Flujo completo en la nube** (después de los pasos 1 a 4, con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `.env.local` y `npm run dev`):
   1. Entrar a `/negocio/entrar` con tu correo y crear el negocio («¿Qué vendes?» → Productos).
   2. **Más → Equipo → Invitar** como Miembro, abrir el enlace en otra ventana privada con otro correo y aceptar. En Equipo, activar «Puede registrar ventas».
   3. Como dueño: **Vender → Abrir caja**, y desde el inicio escribir «vendí 25 mil por nequi» → Guardar.
   4. Escribir «don carlos se llevó 180 mil fiado en 4 cuotas» → Guardar; en **Me deben → Fiado** aparece con sus cuotas.
   5. Como Miembro (la otra ventana): registrar una venta y un abono; solo ve lo suyo de hoy.
   6. Como dueño: **Vender → Cerrar el día** y cerrar la caja; el cuadre queda en **Más → Locales y cajas** si «Varios locales» está encendido.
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
