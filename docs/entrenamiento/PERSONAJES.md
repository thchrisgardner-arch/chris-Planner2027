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

**Estado del arte:** todavía no hay SVG aprobados. La interfaz muestra placeholders con borde punteado y el texto «Arte pendiente». La tarjeta de rangos ya muestra el personaje elegido en su nivel (con su placeholder mientras no haya SVG); el mapa del cuerpo anterior se quitó.

## Archivos

```
assets-fuente/personajes/entrenamiento/   ← originales aprobados (SVG del diseñador)
public/personajes/entrenamiento/          ← lo que sirve la app (copia de los aprobados)
  <id>/level-01.svg … level-05.svg        ← base: el personaje de pie
  <id>/poses/<pose>/level-0N.svg          ← poses (futuro)
  <id>/expresiones/<expresion>/level-0N.svg ← expresiones (futuro)
```

Requisitos de cada SVG: fondo transparente, mismo lienzo cuadrado en los cinco niveles (para que no salte al cambiar de nivel), el personaje centrado y apoyado en la misma línea de piso, y nada de imágenes incrustadas (vector real).

## Agregar el arte de un personaje

1. Copia los SVG aprobados a `assets-fuente/personajes/entrenamiento/<id>/` y a `public/personajes/entrenamiento/<id>/` con los nombres `level-01.svg` … `level-05.svg`.
2. En `src/lib/entrenamiento/personajes.ts`, anótalos en `ARTE`:
   ```ts
   export const ARTE = {
     gorilla: { base: [1, 2, 3, 4, 5] },
   };
   ```
3. Listo: el selector, la evolución y la tarjeta de rangos usan el SVG en lugar del placeholder.

## Agregar una pose o una expresión

1. Guarda los archivos en `public/personajes/entrenamiento/<id>/poses/<pose>/level-0N.svg` (o `expresiones/<expresion>/…`). Usa nombres en minúsculas y con guiones: `flexionando`, `levantando-pesas`.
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
