# Herramientas de Finanzas · plan por fases

Idea: llevar a la app los 7 prompts de finanzas, pero con los datos que Poku Poku ya tiene (deudas, movimientos,
gastos fijos, ahorros). Las cuentas se hacen en el dispositivo (exactas, gratis, sin internet, nada sale del
teléfono). La IA solo aparece donde no hay datos que calcular (fase 5) y siempre con solo totales.
Regla de Centavo: puede dar orden e ideas generales; nunca recomienda en qué invertir ni productos concretos.
Personal y Negocio no se mezclan: lo de emprender va en Mi negocio. Parar al terminar cada fase.

| Fase | Dónde | Qué hace | IA |
|---|---|---|---|
| 1 | Finanzas → Deudas | Plan para salir de deudas | No |
| 2 | Finanzas → Ahorros | Fondo de emergencia y ahorro automático | No |
| 3 | Finanzas → Gastos fijos / En qué se va | Detector de fugas + reto de 30 días | No (opcional para redactar) |
| 4 | Finanzas → Ingresos | Tus fuentes de ingreso | No |
| 5 | Centavo con IA + Mi negocio | Negociación salarial · Validar idea de negocio | Sí |

## Fase 1 · Plan para salir de deudas

Detalle completo en [plan-deudas.md](plan-deudas.md). Compara Bola de nieve, Avalancha e Híbrida con el extra
mensual que la persona puede pagar; recomienda una («Para ti»), da el orden de pago, la fecha libre aproximada y
el seguimiento en cada deuda. Almacén `lifeos:plan-deudas`.

## Fase 2 · Fondo de emergencia y ahorro automático

- **Meta del fondo**: 3 a 6 meses de gastos esenciales. Se calcula con los gastos fijos + el promedio de gastos
  de los últimos 3 meses (sin compras grandes que no se repiten). La persona elige 3, 4 o 6 meses.
- **Cuánto llevas**: suma de las metas de ahorro marcadas como «emergencia» (o una nueva que se crea al aceptar).
- **Cuánto apartar**: porcentaje sugerido del ingreso del mes (lo que sobra después de gastos fijos y cuotas),
  con tres ritmos: suave, medio y fuerte → fecha en que se completa cada uno.
- **Orden del ahorro** (jerarquía): 1) fondo de emergencia básico (1 mes), 2) deudas caras (si hay plan de la
  fase 1, se conecta), 3) fondo completo, 4) otras metas (viaje, vivienda…).
- **Día de ahorro**: recordatorio el día que entra el sueldo («Aparta $150.000 hoy»), que se confirma con un toque
  como los gastos fijos. Reglas para no tocar el dinero: el fondo se ve aparte y pide confirmar antes de usarlo.
- Datos: almacén `lifeos:plan-ahorro` + metas existentes. Entra en el respaldo.

## Fase 3 · Detector de fugas de gastos

Amplía «Suscripciones olvidadas» (ya existe) con más tipos de fuga, todas con cuánto suman al año:
- Cobros que se repiten y no están como gasto fijo (ya existe).
- Domicilios y comida por fuera (por categoría / comercio conocido).
- Gastos pequeños frecuentes (por ejemplo, menos de $20.000 más de 8 veces al mes).
- Comisiones bancarias, cuotas de manejo e intereses de mora.
- Suscripciones duplicadas (dos de música o de video).
- Cada fuga muestra: ahorro posible al mes y al año, qué tan fácil es quitarla y si afecta tu día a día.
  Botones: «Recortar», «Es necesario» (no vuelve a salir) y «Pasar a gasto fijo».
- **Reto de 30 días**: la persona elige 1 a 3 fugas; Centavo lleva la cuenta de lo ahorrado y celebra al final.
  Sin castigos («sin convertir tu vida en una cárcel»).

## Fase 4 · Tus fuentes de ingreso

- Tarjeta en Ingresos: de dónde viene la plata (salario, ventas, arriendos, otros), con el porcentaje de cada una
  en los últimos 6 meses y la tendencia.
- Indicador de dependencia: «El 92 % viene de una sola fuente» (alto / medio / bajo), y cómo cambia mes a mes.
- Meses sin colchón: cuántos meses aguantarías si se va la fuente principal (con el fondo de la fase 2).
- Sin recomendaciones de inversión; solo orden y lectura de tus datos.

## Fase 5 · Con IA (opcional, con límite de uso)

- **Negociación salarial** (Personal, Centavo con IA): una conversación guiada que pide rol, sector, años,
  salario actual y objetivo, y arma tres guiones (pedir aumento, contraoferta, «no hay presupuesto») con frases,
  objeciones y alternativas (bono, remoto, formación). No usa tus movimientos.
- **Validar idea de negocio** (Mi negocio): habilidades, horas, presupuesto e ideas → matriz de 5 ideas y plan de
  30 días para el primer cliente. Vive en el espacio Negocio.
- Las dos usan /api/centavo con el mismo cupo y reglas; sin ANTHROPIC_API_KEY no aparecen.

## Cómo se revisa cada fase

Pruebas de los cálculos, revisión en el navegador con ?demo=1 (celular y escritorio), commit sin subir hasta que
se pida. Al terminar cada fase se para y se muestra.

## Estado (2026-12-06)

- Fase 1: lib/finanzas/planDeudas.ts, modules/finance/PlanDeudas.tsx (`lifeos:plan-deudas`).
- Fase 2: lib/finanzas/fondoEmergencia.ts, modules/finance/FondoEmergencia.tsx (`lifeos:plan-ahorro`). Meta = promedio de
  gastos esenciales (Vivienda, Servicios, Alimentación, Transporte, Salud, Deudas, Familia) de los últimos 3 meses
  completos × 3/4/6. Toma la meta enlazada o una que se llame «emergencia»; si no hay, la crea. Deuda cara: ≥ 1,5 % mensual.
- Fase 3: lib/finanzas/fugas.ts, modules/finance/DetectorFugas.tsx (`lifeos:fugas`). El reto compara lo gastado desde el
  día 1 con lo que se gastaba en los 30 días antes, prorrateado por día.
- Fase 4: lib/finanzas/fuentesIngreso.ts, modules/finance/FuentesIngreso.tsx (sin almacén).
- Fase 5: /api/centavo con `modo: "salario" | "idea"` y `datos` (solo lo que la persona escribe en el formulario;
  mismo cupo que Centavo; max_tokens 16000, effort medium). UI: components/ia/HerramientaIA.tsx; «Prepara tu aumento»
  en Ingresos fijos y «Valida una idea» en Mi negocio → Caja de herramientas. Sin ANTHROPIC_API_KEY dice que la IA no
  está disponible.
- Los almacenes nuevos van en el respaldo; no sincronizan (agregarlos a sync necesita una migración en Supabase).
