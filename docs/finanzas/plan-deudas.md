# Fase 1 · Plan para salir de deudas

Finanzas → Deudas. Toma los datos que ya están en cada deuda (saldo, cuota, tasa) y compara tres estrategias
para salir de todas. Todo se calcula en el dispositivo: sin IA, sin internet, sin costo, nada sale del teléfono.

## Qué ve la persona

1. **Botón «Plan para salir de deudas»** en la pestaña Deudas, debajo de las 4 cifras (solo si hay 2 o más
   deudas activas; con 1 deuda se muestra solo la fecha en que queda libre).
2. **Ventana del plan**, con Centavo:
   - **¿Cuánto extra puedes pagar al mes?** Campo de monto + atajos ($0, $50 mil, $100 mil, $200 mil).
     Debajo: «Con $0 extra, sales de todo en …» para que se vea el efecto.
   - **Tres tarjetas lado a lado** (en celular, deslizables):
     | | Bola de nieve | Avalancha | Híbrida |
     |---|---|---|---|
     | Idea | La más pequeña primero | La de mayor interés primero | Primero las pequeñas que se cierran rápido, luego por interés |
     | Muestra | Fecha libre · intereses totales · primera deuda cerrada | igual | igual |
   - La **recomendada** lleva la etiqueta «Para ti» y una frase de por qué
     (p. ej. «Te ahorra $640.000 en intereses frente a bola de nieve» o «Cierras Claro en 2 meses: motiva»).
   - **Orden de pago** de la estrategia elegida: lista numerada con logo de la entidad, mes en que se cierra
     y cuánto pagar este mes a cada una (mínimo + extra a la primera).
   - **Tabla de seguimiento** mes a mes (plegable): saldo total que baja, deudas que se cierran.
3. **«Usar este plan»** guarda la estrategia y el extra. A partir de ahí:
   - Cada tarjeta de deuda muestra su lugar en el plan («1.º en tu plan · se cierra en mar 2027»).
   - Al registrar un pago se compara con lo planeado («Vas al día con tu plan» / «Este mes faltaron $50.000»).
   - Cuando se cierra una deuda, celebración de Centavo y el extra pasa a la siguiente («efecto bola de nieve»).

## Cálculo (src/lib/finanzas/planDeudas.ts, con pruebas)

- Simulación mes a mes hasta que todo llega a 0 (tope 30 años; si nunca baja, se avisa).
- Cada mes: interés sobre el saldo → se paga la cuota mínima de cada una → el extra (más las cuotas de las ya
  cerradas) va a la deuda prioritaria de la estrategia.
- **Cuota mínima:** `installment_amount`; si no tiene, se pide en el plan.
- **Tasa:** el campo guarda el número tal cual lo anotó la persona (mensual o efectiva anual). Regla: hasta 5 %
  se toma como mensual; más de 5 %, como efectiva anual y se convierte a mensual. El plan lo dice y deja
  cambiarlo por deuda («mensual / anual»). Sin tasa: 0 % y aviso «Agrega la tasa para un cálculo exacto».
- **Híbrida:** deudas que se cierran en 3 meses o menos con el extra van primero (de menor a mayor saldo);
  después, de mayor a menor tasa.
- **Mora:** si una deuda tiene valor en mora, va primero en las tres estrategias y se dice por qué.
- Las cifras son estimaciones: el texto dice «aproximado» y no promete fechas exactas del banco.

## Datos

- Nuevo almacén local `lifeos:plan-deudas` `{ version, estrategia, extraMensual, tasasTipo: {deudaId: "mensual"|"anual"}, creado }`.
- Entra en el respaldo (EXTRAS de respaldo.ts) y en el modo demo con datos de ejemplo.
- No cambia la tabla de deudas ni los datos reales existentes.

## Fuera de esta fase

- IA para redactar el plan (opcional, más adelante, con solo totales).
- Fondo de emergencia, fugas de gastos e ingresos (fases 2 a 4).

## Archivos

- `src/lib/finanzas/planDeudas.ts` + `planDeudas.test.ts` (cálculo y estrategias)
- `src/modules/finance/PlanDeudas.tsx` (ventana del plan)
- `src/modules/finance/DeudasTab.tsx` (botón, lugar en el plan en cada tarjeta, seguimiento del pago)
- `src/modules/respaldo/respaldo.ts` (incluir `lifeos:plan-deudas`)

## Revisión

- Pruebas del cálculo con casos conocidos (una deuda, tasas distintas, mora, sin tasa, extra $0).
- Revisión en el navegador con ?demo=1, celular y escritorio. Commit sin subir hasta que se pida.
