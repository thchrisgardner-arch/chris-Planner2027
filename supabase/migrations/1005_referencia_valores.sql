-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C1 · Valores de referencia (parámetros legales, temporadas, tarifas)
-- GENERADO por scripts/generar-parametros-sql.mjs desde supabase/datos/parametros-legales.json.
-- No editar a mano: cambia el JSON y vuelve a correr «npm run datos:parametros».
-- Ejecutar después de 1004. Se puede ejecutar más de una vez (no pisa lo que el admin ya editó).
-- Verificado el 2026-11-28. Revisar cada diciembre y la tasa de usura cada mes.
-- ═══════════════════════════════════════════════════════════════

insert into referencia.parametros_legales
  (clave, vigente_desde, vigente_hasta, valor, unidad, descripcion, fuente_nombre, fuente_url, fuente_fecha, verificado_en, notas)
values
  ('smlmv', '2026-01-01', '2026-12-31', 1750905, 'cop', 'Salario mínimo mensual legal vigente', 'Decreto 1469 de 2025 (suspendido el 12/02/2026 y restablecido el 17/07/2026; rigió el Decreto 0159 de 2026, transitorio, con el mismo monto)', null, '2026-11-28', '2026-11-28', 'Sigue en litigio de fondo ante el Consejo de Estado. Si cambia, cerrar esta vigencia y cargar la nueva.'),
  ('auxilio_transporte', '2026-01-01', '2026-12-31', 249095, 'cop', 'Auxilio de transporte mensual', 'Decreto 1470 de 2025', null, '2026-11-28', '2026-11-28', 'Número del decreto tomado de fuentes secundarias; el monto está confirmado.'),
  ('tope_auxilio_transporte_smlmv', '2026-01-01', null, 2, 'smlmv', 'Salario hasta el que se paga auxilio de transporte', 'Ley 15 de 1959 y decreto anual del auxilio de transporte', null, '2026-11-28', '2026-11-28', null),
  ('uvt', '2026-01-01', '2026-12-31', 52374, 'cop', 'Unidad de Valor Tributario', 'Resolución DIAN 000238 del 15/12/2025', 'https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0238_2025.htm', '2026-11-28', '2026-11-28', null),
  ('jornada_max_semanal', '2025-07-15', '2026-07-14', 44, 'horas', 'Jornada máxima semanal (sector privado)', 'Ley 2101 de 2021, art. 3', null, '2026-11-28', '2026-11-28', null),
  ('jornada_max_semanal', '2026-07-15', null, 42, 'horas', 'Jornada máxima semanal (sector privado)', 'Ley 2101 de 2021, art. 3 (última etapa)', 'https://www.larepublica.co/economia/hoy-empieza-a-regir-reduccion-de-la-jornada-laboral-que-sera-de-42-horas-semanales-4436098', '2026-11-28', '2026-11-28', null),
  ('horas_mes_divisor', '2025-07-15', '2026-07-14', 220, 'horas', 'Horas al mes para el valor de la hora ordinaria (jornada ÷ 6 × 30)', 'Concepto Ministerio del Trabajo 08SI2023120300000016177 (criterio jornada ÷ 6 × 30)', 'https://actualicese.com/ministerio-de-trabajo-emitio-comunicado-sobre-el-nuevo-calculo-de-la-hora-ordinaria-laboral/', '2026-11-28', '2026-11-28', null),
  ('horas_mes_divisor', '2026-07-15', null, 210, 'horas', 'Horas al mes para el valor de la hora ordinaria (jornada ÷ 6 × 30)', 'Concepto Ministerio del Trabajo 08SI2023120300000016177 (criterio jornada ÷ 6 × 30)', 'https://actualicese.com/ministerio-de-trabajo-emitio-comunicado-sobre-el-nuevo-calculo-de-la-hora-ordinaria-laboral/', '2026-11-28', '2026-11-28', 'Hay quien calcula 182 h (semanas × 52 ÷ 12); se usa el criterio del Ministerio.'),
  ('inicio_jornada_nocturna', '2000-01-01', '2025-12-24', 21, 'hora', 'Hora en que empieza el trabajo nocturno', 'Código Sustantivo del Trabajo, art. 160', null, '2026-11-28', '2026-11-28', null),
  ('inicio_jornada_nocturna', '2025-12-25', null, 19, 'hora', 'Hora en que empieza el trabajo nocturno', 'Ley 2466 de 2025 (modifica el art. 160 CST), vigente 6 meses después de su promulgación', null, '2026-11-28', '2026-11-28', 'Número exacto del artículo de la Ley 2466 por confirmar en el texto oficial.'),
  ('fin_jornada_nocturna', '2025-12-25', null, 6, 'hora', 'Hora en que termina el trabajo nocturno', 'Código Sustantivo del Trabajo, art. 160 (modificado por la Ley 2466 de 2025)', null, '2026-11-28', '2026-11-28', null),
  ('recargo_nocturno_pct', '2026-01-01', null, 35, 'pct', 'Recargo por trabajo nocturno', 'Código Sustantivo del Trabajo, art. 168', null, '2026-11-28', '2026-11-28', null),
  ('extra_diurna_pct', '2026-01-01', null, 25, 'pct', 'Recargo de la hora extra diurna', 'Código Sustantivo del Trabajo, art. 168', null, '2026-11-28', '2026-11-28', null),
  ('extra_nocturna_pct', '2026-01-01', null, 75, 'pct', 'Recargo de la hora extra nocturna', 'Código Sustantivo del Trabajo, art. 168', null, '2026-11-28', '2026-11-28', null),
  ('recargo_dominical_pct', '2025-07-01', '2026-06-30', 80, 'pct', 'Recargo por trabajo en domingo o festivo', 'Ley 2466 de 2025 (modifica el art. 179 CST), primera etapa', 'https://blog.alegra.com/colombia/ley-2466-de-2025/', '2026-11-28', '2026-11-28', null),
  ('recargo_dominical_pct', '2026-07-01', '2027-06-30', 90, 'pct', 'Recargo por trabajo en domingo o festivo', 'Ley 2466 de 2025 (modifica el art. 179 CST), segunda etapa', 'https://www.asuntoslegales.com.co/actualidad/el-recargo-dominical-y-festivo-sube-a-90-a-partir-de-hoy-4426242', '2026-11-28', '2026-11-28', null),
  ('recargo_dominical_pct', '2027-07-01', null, 100, 'pct', 'Recargo por trabajo en domingo o festivo', 'Ley 2466 de 2025 (modifica el art. 179 CST), tercera etapa', 'https://blog.alegra.com/colombia/ley-2466-de-2025/', '2026-11-28', '2026-11-28', null),
  ('prima_dias_anio', '2026-01-01', null, 30, 'dias', 'Prima de servicios: días de salario por año (en dos pagos: antes del 30 de junio y del 20 de diciembre)', 'Código Sustantivo del Trabajo, art. 306', null, '2026-11-28', '2026-11-28', null),
  ('cesantias_dias_anio', '2026-01-01', null, 30, 'dias', 'Cesantías: días de salario por año', 'Código Sustantivo del Trabajo, art. 249', null, '2026-11-28', '2026-11-28', null),
  ('intereses_cesantias_pct', '2026-01-01', null, 12, 'pct', 'Intereses sobre las cesantías, anual', 'Ley 52 de 1975', null, '2026-11-28', '2026-11-28', null),
  ('vacaciones_dias_habiles', '2026-01-01', null, 15, 'dias', 'Vacaciones: días hábiles por año', 'Código Sustantivo del Trabajo, art. 186', null, '2026-11-28', '2026-11-28', null),
  ('salud_empleador_pct', '2026-01-01', null, 8.5, 'pct', 'Aporte a salud a cargo del empleador', 'Ley 1122 de 2007, art. 10', null, '2026-11-28', '2026-11-28', null),
  ('salud_trabajador_pct', '2026-01-01', null, 4, 'pct', 'Aporte a salud a cargo del trabajador', 'Ley 1122 de 2007, art. 10', null, '2026-11-28', '2026-11-28', null),
  ('pension_empleador_pct', '2026-01-01', null, 12, 'pct', 'Aporte a pensión a cargo del empleador', 'Ley 100 de 1993, art. 20 (modificado por la Ley 797 de 2003)', 'https://www.corteconstitucional.gov.co/relatoria/2026/C-264-26.htm', '2026-11-28', '2026-11-28', 'La reforma pensional (Ley 2381 de 2024) no está vigente: la Sentencia C-264 de 2026 fijó su vigencia el 01/04/2027 y aún tiene trámite pendiente.'),
  ('pension_trabajador_pct', '2026-01-01', null, 4, 'pct', 'Aporte a pensión a cargo del trabajador', 'Ley 100 de 1993, art. 20 (modificado por la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('caja_compensacion_pct', '2026-01-01', null, 4, 'pct', 'Aporte a caja de compensación familiar', 'Ley 21 de 1982', null, '2026-11-28', '2026-11-28', 'Se paga siempre, aunque haya exoneración.'),
  ('icbf_pct', '2026-01-01', null, 3, 'pct', 'Aporte al ICBF', 'Ley 89 de 1988', null, '2026-11-28', '2026-11-28', null),
  ('sena_pct', '2026-01-01', null, 2, 'pct', 'Aporte al SENA', 'Ley 21 de 1982', null, '2026-11-28', '2026-11-28', null),
  ('exoneracion_tope_smlmv', '2026-01-01', null, 10, 'smlmv', 'Exoneración de salud (empleador), SENA e ICBF por trabajadores que ganan menos de este tope', 'Estatuto Tributario, art. 114-1 (Ley 1607 de 2012, modificado por la Ley 1819 de 2016)', 'https://actualicese.com/exonerados-de-aportes-parafiscales-en-2026/', '2026-11-28', '2026-11-28', 'Aplica a personas jurídicas declarantes de renta y a personas naturales con 2 o más trabajadores. Siempre «verifícalo con tu contador».'),
  ('arl_clase_1_pct', '2026-01-01', null, 0.522, 'pct', 'ARL, riesgo clase I', 'Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015)', null, '2026-11-28', '2026-11-28', null),
  ('arl_clase_2_pct', '2026-01-01', null, 1.044, 'pct', 'ARL, riesgo clase II', 'Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015)', null, '2026-11-28', '2026-11-28', null),
  ('arl_clase_3_pct', '2026-01-01', null, 2.436, 'pct', 'ARL, riesgo clase III', 'Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015)', null, '2026-11-28', '2026-11-28', null),
  ('arl_clase_4_pct', '2026-01-01', null, 4.35, 'pct', 'ARL, riesgo clase IV', 'Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015)', null, '2026-11-28', '2026-11-28', null),
  ('arl_clase_5_pct', '2026-01-01', null, 6.96, 'pct', 'ARL, riesgo clase V', 'Decreto 1772 de 1994 (compilado en el Decreto 1072 de 2015)', null, '2026-11-28', '2026-11-28', null),
  ('ibc_independiente_pct', '2026-01-01', null, 40, 'pct', 'Porcentaje de los ingresos que es base de cotización del independiente', 'Ley 2277 de 2022, art. 89, reglamentada por la Resolución UGPP 532 de 2024', 'https://normativa.colpensiones.gov.co/compilacion/docs/resolucion_ugpp_0532_2024.htm', '2026-11-28', '2026-11-28', 'El art. 244 de la Ley 1955 de 2019 cayó con la Sentencia C-068 de 2020.'),
  ('ibc_minimo_smlmv', '2026-01-01', null, 1, 'smlmv', 'Base mínima de cotización', 'Ley 100 de 1993, art. 18 y art. 204', null, '2026-11-28', '2026-11-28', null),
  ('ibc_maximo_smlmv', '2026-01-01', null, 25, 'smlmv', 'Base máxima de cotización', 'Ley 100 de 1993, art. 18 (modificado por el art. 5 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('salud_independiente_pct', '2026-01-01', null, 12.5, 'pct', 'Aporte a salud del independiente', 'Ley 1122 de 2007, art. 10', null, '2026-11-28', '2026-11-28', null),
  ('pension_independiente_pct', '2026-01-01', null, 16, 'pct', 'Aporte a pensión del independiente', 'Ley 100 de 1993, art. 20 (modificado por la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', 'Reforma pensional no vigente (ver pension_empleador_pct).'),
  ('fsp_desde_smlmv', '2026-01-01', null, 4, 'smlmv', 'Base desde la que se paga el Fondo de Solidaridad Pensional', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_4_16_pct', '2026-01-01', null, 1, 'pct', 'Fondo de Solidaridad Pensional, base de 4 a menos de 16 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_16_17_pct', '2026-01-01', null, 1.2, 'pct', 'Fondo de Solidaridad Pensional, base de 16 a 17 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_17_18_pct', '2026-01-01', null, 1.4, 'pct', 'Fondo de Solidaridad Pensional, base de 17 a 18 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_18_19_pct', '2026-01-01', null, 1.6, 'pct', 'Fondo de Solidaridad Pensional, base de 18 a 19 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_19_20_pct', '2026-01-01', null, 1.8, 'pct', 'Fondo de Solidaridad Pensional, base de 19 a 20 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('fsp_mas_20_pct', '2026-01-01', null, 2, 'pct', 'Fondo de Solidaridad Pensional, base de más de 20 SMLMV', 'Ley 100 de 1993, art. 27 (modificado por el art. 8 de la Ley 797 de 2003)', null, '2026-11-28', '2026-11-28', null),
  ('iva_general_pct', '2026-01-01', null, 19, 'pct', 'Tarifa general del IVA', 'Estatuto Tributario, art. 468', null, '2026-11-28', '2026-11-28', null),
  ('tope_no_responsable_iva_uvt', '2026-01-01', null, 3500, 'uvt', 'Ingresos brutos máximos para no ser responsable de IVA', 'Estatuto Tributario, art. 437, parágrafo 3 (Ley 2010 de 2019)', 'https://actualicese.com/montos-para-ser-no-responsables-de-iva-en-2026/', '2026-11-28', '2026-11-28', '4.000 UVT para contratistas del Estado (parágrafo 5).'),
  ('regimen_simple_tope_uvt', '2026-01-01', null, 100000, 'uvt', 'Ingresos brutos máximos (año anterior) para el Régimen Simple', 'Estatuto Tributario, art. 905 (Ley 2155 de 2021 y Ley 2277 de 2022)', 'https://actualicese.com/estatutotributario/905-2/', '2026-11-28', '2026-11-28', null),
  ('interes_bancario_corriente_ea', '2026-11-01', '2026-11-30', 18.89, 'pct', 'Interés bancario corriente, consumo y ordinario (efectivo anual)', 'Resolución Superintendencia Financiera 1707 de 2026', 'https://www.superfinanciera.gov.co/publicaciones/10116308/superfinanciera-certifica-el-interes-bancario-corriente/', '2026-11-28', '2026-11-28', 'Se certifica cada mes.'),
  ('tasa_usura_consumo_ea', '2026-11-01', '2026-11-30', 28.34, 'pct', 'Tasa de usura, crédito de consumo y ordinario (efectivo anual)', 'Resolución Superintendencia Financiera 1707 de 2026', 'https://www.superfinanciera.gov.co/publicaciones/10116308/superfinanciera-certifica-el-interes-bancario-corriente/', '2026-11-28', '2026-11-28', 'Se certifica cada mes: cargar la de diciembre antes del 01/12.'),
  ('tasa_usura_bajo_monto_ea', '2026-11-01', '2026-11-30', 71.82, 'pct', 'Tasa de usura, consumo de bajo monto (efectivo anual)', 'Resolución Superintendencia Financiera 1707 de 2026', 'https://www.superfinanciera.gov.co/publicaciones/10116308/superfinanciera-certifica-el-interes-bancario-corriente/', '2026-11-28', '2026-11-28', null),
  ('tasa_usura_popular_urbano_ea', '2026-11-01', '2026-11-30', 88.44, 'pct', 'Tasa de usura, crédito popular productivo urbano (efectivo anual)', 'Resolución Superintendencia Financiera 1707 de 2026', 'https://www.superfinanciera.gov.co/publicaciones/10116308/superfinanciera-certifica-el-interes-bancario-corriente/', '2026-11-28', '2026-11-28', 'Reemplaza al antiguo «microcrédito» desde 2023.'),
  ('tasa_usura_popular_rural_ea', '2026-11-01', '2026-11-30', 66.9, 'pct', 'Tasa de usura, crédito popular productivo rural (efectivo anual)', 'Resolución Superintendencia Financiera 1707 de 2026', 'https://www.superfinanciera.gov.co/publicaciones/10116308/superfinanciera-certifica-el-interes-bancario-corriente/', '2026-11-28', '2026-11-28', null)
on conflict (clave, vigente_desde) do nothing;

insert into referencia.temporadas_plantilla (clave, nombre, descripcion, regla_fecha, orden)
values
  ('precarnaval', 'Precarnaval', 'Semanas de fiestas, verbenas y comparsas antes del Carnaval de Barranquilla: sube la venta de disfraces, accesorios, bebidas y comida.', 'Desde mediados de enero hasta el viernes antes del Carnaval', 1),
  ('carnaval', 'Carnaval', 'Los cuatro días del Carnaval de Barranquilla.', 'Sábado a martes antes del Miércoles de Ceniza', 2),
  ('escolar', 'Temporada escolar', 'Útiles, uniformes y loncheras al empezar clases.', 'Finales de enero y febrero (calendario A)', 3),
  ('mitad_anio', 'Mitad de año', 'Prima de junio, vacaciones y Día del Padre.', 'Junio y julio', 4),
  ('navidad', 'Navidad', 'Prima de diciembre, regalos, novenas y fin de año.', 'Desde el 1 de diciembre hasta el 6 de enero', 5)
on conflict (clave) do nothing;

insert into referencia.tarifas_medio_pago_ref (clave, medio, nombre, pct, fijo, iva_sobre_comision, retencion_pct, fecha_referencia, fuente)
values
  ('efectivo', 'efectivo', 'Efectivo', 0, 0, false, 0, '2026-11-28', 'Sin comisión'),
  ('nequi', 'nequi', 'Nequi o Daviplata', 0, 0, false, 0, '2026-11-28', 'Recibir de personas no tiene costo (prensa 2025–2026). Sin retefuente para billeteras desde nov-2025.'),
  ('breb', 'breb', 'Bre-B', 0, 0, false, 0, '2026-11-28', 'Banco de la República: cada entidad define sus tarifas; por defecto sin costo. Retefuente 0 % desde nov-2025.'),
  ('datafono_wompi', 'tarjeta', 'Tarjeta con Wompi o Nequi', 1.99, 0, true, 1.5, '2026-10-03', 'Enter.co (3 oct 2026). Retefuente 1,5 % sobre ventas con tarjeta: puede ser 0 % según la norma vigente; no aplica a personas naturales no responsables de IVA con RUT en algunos adquirentes.'),
  ('datafono_bold', 'tarjeta', 'Datáfono Bold', 2.69, 30000, true, 1.5, '2026-10-01', 'Referencia de blogs 2026; la tarifa oficial publicada en 2023 era 2,89 % + $300. Retefuente 1,5 %: puede ser 0 % según la norma vigente.'),
  ('qr_wompi', 'qr', 'QR de Wompi', 1, 0, true, 0, '2026-10-03', 'Enter.co y Cambio Colombia (sep–oct 2026).'),
  ('link_wompi', 'link_pago', 'Link de pago Wompi', 2.65, 70000, true, 0, '2026-10-03', 'Enter.co (3 oct 2026). Si te pagan con tarjeta pueden descontarte retefuente.'),
  ('link_bold', 'link_pago', 'Link de pago Bold', 2.99, 90000, true, 0, '2026-09-11', 'Referencia de blogs 2026 para ventas hasta $10 M al mes. Si te pagan con tarjeta pueden descontarte retefuente.'),
  ('link_mercadopago', 'link_pago', 'Link de Mercado Pago', 3.29, 80000, true, 0, '2026-11-28', 'mercadopago.com.co/herramientas-para-vender/link-de-pago (28 nov 2026). A 7 días: 2,99 %; a 14 días: 2,79 %.'),
  ('link_mercadopago_7', 'link_pago', 'Mercado Pago (dinero a 7 días)', 2.99, 80000, true, 0, '2026-11-28', 'mercadopago.com.co/herramientas-para-vender/link-de-pago (28 nov 2026): 2,99 % + $800 + IVA si recibes el dinero a los 7 días.'),
  ('link_mercadopago_14', 'link_pago', 'Mercado Pago (dinero a 14 días)', 2.79, 80000, true, 0, '2026-11-28', 'mercadopago.com.co/herramientas-para-vender/link-de-pago (28 nov 2026): 2,79 % + $800 + IVA si recibes el dinero a los 14 días.')
on conflict (clave) do nothing;
