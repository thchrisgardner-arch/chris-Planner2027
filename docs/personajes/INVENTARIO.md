# Inventario de personajes · Poku Poku

> Fase A (solo documento). Generado recorriendo el código de la **app** (`2027/src`) y de la **web** (`poku-poku-sitio/src`).
> Fuente nueva: los 6 PNG aprobados en `assets-fuente/personajes/aprobados/` (centavo, brote, tuerca, tic, cima, antojo).

## Resumen

- **167 apariciones** de personajes: **76 en la app** y **91 en la web**.
- Hoy todos son el SVG por capas `<Asistente>` (rig con 20 momentos, 5 ángulos, 4 etapas de crecimiento, momentos de rey, 8 poses, accesorios y colores personalizables).
- **56 apariciones eligen la pose en tiempo de ejecución** (según el ánimo, una alerta, la fase…). En la tabla aparecen como “dinámica”; en la fase D se traducen con la misma tabla de equivalencias.
- Regla de tamaño: todo lo que mide **48 px o menos** (avatares, miniaturas, chips, menú) pasa a la versión **ícono**.

## 1. Dónde aparece cada personaje

### App (`2027`)

| # | Archivo | Personaje | Pose / momento actual | Tamaño (px) | Animado | → Pose nueva | Animación nueva |
|---|---|---|---|---|---|---|---|
| 1 | `src/app/dev/asistentes/Galeria.tsx:57` | id | `base` | 220 | no | feliz | flotar |
| 2 | `src/app/dev/asistentes/Galeria.tsx:72` | id | `idle` | 440 | no | feliz | flotar |
| 3 | `src/app/dev/asistentes/Galeria.tsx:106` | id | `idle` | 150 | no | feliz | flotar |
| 4 | `src/app/dev/asistentes/Galeria.tsx:110` | id | `base` | 150 | no | feliz | flotar |
| 5 | `src/app/dev/asistentes/Galeria.tsx:119` | id | `base` | 130 | sí | feliz | flotar |
| 6 | `src/app/dev/asistentes/Galeria.tsx:129` | id | `m` | 130 | sí | según la expresión (dinámica) | la de la pose resultante |
| 7 | `src/app/dev/asistentes/Galeria.tsx:141` | id | `base` | 130 | sí | feliz | flotar |
| 8 | `src/app/dev/asistentes/Galeria.tsx:151` | id | `m` | 130 | sí | según la expresión (dinámica) | la de la pose resultante |
| 9 | `src/app/dev/asistentes/Galeria.tsx:161` | id | `p` | 72 | no | según la expresión (dinámica) | la de la pose resultante |
| 10 | `src/components/calculadoras/piezas.tsx:85` | personaje | `feliz` | 64 | no | feliz | flotar |
| 11 | `src/components/espacio/DondeTrabajas.tsx:77` | brote | `feliz` | 176 | sí | feliz | flotar |
| 12 | `src/components/espacio/DondeTrabajas.tsx:86` | tuerca | `orgulloso` | 176 | sí | feliz | rebote |
| 13 | `src/components/layout/FotoPerfil.tsx:42` | id | `feliz` | Math.round(size * escala) | no | feliz | flotar |
| 14 | `src/components/layout/WelcomeModal.tsx:88` | id | `idle` | 48 | no | ícono | ninguna (fundido al cambiar) |
| 15 | `src/modules/asistentes/Celebraciones.tsx:322` | id | `celebrando` | 200 | sí | celebrando | salto + estrellas |
| 16 | `src/modules/asistentes/Celebraciones.tsx:378` | id | `pose` | c.tipo === "coronacion" ? 210 : 240 | sí | según la expresión (dinámica) | la de la pose resultante |
| 17 | `src/modules/asistentes/ChequeoAnimo.tsx:103` | estado.principal | `o.pose` | 52 | no | según la expresión (dinámica) | la de la pose resultante |
| 18 | `src/modules/asistentes/ConexionDelDia.tsx:80` | c.asistentes[0] | `MOMENTO_DE_LUGAR.conexion` | 72 | no | según la expresión (dinámica) | la de la pose resultante |
| 19 | `src/modules/asistentes/ConexionDelDia.tsx:83` | c.asistentes[1] | `MOMENTO_DE_LUGAR.conexion` | 72 | no | según la expresión (dinámica) | la de la pose resultante |
| 20 | `src/modules/asistentes/EditorAsistentes.tsx:177` | id | `idle` | 40 | no | ícono | ninguna (fundido al cambiar) |
| 21 | `src/modules/asistentes/EditorAsistentes.tsx:286` | id | `momento` | tamano | sí | según la expresión (dinámica) | la de la pose resultante |
| 22 | `src/modules/asistentes/EditorAsistentes.tsx:289` | id | `momento` | Math.min(tamano, 200) | sí | según la expresión (dinámica) | la de la pose resultante |
| 23 | `src/modules/asistentes/EditorAsistentes.tsx:488` | id | `idle` | 48 | no | ícono | ninguna (fundido al cambiar) |
| 24 | `src/modules/asistentes/EditorAsistentes.tsx:510` | id | `e` | 44 | no | ícono | ninguna (fundido al cambiar) |
| 25 | `src/modules/asistentes/EditorAsistentes.tsx:526` | id | `m` | 40 | no | ícono | ninguna (fundido al cambiar) |
| 26 | `src/modules/asistentes/EditorAsistentes.tsx:550` | id | `m` | 40 | no | ícono | ninguna (fundido al cambiar) |
| 27 | `src/modules/asistentes/EditorAsistentes.tsx:593` | id | `idle` | 44 | no | ícono | ninguna (fundido al cambiar) |
| 28 | `src/modules/asistentes/EditorAsistentes.tsx:622` | id | `idle` | 44 | no | ícono | ninguna (fundido al cambiar) |
| 29 | `src/modules/asistentes/PanelDemo.tsx:103` | id | `idle` | 32 | no | ícono | ninguna (fundido al cambiar) |
| 30 | `src/modules/asistentes/PanelDemo.tsx:279` | id | `idle` | 32 | no | ícono | ninguna (fundido al cambiar) |
| 31 | `src/modules/asistentes/Presencia.tsx:49` | id | `MOMENTO_DE_EXPRESION[a.expresion !== "idle" ? a.expresion : msg.expresion]` | 96 | sí | según la expresión (dinámica) | la de la pose resultante |
| 32 | `src/modules/asistentes/Presencia.tsx:116` | id | `pose` | 72 | sí | según la expresión (dinámica) | la de la pose resultante |
| 33 | `src/modules/asistentes/Presencia.tsx:173` | id | `MOMENTO_DE_LUGAR["estado-vacio"]` | 88 | sí | según la expresión (dinámica) | la de la pose resultante |
| 34 | `src/modules/asistentes/ProgresoPage.tsx:80` | principal | `g.nivel.nivel % 2 ? "celebrando" : "orgulloso"` | 96 | sí | según la expresión (dinámica) | la de la pose resultante |
| 35 | `src/modules/asistentes/ProgresoPage.tsx:140` | id | `idle` | 150 | sí | feliz | flotar |
| 36 | `src/modules/asistentes/ProgresoPage.tsx:312` | asis | `fecha ? "celebrando" : "dormido"` | 40 | no | ícono | ninguna (fundido al cambiar) |
| 37 | `src/modules/asistentes/ProgresoPage.tsx:347` | id | `idle` | 44 | no | ícono | ninguna (fundido al cambiar) |
| 38 | `src/modules/asistentes/Protagonismo.tsx:65` | id | `pose` | 230 | sí | según la expresión (dinámica) | la de la pose resultante |
| 39 | `src/modules/asistentes/Protagonismo.tsx:68` | id | `pose` | 168 | sí | según la expresión (dinámica) | la de la pose resultante |
| 40 | `src/modules/asistentes/Protagonismo.tsx:105` | x | `poseDeAnimo(s.animo, today)` | 32 | no | ícono | ninguna (fundido al cambiar) |
| 41 | `src/modules/asistentes/Protagonismo.tsx:194` | r.asistente | `idle` | 56 | sí | feliz | flotar |
| 42 | `src/modules/asistentes/Protagonismo.tsx:244` | visible.id | `visible.pose` | 64 | sí | según la expresión (dinámica) | la de la pose resultante |
| 43 | `src/modules/asistentes/RecomendarApp.tsx:99` | principal | `feliz` | 72 | no | feliz | flotar |
| 44 | `src/modules/asistentes/Revision.tsx:43` | id | `feliz` | 48 | sí | ícono | ninguna (fundido al cambiar) |
| 45 | `src/modules/asistentes/Revision.tsx:178` | c.id | `c.pose` | 40 | sí | ícono | ninguna (fundido al cambiar) |
| 46 | `src/modules/asistentes/Revision.tsx:189` | menor | `poseDeAnimo(sm.animo, today)` | 96 | sí | según la expresión (dinámica) | la de la pose resultante |
| 47 | `src/modules/asistentes/SaludoDiario.tsx:108` | id | `pose` | 150 | sí | según la expresión (dinámica) | la de la pose resultante |
| 48 | `src/modules/avisos/AvisosCelular.tsx:333` | f.id | `idle` | 40 | no | ícono | ninguna (fundido al cambiar) |
| 49 | `src/modules/captura/PanelCaptura.tsx:400` | asistente | `MOMENTO_DE_LUGAR.captura` | 56 | no | según la expresión (dinámica) | la de la pose resultante |
| 50 | `src/modules/enfoque/ModoEnfoque.tsx:168` | tuerca | `pose === "celebrando" ? MOMENTO_DE_LUGAR["enfoque-listo"] : fase === "trabajo" ? MOMENTO_DE_LUGAR["enfoque-trabajo"] : "base"` | 140 | sí | según la expresión (dinámica) | la de la pose resultante |
| 51 | `src/modules/finance/CobrosRepetidos.tsx:73` | centavo | `preocupado` | 52 | no | preocupado | gotita + temblor |
| 52 | `src/modules/finance/EnQueSeVa.tsx:88` | centavo | `asomado` | 56 | no | feliz | entrada desde el borde |
| 53 | `src/modules/finance/ImportarExtracto.tsx:399` | centavo | `celebrando` | 120 | sí | celebrando | salto + estrellas |
| 54 | `src/modules/finance/PagosFijosTab.tsx:122` | tic | `vencidos.length ? "preocupado" : "feliz"` | 56 | no | según la expresión (dinámica) | la de la pose resultante |
| 55 | `src/modules/finance/PreguntaCentavo.tsx:80` | centavo | `pensando ? "pensativo" : respuesta ? "aprobando" : "base"` | 56 | no | según la expresión (dinámica) | la de la pose resultante |
| 56 | `src/modules/negocio/caja/Caja.tsx:225` | centavo | `alertas.length ? "preocupado" : "feliz"` | 60 | sí | según la expresión (dinámica) | la de la pose resultante |
| 57 | `src/modules/negocio/caja/Impuestos.tsx:228` | tic | `avisos.length ? "preocupado" : "idle"` | 60 | sí | según la expresión (dinámica) | la de la pose resultante |
| 58 | `src/modules/negocio/cobros/Cobros.tsx:231` | centavo | `ahora.length ? "preocupado" : "feliz"` | 64 | sí | según la expresión (dinámica) | la de la pose resultante |
| 59 | `src/modules/negocio/fiado/Fiado.tsx:100` | centavo | `t.vencido ? "preocupado" : "feliz"` | 72 | sí | según la expresión (dinámica) | la de la pose resultante |
| 60 | `src/modules/negocio/herramientas/Herramientas.tsx:80` | c.personaje | `idle` | 52 | no | feliz | flotar |
| 61 | `src/modules/negocio/inventario/Inventario.tsx:136` | centavo | `feliz` | 72 | sí | feliz | flotar |
| 62 | `src/modules/negocio/inventario/Inventario.tsx:175` | centavo | `bajos.length ? "preocupado" : "feliz"` | 60 | sí | según la expresión (dinámica) | la de la pose resultante |
| 63 | `src/modules/negocio/Mas.tsx:99` | tuerca | `feliz` | 72 | sí | feliz | flotar |
| 64 | `src/modules/negocio/pagos/Pagos.tsx:105` | centavo | `alerta ? "preocupado" : "feliz"` | 64 | sí | según la expresión (dinámica) | la de la pose resultante |
| 65 | `src/modules/negocio/panel/Panel.tsx:186` | centavo | `preocupado` | 48 | sí | ícono | ninguna (fundido al cambiar) |
| 66 | `src/modules/negocio/ventas/CerrarDia.tsx:34` | centavo | `cierre.atrasados.cantidad \|\| cierre.proximoPago?.falta ? "preocupado" : "feliz"` | 56 | sí | según la expresión (dinámica) | la de la pose resultante |
| 67 | `src/modules/pendientes/AvisosTuerca.tsx:28` | tuerca | `idle` | size | sí | feliz | flotar |
| 68 | `src/modules/proyectos/AvisosDinero.tsx:96` | centavo | `a.pose` | 56 | no | según la expresión (dinámica) | la de la pose resultante |
| 69 | `src/modules/proyectos/CierreProyecto.tsx:64` | tuerca | `orgulloso` | 84 | no | feliz | rebote |
| 70 | `src/modules/proyectos/CierreProyecto.tsx:67` | centavo | `celebrando` | 72 | no | celebrando | salto + estrellas |
| 71 | `src/modules/proyectos/PanelCalendario.tsx:77` | tic | `preocupado` | 44 | no | ícono | ninguna (fundido al cambiar) |
| 72 | `src/modules/proyectos/PanelDinero.tsx:115` | centavo | `asomado` | 88 | no | feliz | entrada desde el borde |
| 73 | `src/modules/pwa/AppInstalable.tsx:62` | estado.principal | `feliz` | 48 | no | ícono | ninguna (fundido al cambiar) |
| 74 | `src/modules/salud/BalanceEntreno.tsx:91` | brote | `feliz` | 52 | sí | feliz | flotar |
| 75 | `src/modules/salud/EntrenamientoPanel.tsx:195` | brote | `reaccion.expresion` | 64 | sí | según la expresión (dinámica) | la de la pose resultante |
| 76 | `src/modules/salud/RangosMusculo.tsx:140` | brote | `celebrando` | 56 | sí | celebrando | salto + estrellas |

