# Poku Poku · Personajes en vector limpio — cómo continuar

Última actualización: 2026-12-01. Proyecto: `C:\Users\krist\OneDrive\Desktop\Proyecto 33,1 GB\1. Proyecto Paginas Web\2027` (rama `rediseno-pro`).

## Estado

| Personaje | Estado |
|---|---|
| Centavo (hámster) | ✅ 8 poses **aprobadas** por el usuario (2026-12-01) → `assets-fuente/personajes/svg/limpios/Centavo/` |
| Brote (tortuga) | ✅ 8 poses **aprobadas** (2026-12-01) → hoja `docs/personajes/brote-limpio-vs-original.png` |
| Tuerca (castor) | ✅ 8 poses **aprobadas** (2026-12-01) → hoja `docs/personajes/tuerca-limpio-vs-original.png` |
| Tic (pingüino) | ✅ 8 poses **aprobadas** (2026-12-01) → hoja `docs/personajes/tic-limpio-vs-original.png` |
| Cima (cabra) | ✅ 8 poses **aprobadas** (2026-12-01) → hoja `docs/personajes/cima-limpio-vs-original.png` |
| Antojo (mapache) | ✅ 8 poses **aprobadas** (2026-12-01) → hoja `docs/personajes/antojo-limpio-vs-original.png` |

Nada está commiteado. No subir a GitHub sin que el usuario lo pida.

## Lo que el usuario aprobó (reglas de estilo)

1. **Idéntico al original**: la forma, la pose, los accesorios y la apariencia salen de la lámina aprobada. No inventar ni "mejorar" formas.
2. **Colores planos**: sin degradados, manchas ni franjas.
3. **Un solo grosor de línea en todo el personaje**, igual al de la línea de la moneda (contorno, manos, patas, ojos cerrados, bocas, signos, rayitas).
4. Contorno en el tono marrón-naranja del original (no negro). Ojos y bocas en tinta.
5. Ojos de punto y puntos de burbuja = formas sólidas. Elementos de color (z z z moradas, gota azul, destellos, portátil) conservan su color.
6. Nada cortado: cada pose completa con sus destellos, burbujas y gotas, y sin las etiquetas de la lámina ("Pensando", etc.).
7. Responder siempre en español.

## Archivos

- Lámina fuente: `assets-fuente/personajes/svg/Poku_Poku_48_Poses_PNG/Lamina_completa_referencia.png`
- Recortes limpios de las 48 poses (ya hechos, sin cortes ni etiquetas): `assets-fuente/personajes/svg/recortes/<Personaje>/<Personaje>_NN-pose.png`
- **Salida final**: `assets-fuente/personajes/svg/limpios/<Personaje>/<Personaje>_NN-pose.svg`
- Scripts: `scripts/personajes-limpio/`
  - `recortar.cjs` — recorta las 48 poses de la lámina por silueta (ya se corrió; solo repetir si cambia la lámina).
  - `limpio.cjs` — convierte un recorte en SVG limpio (rellenos planos con potrace + líneas por esqueleto con grosor uniforme 13).
  - `lote-limpio.cjs` — corre `limpio.cjs` sobre todas las poses de un personaje. **Tiene las opciones de cada personaje** (`OPCIONES`); lo que no está ahí usa los valores de Centavo.
  - `hoja.cjs` — hoja de control: original arriba, SVG abajo.
- Comparación aprobada de Centavo: `docs/personajes/centavo-limpio-vs-original.png`

### Carpetas obsoletas (no usar)

- `assets-fuente/personajes/svg/vectorizados/` — primer calco automático, rechazado ("calco rápido").
- `src/components/poku/centavo.ts`, `scripts/comparar-personaje.mts`, `scripts/comparar-lamina.mts` — Centavo dibujado a mano por partes, rechazado ("no se parece al original").
- `docs/personajes/fiel/centavo-feliz.svg` — versión "feliz" afinada a mano (alternativa; el usuario aprobó la serie automática).
- Fase anterior de PNG (`scripts/personajes.mjs`, `public/personajes/`, `src/components/personajes/`, `src/app/dev/personajes/`) — usa los PNG viejos; reemplazar al final.

## Preparar (una vez por sesión)

`limpio.cjs` necesita `potrace`, que **no** está en el proyecto. Instalarlo fuera del proyecto para no tocar `package.json`:

```bash
npm i potrace --prefix "$TEMP/poku-potrace"
export NODE_PATH="$(cygpath -w "$TEMP/poku-potrace/node_modules")"
```

(`sharp` se toma del `node_modules` del proyecto. Correr los comandos con el cwd en la carpeta del proyecto.)

## Pasos para cada personaje

```bash
cd "/c/Users/krist/OneDrive/Desktop/Proyecto 33,1 GB/1. Proyecto Paginas Web/2027"
node scripts/personajes-limpio/lote-limpio.cjs assets-fuente/personajes/svg/recortes assets-fuente/personajes/svg/limpios Brote
node scripts/personajes-limpio/hoja.cjs assets-fuente/personajes/svg Brote docs/personajes/brote-limpio-vs-original.png
```

