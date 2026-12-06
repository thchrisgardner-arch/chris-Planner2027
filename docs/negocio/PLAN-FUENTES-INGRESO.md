# Nuevas fuentes de ingreso · plan por fases (Mi negocio)

Viene de 5 prompts de Instagram sobre «ingresos pasivos». Va en **Mi negocio** porque crear una fuente nueva es
emprender; Personal solo tiene una entrada (en Ingresos fijos, cuando la dependencia es alta o media) que lleva aquí,
sin pasar datos de un lado al otro.

Tono: nada de «plata mientras duermes». La mayoría son fuentes semi-pasivas: trabajo al comienzo y mantenimiento.
Centavo no recomienda inversiones (acciones, cripto, CDT) ni productos financieros: solo productos, servicios y contenido.

Ruta: `/negocio/fuentes` (tarjeta en Caja de herramientas). Parar al terminar cada fase y mostrar.

| Fase | Qué hace | IA |
| --- | --- | --- |
| 1 | Tu perfil para emprender: habilidades, intereses, horas, plata para empezar, riesgo, meta al mes y plazo. Con cuentas en el dispositivo (cuánto debe dejarte cada hora). | No |
| 2 | Ideas que te sirven: ~12 ideas con ficha (costo, tiempo, dificultad, crecimiento, mantenimiento, competencia); ordenar, guardar favoritas, «Validar». | Sí |
| 3 | Diseña tu producto digital: pasos, precio, cómo venderlo y entregarlo, mantenimiento; los pasos pasan a Proyectos. | Sí |
| 4 | Tu sistema de contenido: plataformas, frecuencia, reutilizar piezas y cómo cada fuente alimenta a las otras. | Sí |
| 5 | Tu plan completo: tablero «Mis fuentes» con la meta del perfil y lo que entra por ventas registradas. | No |

Datos: el perfil se guarda en el dispositivo (`poku:negocio-emprender`, por negocio); en demo vive en memoria.
Sincronizarlo con el equipo necesita una tabla en Supabase (más adelante). Las fases con IA usan /api/centavo con su
mismo límite y solo envían lo que la persona escribió en el perfil.