### Web (`poku-poku-sitio`)

| # | Archivo | Personaje | Pose / momento actual | Tamaño (px) | Animado | → Pose nueva | Animación nueva |
|---|---|---|---|---|---|---|---|
| 1 | `src/app/(personal)/dev/kit/Kit.tsx:207` | centavo | `asomado` | — | sí | feliz | entrada desde el borde |
| 2 | `src/app/(personal)/dev/kit/Kit.tsx:215` | antojo | `saludo` | — | sí | saludando | manito + balanceo |
| 3 | `src/app/(personal)/dev/svg/PersonajesSvg.tsx:26` | p.id | `p.momento` | 400 | no | según la expresión (dinámica) | la de la pose resultante |
| 4 | `src/app/(personal)/instalar/page.tsx:45` | centavo | `saludo` | — | sí | saludando | manito + balanceo |
| 5 | `src/app/(personal)/privacidad/page.tsx:77` | tuerca | `trabajando` | — | sí | trabajando | flotar |
| 6 | `src/app/empresas/acceso-anticipado/page.tsx:30` | tuerca | `saludo` | — | sí | saludando | manito + balanceo |
| 7 | `src/app/empresas/calculadoras/page.tsx:30` | centavo | `pensativo` | — | sí | pensando | puntos + inclinación |
| 8 | `src/app/empresas/calculadoras/page.tsx:41` | c.personaje | `feliz` | — | sí | feliz | flotar |
| 9 | `src/app/empresas/precios/page.tsx:43` | cima | `orgulloso` | — | sí | feliz | rebote |
| 10 | `src/app/empresas/seguridad/page.tsx:66` | tic | `aprobando` | — | sí | feliz | rebote |
| 11 | `src/app/not-found.tsx:35` | tic | `senalando` | — | sí | saludando | manito + balanceo |
| 12 | `src/app-poku/components/calculadoras/piezas.tsx:86` | personaje | `feliz` | 64 | no | feliz | flotar |
| 13 | `src/como-funciona/Recorrido.tsx:79` | paso.personaje | `senalando` | — | sí | saludando | manito + balanceo |
| 14 | `src/como-funciona/Recorrido.tsx:131` | id | `saludo` | — | sí | saludando | manito + balanceo |
| 15 | `src/empresas/calculadoras/PaginaCalculadora.tsx:27` | c.personaje | `pensativo` | — | sí | pensando | puntos + inclinación |
| 16 | `src/empresas/como-funciona/RecorridoEmpresas.tsx:75` | tuerca | `trabajando` | — | sí | trabajando | flotar |
| 17 | `src/empresas/como-funciona/RecorridoEmpresas.tsx:78` | centavo | `saludo` | — | sí | saludando | manito + balanceo |
| 18 | `src/empresas/funciones/PaginaFuncionEmpresas.tsx:161` | f.personaje | `f.momento` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 19 | `src/empresas/funciones/PaginaFuncionEmpresas.tsx:216` | r.personaje | `saludo` | — | sí | saludando | manito + balanceo |
| 20 | `src/empresas/inicio/Hero.tsx:65` | centavo | `asomado` | — | sí | feliz | entrada desde el borde |
| 21 | `src/empresas/inicio/Hero.tsx:70` | tuerca | `trabajando` | — | sí | trabajando | flotar |
| 22 | `src/empresas/inicio/HoyCobra.tsx:54` | tic | `senalando` | — | sí | saludando | manito + balanceo |
| 23 | `src/empresas/inicio/HoyCobra.tsx:150` | centavo | `verde ? "celebrando" : "preocupado"` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 24 | `src/empresas/inicio/Secciones.tsx:192` | id | `id === "tuerca" ? "saludo" : id === "tic" ? "senalando" : "despedida"` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 25 | `src/empresas/marco/EncabezadoEmpresas.tsx:190` | t.personaje | `saludo` | — | sí | saludando | manito + balanceo |
| 26 | `src/empresas/marco/LoaderEmpresas.tsx:105` | tuerca | `trabajando` | — | sí | trabajando | flotar |
| 27 | `src/empresas/para-quien/HistoriaDia.tsx:108` | h.personaje | `h.momento` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 28 | `src/funciones/IndiceFunciones.tsx:30` | ficha.id | `f.momento ?? ficha.momentoHero` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 29 | `src/funciones/PaginaFuncion.tsx:40` | tuerca | `senalando` | — | sí | saludando | manito + balanceo |
| 30 | `src/funciones/PaginaFuncion.tsx:84` | ficha.id | `ficha.momentoHero` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 31 | `src/funciones/PaginaFuncion.tsx:143` | par[0] | `feliz` | 92 | sí | feliz | flotar |
| 32 | `src/funciones/PaginaFuncion.tsx:146` | par[1] | `aprobando` | 92 | sí | feliz | rebote |
| 33 | `src/funciones/PaginaFuncion.tsx:170` | o.personaje | `base` | 84 | sí | feliz | flotar |
| 34 | `src/funciones/PaginaFuncion.tsx:227` | ficha.id | `saludo` | — | sí | saludando | manito + balanceo |
| 35 | `src/inicio/CelularEscritorio.tsx:127` | centavo | `enEscritorio ? "feliz" : "aprobando"` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 36 | `src/inicio/Cierre.tsx:45` | id | `id === "tic" ? "senalando" : id === "centavo" ? "saludo" : "despedida"` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 37 | `src/inicio/Closet.tsx:75` | centavo | `feliz` | 200 | sí | feliz | flotar |
| 38 | `src/inicio/Closet.tsx:124` | brote | `o.momento` | 52 | sí | según la expresión (dinámica) | la de la pose resultante |
| 39 | `src/inicio/Conexiones.tsx:64` | par[0] | `feliz` | 92 | sí | feliz | flotar |
| 40 | `src/inicio/Conexiones.tsx:67` | par[1] | `aprobando` | 92 | sí | feliz | rebote |
| 41 | `src/inicio/Crecen.tsx:111` | centavo | `feliz` | 118 | sí | feliz | flotar |
| 42 | `src/inicio/Crecen.tsx:123` | centavo | `rey-trono` | 118 | sí | feliz | flotar |
| 43 | `src/inicio/EscribeComoHablas.tsx:68` | c.asistente | `c.fase === "guardado" ? "celebrando" : "aprobando"` | 96 | sí | según la expresión (dinámica) | la de la pose resultante |
| 44 | `src/inicio/Hero.tsx:84` | centavo | `asomado` | — | sí | feliz | entrada desde el borde |
| 45 | `src/inicio/Hero.tsx:89` | antojo | `saludo` | — | sí | saludando | manito + balanceo |
| 46 | `src/inicio/Hero.tsx:95` | p.id | `p.momento` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 47 | `src/inicio/Intro.tsx:28` | tuerca | `aburrido` | — | sí | dormido | z z z + respiración |
| 48 | `src/inicio/Intro.tsx:49` | centavo | `aprobando` | — | sí | feliz | rebote |
| 49 | `src/inicio/Intro.tsx:60` | id | `saludo` | — | sí | saludando | manito + balanceo |
| 50 | `src/inicio/Preguntas.tsx:82` | personaje | `pensativo` | 120 | sí | pensando | puntos + inclinación |
| 51 | `src/inicio/Privacidad.tsx:72` | tuerca | `trabajando` | — | sí | trabajando | flotar |
| 52 | `src/inicio/Privacidad.tsx:75` | centavo | `orgulloso` | — | sí | feliz | rebote |
| 53 | `src/instalar/BannerTiendas.tsx:84` | antojo | `enamorado` | — | sí | feliz | flotar + corazón |
| 54 | `src/instalar/BannerTiendas.tsx:87` | centavo | `celebrando` | — | sí | celebrando | salto + estrellas |
| 55 | `src/instalar/BannerTiendas.tsx:90` | tic | `senalando` | — | sí | saludando | manito + balanceo |
| 56 | `src/instalar/GuiaInstalar.tsx:59` | centavo | `saludo` | 64 | sí | saludando | manito + balanceo |
| 57 | `src/instalar/GuiaInstalar.tsx:97` | centavo | `celebrando` | 56 | sí | celebrando | salto + estrellas |
| 58 | `src/instalar/GuiaInstalar.tsx:191` | centavo | `celebrando` | 90 | sí | celebrando | salto + estrellas |
| 59 | `src/instalar/GuiaInstalar.tsx:354` | tic | `senalando` | 150 | sí | saludando | manito + balanceo |
| 60 | `src/pantallas/Entreno.tsx:243` | brote | `feliz` | 52 | sí | feliz | flotar |
| 61 | `src/pantallas/Modulos.tsx:81` | id | `momento` | 52 | sí | según la expresión (dinámica) | la de la pose resultante |
| 62 | `src/pantallas/Modulos.tsx:169` | brote | `en-racha` | 150 | sí | feliz | rebote |
| 63 | `src/pantallas/Modulos.tsx:300` | tuerca | `trabajando` | 170 | sí | trabajando | flotar |
| 64 | `src/pantallas/Modulos.tsx:486` | tuerca | `preocupado` | 56 | sí | preocupado | gotita + temblor |
| 65 | `src/pantallas/Modulos.tsx:488` | tic | `senalando` | 56 | sí | saludando | manito + balanceo |
| 66 | `src/pantallas/Modulos.tsx:603` | cima | `pensativo` | 86 | sí | pensando | puntos + inclinación |
| 67 | `src/pantallas/Modulos.tsx:605` | centavo | `aprobando` | 86 | sí | feliz | rebote |
| 68 | `src/pantallas/Modulos.tsx:670` | antojo | `enamorado` | 60 | sí | feliz | flotar + corazón |
| 69 | `src/pantallas/Modulos.tsx:719` | antojo | `feliz` | 86 | sí | feliz | flotar |
| 70 | `src/pantallas/Modulos.tsx:721` | centavo | `aprobando` | 86 | sí | feliz | rebote |
| 71 | `src/pantallas/Modulos.tsx:743` | id | `saludo` | 52 | sí | saludando | manito + balanceo |
| 72 | `src/pantallas/Modulos.tsx:773` | id | `id === "centavo" ? "celebrando" : "base"` | 72 | sí | según la expresión (dinámica) | la de la pose resultante |
| 73 | `src/pantallas/Modulos.tsx:809` | id | `feliz` | 40 | sí | ícono | ninguna (fundido al cambiar) |
| 74 | `src/pantallas/Modulos.tsx:1179` | centavo | `aprobando` | 84 | sí | feliz | rebote |
| 75 | `src/pantallas/Pendientes.tsx:200` | tuerca | `base` | 44 | sí | ícono | ninguna (fundido al cambiar) |
| 76 | `src/pantallas/piezas.tsx:115` | centavo | `feliz` | 62 | sí | feliz | flotar |
| 77 | `src/pantallas/piezas.tsx:237` | c.asistente | `aprobando` | 56 | sí | feliz | rebote |
| 78 | `src/personaje-pagina/HeroPersonaje.tsx:88` | ficha.id | `ficha.momentoHero` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 79 | `src/personaje-pagina/Poderes.tsx:296` | ficha.id | `poderes[activo]?.momento ?? "feliz"` | — | sí | según la expresión (dinámica) | la de la pose resultante |
| 80 | `src/personaje-pagina/Secciones.tsx:159` | ficha.id | `m` | 210 | sí | según la expresión (dinámica) | la de la pose resultante |
| 81 | `src/personaje-pagina/Secciones.tsx:245` | ficha.id | `rey-trono` | — | sí | feliz | flotar |
| 82 | `src/personaje-pagina/Secciones.tsx:255` | ficha.id | `feliz` | — | sí | feliz | flotar |
| 83 | `src/personaje-pagina/Secciones.tsx:306` | f.id | `asomado` | — | sí | feliz | entrada desde el borde |
| 84 | `src/personaje-pagina/Secciones.tsx:319` | ficha.id | `saludo` | 150 | sí | saludando | manito + balanceo |
| 85 | `src/personajes/Personaje.tsx:106` | id | `momento` | size | sí | según la expresión (dinámica) | la de la pose resultante |
| 86 | `src/personajes/Transicion.tsx:121` | viaje.id | `saludo` | — | sí | saludando | manito + balanceo |
| 87 | `src/sitio/Encabezado.tsx:196` | t.personaje | `saludo` | — | sí | saludando | manito + balanceo |
| 88 | `src/sitio/Encabezado.tsx:242` | id | `asomado` | — | sí | feliz | entrada desde el borde |
| 89 | `src/sitio/Encabezado.tsx:344` | f.personaje | `feliz` | 52 | sí | feliz | flotar |
| 90 | `src/sitio/Loader.tsx:174` | id | `feliz` | — | sí | feliz | flotar |
| 91 | `src/sitio/PersonajeCliente.tsx:8` | id | `momento` | — | sí | según la expresión (dinámica) | la de la pose resultante |

