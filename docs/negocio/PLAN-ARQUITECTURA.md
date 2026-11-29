# Poku Poku Negocio · Plan de arquitectura (Fase 0)

> **Aprobado el 28 nov 2026** con los ajustes de la §11. Base: `main` en `34fa3d0`.
> Se implementa fase por fase con visto bueno entre cada una. **Después de N3 se detiene** para probar con negocios reales antes de N4.
>
> **Estado (28 nov 2026):** N1, N2 y N3 hechas (ramas `negocio/n1-base`, `negocio/n2-cobros`, `negocio/n3-caja`). Migraciones a ejecutar: 1001, 1002 y 1003.
>
> **Ampliación D (menú tipo Mercado Pago: Panel, Ventas, Locales y cajas, Cobrar por link, Costos, Recargar y Transferir como demo), aprobada el 29 nov 2026:** ver `PLAN-AMPLIACION-D.md`. D1 reemplaza a C4. Orden después de la parada: D1 → D2 → D3 → D4 → D5 → C5 → N4 → C6 → N5 → N6 → N7. **Hechas:** D1–D5, C5 (migración 1013) y N4 (migración 1014: cotizaciones con PDF, aprobar → proyecto y cobros, tareas, horas con cronómetro y rentabilidad). Sigue C6.
>
> **Ampliación C (productos + servicios), aprobada el 28 nov 2026:** ver `PLAN-AMPLIACION-C.md`. C1, C2 y C3 hechas (migraciones 1004–1007); **en pausa** para probar con negocios reales. Orden: C1 → C2 → C3 → ⛔ parada para probar con negocios de Barranquilla → C4 → C5 → N4 → C6 → N5 → N6 → N7.

---

## 0. Puntos donde el pedido chocaba con el código (C1–C5 aprobados)

Revisé el código antes de escribir el plan. Hay cinco puntos que necesitan tu decisión. Para cada uno dejo una propuesta, y el resto del documento ya la da por buena.

| # | Qué pide el prompt | Qué hay hoy en el código | Propuesta |
|---|---|---|---|
| **C1** | «Personal sigue 100 % local». | La sincronización de Personal con Supabase **ya está construida**: `src/lib/sync/`, `TarjetaSincronizacion` y las migraciones `0004`–`0013`. Viene **apagada por defecto** y solo se activa si la persona la enciende en Configuración. | Dejarla como está: Personal es local por defecto y la copia en la nube es opcional, solo del dueño y nunca compartida. Las tablas de Negocio **no se mezclan** con las de Personal: tienen otro esquema y otras reglas de acceso (§3). |
| **C2** | Semáforo del prompt maestro: amarillo = 1 a 30 días vencido, rojo = más de 30. | Paleta Cobalto: ámbar = vence en 7 días o menos, rojo = vencido. | Usar la regla de la paleta Cobalto para el **color**: verde = al día, ámbar = vence en ≤ 7 días, rojo = vencido. Los días de mora van **en texto**, y además se agrupan «1–30 días» y «más de 30 días» en la cartera. Así se cumplen las dos ideas. |
| **C3** | «Los empleados invitados no ven la opción Personal». | Personal no tiene cuenta: vive en el dispositivo, así que la app no sabe «quién» lo abre. | El bloqueo va **por dispositivo**. Al aceptar una invitación como Administrador, Miembro o Contador en un dispositivo **sin datos personales**, ese dispositivo queda en «solo negocio». Si el dispositivo **ya tiene** datos personales, conserva Personal y usa el selector de espacios (P1 = a). La garantía de fondo es de datos, no de pantallas: lo Personal de un dueño vive en **su** teléfono, así que un empleado no tiene cómo llegar a ello ni por URL. |
| **C4** | Los tokens nuevos se definen «en el mismo archivo de tokens actual». | Hay **dos**: `src/app/globals.css` (los `--color-*` de Tailwind) y `src/components/asistentes/asistentes.css` (los `--char-*`). | `--char-cobalt*` va en `asistentes.css`, junto a `--char-lime*`. `--status-*` y el remapeo `[data-espacio="negocio"]` van en `globals.css`. |
| **C5** | Prompt maestro: «Fase 6 = sincronización Supabase, planeada». Las fases de Negocio también van del 1 al 7. | La Fase 6 de Personal ya está hecha. | Para no confundirlas, las fases de Negocio se llaman **N1…N7** y sus ramas `negocio/n1-base`, `negocio/n2-cobros`, etc. |

Una nota más sobre la paleta. La regla del proyecto es «todo en verde marca, negro y grises, salvo los personajes». El cobalto es una **excepción que tú definiste**, y aplica solo dentro de `[data-espacio="negocio"]`. En Personal no cambia nada.

---

## 1. Modelo de datos (Supabase, esquema `negocio`)

Todo Negocio vive en un **esquema propio de Postgres, `negocio`**, separado del esquema `public` que usa la sincronización de Personal. Esto da tres ventajas:

- Ninguna consulta de Personal puede tocar una tabla de Negocio por error. Además, el cliente de Supabase de Negocio se crea con `db: { schema: "negocio" }`.
- Las migraciones de Negocio quedan aparte: `supabase/migrations/1001_negocio_base.sql`, `1002_…`.
- Se puede respaldar, exportar o borrar un negocio entero sin tocar nada personal.

### Convenciones (todas las tablas)

