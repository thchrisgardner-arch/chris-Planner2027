# Poku Poku Negocio · Anexo C: productos y servicios (Fase C0)

> **Aprobado el 28 nov 2026** con las propuestas de D1–D8 tal como están (§0). D7: no hay correcciones pendientes registradas; si aparecen, van en su propia rama.
>
> **Estado:** C1 hecha (rama `negocio/c1-modulos`, migraciones 1004 y 1005). C2 hecha (rama `negocio/c2-herramientas`, migración 1006). C3 hecha (rama `negocio/c3-fiado`, migración 1007). C4 quedó reemplazada por D1 (anexo D). C5 hecha (rama `negocio/c5-inventario`, migración 1013): inventario básico, proveedores y deudas, productos en las ventas y alerta de Centavo. Sigue N4 con tu visto bueno.
> Amplía `PLAN-ARQUITECTURA.md` (N1–N7). Todo lo que no se dice aquí sigue igual: esquema `negocio`, patrones RLS A–F, paleta Cobalto solo bajo `[data-espacio="negocio"]`, Personal separado, claves solo en `.env.local` y Vercel, y la app **nunca mueve dinero**.
> **Base:** rama `negocio/n3-caja` (aún sin fusionar en `main`, PR #1). La rama de este anexo es `negocio/c0-ampliacion`.

---

## 0. Puntos que chocan con lo aprobado (necesito tu decisión)

| # | Qué pide la ampliación | Qué dice el plan o el código hoy | Propuesta |
|---|---|---|---|
| **D1** | Inventario y proveedores (C5). | El plan aprobado deja **inventario fuera de alcance** (§9). | Inventario **básico** entra (sin códigos de barras ni multibodega). La nómina sigue fuera: las calculadoras 6–8 son **estimados**, no liquidan nómina ni generan desprendibles. Actualizo §9 del plan al aprobar. |
| **D2** | `parametros_legales` editable desde un «panel de administración». | Hoy no existe ningún rol por encima del dueño del negocio. | Un esquema nuevo **`referencia`**, global, con una tabla `admins_plataforma` (las personas de Poku Poku). El panel es `/negocio/admin/parametros` y solo lo ve quien esté en esa tabla. El primer admin se agrega a mano con SQL en Supabase; no hay pantalla para nombrar admins. |
| **D3** | Calculadoras 1, 2, 3, 5 y 9 **sin login**, para `pokupokuweb`. «Nada quemado en el código». | Sin login no hay sesión de Supabase. | La tabla `referencia.parametros_legales` se puede **leer sin sesión** (rol `anon`, solo lectura). Los componentes reciben los parámetros **como props** y no saben de dónde vienen: en la app los trae `NegocioDataProvider`; en la web, una lectura pública. El demo usa una copia generada desde la tabla, con su fecha visible. |
| **D4** | El Miembro con «Puede registrar ventas» crea **abonos de fiado**, pero **no ve cartera**. | Para abonar hay que elegir a quién. | El Miembro elige el fiado desde una lista con **nombre del cliente y concepto, sin montos ni saldos** (función `fiados_para_abono`). Escribe lo que le entregan; el saldo lo ve el dueño. ¿Te sirve así, o el Miembro debe ver el saldo pendiente para decírselo al cliente? |
| **D5** | El Miembro «puede CREAR ventas y abonos de fiado». | No dice si puede **crear un fiado nuevo** ni **crear clientes**. | Propongo que **sí** pueda crear fiados y clientes rápidos (nombre + WhatsApp), porque en mostrador es lo normal. El tope de fiado lo protege: si un fiado pasa el tope, se rechaza con «Pídele a Ana que lo autorice», sin mostrar cifras. |
| **D6** | Valores legales «por año». | Varios cambian **a mitad de año**: recargo dominical (1 de julio), jornada máxima (15 de julio), tasa de usura (cada mes). | La tabla guarda **vigencia por fechas** (`vigente_desde`, `vigente_hasta`), no solo el año. Cada cálculo pide el valor **vigente en la fecha** que se calcula. |
| **D7** | Prompt de esta ampliación: «N1–N3 construidas, con las correcciones de la última revisión pendientes». | No tengo registro de esa revisión en esta conversación ni en el repositorio. | ¿Me pasas esas correcciones? Las hago en su propia rama **antes de C1**, para no mezclarlas con la ampliación. |
| **D8** | «Salir del gota a gota» (C6). | Es una deuda informal, a veces personal del dueño. Ningún patrón actual la protege lo suficiente. | Patrón nuevo **H · solo el dueño**: ni el admin ni el contador la ven. Si la deuda es personal, el lugar natural sería Personal; lo dejamos en Negocio como pediste, pero privado. |

---

## 1. Tablas nuevas, relaciones y RLS

Convenciones de siempre: `id uuid`, `negocio_id` con `on delete cascade`, `created_at` / `updated_at` / `deleted_at`, `creado_por`, dinero en `bigint` en centavos, disparador `mismo_negocio` en toda referencia.

### 1.1 Esquema `referencia` (global, sin `negocio_id`)

| Tabla | Campos | RLS |
|---|---|---|
| **parametros_legales** | `clave` (ej. `smlmv`), `vigente_desde date`, `vigente_hasta date null`, `valor numeric`, `unidad` (`cop` · `pct` · `uvt` · `horas` · `dias` · `factor`), `descripcion`, `fuente_nombre`, `fuente_url`, `fuente_fecha`, `verificado_por`, `verificado_en`, `notas`. Única por `(clave, vigente_desde)`. | **I** |
| **tarifas_medio_pago_ref** | `medio` (`efectivo` · `nequi` · `breb` · `tarjeta` · `link_pago` · `otro`), `nombre`, `pct`, `fijo` (COP), `iva_sobre_comision bool`, `fecha_referencia`, `fuente`. **No son legales**: son referencias de mercado que cambian seguido. | **I** |
| **temporadas_plantilla** | `clave` (`carnaval` · `precarnaval` · `escolar` · `mitad_anio` · `navidad`), `nombre`, `descripcion`, `regla_fecha` (texto: ej. «Carnaval: sábado a martes antes del Miércoles de Ceniza»), `orden`. Las fechas de cada año se calculan o se escriben; no van quemadas. | **I** |
| **admins_plataforma** | `user_id` (PK), `agregado_en`. | Solo la lee la función `es_admin_plataforma()`. Nadie la escribe desde la app. |

Función de lectura: `referencia.parametro(clave text, fecha date) returns numeric`, que devuelve el valor vigente en esa fecha o un error claro si no existe («Falta el SMLMV vigente para 2027. Avísale al equipo de Poku Poku»). **Ningún cálculo sigue con un valor por defecto si falta el parámetro.**

### 1.2 Cambios a tablas existentes

| Tabla | Cambio |
|---|---|
| **negocios** | `tipo_venta text not null default 'servicios' check (in 'productos','servicios','ambos')` (los negocios ya creados quedan como servicios). `modulos_activos jsonb not null`, con valores iniciales según `tipo_venta` (§1.5). El `tipo` actual (agencia, estudio…) se amplía con `tienda`, `comidas`, `catalogo` y `artesanias`. |
| **miembros** | `puede_vender boolean not null default false`. Solo lo cambian el dueño o un admin; `proteger_miembros` impide que el Miembro se lo active a sí mismo. Solo tiene efecto con rol `miembro` (dueño y admin ya pueden vender). |
| **clientes** | `tope_fiado bigint null`, en centavos COP. Lo ven y editan solo los gestores; lo revisa un disparador al crear un fiado. |
| **movimientos_negocio** | Categorías nuevas creadas por el servidor: «Ventas», «Abonos de fiado» y «Pago a proveedor». |

### 1.3 Tablas nuevas en `negocio`

| Tabla | Fase | Campos principales | RLS |
|---|---|---|---|
| **tarifas_medio_pago** | C2 | `medio`, `pct`, `fijo`, `iva_sobre_comision`. Si el negocio corrige una tarifa de referencia, se guarda aquí. | **B** |
| **calculos_guardados** | C2 | `calculadora` (clave), `nombre` («Precio del almuerzo ejecutivo»), `entradas jsonb`, `resultado jsonb`, `producto_id null`. Es el «Guardar en mi negocio» mientras no existan productos (C5). | **B** |
| **fiados** | C3 | `cliente_id`, `concepto`, `total`, `num_cuotas null` (null = «cuando pueda»), `frecuencia` (`semanal` · `quincenal` · `mensual` · `libre`), `fecha_inicio`, `estado` (`abierto` · `pagado` · `anulado`, lo pone el servidor), `venta_id null`, `anulado_en`, `anulado_por`, `motivo_anulacion`. Solo COP. | **G** |
| **abonos_fiado** | C3 | `fiado_id`, `monto`, `fecha`, `medio_pago`, `movimiento_id`, `anulado_en`, `anulado_por`, `motivo_anulacion`. **Solo se agregan filas.** | **G** |
| **ventas** | C4 | `vendida_en timestamptz`, `monto`, `medio_pago`, `cliente_id null`, `nota`, `movimiento_id`, `anulada_en`, `anulada_por`, `motivo_anulacion`. Solo COP. | **G** |
| **venta_items** | C4/C5 | `venta_id`, `producto_id`, `cantidad numeric(10,2)`, `precio_unitario`. **Sin costo.** | **G** (sigue a su venta) |
| **venta_items_costo** | C5 | `venta_item_id` (PK), `costo_unitario`. Es la foto del costo al vender, guardada aparte para que el Miembro nunca la reciba. La escribe un disparador. | **B** |
| **cierres_caja** | C4 | `fecha`, `esperado_efectivo` (lo calcula el servidor), `contado_efectivo`, `diferencia` (generada), `nota`, `cerrado_por`. Única por `(negocio_id, fecha)`. | **A** |
| **productos** | C5 | `nombre`, `foto_path`, `precio`, `unidad`, `existencias numeric(12,2)` (las pone el servidor), `minimo`, `activo`. | Gestores VCEB · contador V · Miembro vendedor **V** (nombre, precio, existencias) |
| **productos_costo** | C5 | `producto_id` (PK), `costo`. Puede venir de la calculadora 1. | **B** |
| **movimientos_inventario** | C5 | `producto_id`, `tipo` (`entrada` · `venta` · `ajuste` · `anulacion`), `cantidad`, `venta_id null`, `nota`. **Solo se agregan filas**; un disparador actualiza `productos.existencias`. | Gestores · contador V |
| **proveedores** | C5 | `nombre`, `whatsapp` (E.164), `notas`. | **B** + contador V |
| **deudas_proveedor** | C5 | `proveedor_id`, `concepto`, `monto`, `vence_en`, `pagado_en`, `movimiento_id`. Al marcarla pagada se crea el gasto «Pago a proveedor». | **A** |
| **temporadas** | C6 | `plantilla_clave null`, `nombre`, `fecha_inicio`, `fecha_fin`, `compra_mercancia`, `personal_extra jsonb` (personas, días, tipo de día), `caja_necesaria`, `notas`. | **B** |
| **deudas_informales** | C6 | `alias_acreedor` (sin nombre real obligatorio), `monto_recibido`, `cuota`, `frecuencia`, `num_cuotas`, `fecha_inicio`, `estado`. | **H** |
| **pagos_deuda_informal** | C6 | `deuda_id`, `monto`, `fecha`. Solo se agregan filas. | **H** |

### 1.4 Relaciones (lo nuevo)

```
referencia: parametros_legales · tarifas_medio_pago_ref · temporadas_plantilla · admins_plataforma
                  │ (lectura, también sin sesión)
negocios ─┬─ tarifas_medio_pago · calculos_guardados · temporadas · cierres_caja
          ├─ clientes (+ tope_fiado) ─┬─ fiados ── abonos_fiado ──→ movimientos_negocio ──→ bolsillo_impuestos
          │                           └─ ventas (cliente opcional)
          ├─ ventas ─┬─ venta_items ── venta_items_costo
          │          └──────────────→ movimientos_negocio («Ventas») ──→ bolsillo_impuestos
          ├─ productos ─┬─ productos_costo
          │             └─ movimientos_inventario (venta_items los generan)
          ├─ proveedores ── deudas_proveedor ──→ movimientos_negocio («Pago a proveedor»)
          └─ deudas_informales ── pagos_deuda_informal        (solo el dueño)
```

- **Venta → ingreso.** Cada venta crea su movimiento «Ventas» con un disparador `security definer`, porque el Miembro no puede escribir movimientos. El bolsillo de impuestos lo aparta el disparador que ya existe (`apartar_impuestos`, 1003).
- **Abono → ingreso.** Igual: cada abono crea «Abonos de fiado». El fiado en sí **no es ingreso** hasta que llega la plata (criterio de caja, igual que en cobros).
- **Anular.** La anulación marca la fila (`anulado_en`, `anulado_por`, motivo), borra su movimiento (y con él su bolsillo, que ya va en cascada) y, si había productos, crea un movimiento de inventario `anulacion` que los devuelve. La fila anulada **nunca se borra**: queda como registro.
- **Cartera.** Los fiados abiertos suman al semáforo con la misma regla de color (C2 del plan): verde = al día, ámbar = cuota en ≤ 7 días, rojo = cuota vencida, con los días de mora en texto.
- **Caja proyectada.** Las cuotas pendientes de cada fiado entran como ingresos esperados en su fecha. Las cuotas vencidas entran a 7 días y marcadas como riesgo (la misma regla de los cobros). Los fiados «cuando pueda» **no se proyectan**: se muestran aparte («Te deben $X sin fecha»). Las deudas con proveedores entran como gastos en su fecha de vencimiento.

### 1.5 Módulos

`modulos_activos` guarda, por cada módulo, si está encendido:

| Clave | Productos | Servicios | Las dos |
|---|---|---|---|
| `herramientas` | ✔ | ✔ | ✔ |
| `fiado` | ✔ | ✔ | ✔ |
| `caja_dia` | ✔ | — | ✔ |
| `inventario` | ✔ | — | ✔ |
| `servicios` (cotizaciones, horas, rentabilidad: N4) | — | ✔ | ✔ |
| `temporada` | ✔ | ✔ | ✔ |

- **Siempre encendidos, no se pueden apagar:** Inicio, Clientes, Cobros, Caja, Impuestos, Equipo y Mi negocio. Son la base de todo y apagarlos dejaría cálculos sin datos.
- Cambiar `tipo_venta` **propone** los módulos de ese tipo, pero no apaga a la fuerza lo que la persona encendió a mano.
- **Apagar un módulo esconde pantallas, no borra datos.** La RLS no depende de los módulos: si lo vuelves a encender, todo sigue ahí.
- `NAV_NEGOCIO` gana un campo `modulo` y se filtra por **módulo activo y por rol** (`navegacionNegocio(rol, modulos)`).

### 1.6 Patrones RLS nuevos (se suman a A–F)

```sql
-- Funciones de ayuda nuevas
create or replace function negocio.hoy() returns date
language sql stable as $$ select (now() at time zone 'America/Bogota')::date $$;

create or replace function negocio.puede_vender(n uuid) returns boolean
language sql stable security definer set search_path = negocio as $$
  select negocio.es_gestor(n) or exists (
    select 1 from negocio.miembros m
    where m.negocio_id = n and m.user_id = auth.uid() and m.activo and m.deleted_at is null
      and m.rol = 'miembro' and m.puede_vender)
$$;

-- G) Venta de mostrador (ventas, venta_items, fiados, abonos_fiado)
--    Crear: gestores y Miembro vendedor, siempre a su nombre.
--    Leer: gestores y contador todo; el Miembro vendedor solo lo suyo de HOY (hora de Colombia).
--    Editar o borrar: NADIE desde la tabla. Anular solo con la función anular_*.
create policy ventas_crear on negocio.ventas for insert with check (
  negocio.puede_vender(negocio_id) and creado_por = auth.uid());
create policy ventas_leer on negocio.ventas for select using (
  negocio.ve_dinero(negocio_id)
  or (negocio.puede_vender(negocio_id) and creado_por = auth.uid()
      and (created_at at time zone 'America/Bogota')::date = negocio.hoy()));
-- Sin políticas de update ni delete. Un disparador además rechaza cualquier update
-- que no venga de anular_venta (misma técnica que la bandera negocio.recalculando de 1002).

create or replace function negocio.anular_venta(p_venta uuid, p_motivo text) returns void
language plpgsql security definer set search_path = negocio as $$ ... $$;
-- Revisa es_gestor del negocio de la venta, exige motivo, marca anulada_en/anulada_por,
-- borra su movimiento y devuelve el inventario. Igual: anular_abono, anular_fiado.

-- H) Solo el dueño (deudas_informales, pagos_deuda_informal)
create policy deuda_dueno on negocio.deudas_informales for all
  using (negocio.mi_rol(negocio_id) = 'dueno') with check (negocio.mi_rol(negocio_id) = 'dueno');

-- I) Referencia global (esquema referencia): lectura pública, escritura solo admins de plataforma
create policy param_leer on referencia.parametros_legales for select to anon, authenticated using (true);
create policy param_escribir on referencia.parametros_legales for all to authenticated
  using (referencia.es_admin_plataforma()) with check (referencia.es_admin_plataforma());
```

- **Elegir fiado o cliente sin ver dinero (D4, D5).** El Miembro vendedor no lee `fiados` ni `clientes` completos. Usa dos funciones `security definer`: `fiados_para_abono(negocio)`, que devuelve `id`, nombre del cliente y concepto, y `clientes_para_venta(negocio)`, que devuelve `id` y nombre. Para crear un cliente rápido usa `crear_cliente_rapido(negocio, nombre, whatsapp)`.
- **Tope de fiado.** Un disparador al crear el fiado suma lo que el cliente ya debe y compara con `tope_fiado`. Si se pasa, rechaza con un mensaje sin cifras.
- **Pruebas en `test:db`** (se suman a las 119). Entre otras:
  - el Miembro sin `puede_vender` no puede crear ventas;
  - el Miembro vendedor crea una venta a su nombre, pero no a nombre de otro;
  - ve sus ventas de hoy y recibe 0 filas de las de ayer o de otro vendedor;
  - recibe 0 filas de `movimientos_negocio`, `cierres_caja`, `productos_costo` y `venta_items_costo`, y 0 de la cartera;
  - no puede editar ni borrar su propia venta, y tampoco puede anularla;
  - el admin anula, queda `anulada_por`, desaparece el movimiento y su bolsillo, y vuelve el inventario;
  - un fiado que pasa el tope se rechaza;
  - el abono anulado no cuenta en el saldo;
  - una venta de las 11:30 p. m. hora de Colombia cuenta como «hoy» (prueba de zona horaria);
  - el admin y el contador reciben 0 filas de `deudas_informales`;
  - un usuario sin sesión lee `parametros_legales` pero no puede escribir; un dueño cualquiera tampoco puede escribir.

---

## 2. Cambios a la matriz de permisos

Se suman a la tabla del §2 del plan. «Miembro vendedor» = Miembro con «Puede registrar ventas».

| Recurso | Dueño | Administrador | Miembro | Miembro vendedor | Contador |
|---|---|---|---|---|---|
| Caja de herramientas (calculadoras) | ✔ | ✔ | ✔ (sin guardar en el negocio) | ✔ (sin guardar) | ✔ (sin guardar) |
| Cálculos guardados | VCEB | VCEB | — | — | — |
| Tarifas de medios de pago del negocio | VCEB | VCEB | — | — | V |
| Ventas | VC · **anular** | VC · **anular** | — | **C · V solo las suyas de hoy** | V |
| Fiados y abonos | VC · **anular** | VC · **anular** | — | **C · V solo los suyos de hoy** · elegir fiado sin montos | V |
| Tope de fiado del cliente | VCEB | VCEB | — | — (solo ve el rechazo) | V |
| Clientes | VCEB | VCEB | V (como hoy) | **C rápido** · V solo nombres | V |
| Cierre de caja | VCEB | VCEB | — | — | V |
| Productos (nombre, precio, existencias) | VCEB | VCEB | — | V | V |
| Costo de productos y márgenes | VCEB | VCEB | — | — | V |
| Inventario (entradas y ajustes) | VCEB | VCEB | — | — (las ventas lo descuentan solas) | V |
| Proveedores y deudas con proveedores | VCEB | VCEB | — | — | V |
| Temporadas | VCEB | VCEB | — | — | V |
| Salir del gota a gota | VCEB | — | — | — | — |
| Módulos y «¿Qué vendes?» | VCEB | VE | — | — | — |
| Activar «Puede registrar ventas» | ✔ | ✔ | — | — | — |
| Parámetros legales | V | V | V | V | V (los edita solo un admin de plataforma) |

---

## 3. Fases C1–C6 frente a N4–N7

| Fase | Rama | Contenido | Esfuerzo aprox. |
|---|---|---|---|
| **C0 · Anexo** | `negocio/c0-ampliacion` | Este documento. | hecho |
| **C1 · Tipo de negocio y módulos** | `negocio/c1-modulos` | «¿Qué vendes?» al crear y en Configuración · `tipo_venta`, `modulos_activos`, `puede_vender` · Configuración → Módulos · navegación por módulo y rol · esquema `referencia` con `parametros_legales` cargada y verificada (§4) y su panel de administración · demo con **Tienda Doña Rosa** y selector de negocio | **4–5 días** |
| **C2 · Caja de herramientas** | `negocio/c2-herramientas` | `src/lib/calculadoras/` (funciones puras + tests con casos límite) · 10 calculadoras en `/negocio/herramientas` · «Guardar en mi negocio» · 1, 2, 3, 5 y 9 listas para la web | **9–11 días** |
| **C3 · Fiado y cuotas** | `negocio/c3-fiado` | Fiados y abonos con RLS **G** · crear en 3 toques · lista por cliente · recordatorios y comprobante por WhatsApp · cartera y caja proyectada · tope de fiado · «Puede registrar ventas» (crear fiados y abonos) | **6–7 días** |
| ⛔ **Parada** | | Pruebas con negocios reales de Barranquilla. | |
| **C4 · Caja del día** | `negocio/c4-caja-dia` | Venta en menos de 5 segundos · cierre de caja · resumen del día · ventas → movimientos y bolsillo | **4–5 días** |
| **C5 · Inventario y proveedores** | `negocio/c5-inventario` | Productos, costos y existencias · alerta de Centavo · proveedores y deudas · ítems en las ventas | **5–6 días** |
| **C6 · Temporada y gota a gota** | `negocio/c6-temporada` | Temporadas con plan de compra, personal (calculadora 7) y caja · Salir del gota a gota (patrón **H**) | **4–5 días** |

Total de la ampliación: unos **32–39 días**, más los **28–35** que quedan de N4–N7.

**Orden que propongo después de la parada:** C4 → C5 → N4 → C6 → N5 → N6 → N7.

- El mercado que investigaste es sobre todo de productos, así que la caja del día y el inventario pesan más que las cotizaciones.
- N4 (cotizaciones, horas, rentabilidad) solo les sirve a los negocios de servicios. Queda como el módulo `servicios`.
- C6 necesita la calculadora 7 (C2) y la caja proyectada (N3), así que puede ir en cualquier punto después de C2.
- N6 (dólares) no toca ventas ni fiados: son solo COP.
- N7 (exportación para Alegra y Siigo) tendrá que incluir ventas, fiados y proveedores. Por eso va al final.

---

## 4. Parámetros legales (`referencia.parametros_legales`)

- **Valores de referencia 2026 según lo que conozco.** Antes de cargarlos en C1 hay que verificar **cada uno** contra su fuente oficial. Los marcados «por verificar» tienen dudas concretas que anoto.
- **Fuentes.** Las normas se consultan en la Secretaría del Senado (`secretariasenado.gov.co`), el Diario Oficial y los sitios de cada entidad. La DIAN, el Ministerio del Trabajo y la Superfinanciera publican cada actualización.
- **Revisión anual.** Cada diciembre hay que cargar los valores del año siguiente, y la tasa de usura cada mes. El panel de administración muestra «Faltan valores vigentes para…» cuando algo está por vencer.

### 4.1 Valores base

| Clave | Qué es | Referencia 2026 | Fuente oficial | Estado |
|---|---|---|---|---|
| `smlmv` | Salario mínimo mensual | $1.750.905 | Decreto anual del Gobierno Nacional (Ministerio del Trabajo), expedido en diciembre del año anterior | Por verificar el número del decreto |
| `auxilio_transporte` | Auxilio de transporte mensual | $249.095 | Decreto anual del Gobierno Nacional (mismo momento que el SMLMV) | Por verificar |
| `tope_auxilio_transporte_smlmv` | Salario hasta el que aplica el auxilio | 2 SMLMV | Ley 15 de 1959 y el decreto anual | Confirmado (regla estable) |
| `uvt` | Unidad de Valor Tributario | $52.374 | Resolución anual de la DIAN (Estatuto Tributario, art. 868) | Por verificar el número de la resolución |

### 4.2 Jornada y recargos (calculadora 7)

| Clave | Qué es | Referencia | Fuente oficial | Estado |
|---|---|---|---|---|
| `jornada_max_semanal` | Horas máximas por semana | 44 h desde el 15 jul 2025 · **42 h desde el 15 jul 2026** | Ley 2101 de 2021 (reducción gradual, art. 3) | Confirmado por etapas |
| `horas_mes_divisor` | Horas mensuales para sacar el valor de la hora | Se deriva de la jornada vigente (ej. 42 h ÷ 6 días × 30 = 210 h) | Práctica del Ministerio del Trabajo sobre la Ley 2101 | **Por verificar el criterio oficial**: hay más de una forma de calcularlo |
| `inicio_jornada_nocturna` | Hora en que empieza el trabajo nocturno | 7:00 p. m. (antes 9:00 p. m.) | Ley 2466 de 2025 (reforma laboral), que modifica el CST art. 160 | Por verificar la fecha exacta de entrada en vigor |
| `recargo_nocturno_pct` | Recargo nocturno | 35 % | CST art. 168 | Confirmado |
| `extra_diurna_pct` | Hora extra diurna | 25 % | CST art. 168 | Confirmado |
| `extra_nocturna_pct` | Hora extra nocturna | 75 % | CST art. 168 | Confirmado |
| `recargo_dominical_pct` | Recargo dominical o festivo | 80 % desde el 1 jul 2025 · **90 % desde el 1 jul 2026** · 100 % desde el 1 jul 2027 | Ley 2466 de 2025, que modifica el CST art. 179 | Por verificar las fechas de cada etapa |
| `festivos` | Festivos del año | Lista por año | Ley 51 de 1983 (Ley Emiliani) más las fechas religiosas móviles | Se calcula; no es un valor único |

### 4.3 Prestaciones y aportes del empleador (calculadoras 6 y 8)

| Clave | Qué es | Referencia | Fuente oficial | Estado |
|---|---|---|---|---|
| `prima_dias_anio` | Prima de servicios | 30 días de salario por año, en dos pagos | CST art. 306 | Confirmado |
| `prima_fecha_1` · `prima_fecha_2` | Fechas límite de la prima | 30 de junio · 20 de diciembre | CST art. 306 | Confirmado |
| `cesantias_dias_anio` | Cesantías | 30 días por año | CST art. 249 | Confirmado |
| `intereses_cesantias_pct` | Intereses de cesantías | 12 % anual | Ley 52 de 1975 | Confirmado |
| `vacaciones_dias_habiles` | Vacaciones | 15 días hábiles por año | CST art. 186 | Confirmado |
| `salud_empleador_pct` | Salud a cargo del empleador | 8,5 % | Ley 1122 de 2007, art. 10 | Confirmado |
| `pension_empleador_pct` | Pensión a cargo del empleador | 12 % | Ley 100 de 1993, art. 20 (modificado por la Ley 797 de 2003) | **Por verificar el estado de la reforma pensional (Ley 2381 de 2024)** |
| `caja_compensacion_pct` | Caja de compensación | 4 % | Ley 21 de 1982 | Confirmado |
| `icbf_pct` | ICBF | 3 % | Ley 89 de 1988 | Confirmado |
| `sena_pct` | SENA | 2 % | Ley 21 de 1982 | Confirmado |
| `exoneracion_tope_smlmv` | Exoneración de salud, SENA e ICBF para salarios bajos | Menos de 10 SMLMV, con requisitos | Estatuto Tributario, art. 114-1 | Se muestra siempre como «verifícalo con tu contador» |
| `arl_clase_1`…`arl_clase_5` | Tarifa ARL por clase de riesgo | 0,522 % · 1,044 % · 2,436 % · 4,350 % · 6,960 % | Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015) | Confirmado |
| `indemnizacion_reglas` | Indemnización por despido sin justa causa | Tabla por tipo de contrato y antigüedad | CST art. 64 | Solo como **estimado**, con aviso legal |