## 2. Poses que realmente se usan frente a las 8 nuevas

Momentos fijos que se usan hoy (sin contar los dinámicos):

| Momento actual | Usos | Pose nueva |
|---|---|---|
| `feliz` | 22 | feliz |
| `idle` | 15 | feliz |
| `saludo` | 15 | saludando |
| `aprobando` | 8 | feliz |
| `celebrando` | 7 | celebrando |
| `asomado` | 7 | feliz |
| `senalando` | 7 | saludando |
| `base` | 6 | feliz |
| `trabajando` | 6 | trabajando |
| `orgulloso` | 4 | feliz |
| `preocupado` | 4 | preocupado |
| `pensativo` | 4 | pensando |
| `rey-trono` | 2 | feliz |
| `enamorado` | 2 | feliz |
| `aburrido` | 1 | dormido |
| `en-racha` | 1 | feliz |

Cómo quedan repartidas las 167 apariciones entre las 8 poses nuevas:

| Pose nueva | Apariciones |
|---|---|
| feliz | 54 |
| celebrando | 7 |
| saludando | 22 |
| pensando | 4 |
| preocupado | 2 |
| dormido | 1 |
| trabajando | 6 |
| ícono | 21 |
| dinámica (se resuelve con la tabla 3) | 50 |

## 3. Tabla de equivalencias: momento actual → pose nueva + animación