- `id uuid primary key default gen_random_uuid()`
- `negocio_id uuid not null references negocio.negocios(id) on delete cascade`, en todas menos `negocios`.
- `created_at`, `updated_at` (los pone un disparador del servidor), `deleted_at` (borrado suave, para el modo sin conexión), `creado_por uuid references auth.users`.
- Dinero en **`bigint`, en centavos de la moneda**. Nunca en `float`.
- La moneda es `char(3)` (`COP`, `USD`).

### Tablas pedidas

| Tabla | Campos principales | Relaciones / notas |
|---|---|---|
| **negocios** | `nombre`, `tipo` (agencia, estudio, consultoría, técnico, creador, otro), `moneda_base` (`COP`), `logo_path`, `color_marca` (para el PDF), `llave_breb` (texto), `qr_cobro_path` (imagen en Storage), `dueno_id`, `ocultar_sueldo_admins` (boolean, **true por defecto**), `tratamiento_aceptado_en`, `tratamiento_version` | Un dueño por negocio. El plan de pago, si llega, va en esta tabla. |
| **miembros** | `negocio_id`, `user_id`, `rol` (`dueno` · `admin` · `miembro` · `contador`), `nombre_visible`, `activo`, `unido_en` | Única por `(negocio_id, user_id)`. Solo puede haber un `dueno` por negocio (índice único parcial). |
| **invitaciones** | `negocio_id`, `correo` (opcional), `rol`, `token_hash`, `vence_en`, `aceptada_por`, `aceptada_en`, `revocada_en` | El token va en el enlace y en la base solo se guarda su hash (sha256). Vence a los 7 días. |
| **clientes** | `nombre`, `whatsapp` (E.164, ej. `+573001234567`), `correo`, `documento` (NIT o cédula, opcional), `tipo_documento`, `notas` | — |
| **proyectos_negocio** | `cliente_id`, `nombre`, `estado` (activo, pausado, terminado), `fecha_inicio`, `fecha_fin`, `cotizacion_id` | **Sin campos de dinero.** El presupuesto vive en `proyectos_finanzas` (abajo) para que el Miembro pueda ver el proyecto sin ver plata. |
| **tareas_negocio** | `proyecto_id` (opcional), `titulo`, `responsable_id` (→ miembros), `vence_en`, `estado`, `orden` | — |
| **cotizaciones** | `cliente_id`, `numero` (consecutivo por negocio), `estado` (borrador → enviada → aprobada / rechazada), `moneda`, `incluye_iva`, `iva_pct`, `validez_hasta`, `condiciones`, `subtotal`, `iva`, `total`, `proyecto_id` | Los totales los calcula el servidor (disparador) a partir de los ítems. |
| **cotizacion_items** | `cotizacion_id`, `descripcion`, `cantidad numeric(10,2)`, `valor_unitario`, `orden` | — |
| **cobros** | `cliente_id`, `proyecto_id`, `cotizacion_id`, `concepto`, `moneda`, `monto`, `vence_en`, `estado` (pendiente, abonado, pagado, anulado), `tasa_usada`, `monto_cop_recibido` | El estado y lo pendiente salen de `pagos_cobro`. |
| **recordatorios_cobro** | `cobro_id`, `tono` (amable, recordatorio, firme), `programado_para`, `mensaje`, `estado` (propuesto, enviado por el usuario, descartado), `enviado_en` | La app **nunca envía nada**. «Enviado» significa que la persona tocó «Abrir WhatsApp». |
| **movimientos_negocio** | `tipo` (ingreso, gasto), `categoria` (incluye **«Sueldo del dueño»**), `descripcion`, `moneda`, `monto`, `tasa_usada`, `monto_cop`, `fecha`, `cobro_id`, `proyecto_id`, `cliente_id`, `es_fijo`, `recurrencia` | Los gastos fijos y programados alimentan la caja proyectada. Con `ocultar_sueldo_admins` activo, las filas «Sueldo del dueño» solo las ven el dueño y el contador (RLS). |
| **registros_horas** | `miembro_id`, `proyecto_id`, `inicio`, `fin`, `minutos`, `nota`, `origen` (cronómetro, manual) | Cada miembro ve **solo las suyas**. Admin y dueño ven todas. |
| **bolsillo_impuestos** | `movimiento_id`, `porcentaje`, `monto_apartado`, `fecha` | Una fila por ingreso. El saldo del bolsillo es la suma. Es virtual: no mueve dinero. |
| **config_impuestos** | `negocio_id` (PK), `porcentaje_apartar`, `regimen` (simple, ordinario, no responsable…), `nota` | — |
| **resumen_semanal** | `semana` (lunes), `contenido jsonb` (entradas, salidas, cartera, caja, riesgos), `mensajes_propuestos jsonb`, `generado_en` | Lo genera Centavo cada lunes. Cada mensaje propuesto se aprueba uno por uno. |
| **accesos_contador** | `negocio_id`, `user_id` o `correo`, `vence_en`, `revocado_en`, `creado_por` | Es la vigencia del rol `contador`. La política RLS revisa `vence_en > now()` y que no esté revocado. |

### Tablas que propongo agregar (las necesitan las fases)

