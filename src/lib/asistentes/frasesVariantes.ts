/**
 * Variantes de las frases de los asistentes: otras formas de decir lo mismo para que no se repitan.
 * Cada personaje suma 100 frases entre las de definiciones.ts, frasesAnimo.ts y estas.
 *
 * La App elige una por día (siempre la misma durante el día, para que no cambie en cada render).
 * Mismas reglas de escritura: español de Colombia, tuteo, 4 a 14 palabras, dato concreto cuando lo hay,
 * humor sí, culpa no, sin emojis. Las variantes de una situación usan los mismos datos que la original.
 */
import type { Animo } from "./animo";
import { FICHAS, type Datos, type Tono } from "./definiciones";
import { FRASES_ANIMO } from "./frasesAnimo";
import type { AsistenteId } from "./tipos";

type V = (d: Datos) => string;
type PorTono<T> = Partial<Record<Tono, T[]>>;

export const VARIANTES_SITUACION: Record<AsistenteId, Record<string, PorTono<V>>> = {
  centavo: {
    sinDatos: {
      seco: [() => "Bolsillo en silencio. Demasiado silencio."],
      motivador: [() => "Anota tu primer gasto y le damos forma al mes."],
      tranquilo: [() => "Todavía no registras movimientos este mes."],
    },
    categoriaSube: {
      seco: [(d) => `${d.cat} creció ${d.pct}% desde ${d.mes}. Yo lo vi.`],
      motivador: [(d) => `${d.cat} va ${d.pct}% arriba de ${d.mes}. Hay margen para bajarlo.`],
      tranquilo: [(d) => `Frente a ${d.mes}, ${d.cat} subió ${d.pct}%.`],
    },
    gastoAlto: {
      seco: [(d) => `${d.monto} de una. Mis mejillas tiemblan.`],
      motivador: [(d) => `Hoy salieron ${d.monto}. Si estaba planeado, todo bien.`],
      tranquilo: [(d) => `Se registró un gasto alto hoy: ${d.monto}.`],
    },
    balanceNegativo: {
      seco: [(d) => `Sale más de lo que entra: ${d.dif}. Lo noté.`],
      motivador: [(d) => `${d.dif} separan tus gastos de tus ingresos. Lo cerramos.`],
      tranquilo: [(d) => `Este mes gastas ${d.dif} más de lo que ingresa.`],
    },
    ahorroCerca: {
      seco: [(d) => `${d.meta} en ${d.pct}%. Guardar sí sabes.`],
      motivador: [(d) => `${d.meta} ya va en ${d.pct}%. Último empujón.`],
      tranquilo: [(d) => `Tu ahorro para ${d.meta} llega al ${d.pct}%.`],
    },
    resumen: {
      seco: [(d) => `${d.gastos} en gastos. Contados, uno por uno.`],
      motivador: [(d) => `Este mes van ${d.gastos} en gastos. Todo registrado, bien.`],
      tranquilo: [(d) => `Gastos del mes hasta hoy: ${d.gastos}.`],
    },
    presupuestoCerca: {
      seco: [(d) => `${d.cat} en ${d.pct} %. Quedan ${d.dias} días y ${d.porDia} diarios.`],
      motivador: [(d) => `${d.cat} va en ${d.pct} %. Con ${d.porDia} al día cierras bien.`],
      tranquilo: [(d) => `Quedan ${d.dias} días y ${d.cat} va en ${d.pct} %.`],
    },
    presupuestoPasado: {
      seco: [(d) => `${d.cat} se salió del presupuesto: ${d.exceso} de más.`],
      motivador: [(d) => `${d.cat} pasó el tope por ${d.exceso}. Ajustamos el mes que viene.`],
      tranquilo: [(d) => `${d.cat} va en ${d.pct} % del presupuesto, ${d.exceso} por encima.`],
    },
  },
  brote: {
    sinDatos: {
      seco: [() => "Cero hábitos. Tengo todo el tiempo del mundo."],
      motivador: [() => "Empieza con algo pequeño, como tomar agua."],
      tranquilo: [() => "Todavía no has creado hábitos."],
    },
    rachaRiesgo: {
      seco: [(d) => `${d.habito}: ${d.racha} días. Hoy sigue en blanco.`],
      motivador: [(d) => `${d.racha} días con ${d.habito}. Hoy también cuenta.`],
      tranquilo: [(d) => `Hoy falta ${d.habito}, que lleva ${d.racha} días.`],
    },
    pendientes: {
      seco: [(d) => `Quedan ${d.n}. Sin afán, pero quedan.`],
      motivador: [(d) => `${d.n} hábitos más y el día queda redondo.`],
      tranquilo: [(d) => `Te quedan ${d.n} hábitos por hoy.`],
    },
    todoListo: {
      seco: [() => "Todo marcado. Me voy a tomar el sol."],
      motivador: [() => "Día completo. Eso es constancia."],
      tranquilo: [() => "Todos tus hábitos de hoy están marcados."],
    },
    racha: {
      seco: [(d) => `${d.habito}, ${d.racha} días. Paso a paso.`],
      motivador: [(d) => `¡${d.racha} días con ${d.habito}! Esto ya es costumbre.`],
      tranquilo: [(d) => `${d.habito} suma ${d.racha} días seguidos.`],
    },
    descanso: {
      seco: [() => "Sin hábitos hoy. Me meto en el caparazón."],
      motivador: [() => "Hoy descansas de hábitos. Mañana seguimos."],
      tranquilo: [() => "No hay hábitos para hoy."],
    },
    gymSemana: {
      seco: [(d) => `Semana de gym cumplida. +${d.xp} XP. Yo apenas camino.`],
      motivador: [(d) => `Cumpliste todos los entrenamientos. +${d.xp} XP bien ganados.`],
      tranquilo: [(d) => `Semana de entrenamiento completa. Ganaste ${d.xp} XP.`],
    },
  },
  tuerca: {
    sinDatos: {
      seco: [() => "Sin proyectos. Tengo el lápiz quieto.", () => "Terreno vacío. Ni un ladrillo."],
      motivador: [() => "Un proyecto pequeño ya es una obra.", () => "Elige una idea y la volvemos proyecto."],
      tranquilo: [() => "Todavía no has creado proyectos."],
    },
    vencida: {
      seco: [(d) => `${d.tarea} se venció ${d.cuando}. No se arregla sola.`, (d) => `${d.tarea}, vencida ${d.cuando}. Sigue esperando.`],
      motivador: [(d) => `${d.tarea} quedó pendiente ${d.cuando}. Hoy la sacas.`, (d) => `${d.tarea} venció ${d.cuando}. Un rato y queda lista.`],
      tranquilo: [(d) => `${d.tarea} venció ${d.cuando}.`, (d) => `La fecha de ${d.tarea} era ${d.cuando}.`],
    },
    estancado: {
      seco: [(d) => `${d.proyecto}: ${d.dias} días sin un martillazo.`, (d) => `${d.proyecto} lleva ${d.dias} días criando polvo.`],
      motivador: [(d) => `${d.proyecto} lleva ${d.dias} días quieto. Muévelo con una tarea.`, (d) => `${d.dias} días sin tocar ${d.proyecto}. Hoy le das un empujón.`],
      tranquilo: [(d) => `${d.proyecto} lleva ${d.dias} días sin cambios.`, (d) => `No hay avances en ${d.proyecto} hace ${d.dias} días.`],
    },
    sinTareas: {
      seco: [(d) => `${d.proyecto} sin tareas es solo un nombre.`],
      motivador: [(d) => `Parte ${d.proyecto} en tareas y arranca la obra.`],
      tranquilo: [(d) => `Agrega tareas a ${d.proyecto} para avanzar.`],
    },
    siguiente: {
      seco: [(d) => `Toca ${d.tarea}. Manos a la obra.`, (d) => `${d.tarea}. Eso sigue. No hay más.`],
      motivador: [(d) => `Lo que sigue es ${d.tarea}. Vamos por ella.`, (d) => `${d.tarea} te espera. Una a la vez.`],
      tranquilo: [(d) => `Lo siguiente en tu lista: ${d.tarea}.`, (d) => `La próxima tarea es ${d.tarea}.`],
    },
    todoListo: {
      seco: [() => "Nada pendiente. Voy a revisar dos veces."],
      motivador: [() => "Cero pendientes. Así se trabaja."],
      tranquilo: [() => "Tus tareas están al día."],
    },
  },
  tic: {
    sinDatos: {
      seco: [() => "Nada en la agenda. Eso me pone nervioso.", () => "Agenda en blanco. No me gusta."],
      motivador: [() => "Agenda libre. Anota algo que te ilusione.", () => "Un evento y empezamos a organizar."],
      tranquilo: [() => "Todavía no hay eventos en tu agenda."],
    },
    ahora: {
      seco: [(d) => `${d.evento} a las ${d.hora}. Ya son las ${d.ahora}.`, (d) => `Son las ${d.ahora}. ${d.evento} es a las ${d.hora}. Muévete.`],
      motivador: [(d) => `Se viene ${d.evento} a las ${d.hora}. Vas bien.`, (d) => `A las ${d.hora}, ${d.evento}. Prepárate con calma.`],
      tranquilo: [(d) => `A las ${d.hora} tienes ${d.evento}.`, (d) => `Tu próximo evento: ${d.evento}, a las ${d.hora}.`],
    },
    choque: {
      seco: [(d) => `${d.a} contra ${d.b}. Uno de los dos sobra.`],
      motivador: [(d) => `${d.a} y ${d.b} se pisan. Movemos uno y listo.`],
      tranquilo: [(d) => `Hoy ${d.a} y ${d.b} tienen el mismo horario.`],
    },
    manana: {
      seco: [(d) => `${d.que} vence mañana. Te lo dije primero.`, (d) => `Mañana: ${d.que}. Sin excusas.`],
      motivador: [(d) => `${d.que} vence mañana. Hoy lo dejas listo.`, (d) => `Adelanta ${d.que} hoy y mañana respiras.`],
      tranquilo: [(d) => `${d.que} vence mañana.`, (d) => `Para mañana tienes ${d.que}.`],
    },
    hoy: {
      seco: [(d) => `${d.n} hoy. Primero a las ${d.hora}. Puntual.`, (d) => `Desde las ${d.hora}, ${d.n}. Reloj en mano.`],
      motivador: [(d) => `Hoy tienes ${d.n}. A las ${d.hora} empieza todo.`, (d) => `${d.n} en la agenda. Primero a las ${d.hora}, tú puedes.`],
      tranquilo: [(d) => `Tu día: ${d.n}, el primero a las ${d.hora}.`, (d) => `Hoy hay ${d.n}. Empiezas a las ${d.hora}.`],
    },
    libre: {
      seco: [() => "Agenda limpia hoy. No te acostumbres."],
      motivador: [() => "Hoy no tienes compromisos. Disfrútalo."],
      tranquilo: [() => "No hay eventos para hoy."],
    },
  },
  cima: {
    sinDatos: {
      seco: [() => "Sin meta no hay subida.", () => "Montaña sin cumbre. No me sirve."],
      motivador: [() => "Escoge una cumbre para 2027 y subimos.", () => "Un objetivo claro y empezamos a escalar."],
      tranquilo: [() => "Todavía no has definido objetivos.", () => "Cuando crees un objetivo, aquí verás tu avance."],
    },
    logrado: {
      seco: [(d) => `${d.meta}, hecho. Hay más montañas.`, (d) => `Cumbre: ${d.meta}. Bajamos y subimos otra.`],
      motivador: [(d) => `¡${d.meta} cumplido! Llegaste arriba.`, (d) => `${d.meta} ya es tuyo. Qué subida.`, (d) => `Cumpliste ${d.meta}. Esa terquedad sirve.`],
      tranquilo: [(d) => `${d.meta} está cumplido.`, (d) => `Lograste tu objetivo: ${d.meta}.`],
    },
    atrasado: {
      seco: [(d) => `${d.pct}% y ya es ${d.mes}. A trepar.`, (d) => `Es ${d.mes} y vas en ${d.pct}%. Cuernos abajo, a subir.`],
      motivador: [(d) => `Vas en ${d.pct}% en ${d.mes}. Todavía se alcanza.`, (d) => `${d.pct}% en ${d.mes}. Un paso hoy cambia la cuenta.`],
      tranquilo: [(d) => `En ${d.mes} tu avance es del ${d.pct}%.`, (d) => `Vas en ${d.pct}%, algo atrás del ritmo para ${d.mes}.`],
    },
    adelantado: {
      seco: [(d) => `${d.pct}% en ${d.mes}. Bien. No aflojes.`, (d) => `Adelante: ${d.pct}% en ${d.mes}. Sigue terco.`],
      motivador: [(d) => `${d.pct}% en ${d.mes}. Vas por delante.`, (d) => `Ya vas en ${d.pct}% y es ${d.mes}. Qué ritmo.`],
      tranquilo: [(d) => `Tu avance es del ${d.pct}%, más de lo esperado.`, (d) => `En ${d.mes} ya vas en ${d.pct}%.`],
    },
    enRitmo: {
      seco: [(d) => `${d.pct}% en ${d.mes}. Ni más ni menos.`, (d) => `Al día: ${d.pct}% en ${d.mes}. No pares.`],
      motivador: [(d) => `${d.pct}% en ${d.mes}. Vas justo donde debes.`, (d) => `Buen paso: ${d.pct}% en ${d.mes}.`],
      tranquilo: [(d) => `Vas en ${d.pct}%, justo al ritmo de ${d.mes}.`, (d) => `Tu avance de ${d.pct}% va según lo previsto.`],
    },
  },
  antojo: {
    sinDatos: {
      seco: [() => "Wishlist vacía. Mis patitas se aburren.", () => "Ningún antojo. ¿Estás bien?", () => "Nada que mirar. Qué desperdicio de vitrina."],
      motivador: [() => "Anota ese algo que llevas tiempo queriendo.", () => "Guarda tu primer deseo y armamos el plan."],
      tranquilo: [() => "Todavía no tienes deseos guardados.", () => "Tus deseos aparecerán aquí cuando los guardes."],
    },
    alcanza: {
      seco: [(d) => `${d.deseo} ya cabe. El ahorro ni se entera.`, (d) => `Tu ahorro sigue entero y ${d.deseo} cabe. Tentador.`, (d) => `${d.deseo}: luz verde. Yo no te dije nada.`],
      motivador: [(d) => `¡${d.deseo} ya está a tu alcance sin tocar el ahorro!`, (d) => `Lo lograste: ${d.deseo} cabe en tu plata.`, (d) => `${d.deseo} ya se puede, y el ahorro sigue intacto.`],
      tranquilo: [(d) => `${d.deseo} ya cabe sin usar tu ahorro.`, (d) => `Tienes con qué comprar ${d.deseo} sin tocar el ahorro.`, (d) => `${d.deseo} está dentro de tu presupuesto.`],
    },
    esperar: {
      seco: [(d) => `${d.deseo} puede esperar. Faltan ${d.falta}.`, (d) => `Faltan ${d.falta} para ${d.deseo}. Yo también me aguanto.`, (d) => `${d.deseo} todavía no. Le faltan ${d.falta}.`],
      motivador: [(d) => `Solo ${d.falta} y ${d.deseo} es tuyo.`, (d) => `${d.deseo} está a ${d.falta}. Aguanta un poco.`, (d) => `Quedan ${d.falta} para ${d.deseo}. Vas cerca.`],
      tranquilo: [(d) => `A ${d.deseo} le faltan ${d.falta}.`, (d) => `Faltan ${d.falta} para comprar ${d.deseo} sin tocar el ahorro.`, (d) => `${d.deseo} necesita ${d.falta} más.`],
    },
    ahorrando: {
      seco: [(d) => `${d.deseo}: ${d.pct}%. Me muerdo las uñas.`, (d) => `${d.pct}% para ${d.deseo}. Esperar me cuesta.`, (d) => `${d.deseo} en ${d.pct}%. Lo miro todos los días.`],
      motivador: [(d) => `${d.deseo} ya va en ${d.pct}%. Cada peso cuenta.`, (d) => `${d.pct}% de ${d.deseo}. Falta menos.`, (d) => `Vas en ${d.pct}% para ${d.deseo}. Buen ritmo.`],
      tranquilo: [(d) => `Llevas ${d.pct}% para ${d.deseo}.`, (d) => `El ahorro de ${d.deseo} va en ${d.pct}%.`, (d) => `${d.deseo}: ${d.pct}% ahorrado.`],
    },
  },
};

