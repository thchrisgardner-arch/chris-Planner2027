# Poku Poku Business · Anexo D: el menú de Mercado Pago llevado a Mi negocio (Fase D0)

> **Aprobado el 29 nov 2026** con las propuestas de E1–E5 tal como están (§0).
>
> **Estado:** D1 hecha (rama `negocio/d1-ventas`, migración 1008). D2 hecha (rama `negocio/d2-cobrar`, migración 1009). D3 hecha (rama `negocio/d3-panel`, sin migración). D4 hecha (rama `negocio/d4-demo-pagos`, migración 1011). D5 hecha (rama `negocio/d5-equipo-locales`, migración 1012): el anexo D está completo. Sigue C5 con tu visto bueno.
> Amplía `PLAN-ARQUITECTURA.md` (N1–N7) y `PLAN-AMPLIACION-C.md` (C1–C6). Todo lo que no se dice aquí sigue igual: esquema `negocio`, patrones RLS A–I, paleta Cobalto solo bajo `[data-espacio="negocio"]` y Personal separado.
> **Base:** `main` en `02a6c13`. Rama de este anexo: `negocio/d0-plan`.

**Objetivo.** Que Mi negocio tenga las secciones que un comerciante ya conoce de Mercado Pago, adaptadas a lo que Poku Poku sí hace: organizar la plata del negocio sin custodiarla. «Recargar» y «Transferir» se diseñan completos, pero como **demo**: nada se mueve.

---

## 0. Puntos que necesito que decidas

| # | Tema | Propuesta |
|---|---|---|
| **E1** | **Recargar y Transferir chocan con la regla de base** «la app nunca mueve dinero». Hacerlos de verdad exige ser entidad vigilada por la Superfinanciera o integrar un aliado con licencia (banco o participante de Bre-B para transferir; un agregador de recargas para recargar). | Se diseñan **completos pero simulados**: mismo flujo, misma pantalla de confirmación y comprobante, con la marca «Demo · no se movió dinero» en cada paso. No se guarda nada como transacción. Al final ofrecen «Anotar como gasto en mi caja», que es contabilidad, no movimiento. Si luego se quiere de verdad, se evalúa un aliado (§6). |
| **E2** | ¿Dónde aparece el demo de Recargar y Transferir? | En **todos los negocios**, como accesos rápidos del Panel con la etiqueta «Demo». Solo dueño y admin (tocan plata). El Miembro no los ve. |
| **E3** | **Cobrar por link** necesita una página pública: quien tenga el enlace ve el nombre del negocio, el concepto, el monto y cómo pagar. | Página `/pagar/<token>` sin login, con token largo, solo lectura y con vencimiento. No muestra nada más del negocio. El pago lo confirma el negocio («Marcar pagado»); la confirmación automática con Mercado Pago, Wompi o Bold es el nivel 2 (§6). |
| **E4** | **Locales y cajas** cambia C4: «una caja por negocio» pasa a varios locales, cada uno con una o más cajas. | D1 reemplaza a C4. Un negocio nuevo arranca con «Local principal» y «Caja 1»: quien tiene un solo punto no nota la diferencia. |
| **E5** | Orden frente a lo pendiente (C5, C6, N4–N7). | D1 → D2 → D3 → D4 → D5, y luego C5 → N4 → C6 → N5 → N6 → N7. La parada para probar con negocios reales sigue: empiezo D1 cuando me digas. |

---

## 1. Los 10 ítems de Mercado Pago, aplicados a Poku Poku