Luego **mirar la hoja** y revisar de cerca (ampliar zonas con sharp `extract` + `resize`) caras, manos, patas y accesorios.

Orden y paradas que pidió el usuario:
1. Brote y Tuerca → ⛔ mostrar las dos hojas y esperar aprobación.
2. Tic y Cima → ⛔ mostrar y esperar.
3. Antojo → ⛔ mostrar y esperar.

## Problemas ya resueltos en `limpio.cjs` (por si reaparecen)

| Síntoma | Causa | Arreglo aplicado |
|---|---|---|
| Líneas cortadas en pedazos | El contorno tiene dos tonos de marrón | La línea se detecta por luminosidad + tono naranja (`esCont`), no por color exacto |
| Huecos en el contorno | Se descartaban los tramos cortos del esqueleto | Se dibujan todos los tramos (`c.length < 2`) |
| Zonas crema en blanco | La limpieza del halo se colaba adentro | El fondo solo avanza 6 px sobre píxeles claros |
| Bolitas cafés junto a ojos y boca | El borde difuminado de la tinta se tomaba como contorno | El café a menos de 7 px de la tinta no es contorno |
| Ojos de punto perdidos | El esqueleto convertía los puntos en rayitas | Cada componente de tinta se clasifica: punto → forma; trazo → línea |
| Ramitas en "X" y burbuja dentada | Ramas sueltas del esqueleto | Poda de ramas (5 px contorno, 2 px tinta) |
| Ojos grises | Toda la tinta usaba un color promedio | Cada componente usa su propio color |

## Opciones por personaje (en `lote-limpio.cjs`)

Todas vienen apagadas por defecto. Después de cada cambio en `limpio.cjs` se regeneran los personajes ya aprobados en una carpeta temporal y se comparan byte a byte con `limpios/` (Centavo, Brote, Tuerca, Tic y Cima: 0 diferencias al 2026-12-01).

| Opción | Qué hace | Quién la usa |
|---|---|---|
| `contorno` | Tono(s) del contorno: `naranja` (Centavo), `verde`, `cafe`, `casco`, `rejilla`, `auricular`, `cuerpoCima`, `boca`. Con varios, cada tono sale con su color | Brote: `["verde","naranja"]` (el libro y el lápiz son cafés); Cima: café oscuro + café claro + boca + verde |
| `colorPorTono` | Una sola máscara de contorno, y cada tramo toma el color del tono que tiene alrededor (la línea no se corta) | Tuerca, Tic y Cima |
| `tintaAncha` | Zonas anchas de «tinta» son relleno (cuerpo negro); su orilla más oscura sigue siendo línea (`bordeTinta` = cuánto más oscura) | Tic: `14` (bordeTinta `15`); Antojo: `8` con `tintaAnchaMin: 150` (los puntos chicos siguen siendo tinta) |
| `tintaChicaForma` | Dibujos chicos (tinta o contorno) se calcan como forma, no como línea gruesa | Antojo: `80` (el carrito de la bolsa) |
| `extrasFijos` | Los colores extra se pintan exactos y no se descartan por parecerse a otro (mejillas, lengua, cuernos, roca) | Tic y Cima |
| `rellenoOscuro` | Zonas anchas del tono del contorno son relleno, no línea (valor = medio ancho mínimo en px) | Tuerca: `22` (la cola) |
| `bordeOscuro` | Dentro de esas zonas, el borde más oscuro sí es línea | Tuerca: `"cafe"` (orilla de la cola) |
| `extras` | Colores planos (Lab) que la paleta automática descarta por parecer mezcla de borde | Brote: placas del caparazón; Tuerca: rejilla de la cola |
| `lengua` | Conserva el rosado de la lengua dentro de bocas pequeñas | Brote |
| `tintaGruesa` | La parte gruesa de un trazo de tinta va como forma sólida (nariz unida a la boca) | Tuerca: `7` |
| `haloTinta`, `haloCroma` | Limpian el borde difuminado junto a la tinta y el halo de color por fuera del contorno | Brote: `6`, `95` |
| `engrosar`, `minTramo`, `minPunto` | Línea más pareja cuando el contorno viene delgado; quitan pedacitos sueltos | Brote y Tuerca |

Descartado: dibujar las placas de Brote como líneas (`detalle`) — salían en zigzag; quedan como color plano.

## Posibles ajustes por personaje (vigilar)

- Si un personaje tiene contorno de otro tono (ej. verde en Brote, gris en Cima/Antojo/Tic), revisar `esCont` en `limpio.cjs` (hoy: `L < 70`, `b* > 22`, `2 < a* < 42`, pensado para marrón-naranja). Puede hacer falta ampliar la condición para ese tono.
- Personajes blancos o crema (Cima, Antojo, cara de Tic): vigilar que la limpieza del halo no borre el relleno blanco.
- Pingüino (Tic): cuerpo negro grande → puede confundirse con tinta. Revisar que quede como relleno y no como línea.