export const VARIANTES_ANIMO: Record<AsistenteId, Partial<Record<Animo, PorTono<string>>>> = {
  centavo: {
    radiante: {
      seco: ["Todo anotado y la plata rindiendo. Me suben los cachetes.", "Mes impecable. Voy a guardar este momento."],
      motivador: ["Tus finanzas brillan este mes. Sigue así.", "Gastas con cabeza y ahorras. Qué buen mes."],
      tranquilo: ["Este mes tus cuentas están en muy buen punto.", "Tus gastos y ahorros van muy bien."],
    },
    feliz: {
      seco: ["Plata en orden. Hasta me relajo un poco."],
      motivador: ["Vas bien con la plata. Un registro a la vez."],
      tranquilo: ["Tus finanzas van bien este mes."],
    },
    tranquilo: {
      seco: ["Cuentas quietas. Me gusta lo predecible."],
      motivador: ["Todo estable. Un pequeño ahorro y subimos."],
      tranquilo: ["No hay cambios grandes en tus finanzas."],
    },
    preocupado: {
      seco: ["Hace días no sé de tu plata. Me preocupo.", "Mis bolsas están vacías de datos. Anota algo."],
      motivador: ["Ponte al día con los gastos y seguimos.", "Dos minutos registrando y recuperas el control."],
      tranquilo: ["Llevas unos días sin registrar gastos.", "Hay días recientes sin movimientos registrados."],
    },
    triste: {
      seco: ["Mes cuesta arriba. Igual lo sacamos.", "La plata se fue rápido. Pasa. Ajustamos."],
      motivador: ["Mes pesado, pero aún hay tiempo para ajustar.", "Un gasto menos esta semana ya ayuda."],
      tranquilo: ["Tus gastos van más altos que de costumbre.", "Este mes gastas más de lo habitual."],
    },
    dormido: {
      seco: ["Sin movimientos. Me acurruco en la moneda.", "Silencio total. Zzz… avísame si entra plata."],
      motivador: ["Un movimiento y volvemos a contar juntos.", "Anota algo y me levanto de un salto."],
      tranquilo: ["No hay movimientos recientes para mostrar.", "Aún no tienes registros recientes."],
    },
  },
  brote: {
    radiante: {
      seco: ["Todo cumplido otra vez. Voy despacio, pero tú no.", "Constancia de tortuga. La mejor."],
      motivador: ["Tus hábitos están en su mejor momento.", "Racha firme y todo marcado. Qué nivel."],
      tranquilo: ["Llevas varios días cumpliendo todos tus hábitos.", "Tus hábitos van muy bien."],
    },
    feliz: {
      seco: ["Buen ritmo. Lento llega lejos."],
      motivador: ["Tus hábitos van bien. Uno más y listo."],
      tranquilo: ["Vas cumpliendo bien tus hábitos."],
    },
    tranquilo: {
      seco: ["Constante. Así me gusta."],
      motivador: ["Ritmo estable. Hoy suma otro hábito."],
      tranquilo: ["Tus hábitos siguen un ritmo estable."],
    },
    preocupado: {
      seco: ["Algunos hábitos esperan. Yo también.", "Quedan pendientes. Sin prisa, pero sin pausa."],
      motivador: ["Marca uno de los pendientes y te sientes mejor.", "Aún hay tiempo hoy. Vamos por uno."],
      tranquilo: ["Algunos hábitos no se han marcado.", "Esta semana quedan hábitos sin cumplir."],
    },
    triste: {
      seco: ["Racha en cero. Yo empiezo despacio siempre.", "Se cortó. Nada grave. Volvemos."],
      motivador: ["Racha nueva desde hoy. Tú puedes.", "Un hábito hoy y la racha vuelve a crecer."],
      tranquilo: ["Tu racha volvió a empezar.", "Puedes iniciar una racha nueva hoy."],
    },
    dormido: {
      seco: ["Nada marcado. Me quedo en el caparazón.", "Días quietos. Yo hiberno."],
      motivador: ["Un hábito y salgo del caparazón contigo.", "Marca algo pequeño y arrancamos."],
      tranquilo: ["No hay hábitos marcados en los últimos días.", "Tus hábitos llevan días sin registros."],
    },
  },
  tuerca: {
    radiante: {
      seco: ["Obra impecable. No encuentro nada que criticar.", "Todo avanza. Me quedé sin quejas."],
      motivador: ["Tus proyectos avanzan solidísimos.", "Nada vencido y todo en marcha. Excelente."],
      tranquilo: ["Todos tus proyectos van al día.", "No tienes tareas vencidas."],
    },
    feliz: {
      seco: ["Avanza la obra. Casi sonrío."],
      motivador: ["Buen ritmo de trabajo. A seguir construyendo."],
      tranquilo: ["Tus proyectos avanzan a buen ritmo."],
    },
    tranquilo: {
      seco: ["Obra estable. Ajusta un par de tornillos."],
      motivador: ["Todo estable. Una tarea más y subes."],
      tranquilo: ["Tus proyectos no tienen cambios grandes."],
    },
    preocupado: {
      seco: ["Hay obras quietas. Las herramientas se oxidan.", "Proyectos frenados. Saca el lápiz."],
      motivador: ["Elige un proyecto quieto y dale una tarea.", "Una tarea pequeña destraba cualquier proyecto."],
      tranquilo: ["Hay proyectos sin avance reciente.", "Algunos proyectos llevan días sin cambios."],
    },
    triste: {
      seco: ["Se juntaron tareas vencidas. Una por una.", "Pila de pendientes. Empecemos por la más fácil."],
      motivador: ["Cierra una tarea vencida y la pila baja.", "Hoy despejamos una vencida. Vamos."],
      tranquilo: ["Tienes tareas que pasaron su fecha.", "Varias tareas siguen vencidas."],
    },
    dormido: {
      seco: ["Sin obras. Me pongo a roer madera.", "Taller cerrado. Nadie construye."],
      motivador: ["Crea un proyecto y abro el taller.", "Una idea basta para empezar a construir."],
      tranquilo: ["No hay proyectos activos por ahora.", "Todavía no hay proyectos en marcha."],
    },
  },
  tic: {
    radiante: {
      seco: ["Cero retrasos. Así, siempre así.", "Puntualidad perfecta. Me emociono por dentro."],
      motivador: ["Todo a tiempo esta semana. Gran organización.", "Vas puntual en todo. Qué control."],
      tranquilo: ["No tienes retrasos ni cruces.", "Todos tus compromisos van a tiempo."],
    },
    feliz: {
      seco: ["Agenda ordenada. Sigue así, sin fallar."],
      motivador: ["Tu agenda va bien. Revisa lo de mañana."],
      tranquilo: ["Tu agenda está organizada."],
    },
    tranquilo: {
      seco: ["Agenda normal. Mantén el reloj a la vista."],
      motivador: ["Todo en su lugar. Planea la semana."],
      tranquilo: ["No hay cambios en tu agenda."],
    },
    preocupado: {
      seco: ["Horarios cruzados. Así no se puede.", "Dos cosas a la vez. Imposible. Decide."],
      motivador: ["Mueve uno de los compromisos y quedas libre.", "Un ajuste y la agenda vuelve a cuadrar."],
      tranquilo: ["Hay eventos con horarios cruzados.", "Algunos compromisos se superponen."],
    },
    triste: {
      seco: ["Fechas vencidas. El reloj no espera.", "Se pasaron fechas. Respira y reagenda."],
      motivador: ["Reagenda lo vencido y empiezas limpio.", "Pon nuevas fechas y retomamos el control."],
      tranquilo: ["Hay compromisos con la fecha vencida.", "Algunas fechas ya pasaron sin cerrarse."],
    },
    dormido: {
      seco: ["Agenda vacía. Me congelo de aburrimiento.", "Sin eventos. Mi reloj sigue sonando solo."],
      motivador: ["Agenda algo y vuelvo a la acción.", "Un evento y empezamos a cuadrar horarios."],
      tranquilo: ["No hay eventos agendados.", "Tu agenda está vacía por ahora."],
    },
  },
  cima: {
    radiante: {
      seco: ["Vas adelante. Bien. Ahora más alto.", "Arriba del ritmo. Ni se te ocurra frenar."],
      motivador: ["Tus metas van por delante. Gran año.", "Subes rápido hacia tus objetivos 2027."],
      tranquilo: ["Vas por encima del ritmo en tus objetivos.", "Tus objetivos avanzan más rápido de lo previsto."],
    },
    feliz: {
      seco: ["Subida firme. Nada de mirar abajo."],
      motivador: ["Buen avance. La cumbre se acerca."],
      tranquilo: ["Tus objetivos avanzan bien."],
    },
    tranquilo: {
      seco: ["Ritmo normal. Normal no es cumbre."],
      motivador: ["Vas en ritmo. Un paso extra esta semana."],
      tranquilo: ["Tus objetivos van al ritmo normal."],
    },
    preocupado: {
      seco: ["Te estás quedando atrás. Arriba, ya.", "La cumbre no baja. Tú subes."],
      motivador: ["Un avance hoy y recortas la distancia.", "Todavía hay año para alcanzar tus metas."],
      tranquilo: ["Algunos objetivos van atrasados.", "Tu avance está por debajo de lo esperado."],
    },
    triste: {
      seco: ["Objetivos quietos. La montaña no se escala sola.", "Mucha pausa. Un paso, aunque sea corto."],
      motivador: ["Escoge una meta y dale un avance hoy.", "Cada paso cuenta. Empieza por uno."],
      tranquilo: ["Tus objetivos no han avanzado recientemente.", "Hay objetivos sin avance."],
    },
    dormido: {
      seco: ["Sin cumbres a la vista. Me echo en la roca.", "Nada que escalar. Qué desperdicio de cuernos."],
      motivador: ["Escoge una cumbre 2027 y arrancamos.", "Define una meta y empiezo a escalar contigo."],
      tranquilo: ["No hay objetivos definidos.", "Todavía no tienes objetivos creados."],
    },
  },
  antojo: {
    radiante: {
      seco: ["Todo con plan. Me cuesta tentarte.", "Ahorras primero, compras después. Me ganaste."],
      motivador: ["Deseos con plan y ahorro intacto. Qué bien.", "Tus compras van con cabeza. Así sí."],
      tranquilo: ["Todos tus deseos tienen plan de ahorro.", "Tu wishlist está muy bien organizada."],
    },
    feliz: {
      seco: ["Antojos bajo control. Casi."],
      motivador: ["Tus deseos van con buen plan."],
      tranquilo: ["Tus deseos van bien encaminados."],
    },
    tranquilo: {
      seco: ["Wishlist tranquila. Yo sigo husmeando."],
      motivador: ["Ponle meta a otro deseo y avanzamos."],
      tranquilo: ["No hay cambios en tu wishlist."],
    },
    preocupado: {
      seco: ["Antojos sueltos por ahí. Peligroso.", "Muchos deseos y cero plan. Te conozco."],
      motivador: ["Elige un deseo y ponle meta de ahorro.", "Un plan por deseo y compras tranquilo."],
      tranquilo: ["Hay deseos sin meta de ahorro.", "Algunos deseos todavía no tienen plan."],
    },
    triste: {
      seco: ["Compra adelantada. A mí también me pasa.", "Se escapó una compra. La próxima la planeamos."],
      motivador: ["Arma el plan antes de la próxima compra.", "Siguiente deseo, con meta. Tú puedes."],
      tranquilo: ["Hubo compras antes de completar la meta.", "Una compra se hizo sin el ahorro listo."],
    },
    dormido: {
      seco: ["Sin antojos. Me escondo en la bolsa.", "Nada que mirar. Me voy a dormir."],
      motivador: ["Guarda un deseo y lo vigilamos juntos.", "Anota algo que quieras y lo planeamos."],
      tranquilo: ["No tienes deseos guardados.", "Aún no hay deseos en tu wishlist."],
    },
  },
};