### 4.4 Seguridad social del independiente (calculadora 5)

| Clave | Qué es | Referencia | Fuente oficial | Estado |
|---|---|---|---|---|
| `ibc_independiente_pct` | Porcentaje de los ingresos netos que es base de cotización | 40 % | Ley 1955 de 2019, art. 244, y su versión vigente en el PND 2022–2026 (Ley 2294 de 2023) | **Por verificar el artículo vigente** (el art. 244 tuvo un fallo de la Corte) |
| `ibc_minimo_smlmv` · `ibc_maximo_smlmv` | Piso y tope de la base | 1 SMLMV · 25 SMLMV | Ley 100 de 1993, art. 18 y art. 204 | Confirmado |
| `salud_independiente_pct` | Salud | 12,5 % | Ley 1122 de 2007, art. 10 | Confirmado |
| `pension_independiente_pct` | Pensión | 16 % | Ley 100 de 1993, art. 20 | Por verificar con la Ley 2381 de 2024 |
| `fsp_tramos` | Fondo de Solidaridad Pensional | 1 % desde 4 SMLMV, y sube por tramos hasta 2 % sobre 20 SMLMV | Ley 100 de 1993, art. 27 (modificado por la Ley 797 de 2003) | Por verificar con la Ley 2381 de 2024 |
| `arl_independiente` | ARL del independiente | Opcional, por clase de riesgo (mismas tarifas del 4.3) | Ley 1562 de 2012 | Confirmado |