| Mercado Pago | En Poku Poku Business | Qué hay hoy | Qué se agrega | Fase |
|---|---|---|---|---|
| **Panel de negocio** | **Panel** (Inicio rediseñado) | Inicio con «Te deben», alertas de caja y fechas de Tic | Disponible hoy, ventas de hoy y de la semana con su comparación, accesos rápidos (Vender, Cobrar por link, Transferir·demo, Recargar·demo), actividad reciente y caja proyectada en una sola vista | D3 |
| **Ventas** | **Ventas** | — (era C4) | Venta en menos de 5 segundos, lista con filtros (día, medio de pago, local, caja, vendedor), detalle, anulación con motivo y resumen del día | D1 |
| **Locales y cajas** | **Locales y cajas** | — | Locales (dirección, horario) y cajas por local; apertura con base, cierre con lo contado y la diferencia, e historial de cierres | D1 |
| **Cobrar por link** | **Cobrar por link** | Cobro por WhatsApp con llave Bre-B o QR | Link de cobro con monto, concepto, cliente opcional y vencimiento. Página pública con los medios de pago del negocio (Bre-B, QR y su link de Mercado Pago, Wompi o Bold), estados (activo, pagado, vencido, anulado) y «Marcar pagado» | D2 |
| **Costos y cuotas** | **Costos** | Tarifas de referencia y corregidas (C2) | Página propia: tarifa por medio y por plazo de acreditación (al instante, a 7 o a 14 días) y cuánto se fue en comisiones este mes, a partir de las ventas | D2 |
| **Simular costos** | **Simular** (dentro de Costos) | Calculadora «¿Cuánto me llega de verdad?» | La misma calculadora con plazo de acreditación y cuotas: cuánto recibes si el cliente paga en N cuotas con tarjeta y quién asume el costo | D2 |
| **Negocio** | **Mi negocio** | Datos, módulos, llave Bre-B, QR | Sección «Cómo te pagan»: llave Bre-B, QR y links externos (Mercado Pago, Wompi, Bold, Nequi Negocios). Es lo que muestran el link de cobro y los mensajes | D2 |
| **Colaboradores** | **Equipo** | Roles y «Puede registrar ventas» | Asignar a cada vendedor su local y su caja, y ver ventas por vendedor. El vendedor solo abre y cierra la caja que le toca | D5 |
| **Recargar** | **Recargar · demo** | — | Recarga de celular (Claro, Movistar, Tigo, WOM), tarjeta de transporte (Transmetro) y paquetes de datos. Flujo completo simulado | D4 |
| **Transferir** | **Transferir · demo** | — | A una llave Bre-B, a una cuenta (banco, tipo, número) o a un contacto del negocio (proveedor, colaborador). Confirmación con resumen y comprobante, todo simulado | D4 |

---

## 2. Navegación de Business (dueño y admin)

```
Panel · Ventas · Cobrar · Fiado · Clientes · Caja · Impuestos · Costos · Locales y cajas · Herramientas · Equipo · Mi negocio
                 └ Cobrar por link · Cobros
Accesos rápidos del Panel: Vender · Cobrar por link · Transferir (demo) · Recargar (demo)
```

- **En celular:** Panel, Ventas, Cobrar y «Más».
- **Miembro vendedor:** Vender (su caja), sus ventas de hoy y Fiado.
- **Contador:** Ventas, Costos, Caja e Impuestos, en solo lectura.
- **Módulos:** Ventas, y Locales y cajas, van con el módulo `caja_dia` (productos y «Las dos»). Cobrar por link y Costos van siempre. Recargar y Transferir van con un módulo nuevo `pagos_demo`, encendido por defecto.

---

## 3. Tablas nuevas (esquema `negocio`)

| Tabla | Fase | Campos principales | RLS |
|---|---|---|---|
| **locales** | D1 | `nombre`, `direccion`, `horario`, `activo` | Gestores VCEB · vendedor V (el suyo) · contador V |
| **cajas** | D1 | `local_id`, `nombre`, `activa` | Igual que locales |
| **turnos_caja** | D1 | `caja_id`, `abierto_por`, `abierto_en`, `base_efectivo`, `cerrado_por`, `cerrado_en`, `contado_efectivo`, `esperado_efectivo` (lo calcula el servidor), `diferencia` (generada), `nota` | Gestores VCEB · vendedor: abre y cierra **su** caja, y ve su turno de hoy sin el «esperado» · contador V |
| **ventas** | D1 | `caja_id`, `turno_id`, `vendida_en`, `monto`, `medio_pago`, `plazo_acreditacion`, `cliente_id`, `nota`, `movimiento_id`, `anulada_en`, `anulada_por`, `motivo_anulacion` | Patrón **G**: crea el vendedor a su nombre en su caja abierta; ve lo suyo de hoy; anulan los gestores |
| **asignaciones** | D5 | `miembro_id`, `local_id`, `caja_id` | Gestores VCEB · cada quien V la suya |
| **links_cobro** | D2 | `token_hash`, `concepto`, `monto`, `cliente_id`, `vence_en`, `estado` (activo, pagado, vencido, anulado), `pagado_en`, `cobro_id` | Patrón **A** + función pública `ver_link_cobro(token)` (solo concepto, monto, nombre del negocio y medios de pago) |
| **medios_cobro** | D2 | `tipo` (`breb`, `qr`, `mercadopago`, `wompi`, `bold`, `nequi`, `otro`), `valor` (llave o URL), `etiqueta`, `orden`, `activo` | Gestores VCEB · la página pública los lee con `ver_link_cobro` |
| **simulaciones_pago** | D4 | `tipo` (recarga, transferencia), `datos jsonb`, `monto`, `creado_por`, `creado_en` | Solo gestores. Es un **historial de demo**, marcado como tal; no es dinero |