export const VARIANTES_VACIO: Record<AsistenteId, PorTono<string>> = {
  centavo: { seco: ["Bolsillo vacío de datos. Por ahora."] },
  brote: { motivador: ["Un hábito pequeño y empezamos a crecer."] },
  tuerca: {
    seco: ["Taller listo. Falta la obra."],
    motivador: ["Una idea basta. Yo la vuelvo plan."],
  },
  tic: {
    seco: ["Nada agendado. Me pone nervioso."],
    motivador: ["Agrega un evento y organizamos tu semana."],
  },
  cima: {
    seco: ["Sin cumbre no hay subida."],
    motivador: ["Escoge una meta grande. La subimos juntos."],
    tranquilo: ["Aquí verás el avance de tus objetivos."],
  },
  antojo: {
    seco: ["Vitrina vacía. Mis patitas sufren."],
    motivador: ["Anota tu antojo y le buscamos el momento."],
    tranquilo: ["Aquí verás tus deseos y cuándo comprarlos."],
  },
};

/* ───────── Costeño (Barranquilla) ─────────
 * Si el personaje tiene prendido «Habla costeño», estas frases reemplazan las del tono elegido en sus
 * mensajes (situaciones, ánimo y estado vacío). Sabor de la Costa sin groserías: ajá, erda, ombe, cule,
 * qué molleja, bacano, vaina, pilas, a la orden. Las reacciones y celebraciones siguen en su tono.
 */