### 4.5 Impuestos y facturación (calculadoras 1 y 9)

| Clave | Qué es | Referencia | Fuente oficial | Estado |
|---|---|---|---|---|
| `iva_general_pct` | IVA general | 19 % | Estatuto Tributario, art. 468 | Confirmado |
| `tope_no_responsable_iva_uvt` | Ingresos máximos para no ser responsable de IVA | 3.500 UVT | Estatuto Tributario, art. 437, parágrafo 3 | Por verificar (la reforma de 2025 propuso cambiarlo) |
| `establecimientos_no_responsable` | Establecimientos máximos para no ser responsable de IVA | 1 | Estatuto Tributario, art. 437, parágrafo 3 | Confirmado |
| `regimen_simple_tope_uvt` | Tope de ingresos del Régimen Simple | 100.000 UVT | Estatuto Tributario, art. 905 | Por verificar |
| `obligados_factura` | Quién debe facturar electrónicamente | Reglas, no un valor | Estatuto Tributario, art. 616-1 y 616-2, y la Resolución DIAN 000165 de 2023 | Por verificar la resolución vigente |

### 4.6 Crédito (calculadora 10 y C6)

| Clave | Qué es | Referencia | Fuente oficial | Estado |
|---|---|---|---|---|
| `tasa_usura_ea` | Tasa de usura, efectiva anual, para consumo y ordinario | **Cambia cada mes** | Certificación mensual de la Superintendencia Financiera (interés bancario corriente × 1,5, según el Código Penal art. 305 y el Código de Comercio art. 884) | Se carga cada mes |
| `tasa_usura_microcredito_ea` | Usura para microcrédito | Cambia cada trimestre | Certificación de la Superintendencia Financiera | Se carga cada trimestre |