- **Ventas → ingresos:** cada venta crea su ingreso «Ventas» con un disparador `security definer`, igual que los abonos del fiado (C3), y aparta el bolsillo de impuestos.
- **Comisiones:** el ingreso guarda el **neto** según la tarifa del medio y el plazo. Así la caja proyectada y «Costos» cuadran con lo que de verdad llega.
- **El «esperado» del cierre de caja** = base de apertura + ventas en efectivo del turno + abonos en efectivo del turno. Lo calcula el servidor; el vendedor nunca lo ve antes de contar (evita «cuadrar» el conteo).
- **Pruebas en `test:db`**, entre otras:
  - el vendedor no vende en una caja cerrada ni en la de otro local;
  - el vendedor no ve el «esperado»;
  - el contador no escribe;
  - el link vencido o anulado no se ve en la página pública;
  - `ver_link_cobro` no entrega nada más que lo necesario;
  - el historial de demo no aparece en caja ni en ventas.

---

## 4. Diseño de Recargar y Transferir (demo)

Mismo lenguaje que el resto: tarjetas grandes, cifras en negrita y botones píldora en cobalto con texto tinta.

- **Señal de demo, siempre visible:**
  - etiqueta «Demo» en el acceso rápido;
  - franja arriba de cada paso: «Simulación: Poku Poku no mueve dinero»;
  - comprobante con sello «DEMO · no se movió dinero».
- **Transferir (4 pasos):**
  1. **A quién:** llave Bre-B, cuenta bancaria (banco, tipo, número, titular) o un contacto del negocio (proveedores y colaboradores).
  2. **Cuánto:** monto grande y concepto. Muestra «Disponible en caja», que sale de la caja proyectada, solo como referencia.
  3. **Confirmar:** resumen (destino, monto, costo $0 con Bre-B) y botón «Transferir (demo)».
  4. **Comprobante:** número de referencia simulado, fecha y hora, «Compartir por WhatsApp» y «Anotar como gasto en mi caja» (opcional, con categoría).
- **Recargar (3 pasos):**
  1. **Qué:** celular (Claro, Movistar, Tigo, WOM), paquete de datos o tarjeta Transmetro.
  2. **Número y monto:** montos rápidos ($5.000, $10.000, $20.000, $50.000) y otro.
  3. **Confirmar y comprobante:** igual que en Transferir, con «Anotar como gasto».
- **Validaciones reales aunque sea demo:** formato de celular colombiano y de llave Bre-B (número, correo, documento o alfanumérica), monto mínimo y máximo, y doble confirmación arriba de $1.000.000. Así el diseño está listo si un día se conecta a un aliado.

---

## 5. Fases y esfuerzo

| Fase | Rama | Contenido | Esfuerzo aprox. |
|---|---|---|---|
| **D0 · Anexo** | `negocio/d0-plan` | Este documento | hecho |
| **D1 · Ventas, locales y cajas** | `negocio/d1-ventas` | Locales, cajas, turnos (apertura y cierre), venta rápida, lista con filtros, anulación, ventas → ingresos y bolsillo. Demo: Tienda Doña Rosa con «Local principal» y «Puesto del Carnaval» | **6–8 días** |
| **D2 · Cobrar por link y costos** | `negocio/d2-cobrar` | «Cómo te pagan», links de cobro con página pública, página de Costos con plazos, simulador con cuotas | **4–5 días** |
| **D3 · Panel de negocio** | `negocio/d3-panel` | Inicio rediseñado: disponible, ventas hoy y semana, accesos rápidos, actividad reciente | **2–3 días** |
| **D4 · Recargar y Transferir (demo)** | `negocio/d4-demo-pagos` | Los dos flujos completos, simulados, con comprobante y «Anotar como gasto» | **2–3 días** |
| **D5 · Colaboradores por local** | `negocio/d5-equipo-locales` | Asignar local y caja, ventas por vendedor, permisos de caja | **2 días** |

Total: unos **16–21 días**. Cada fase cierra con la lista de lo hecho, cómo probarlo en el demo, capturas, `next build` sin errores y lo que quedó pendiente.

---

## 6. Para después (no entra en D)

- **Cobro con confirmación automática (nivel 2):** el negocio conecta su cuenta de Mercado Pago, Wompi o Bold (OAuth). La app crea el link en el proveedor y recibe el aviso de pago por webhook. La plata sigue yendo directo al negocio. Exige guardar credenciales cifradas, funciones del servidor y revisar el texto de tratamiento de datos.
- **Transferir y recargar de verdad:** solo con un aliado con licencia; para transferencias, un banco o participante de Bre-B. Hay que revisar con un abogado el régimen de la Superfinanciera y la responsabilidad frente a fraude.
- **Datáfono propio o «Tap to Pay»:** fuera de alcance.

---

## 7. Lo que necesito para seguir

1. Tu decisión en **E1–E5** (§0), sobre todo en E1 (demo con «Anotar como gasto») y E3 (la página pública del link).
2. Tu visto bueno a la navegación (§2) y al orden (§5).

Con tu aprobación actualizo los planes y empiezo D1 cuando termines las pruebas con negocios reales, o antes si me dices.