| Tabla | Por qué |
|---|---|
| **pagos_cobro** (`cobro_id`, `monto`, `moneda`, `tasa_usada`, `monto_cop`, `fecha`, `movimiento_id`) | Sirve para los abonos: «Pagado» total o parcial con un toque. Como solo se agregan filas y nunca se editan, no hay conflictos sin conexión. Cada pago crea su ingreso en `movimientos_negocio`. |
| **proyectos_finanzas** (`proyecto_id` PK, `presupuesto`, `moneda`, `tarifa_hora`) | Saca el dinero de `proyectos_negocio` para que la RLS lo oculte al Miembro. |
| **costos_miembro** (`miembro_id` PK, `costo_hora`, `moneda`) | Sirve para calcular la rentabilidad. Solo lo ven el dueño y los admin. |
| **fechas_tributarias** (`anio`, `nombre`, `fecha`, `descripcion`, `origen` (plantilla, manual), `recordar_dias_antes`) | Para que Tic recuerde las fechas. Se llenan desde una **plantilla editable por año**, sin fechas escritas en el código. |
| **checkins** (`miembro_id`, `fecha`, `estado` (bien, regular, atascado), `nota`) | Para la Fase N5. Única por `(miembro_id, fecha)`. |
| **logros_equipo** (`clave`, `ganado_en`) | Para la racha y los logros compartidos. Nunca son individuales. |
| **tasas_cambio** (`fecha`, `moneda`, `tasa`, `fuente` (trm, manual)) | Para la Fase N6. Es por negocio, para que cada uno pueda corregir la del día. |

### Relaciones (resumen)

```
negocios ─┬─ miembros ── costos_miembro
          ├─ invitaciones · accesos_contador · config_impuestos · fechas_tributarias · tasas_cambio
          ├─ clientes ─┬─ cotizaciones ── cotizacion_items
          │            │        └─(aprobada)→ proyectos_negocio ─┬─ proyectos_finanzas
          │            │                                         ├─ tareas_negocio
          │            │                                         └─ registros_horas
          │            └─ cobros ─┬─ pagos_cobro ──→ movimientos_negocio ──→ bolsillo_impuestos
          │                       └─ recordatorios_cobro
          └─ resumen_semanal · checkins · logros_equipo
```

---

## 2. Roles y permisos

V = ver · C = crear · E = editar · B = borrar · — = sin acceso (ni siquiera sabe que existe)

| Recurso | Dueño | Administrador | Miembro | Contador |
|---|---|---|---|---|
| Datos del negocio (nombre, logo, llave Bre-B) | VCEB | VE | V (solo nombre y logo) | V (solo nombre) |
| **Borrar el negocio · plan de pago** | ✔ | — | — | — |
| Miembros e invitaciones | VCEB | VCEB (no puede tocar al dueño ni crear otro dueño) | V (solo nombres) | — |
| Acceso del contador | VCEB | VCEB | — | V (el suyo) |
| Clientes | VCEB | VCEB | V (solo nombre, de sus proyectos) | V |
| Proyectos y tareas | VCEB | VCEB | V los asignados · E sus tareas | — |
| Presupuesto del proyecto, costo por hora | VCEB | VCEB | — | — |
| Cotizaciones | VCEB | VCEB | — | — |
| Cobros, pagos, recordatorios | VCEB | VCEB | — | V |
| Movimientos | VCEB | VCEB (salvo «Sueldo del dueño» si el dueño lo oculta) | — | V |
| Movimientos «Sueldo del dueño» con la opción «Ocultar mi sueldo a los administradores» (encendida por defecto) | VCEB | — | — | V |
| Bolsillo y config. de impuestos, fechas tributarias | VCEB | VCEB | — | V |
| Registro de horas | VCEB (todas) | VCEB (todas) | VCEB **solo las suyas** | — |
| Caja proyectada, rentabilidad, cartera | V | V | — | V (solo cartera; sin rentabilidad) |
| Resumen semanal de Centavo | V | V | — | — |
| Check-in diario | el suyo | el suyo | el suyo | — |
| Racha y logros del equipo | V | V | V | — |
| Exportar CSV/Excel | ✔ | ✔ | — | ✔ |

El Miembro nunca recibe filas con dinero. No basta con ocultarlas en la interfaz: la base de datos no se las entrega (RLS, §3).

---

## 3. Políticas RLS

### Funciones de ayuda (`security definer`, para no recursar sobre `miembros`)

```sql
create schema if not exists negocio;

-- Rol vigente del usuario en un negocio (null si no es miembro, si está inactivo o si su acceso de contador venció)
create or replace function negocio.mi_rol(n uuid) returns text
language sql stable security definer set search_path = negocio, public as $$
  select m.rol from negocio.miembros m
  where m.negocio_id = n and m.user_id = auth.uid() and m.activo and m.deleted_at is null
    and (m.rol <> 'contador' or exists (
      select 1 from negocio.accesos_contador a
      where a.negocio_id = n and a.user_id = auth.uid()
        and a.revocado_en is null and a.vence_en > now()))
$$;

create or replace function negocio.es_gestor(n uuid) returns boolean
language sql stable as $$ select negocio.mi_rol(n) in ('dueno','admin') $$;

create or replace function negocio.ve_dinero(n uuid) returns boolean
language sql stable as $$ select negocio.mi_rol(n) in ('dueno','admin','contador') $$;

create or replace function negocio.mi_miembro_id(n uuid) returns uuid
language sql stable security definer set search_path = negocio as $$
  select id from negocio.miembros
  where negocio_id = n and user_id = auth.uid() and activo and deleted_at is null
$$;

-- ¿El miembro actual participa en el proyecto (tarea asignada u horas registradas)?
-- security definer para no depender de la RLS de tareas/horas (evita recursión entre políticas)
create or replace function negocio.participa_en(p uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select exists (select 1 from negocio.tareas_negocio t join negocio.proyectos_negocio pr on pr.id = t.proyecto_id
                 where t.proyecto_id = p and t.deleted_at is null
                   and t.responsable_id = negocio.mi_miembro_id(pr.negocio_id))
      or exists (select 1 from negocio.registros_horas h join negocio.proyectos_negocio pr on pr.id = h.proyecto_id
                 where h.proyecto_id = p and h.deleted_at is null
                   and h.miembro_id = negocio.mi_miembro_id(pr.negocio_id))
$$;
```