### 4.7 Lo que no va en esta tabla

- **Comisiones de Nequi, Bre-B, tarjeta y link de pago** (calculadora 4). No son legales: van en `referencia.tarifas_medio_pago_ref` con su fecha, y cada negocio las corrige en `tarifas_medio_pago`.
- **Fechas tributarias.** Siguen en la plantilla editable de N3.

---

## 5. Caja de herramientas (detalle para C2)

| # | Calculadora | Archivo en `src/lib/calculadoras/` | Personaje (propuesta) | Parámetros que usa | Sin login | Guardar en mi negocio |
|---|---|---|---|---|---|---|
| 1 | Precio de venta | `precio.ts` | Centavo | `iva_general_pct` | ✔ | Cálculo guardado (C2) · precio del producto (C5) |
| 2 | Margen vs. markup | `margen.ts` | Centavo | — | ✔ | — |
| 3 | Punto de equilibrio | `equilibrio.ts` | Cima | — | ✔ | Cálculo guardado |
| 4 | ¿Cuánto me llega de verdad? | `medioPago.ts` | Antojo | tarifas de medio de pago, `iva_general_pct` | — | Tarifa del negocio |
| 5 | Seguridad social del independiente | `independiente.ts` | Tic | §4.4, `smlmv` | ✔ | — |
| 6 | Costo real de un empleado | `costoEmpleado.ts` | Tuerca | §4.1, §4.3 | — | Gasto fijo en la caja |
| 7 | Domingos, festivos, nocturnos y extras | `recargos.ts` | Tic | §4.2 | — | Personal extra de una temporada (C6) |
| 8 | Liquidación de un empleado | `liquidacion.ts` | Tuerca | §4.1, §4.3 | — | — |
| 9 | ¿Debo facturar electrónicamente? | `facturacion.ts` | Tic | §4.5, `uvt` | ✔ | — |
| 10 | Crédito: gota a gota vs. formal | `credito.ts` | Cima | `tasa_usura_ea` | — | Deuda en «Salir del gota a gota» (C6) |