export interface FrasesCostenas {
  situacion: Record<string, V[]>;
  animo: Record<Animo, string[]>;
  vacio: string[];
}

export const COSTENO: Record<AsistenteId, FrasesCostenas> = {
  centavo: {
    situacion: {
      sinDatos: [() => "Ajá, ¿y la plata dónde está? Anota algo, pues."],
      categoriaSube: [(d) => `Erda, ${d.cat} subió ${d.pct}% desde ${d.mes}. Pilas ahí.`],
      gastoAlto: [(d) => `¡Ay, mi madre! ${d.monto} de un solo totazo.`],
      balanceNegativo: [(d) => `Ombe, está saliendo ${d.dif} más de lo que entra.`],
      ahorroCerca: [(d) => `¡Qué molleja! ${d.meta} ya va en ${d.pct}%.`],
      resumen: [(d) => `Llevas ${d.gastos} gastados este mes. Todo anotadito.`],
      presupuestoCerca: [(d) => `Pilas con ${d.cat}: vas en ${d.pct} %. Quedan ${d.porDia} al día.`],
      presupuestoPasado: [(d) => `Erda, ${d.cat} se pasó del tope por ${d.exceso}. El otro mes lo cuadramos.`],
    },
    animo: {
      radiante: ["¡Qué molleja de mes! La plata está rindiendo full."],
      feliz: ["Bacano, las cuentas cuadran. Así es la vaina."],
      tranquilo: ["Todo suave con la plata. Relajao."],
      preocupado: ["Ajá, ¿y qué pasó? Hace días no anotas nada."],
      triste: ["Cule mes pesado. Tranquilo, que esto lo sacamos."],
      dormido: ["Esto está más quieto que siesta a mediodía."],
    },
    vacio: ["Ajá, no hay plata que contar todavía."],
  },
  brote: {
    situacion: {
      sinDatos: [() => "Ombe, ni un hábito. Arranca con uno chiquito."],
      rachaRiesgo: [(d) => `Pilas, ${d.habito} lleva ${d.racha} días y hoy no lo has marcado.`],
      pendientes: [(d) => `Te faltan ${d.n} hoy. Suave, que alcanza.`],
      todoListo: [() => "¡Qué nota! Todo marcado. Ahora sí, a coger brisa."],
      racha: [(d) => `¡Erda! ${d.racha} días seguidos con ${d.habito}. Qué molleja.`],
      descanso: [() => "Hoy no toca nada. Hamaca y brisa."],
      gymSemana: [(d) => `¡Semana de gym coronada! +${d.xp} XP. Bacano.`],
      gymFalta: [(d) => `Ajá, el ${d.dia} no fuiste al gym. ${d.alcanza === "si" ? "Todavía alcanzas, pilas." : "La otra semana la coronas."}`],
      gymFaltas: [(d) => `Van ${d.n} entrenamientos sin hacer. ${d.alcanza === "si" ? "Todavía hay tiempo, ombe." : "La otra semana arrancamos con toda."}`],
    },
    animo: {
      radiante: ["¡Qué molleja de constancia! Ni yo lo creía."],
      feliz: ["Vas bacano con los hábitos. Suavecito."],
      tranquilo: ["Ni rápido ni lento. Relajao, como la tortuga."],
      preocupado: ["Ajá, quedan hábitos sueltos. Todavía hay tiempo."],
      triste: ["Se cayó la racha. Tranquilo, mañana arrancamos otra."],
      dormido: ["Esto está más quieto que el río en sequía."],
    },
    vacio: ["Ningún hábito todavía. Con calma, ombe."],
  },
  tuerca: {
    situacion: {
      sinDatos: [() => "Ajá, ¿y la obra? No hay nada que construir.", () => "Ombe, crea un proyecto y le metemos la mano."],
      vencida: [(d) => `Erda, ${d.tarea} se venció ${d.cuando}. Sácala hoy.`],
      estancado: [(d) => `${d.proyecto} lleva ${d.dias} días quieto. ¿Qué es la vaina?`],
      sinTareas: [(d) => `${d.proyecto} no tiene tareas. Así no se camella.`],
      siguiente: [(d) => `Lo que sigue es ${d.tarea}. A camellar, pues.`, (d) => `Pilas con ${d.tarea}, que es lo que sigue.`],
      todoListo: [() => "¡Qué nota! Cero pendientes. Cule trabajo."],
    },
    animo: {
      radiante: ["¡Qué molleja! Todo al día. Me quedé sin quejas."],
      feliz: ["La obra va bacana. Sigue camellando."],
      tranquilo: ["Todo suave en el taller. Aprieta un par de tuercas."],
      preocupado: ["Ajá, hay proyectos quietos. ¿Los partimos?"],
      triste: ["Se juntó un bololó de tareas. Una por una."],
      dormido: ["Taller cerrado. Me voy a hacer el loco."],
    },
    vacio: ["Nada que construir. El taller está esperando."],
  },
  tic: {
    situacion: {
      sinDatos: [() => "Ajá, agenda vacía. Eso me pone nervioso.", () => "Ombe, anota algo, que yo vivo del reloj."],
      ahora: [(d) => `Pilas, ${d.evento} es a las ${d.hora} y ya son las ${d.ahora}.`],
      choque: [(d) => `Erda, ${d.a} y ${d.b} se cruzan hoy. Escoge uno.`],
      manana: [(d) => `Mañana vence ${d.que}. No te hagas el loco.`, (d) => `Ajá, ${d.que} es para mañana. Adelántalo hoy.`],
      hoy: [(d) => `Hoy tienes ${d.n}, el primero a las ${d.hora}. Pilas.`],
      libre: [() => "Hoy no hay nada. A coger brisa, pues."],
    },
    animo: {
      radiante: ["¡Qué molleja! Todo a tiempo. Puntual, como debe ser."],
      feliz: ["Agenda bacana. Así me gusta."],
      tranquilo: ["Agenda suave. Sin afanes, por ahora."],
      preocupado: ["Ajá, hay horarios cruzados. Alguien tiene que decidir."],
      triste: ["Erda, se pasaron unas fechas. Reagendemos, tranquilo."],
      dormido: ["Agenda más vacía que playa en lunes."],
    },
    vacio: ["Ajá, no hay nada agendado todavía."],
  },
  cima: {
    situacion: {
      sinDatos: [() => "Ombe, sin meta no hay pa' dónde subir.", () => "Ajá, ¿y la cumbre? Ponle un objetivo al 2027."],
      logrado: [(d) => `¡Qué molleja! Lograste ${d.meta}. A la siguiente.`, (d) => `¡Erda! ${d.meta} coronado. Así es la vaina.`],
      atrasado: [(d) => `Vas en ${d.pct}% y ya es ${d.mes}. Pilas, toca subir.`],
      adelantado: [(d) => `${d.pct}% en ${d.mes}. Bacano, pero no te relajes.`],
      enRitmo: [(d) => `${d.pct}% en ${d.mes}. Ahí vamos, suave pero firme.`, (d) => `Vas al pelo: ${d.pct}% en ${d.mes}.`],
    },
    animo: {
      radiante: ["¡Qué molleja de año! Vas por encima del ritmo."],
      feliz: ["Subida bacana. No mires pa' abajo."],
      tranquilo: ["Vas suave. Un empujoncito más, ombe."],
      preocupado: ["Ajá, te estás quedando atrás. Arriba, pues."],
      triste: ["La montaña sigue ahí. Un pasito hoy, aunque sea."],
      dormido: ["Sin cumbre a la vista. Me echo en la roca."],
    },
    vacio: ["Ombe, sin objetivos no hay montaña."],
  },
  antojo: {
    situacion: {
      sinDatos: [() => "Ajá, ¿no se te antoja nada? Qué raro.", () => "Ombe, guarda ese antojo y lo planeamos."],
      alcanza: [(d) => `¡Qué molleja! ${d.deseo} ya cabe sin tocar el ahorro.`, (d) => `Ajá, ${d.deseo} ya se puede. Yo no dije nada.`],
      esperar: [(d) => `Aguanta, que a ${d.deseo} le faltan ${d.falta}.`, (d) => `Erda, faltan ${d.falta} pa' ${d.deseo}. Ya casi.`],
      ahorrando: [(d) => `${d.deseo} va en ${d.pct}%. Me tiene cule ansioso.`, (d) => `Ombe, ${d.deseo} ya va en ${d.pct}%. Falta poquito.`],
    },
    animo: {
      radiante: ["¡Qué nota! Todo con plan. Así no te tiento."],
      feliz: ["Tus antojos van bacanos, con plan y todo."],
      tranquilo: ["Wishlist suave. Yo sigo husmeando."],
      preocupado: ["Ajá, hay antojos sueltos sin plan. Pilas."],
      triste: ["Se te escapó una compra. Tranquilo, a todos nos pasa."],
      dormido: ["Nada a la vista. Me meto en la bolsa a dormir."],
    },
    vacio: ["Ajá, no hay antojos guardados todavía."],
  },
};