### Patrones por tipo de tabla

```sql
-- A) Dinero (cobros, pagos_cobro, movimientos_negocio, bolsillo_impuestos, config_impuestos,
--    fechas_tributarias, tasas_cambio): ven gestores y contador; escriben solo gestores
alter table negocio.cobros enable row level security;
create policy cobros_leer on negocio.cobros for select using (negocio.ve_dinero(negocio_id));
create policy cobros_crear on negocio.cobros for insert with check (negocio.es_gestor(negocio_id));
create policy cobros_editar on negocio.cobros for update
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));
create policy cobros_borrar on negocio.cobros for delete using (negocio.es_gestor(negocio_id));

-- B) Solo gestores (cotizaciones, cotizacion_items, proyectos_finanzas, costos_miembro,
--    recordatorios_cobro, resumen_semanal, invitaciones, accesos_contador)
create policy cot_todo on negocio.cotizaciones for all
  using (negocio.es_gestor(negocio_id)) with check (negocio.es_gestor(negocio_id));

-- A2) Sueldo del dueño: con «Ocultar mi sueldo a los administradores» (encendida por defecto),
--     las filas de esa categoría solo las ven el dueño y el contador. Aplica a leer y a escribir.
create or replace function negocio.ve_movimiento(n uuid, cat text) returns boolean
language sql stable security definer set search_path = negocio as $$
  select case
    when cat is distinct from 'Sueldo del dueño' then negocio.ve_dinero(n)
    when (select ocultar_sueldo_admins from negocio.negocios where id = n)
      then negocio.mi_rol(n) in ('dueno','contador')
    else negocio.ve_dinero(n) end
$$;
create policy mov_leer on negocio.movimientos_negocio for select
  using (negocio.ve_movimiento(negocio_id, categoria));
create policy mov_escribir on negocio.movimientos_negocio for all
  using (negocio.es_gestor(negocio_id) and negocio.ve_movimiento(negocio_id, categoria))
  with check (negocio.es_gestor(negocio_id) and negocio.ve_movimiento(negocio_id, categoria));
-- (bolsillo_impuestos de un movimiento oculto también queda oculto: su política revisa el movimiento)

-- C) Proyectos: gestores todo; miembro los que tienen una tarea suya o horas suyas registradas
create policy proy_leer on negocio.proyectos_negocio for select using (
  negocio.es_gestor(negocio_id) or negocio.participa_en(id));

-- D) Horas: cada quien las suyas; gestores todas
create policy horas_leer on negocio.registros_horas for select using (
  negocio.es_gestor(negocio_id) or miembro_id = negocio.mi_miembro_id(negocio_id));
create policy horas_escribir on negocio.registros_horas for insert with check (
  negocio.mi_rol(negocio_id) in ('dueno','admin','miembro')
  and (negocio.es_gestor(negocio_id) or miembro_id = negocio.mi_miembro_id(negocio_id)));

-- E) Tareas: gestores todo; el miembro lee y edita solo las suyas y no puede reasignarlas
create policy tareas_leer on negocio.tareas_negocio for select using (
  negocio.es_gestor(negocio_id) or responsable_id = negocio.mi_miembro_id(negocio_id));
create policy tareas_editar_propias on negocio.tareas_negocio for update
  using (negocio.es_gestor(negocio_id) or responsable_id = negocio.mi_miembro_id(negocio_id))
  with check (negocio.es_gestor(negocio_id) or responsable_id = negocio.mi_miembro_id(negocio_id));
-- Además, un disparador impide al miembro cambiar proyecto_id, titulo o vence_en (solo estado y orden)

-- F) Borrar el negocio: solo el dueño
create policy negocio_borrar on negocio.negocios for delete using (dueno_id = auth.uid());
```

- **Clientes para el Miembro:** no se abre la tabla `clientes`. Se le da una vista `negocio.clientes_basicos` (solo `id` y `nombre`, con `security_invoker`) filtrada por sus proyectos.
- **Escalar privilegios:** un disparador en `miembros` impide que un admin se cambie el rol a `dueno`, toque la fila del dueño o se suba a sí mismo de rol.
- **Mezclar negocios:** un disparador revisa que toda referencia (`cliente_id`, `proyecto_id`…) pertenezca al mismo `negocio_id`. Es el mismo patrón que ya usa `0001` para que no se mezclen usuarios.
- **Pruebas:** se amplía `supabase/pruebas/migraciones.mjs` (PGlite, sin nube) con cuatro usuarios, uno por rol. Se verifica, por ejemplo, que el miembro recibe 0 filas de `cobros`, que el contador vencido recibe 0 de todo, que el admin no puede borrar el negocio, que un usuario de otro negocio no ve nada, que el miembro no puede reasignar una tarea y que, con «Ocultar mi sueldo» activo, el admin recibe 0 filas de «Sueldo del dueño» y el dueño y el contador sí las ven.