- **Funciones puras:** reciben las entradas y un objeto `parametros` ya resuelto para la fecha del cálculo. No leen la base de datos ni la hora del sistema.
- **Resultados:** devuelven el resultado y, si algo no cuadra, un error con texto para la persona (por ejemplo, «El margen más la comisión debe ser menor que 100 %»).
- **Componentes:** viven en `src/modules/negocio/herramientas/`. Los de la web (1, 2, 3, 5, 9) no importan nada del espacio Negocio (proveedores, adaptador, sesión), y una regla de ESLint lo vigila para que se puedan llevar a `pokupokuweb` tal cual.
- **Aviso en cada calculadora:** «Es una guía para decidir. Confírmalo con tu contador.» En la 8 se suma un aviso legal sobre la indemnización. En la 10, un mensaje sin juicio y enlaces solo informativos, sin recomendar productos.
- **Tests:** cada fórmula tiene casos normales, bordes y errores. Por ejemplo: margen 0 %, margen más comisión = 100 % (error), IBC por debajo del mínimo y por encima del tope, salario justo en 2 SMLMV para el auxilio, un domingo del 30 jun frente al 1 jul 2026, liquidación con menos de un mes trabajado, y facturación justo en el tope de UVT.

---

## 6. Demo

- **Estudio Ejemplo** sigue igual (`tipo_venta = servicios`).
- **Tienda Doña Rosa:** miscelánea en Barranquilla, `tipo_venta = productos`. Tiene:
  - **Rosa**, la dueña, y **Yeison**, Miembro vendedor del mostrador;
  - clientes con fiado («Don Carlos te debe $180.000 · 2 de 4 cuotas · atrasado 5 días»);
  - ventas del día por efectivo y Nequi, productos con existencias bajas (el arroz) y un proveedor;
  - y una temporada de precarnaval.