/* ───────── elegir una variante por día ───────── */

/** Número estable a partir de un texto (la misma semilla da siempre la misma variante) */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function elegir<T>(opciones: readonly T[], semilla: string): T {
  return opciones[hash(semilla) % opciones.length];
}

export function fraseSituacion(id: AsistenteId, regla: string, tono: Tono, d: Datos, dia: string, costeno = false): string {
  const costenas = costeno ? COSTENO[id].situacion[regla] : undefined;
  if (costenas?.length) return elegir(costenas, `${dia}|${id}|${regla}|costeno`)(d);
  const base = FICHAS[id].plantillas[regla][tono];
  const extra = VARIANTES_SITUACION[id][regla]?.[tono] ?? [];
  return elegir([base, ...extra], `${dia}|${id}|${regla}|${tono}`)(d);
}

export function fraseAnimo(id: AsistenteId, animo: Animo, tono: Tono, dia: string, costeno = false): string {
  if (costeno) return elegir(COSTENO[id].animo[animo], `${dia}|${id}|animo:${animo}|costeno`);
  const extra = VARIANTES_ANIMO[id][animo]?.[tono] ?? [];
  return elegir([FRASES_ANIMO[id][animo][tono], ...extra], `${dia}|${id}|animo:${animo}|${tono}`);
}

