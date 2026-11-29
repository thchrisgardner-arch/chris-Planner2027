# Poku Poku Negocio · Simplificación + Pagos + Sistema de gráficas

> Encargo del 29 nov 2026, en 3 partes con visto bueno entre cada una (⛔ parar y mostrar capturas).
> Reglas: Personal y Negocio no se mezclan (ESLint), claves solo en `.env.local` y Vercel, Poku Poku **no recibe, guarda ni mueve dinero**, paleta y tipografía existentes (excepción aprobada en la Parte 3: gráficas, degradados y texturas solo con tokens existentes).

## Parte 1 — Simplificar Negocio (sin quitar funcionalidad) · rama `negocio/simplificacion`

| # | Pedido | Cómo se hace |
|---|---|---|
| 1 | Menú de 15 → 5 secciones (Inicio · Vender · Me deben · Mi plata · Más), también en la barra del celular | `seccionesNegocio()` agrupa las páginas que ya existen. Cada sección muestra arriba sus páginas en pastillas; «Más» es una página con tarjetas. Las direcciones viejas siguen sirviendo. Lo apagado o sin permiso no aparece. |
| 2 | Quitar Transferir y Recargar y cualquier saldo dentro de Poku Poku | Se borran pantallas, rutas, accesos, adaptadores y el módulo `pagos_demo`. Migración nueva que quita la tabla `simulaciones_pago` y la clave del módulo. |
| 3 | Inicio con máximo 4 bloques | (a) Escribe como hablas · (b) tarjeta protagonista (vendido hoy o disponible) con «Me deben» · (c) «Hoy te toca» · (d) actividad reciente. «Primeros pasos» solo si falta algo; Equipo y Tuerca pasan a «Más». |
| 4 | Barra «Escribe como hablas» | Parser propio en `src/lib/negocio/captura/` (sin importar Personal): ventas, fiados, abonos, gastos y pagos a proveedores; montos colombianos y medios de pago. Vista previa y confirmar; si no entiende, abre el formulario con lo entendido. ≥ 40 frases en pruebas. |
| 5 | Cerrar el día | Botón en Vender con el resumen de Centavo y «Compartir por WhatsApp». |
| 6 | Locales y cajas apagados por defecto | Módulo nuevo `varios_locales` (apagado). Apagado: sin filtros de local, caja ni vendedor, ni asignaciones. Los negocios con más de un local o caja quedan encendidos. |
| 7 | Consistencia | «Hoy te toca» es la única fuente: si hay algo vencido, nunca dice «no hay recordatorios». |
| 8 | Modales con datos escritos | Al cerrar con algo escrito pregunta «¿Descartar…?». |
| 9 | Demo | Un solo selector de negocio (el de la barra del demo); el negocio se crea antes de que entre el equipo; sin la acción de cobro repetida. |
| 10 | Modo real | README con la configuración de Supabase para Negocio y verificación del flujo crear → invitar → vender → fiado. |

Criterio: venta en ≤ 2 toques desde el inicio, fiado en ≤ 3, cualquier sección en ≤ 2.

## Parte 2 — Módulo Pagos (planear, no mover dinero)

Mi plata → Pagos (dueño y admin gestionan; el contador lee): nómina del mes con la calculadora «Costo real de un empleado» y recordatorios de prima (30 jun y 20 dic), pagos a proveedores (llave o cuenta solo como referencia), alerta de Centavo cuando no alcanza, «Pagar» que abre la app del banco o exporta CSV y luego «Marcar como pagado» (crea el gasto). Interfaz `ProveedorPagos` documentada y sin implementar.

## Parte 3 — Sistema de gráficas

Componentes SVG propios en `src/components/graficas/` (TarjetaProtagonista, BarrasPastilla, MedidorSegmentado, LineaArea, BarraApilada, BarrasRango, LineaTiempoCarriles, ProgresoCuotas, Sparkline), página `/dev/graficas` para aprobar antes de integrar, accesibilidad (role="img", aria-label con la conclusión, «Ver como tabla», reduced motion), formato es-CO, modo oscuro y test de colores sueltos. Luego la integración en Negocio y Personal según las tablas del encargo.