---

## 4. Cómo conviven los espacios en el código

### Rutas

```
src/app/
  (app)/                 ← Personal, sin cambios (/, /finanzas, /proyectos…)
  espacio/page.tsx       ← «¿Dónde trabajas hoy?»
  negocio/
    layout.tsx           ← NegocioShell: data-espacio="negocio", NegocioDataProvider, sesión obligatoria
    page.tsx             ← Inicio del negocio
    clientes/ cobros/ caja/ cotizaciones/ proyectos/ equipo/ horas/ impuestos/ configuracion/
    invitacion/[token]/  ← aceptar invitación
    crear/               ← crear negocio
```

- **Barra y menú.** `Sidebar` y `MobileNav` se reutilizan, pero ya no importan `MAIN_NAV` directamente: reciben los ítems por props. `nav.ts` exporta `NAV_PERSONAL` (lo de hoy) y `NAV_NEGOCIO`, este último filtrado por rol (el Miembro no ve Cobros, Caja ni Cotizaciones). En ambos menús aparece **«Cambiar de espacio»** → `/espacio`.
- **Señal de espacio.** El layout de Negocio pone `data-espacio="negocio"` en su contenedor raíz y muestra la etiqueta «Negocio» en el encabezado.

### Almacenamiento separado

| | Personal | Negocio |
|---|---|---|
| Fuente | `localStorage lifeos:*` + IndexedDB `lifeos-archivos` (+ copia en la nube opcional, solo del dueño) | Supabase, esquema `negocio` |
| Caché sin conexión | — | IndexedDB **`poku-negocio-<negocioId>`** (nombre distinto, nunca `lifeos`) |
| Proveedor React | `DataProvider` (hoy) | `NegocioDataProvider` (nuevo), montado **solo** en `negocio/layout.tsx` |
| Demo | `demoAdapter` | `negocioDemoAdapter` (en memoria) |

### Cómo se garantiza que nada lea del espacio equivocado

1. **Árboles separados.** `DataProvider`, los almacenes `crearAlmacen("lifeos:…")`, `Gamificacion`, `GlobalSearch` y los avisos personales solo se montan en `(app)/layout.tsx`. `NegocioShell` monta sus propias versiones. Si un componente de Negocio llamara a `useData()` de Personal, fallaría al instante: no hay proveedor arriba y el hook ya lanza error en ese caso.
2. **Fronteras de importación con ESLint** (`no-restricted-imports` en `eslint.config.mjs`):
   - `src/modules/negocio/**` y `src/app/negocio/**` no pueden importar `@/lib/store/*`, `@/lib/almacenLocal`, `@/lib/sync/*`, `@/services/localAdapter`, `@/services/demoAdapter` ni `@/modules/(finance|habits|…)/**`.
   - Al revés, nada de Personal puede importar `@/modules/negocio/**` ni `@/lib/negocio/**`.
   - Lo compartido queda en `@/components/ui`, `@/components/asistentes`, `@/utils` y `@/lib/monedas`, que son puros: sin estado ni almacenamiento.
3. **Centavo con dos cerebros.** Se crea un endpoint nuevo, `/api/negocio/centavo`, que exige sesión y valida en el servidor que el usuario sea gestor del negocio. Arma el resumen **desde la base de datos**, no desde lo que mande el navegador. El `/api/centavo` personal no cambia.
4. **Búsqueda, gráficas y notificaciones** tienen su propia instancia por espacio. Las notificaciones push de Negocio usan una etiqueta `espacio: "negocio"` y su propio almacén de suscripción. Un aviso de cobro nunca aparece en la lista de Personal.

### Tests que lo verifican

- **Unitarios (vitest):**
  - Montar las páginas de Negocio sin `DataProvider` y comprobar que funcionan.
  - Recorrer `localStorage` después de usar Negocio en demo y comprobar que no se escribió ninguna clave `lifeos:*`. Y al revés: usar Personal y comprobar que no se creó ninguna base `poku-negocio-*`.
- **Fronteras:** `npm run lint` falla si se cruza un import.
- **RLS:** las pruebas de §3 en `npm run test:db`.
- **Tokens:** un test lee el CSS compilado y las clases usadas en `src/modules/(personal)` y comprueba que `cobalt` y `status-*` solo aparecen bajo `[data-espacio="negocio"]` o en `src/modules/negocio`.
- **Navegador:** con el usuario en «solo negocio», abrir `/`, `/finanzas` y `/configuracion` por URL tiene que redirigir a `/negocio`.

### Paleta Cobalto en el código

- `asistentes.css` → `--char-cobalt`, `-shade`, `-soft`, `-soft-shade`, `-ink`.
- `globals.css` → `--status-ok|warn|late` con sus versiones `-soft` y `-ink`, y el remapeo:

```css
[data-espacio="negocio"] {
  --color-brand: var(--char-cobalt);
  --color-accent: var(--char-cobalt);
  /* En el código --color-brand-soft es un color de TEXTO (verde oscuro #126f35: ingresos, toasts
     de éxito). Por eso en Negocio apunta a cobalt-ink, no a cobalt-soft (decidido el 28 nov 2026:
     cobalt-soft como texto daría ≈1,2:1). Los fondos suaves de Negocio usan --char-cobalt-soft directo. */
  --color-brand-soft: var(--char-cobalt-ink);
}
```

**Solo se remapean tokens de interfaz.** `--char-lime*` y los demás `--char-*` no se tocan, así que los personajes quedan idénticos en los dos espacios. Como Tailwind v4 compila `bg-brand` a `var(--color-brand)`, los mismos componentes se pintan de cobalto **sin duplicarlos**, y las gráficas también (`--serie-1` = `var(--color-brand)`).

- **Contraste (calculado con la fórmula WCAG):**

| Par | Contraste |
|---|---|
| ink sobre cobalto | **5,32:1** (el documento de la paleta dice 5,6; igual pasa AA) |
| cobalt-ink sobre cobalt-soft | 7,95:1 |
| status-warn-ink sobre warn-soft | 6,06:1 |
| status-late-ink sobre late-soft | 6,15:1 |
| status-ok-ink sobre ok-soft | 5,88:1 |
- **Modo oscuro** (sí existe: `[data-theme="dark"]`). Propuesta inicial, a validar a 4,5:1 o más:

| Token | Claro | Oscuro (propuesta) |
|---|---|---|
| `--char-cobalt-soft` | `#dfe8ff` | `#16234d` |
| `--char-cobalt-ink` | `#1e3a9e` | `#b9cbff` (sobre `#16234d` da 9,44:1) |
| `--status-*-soft` | — | versiones oscuras, con su `-ink` claro |

---

## 5. Autenticación

- **Personal:** sigue sin cuenta.
- **Negocio:** exige sesión de Supabase Auth.
  - Métodos: **enlace mágico** (ya existe con `signInWithOtp` en `TarjetaSincronizacion`) y **Google** (OAuth de Supabase).
  - La contraseña de `/login` se mantiene para quien ya la usa.
  - La sesión de Negocio **no enciende** la sincronización de Personal. Son dos decisiones separadas aunque sea la misma cuenta.

### Flujo de invitación

1. El dueño o un admin toca **Invitar** y elige el rol. Opcionalmente escribe un correo.
2. El servidor crea la invitación, guarda el **hash** del token y devuelve el enlace `https://…/negocio/invitacion/<token>`.
   - **Por enlace:** se copia o se abre en WhatsApp (`wa.me`) con el texto listo. Lo envía la persona.
   - **Por correo:** queda **preparado pero apagado** (no hay dominio todavía). El campo `correo` de la invitación existe y el envío vive detrás de `NEGOCIO_INVITACION_CORREO=1`. Para activarlo después basta configurar el SMTP propio en Supabase y esa variable.
3. Quien recibe el enlace lo abre, inicia sesión (enlace mágico o Google) y ve «Te invitaron a *Estudio X* como *Miembro*» con el botón **Aceptar**.
4. Una función del servidor (`negocio.aceptar_invitacion(token)`, `security definer`) valida el token, que no haya vencido y, si había correo, que coincida con el de la sesión. Luego crea la fila en `miembros` y marca la invitación como usada.
5. El dispositivo queda en «solo negocio» según la regla C3 y abre `/negocio`.
6. Contador: es el mismo flujo con rol `contador`, más `vence_en` obligatorio. Revocarlo corta el acceso en la siguiente consulta, porque la RLS lo revisa en vivo.

### «¿Dónde trabajas hoy?»

- Se muestra al abrir si la persona tiene al menos un negocio y no marcó «Recordar mi elección».
- La elección se guarda en `localStorage poku:espacio` (`personal` · `negocio` · `solo-negocio`). Es solo una preferencia del dispositivo: no contiene datos.
- Si la persona nunca creó un negocio, la app abre Personal como hoy. «Mi negocio» aparece como tarjeta para crear uno, desde el menú.

---

## 6. Modo sin conexión del negocio

| Se puede sin conexión | Requiere conexión |
|---|---|
| Ver todo lo que ya se cargó (caché IndexedDB) | Aceptar invitaciones, iniciar sesión |
| Registrar movimientos, abonos, horas, check-in, tareas | Invitar, cambiar roles, dar acceso al contador |
| Armar el mensaje de cobro y abrir WhatsApp (funciona si WhatsApp tiene red) | Generar el resumen semanal de Centavo |
| Crear y editar cotizaciones en borrador | Consultar la TRM del día |
| Cronómetro de horas | Exportar el PDF con el logo, si aún no está en caché |

- **Motor.** Se reutiliza la **lógica** de `src/lib/sync/motor.ts` (bandeja de salida, lotes, reintentos con espera creciente, traída incremental por `updated_at`) en una instancia **separada**, `src/lib/negocio/sync/`. No comparte estado ni almacenamiento con la de Personal.
- **Conflictos:**
  - Filas normales: gana el cambio más reciente, y `updated_at` lo pone el servidor.
  - `pagos_cobro`, `registros_horas`, `checkins`, `bolsillo_impuestos`: **solo se agregan**, nunca se editan, así que no hay choque.
  - Estado del cobro: lo **recalcula el servidor** a partir de los pagos. Nunca se sube calculado desde el dispositivo.
  - Si la RLS rechaza un cambio hecho sin conexión (por ejemplo, porque te quitaron el rol mientras tanto), el cambio se muestra en «No se pudo guardar» con la opción de descartarlo. Nunca se pierde en silencio.