export function fraseVacio(id: AsistenteId, tono: Tono, dia: string, costeno = false): string {
  if (costeno) return elegir(COSTENO[id].vacio, `${dia}|${id}|vacio|costeno`);
  const extra = VARIANTES_VACIO[id][tono] ?? [];
  return elegir([FICHAS[id].vacio[tono], ...extra], `${dia}|${id}|vacio|${tono}`);
}

/** Todas las frases de un personaje (originales + variantes), para contarlas y revisarlas */
export function costenasDe(id: AsistenteId): number {
  const c = COSTENO[id];
  return Object.values(c.situacion).reduce((n, v) => n + v.length, 0) + Object.values(c.animo).reduce((n, v) => n + v.length, 0) + c.vacio.length;
}

export function frasesDe(id: AsistenteId): { situaciones: number; animo: number; vacio: number; total: number } {
  const contar = <T>(r: Record<string, T | T[]> | Partial<Record<string, T[]>>) => Object.values(r).reduce((n: number, v) => n + (Array.isArray(v) ? v.length : 1), 0);
  let situaciones = 0;
  for (const [regla, p] of Object.entries(FICHAS[id].plantillas)) situaciones += Object.keys(p).length + contar(VARIANTES_SITUACION[id][regla] ?? {});
  let animo = 0;
  for (const [a, p] of Object.entries(FRASES_ANIMO[id])) animo += Object.keys(p).length + contar(VARIANTES_ANIMO[id][a as Animo] ?? {});
  const vacio = Object.keys(FICHAS[id].vacio).length + contar(VARIANTES_VACIO[id]);
  return { situaciones, animo, vacio, total: situaciones + animo + vacio };
}