| Momento actual | Pose nueva | Animación |
|---|---|---|
| `base` | feliz | flotar |
| `idle` | feliz | flotar |
| `feliz` | feliz | flotar |
| `enamorado` | feliz | flotar + corazón |
| `en-racha` | feliz | rebote |
| `orgulloso` | feliz | rebote |
| `aprobando` | feliz | rebote |
| `euforico` | celebrando | salto + estrellas |
| `celebrando` | celebrando | salto + estrellas |
| `rey-coronacion` | celebrando | salto + estrellas |
| `saludo` | saludando | manito + balanceo |
| `despedida` | saludando | manito + balanceo |
| `rey-saludo` | saludando | manito + balanceo |
| `senalando` | saludando | manito + balanceo |
| `pensativo` | pensando | puntos + inclinación |
| `sorprendido` | pensando | puntos + inclinación |
| `preocupado` | preocupado | gotita + temblor |
| `triste` | preocupado | gotita + temblor |
| `rey-triste` | preocupado | gotita + temblor |
| `molesto` | preocupado | gotita + temblor |
| `dormido` | dormido | z z z + respiración |
| `aburrido` | dormido | z z z + respiración |
| `trabajando` | trabajando | flotar |
| `asomado` | feliz | entrada desde el borde |
| `rey-trono` | feliz | flotar |
| `rey-orgulloso` | feliz | rebote |
| cualquier momento a ≤ 48 px | ícono | ninguna (fundido de 150 ms al cambiar) |

