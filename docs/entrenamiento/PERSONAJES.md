# Personajes de entrenamiento

Seis personajes estilo LINE Character con cinco niveles corporales cada uno (30 ilustraciones), en **Salud → Entrenamiento → Tus rangos → Tu personaje**.

| Id | Nombre |
|---|---|
| `gorilla` | Gorila |
| `tiger` | Tigre |
| `capybara` | Capibara |
| `donkey` | Burro |
| `rhinoceros` | Rinoceronte |
| `kangaroo` | Canguro |

Niveles: 1 Delgado · 2 Delgado atlético · 3 Atlético · 4 Musculoso · 5 Fisicoculturista.

**Nivel actual:** sube solo con la constancia, igual para todos: cada 4 semanas completas de gym (acumuladas, no hace falta que sean seguidas; nunca baja) sube un nivel. 0–3 → 1, 4–7 → 2, 8–11 → 3, 12–15 → 4, 16+ → 5 (`nivelPorSemanas` en `src/lib/entrenamiento/personajes.ts`; semanas con `semanasCompletasTotales` en `src/lib/salud/semanaEntreno.ts`). La persona elige su animal, no su cuerpo.

**Estado del arte:** los 6 personajes tienen sus 5 niveles aprobados (diciembre 2026). Salen de la hoja «Progresión muscular de animales tiernos». Cada animal se mejoró con ChatGPT: alta resolución y fondo transparente, mismo diseño, la fila de 5 niveles en una sola imagen. Luego se cortó figura por figura con la misma escala relativa de la hoja original (para que se note cuánto crece cada uno). La tarjeta de rangos muestra el personaje elegido en su nivel, en lugar del mapa del cuerpo anterior. Lo que no tenga arte se ve como placeholder con borde punteado y «Arte pendiente».

## Archivos

```
assets-fuente/personajes/entrenamiento/
  hoja-progresion.png                     ← la hoja original aprobada
  <id>/chatgpt-fila.png                   ← la fila de 5 niveles mejorada con ChatGPT
  <id>/level-01.png … level-05.png        ← cortes en PNG (480 px)
public/personajes/entrenamiento/          ← lo que sirve la app
  <id>/level-01.webp … level-05.webp      ← base: el personaje de pie
  <id>/poses/<pose>/level-0N.webp         ← poses (futuro)
  <id>/expresiones/<expresion>/level-0N.webp ← expresiones (futuro)
```

Requisitos de cada archivo: fondo transparente y el mismo lienzo cuadrado para todos (480 px, a la escala relativa de la hoja). El personaje va centrado y apoyado en la misma línea de piso, para que no salte al cambiar de nivel y se note cuánto crece. Si llegan SVG, sirven igual: cambia la extensión en `rutaArte`.

## Trofeos de las ligas

`assets-fuente/trofeos/hoja-trofeos.png` es la hoja original de 7 copas. Los recortes van a `assets-fuente/trofeos/<liga>.png` y a `public/trofeos/<liga>.webp` (160 px), uno por liga: hierro, bronce, plata, oro, platino, diamante y leyenda. La placa se deja en blanco, como viene el arte: a tamaño de lista no se alcanzaría a leer, y el nombre de al lado ya dice la división («Bronce II»).

## Agregar el arte de un personaje

1. Copia los archivos aprobados a `assets-fuente/personajes/entrenamiento/<id>/` y a `public/personajes/entrenamiento/<id>/` con los nombres `level-01.webp` … `level-05.webp`.
2. En `src/lib/entrenamiento/personajes.ts`, anótalos en `ARTE`:
   ```ts
   export const ARTE = {
     gorilla: { base: [1, 2, 3, 4, 5] },
   };
   ```
3. Listo: el selector, la evolución y la tarjeta de rangos usan el arte en lugar del placeholder.

## Agregar una pose o una expresión

1. Guarda los archivos en `public/personajes/entrenamiento/<id>/poses/<pose>/level-0N.webp` (o `expresiones/<expresion>/…`). Usa nombres en minúsculas y con guiones: `flexionando`, `levantando-pesas`.
2. Anótala en `ARTE` con su variante y sus niveles:
   ```ts
   gorilla: { base: [1, 2, 3, 4, 5], "pose:flexionando": [3, 4, 5] },
   ```
3. Úsala donde haga falta: `<PersonajeEntreno id="gorilla" nivel={4} variante="pose:flexionando" />`. Si un nivel no tiene esa variante, se ve el placeholder; no hace falta cambiar ningún componente.

## Agregar un personaje nuevo

Suma su id a `PERSONAJES_ENTRENO` y su nombre a `NOMBRE_ENTRENO`, y crea su carpeta. El selector lo muestra solo.

## Código

- `src/lib/entrenamiento/personajes.ts`: catálogo, niveles, rutas, arte disponible, nivel según el rango y el personaje elegido (se guarda en el dispositivo; en demo, solo en memoria).
- `src/modules/salud/personajes/PersonajeEntreno.tsx`: `<PersonajeEntreno>`, `<SelectorPersonaje>` y `<EvolucionCorporal>`.
- `src/modules/salud/RangosMusculo.tsx`: integración en «Tus rangos».