- **Selector de negocio:** va junto al «Ver como». Al cambiar de negocio se reinicia el rol a la dueña de ese negocio.
- **Parámetros en el demo:** copia generada desde la tabla, con la fecha de la copia visible en el panel de administración.

---

## 7. Riesgos nuevos

| Riesgo | Mitigación |
|---|---|
| Un valor legal desactualizado da un cálculo equivocado | Vigencia por fechas, fuente y fecha de verificación en cada fila, aviso «Confírmalo con tu contador», y ningún cálculo sigue si falta el valor vigente. |
| El Miembro vendedor ve plata del negocio | RLS **G**, funciones que devuelven solo nombres, costos en tablas aparte y pruebas en `test:db`. |
| Ventas borradas para cuadrar la caja | Nadie edita ni borra: solo se anula, queda quién y por qué, y el cierre muestra las anulaciones del día. |
| La calculadora de crédito parece recomendación financiera | Solo muestra números y enlaces informativos; no recomienda productos ni intermedia. |
| Las tarifas de los medios de pago cambian | Referencia con fecha visible y siempre editable por el negocio. |
| Las calculadoras de la web dependen de la app | Componentes sin dependencias del espacio Negocio, vigilados por ESLint. |

---

## 8. Lo que necesito para seguir

1. Tu decisión en **D1–D8** (§0), sobre todo D4 y D5, que definen qué ve el empleado de mostrador.
2. Las correcciones de la última revisión de N1–N3 (D7), si existen.
3. Tu visto bueno a la lista de parámetros (§4) y al orden de fases (§3).

Con tu aprobación actualizo `PLAN-ARQUITECTURA.md` (alcance y fases) y empiezo C1.