Las expresiones del motor de ánimo se traducen igual: `idle`→feliz, `feliz`→feliz, `celebrando`→celebrando, `orgulloso`→feliz, `preocupado`/`triste`/`molesto`→preocupado, `dormido`→dormido.

## 4. Lo que se pierde con los PNG (decisiones para aprobar)

1. **Personalización del editor:** con PNG ya no se pueden cambiar los **colores**, el **accesorio** (gafas, gorro, audífonos, bufanda) ni ocultar el accesorio propio. Los desbloqueos por vínculo de la gamificación dependen de esto. Opciones: (a) quitar color y accesorio del editor y dejar solo nombre, tono y avisos; (b) mantener el SVG solo en el editor.
2. **Ángulos, crecimiento y momentos de rey:** no tienen equivalente en PNG; se reemplazan por la pose más cercana.
3. **Partes animadas del SVG:** ojos que siguen el cursor, parpadeo y gestos del accesorio (moneda, lápiz, reloj, bandera, bolsa) se pierden; se reemplazan por animación de cuerpo completo.
4. **Triste y molesto** pasan a “preocupado” (no hay pose triste en la lista nueva).
5. **Asomado** (personaje que se asoma desde un borde) pasa a “feliz” con animación de entrada.
6. **Los PNG aprobados** traen un borde suave de color; conviene confirmar que tengan fondo realmente transparente antes del recorte automático de la fase B.