## Decisiones del usuario para el reemplazo (2026-12-01)

1. **Ejercicios de Hábitos y Entrenamiento** (39 escenas Smart Fit + agua + leer): se mantienen las máquinas dibujadas y animadas; Brote nuevo (SVG de una pieza) va sobre la máquina con movimiento de cuerpo entero al ritmo del ejercicio. Se acepta perder brazos y piernas articulados.
2. **Editor de asistentes**: se quitan colores y accesorios; queda nombre, tono y avisos. Los desbloqueos por vínculo pasan a otras recompensas.
3. `/dev/personajes` ya muestra las 48 poses nuevas (`<Personaje>` lee `public/personajes/svg/`, que se llena con `scripts/personajes-limpio/publicar.cjs`).

## Personajes vivos (en curso, 2026-12-01)

El usuario quiere que los nuevos tengan todas las animaciones y expresiones de los anteriores. Prueba con Centavo:
- `scripts/personajes-limpio/caras.cjs [nombre]` separa la cara de cada pose: `<pose>.cuerpo.svg` (sin ojos ni boca) y `src/components/personajes/caras/<nombre>.json` (anclas y piezas originales). Los ojos son el par de piezas de tinta parecidas a la misma altura; la boca, la que queda entre ellos más abajo (más la lengua rosada).
- `<PersonajeVivo>` + `<Cara>`: parpadeo (ojos de punto), mirada que sigue el cursor y miradas al azar, ojos y boca de cada expresión y momento en el estilo nuevo (tinta, trazo 13; la configuración sale de `poseCfg`/`momentoCfg` del rig anterior), movimientos en reposo (ladeado, giro, agachado, puntillas, asoma, gesto), movimiento del momento (respira, asiente, rebota, flota), entradas (pop, asomarse, caer) y rebote.
- Con la expresión natural de la pose se ve la cara aprobada (`caraPara` en `Asistente.tsx`); celebrando y saludando siempre usan la suya.
- Prueba en `/dev/personajes/vivo`. **Esperando aprobación** antes de pasar a los otros 5 (`node scripts/personajes-limpio/caras.cjs` y agregarlos a `CARAS` en `PersonajeVivo.tsx`).
- Sin hacer (decidir con el usuario): brazos que se mueven solos y los 5 ángulos.

## Avance del reemplazo (2026-12-01, sin commitear)

Hecho:
- `/dev/personajes`: 48 poses en claro, lima y oscuro.
- App: `<Asistente>` dibuja `<Personaje>` (todas las apariciones de la app cambian solas). Tabla momento/expresión → pose en `src/lib/asistentes/poseNueva.ts` (con prueba). ≤ 48 px = ícono.
- Ejercicios (`accion/motor.tsx`): máquinas como estaban + Brote de ejercicio armado: cabeza aprobada (ícono) + torso, panza y caparazón con los mismos colores y grosor de línea (1,75 en la escena) + **un solo par** de brazos y piernas (codo y rodilla por cinemática inversa). Agua: dibujo completo «feliz» con el vaso al lado; leer: pose «trabajando». Catálogo en `/dev/brote`.
- Editor: sin colores, accesorios, clóset, momentos de rey ni ángulo; «Ánimo de siempre» y «Poses» con los dibujos nuevos. Desbloqueos por vínculo = poses del escenario (2 saludando, 4 pensando, 6 trabajando, 8 celebrando).

Falta:
1. Revisar las 39 escenas con el usuario y ajustar manos y pies donde haga falta (Peck deck ya bajado al pecho).
2. ✅ Web (`poku-poku-sitio`): `npm run sincronizar` ahora trae `Personaje`, `personajes.css`, `poseNueva.ts` y copia los 48 SVG a `public/personajes/svg/`; el `<Asistente>` copiado dibuja los nuevos. Tic pasó de «Gallo» a «Pingüino» en las fichas. Falta revisarla a la vista (panel visible).
3. Limpieza: `AsistenteSvg` y `figuras.tsx` si ya nada los usa, clóset (`lib/asistentes/closet.ts` y su celebración), PNG viejos de `public/personajes/<nombre>/`, carpetas obsoletas.
4. ✅ `next build` de la app y de la web sin errores (los scripts obsoletos `comparar-*.mts` se movieron a `assets-fuente/personajes/obsoletos/`). Falta la revisión visual en celular y escritorio, y commitear (nada commiteado).

## Después de los 6 personajes

1. `/dev/personajes`: 6 × 8 poses sobre fondo claro, lima y oscuro.
2. Reemplazar en la app (mantener la API de momentos o mapear momentos → poses) y en la web (loader, home, /personajes, /funciones, /como-funciona, /empresas, footer, imágenes OG). Inventario de usos: `docs/personajes/INVENTARIO.md`.
3. Borrar los personajes viejos, las poses compuestas y las carpetas obsoletas cuando no queden usos.
4. `next build` antes de cualquier push. Commitear solo archivos propios (`git add <rutas>`), nunca `git add -A`.