- **Borrados:** borrado suave con `deleted_at` y purga a los 30 días, igual que en Personal.

---

## 7. Costos estimados de Supabase

Supuestos:

- Unos 3 usuarios activos por negocio.
- Unos 5 MB de datos por negocio al año.
- Logos, QR y PDF en Storage, unos 20 MB por negocio.
- Sincronización cada 60 s mientras la app está abierta.

**Precios de referencia de Supabase según lo que conozco: hay que verificarlos en supabase.com/pricing antes de decidir.**

| Negocios | MAU | Base de datos | Storage | Plan sugerido | Costo mensual aprox. (USD) |
|---|---|---|---|---|---|
| **100** | ~300 | < 1 GB | ~2 GB | Pro (el gratuito pausa el proyecto si no hay actividad, no sirve para clientes reales) | **~$25** |
| **1.000** | ~3.000 | ~5 GB | ~20 GB | Pro + cómputo Small | **~$40–60** |
| **10.000** | ~30.000 | ~50 GB | ~200 GB | Pro + cómputo Medium + disco y storage extra | **~$150–250** |

Costos aparte que hay que sumar:

- **Correo** (invitaciones y enlaces mágicos): el SMTP incluido en Supabase tiene un límite bajo, así que hace falta uno propio (por ejemplo, Resend o Postmark). Va desde gratis hasta unos ~$20 al mes en 10.000 negocios.
- **Centavo (Claude):** son unas 4 llamadas por negocio al mes para el resumen semanal, de unos 3.000 tokens de entrada y 800 de salida cada una. En 10.000 negocios son unos 40.000 resúmenes al mes. El costo exacto lo calculo con los precios vigentes antes de la Fase N7.
- **Vercel:** sin cambios relevantes hasta los miles de negocios.

---

## 8. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Se filtra dinero al rol Miembro | Las tablas de dinero van separadas, la RLS se aplica en la base de datos (no en la interfaz) y hay pruebas por rol en `test:db`. |
| Un componente de Personal lee datos de Negocio, o al revés | Árboles de proveedores separados, fronteras de ESLint y tests de almacenamiento (§4). |
| Escalada de privilegios (un admin se vuelve dueño) | Disparador en `miembros` + funciones `security definer` con `search_path` fijo. |
| Enlaces de invitación reenviados | Uso único, vencen a los 7 días, se guarda solo el hash, se pueden revocar y el correo se valida si se indicó. |
| Contador con acceso eterno | `vence_en` obligatorio, revisado en vivo por la RLS, y aviso al dueño 3 días antes. |
| Mensajes de cobro con tono agresivo o enviados sin permiso | Tres tonos revisados con el copy «sin culpa». La app solo abre `wa.me`: siempre envía la persona. |
| Fechas tributarias desactualizadas | Plantilla editable por año, aviso «no reemplaza a tu contador» y nada escrito en el código. |
| Falla la fuente de la TRM | Se usa la última tasa guardada con su fecha visible («TRM del 26 nov») y se puede editar a mano. |
| Las claves terminan en el repositorio | Solo en `.env.local` y en Vercel. Se agregan `gitleaks` o un chequeo previo al commit, y `service_role` solo en funciones del servidor. |
| Datos personales de clientes (Habeas Data, Ley 1581) | El **dueño del negocio es el responsable** del tratamiento de los datos de sus clientes y **Poku Poku es el encargado**. Al crear el negocio se acepta un texto que lo explica (se guarda la fecha y la versión en `negocios`). **Borrador: lo revisas tú antes de publicarlo.** Además: mínimos campos, NIT o cédula opcional y borrado del cliente con todos sus datos. |
| El remapeo de color rompe a los personajes | Revisión uno por uno y capturas comparativas Personal vs Negocio. |
| Crece el costo de sincronización | Traída incremental, Realtime solo para la cartera si hace falta, e índices `(negocio_id, updated_at)`. |

---

## 9. Plan de fases (una rama por fase, tu visto bueno entre cada una)

| Fase | Rama | Contenido | Esfuerzo aprox. |
|---|---|---|---|
| **N1 · Base** | `negocio/n1-base` | Esquema `negocio` + RLS + pruebas · **exponer el esquema `negocio` en Supabase (Settings → API → Exposed schemas), documentado en el README** · tokens Cobalto · `/espacio` · crear negocio con **aceptación del tratamiento de datos** · login (enlace mágico + Google) · invitaciones por enlace y WhatsApp (correo preparado, apagado) · roles · `NegocioShell` con navegación por rol · fronteras de ESLint · modo «solo negocio» · demo base | **8–10 días** |
| **N2 · Clientes y cobros** | `negocio/n2-cobros` | Clientes · botón «Cobrar» (`wa.me` + Bre-B o QR) · recordatorios en tres tonos · abonos y pagado · semáforo de cartera | **6–8 días** |
| **N3 · Caja, impuestos y sueldo** | `negocio/n3-caja` | Caja a 30, 60 y 90 días con alertas · bolsillo de impuestos · fechas tributarias con plantilla y recordatorios de Tic · sueldo del dueño sugerido | **6–7 días** |
| **N4 · Cotización a cobro** | `negocio/n4-cotizaciones` | Cotizaciones y PDF con marca (jsPDF ya está instalado) · flujo de estados → proyecto → cobro · horas con cronómetro · rentabilidad | **8–10 días** |
| **N5 · Equipo** | `negocio/n5-equipo` | Mis tareas · check-in · racha y logros del equipo (sin rankings) | **4–5 días** |
| **N6 · Dólares** | `negocio/n6-usd` | Montos en USD, tasa usada y COP recibido · TRM sugerida · diferencia cambiaria en reportes | **4–5 días** |
| **N7 · Centavo y contador** | `negocio/n7-centavo` | Resumen del lunes y mensajes aprobados uno por uno · exportación Alegra y Siigo · acceso del contador con vencimiento | **6–8 días** |

En total son unos **42–53 días** de trabajo. Cada fase cierra con:

- la lista de lo hecho,
- cómo probarlo en `?demo=1&espacio=negocio`,
- capturas Personal vs Negocio,
- y lo que quedó pendiente.

### Detalles que ya dejo definidos

- **TRM (N6).** Fuente oficial: el conjunto de datos abierto «Tasa de Cambio Representativa del Mercado» de la Superintendencia Financiera en datos.gov.co (API Socrata). Se consulta una vez al día desde el servidor y se guarda en `tasas_cambio`. Si falla, se usa la última tasa con su fecha y la persona puede escribir la suya.
- **Exportación (N7).** Un CSV o XLSX (`write-excel-file` ya está instalado) por tipo de dato. Columnas propuestas para movimientos: `Fecha (DD/MM/AAAA) · Tipo · Tercero · NIT/Cédula · Concepto · Categoría · Centro de costo (proyecto) · Moneda · Valor · Tasa · Valor COP · Referencia`. Antes de cerrar N7 hay que **validarlas contra las plantillas oficiales de importación de Alegra y de Siigo**, que no tengo a mano y pueden cambiar. Las documento cuando las tenga.
- **Fuera de alcance:** facturación electrónica DIAN, nómina (las calculadoras de la ampliación C son estimados), inventario avanzado (códigos de barras, multibodega), chat, pagos reales y la API de WhatsApp Business. El inventario **básico** entra en C5 (anexo C, D1).

---

## 10. Modo demo del negocio (`?demo=1&espacio=negocio`)

- Todo en memoria (`negocioDemoAdapter`). No toca Supabase ni `localStorage`, y no pide login.
- **Estudio Ejemplo:** estudio de diseño, moneda COP, llave Bre-B de ejemplo.
- **3 miembros:**
  - Dueña: «Ana».
  - Admin: «Leo».
  - Miembro: «Sofi».
  - Un selector de demo permite **ver la app como cada rol**, para probar los permisos.
- **5 clientes**, con cobros en todos los estados del semáforo:
  - Café La Loma: al día.
  - Ferretería Norte: vence en 4 días (ámbar).
  - Clínica Sonrisa: 12 días vencido (rojo, «1–30 días»).
  - Tienda Mora: 45 días vencido (rojo, «más de 30 días»).
  - Studio US: cobro en USD.
- 2 proyectos activos con tareas y horas, una cotización en cada estado, gastos fijos (arriendo, software, nómina) para que la caja proyectada muestre una alerta, bolsillo de impuestos con saldo, y un resumen semanal de ejemplo.
- `?demo=0` sale del demo, igual que hoy.

---

## 11. Decisiones (28 nov 2026)

- **P1:** opción (a). Si el empleado ya usa Personal en ese dispositivo, lo conserva y usa el selector de espacios. Solo los dispositivos sin datos personales quedan en «solo negocio».
- **P2:** Brote (lima) en la tarjeta de Personal y Tuerca (cobalto) en la de Mi negocio.
- **P3:** C1–C5 aprobados como estaban propuestos.
- **P4:** no hay dominio por ahora. En N1 las invitaciones van solo por enlace y WhatsApp. El envío por correo queda preparado para activarlo después (§5).
- **P5:** el mismo proyecto de Supabase, separado por el esquema `negocio`.

### Correcciones aplicadas al plan

1. **Remapeo de color:** solo tokens de interfaz; `--char-lime` no se remapea. `--color-brand-soft` → `--char-cobalt-ink`, porque en el código es color de texto (ver §4; lo decidimos después de revisar su uso).
2. **Tareas:** `tareas_editar_propias` lleva `with check` (el miembro no puede reasignar `responsable_id`) y se agrega `tareas_leer` para el miembro.
3. **Proyectos:** el miembro ve los proyectos donde tiene tareas **o** horas registradas (`negocio.participa_en`).
4. **`mi_miembro_id`** filtra `deleted_at is null`.
5. **Sueldo del dueño:** opción «Ocultar mi sueldo a los administradores», encendida por defecto. Va en la RLS (`negocio.ve_movimiento`) y tiene su prueba en `test:db`.
6. **N1** incluye exponer el esquema `negocio` en Supabase (Settings → API → Exposed schemas), documentado en el README.
7. **Tratamiento de datos:** el dueño es el responsable y Poku Poku el encargado. Texto de aceptación al crear el negocio, pendiente de tu revisión antes de publicarlo.

**Parada obligatoria después de N3** para probar con negocios reales antes de N4.
