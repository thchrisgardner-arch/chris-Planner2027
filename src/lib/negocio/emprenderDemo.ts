/**
 * Ejemplos para el demo de «Nuevas fuentes de ingreso»: en el demo no se llama a la IA, se muestran estas
 * respuestas con la misma forma que devuelve /api/centavo (ver lib/negocio/emprender.ts).
 */
export const PERFIL_DEMO = {
  habilidades: ["Diseño", "Redes sociales", "Enseñar"],
  intereses: "Marcas personales, ilustración y emprendimientos de comida",
  horasSemana: 8,
  presupuesto: 600_000,
  riesgo: "medio" as const,
  metaMes: 2_000_000,
  plazoMeses: 6 as const,
};

export const IDEAS_DEMO = {
  ideas: [
    { titulo: "Plantillas de Instagram para restaurantes", descripcion: "Paquete de 30 plantillas editables en Canva para menús, promos e historias.", tipo: "producto_digital", costoInicio: 80_000, semanasLanzar: 3, dificultad: 2, crecimiento: 4, mantenimiento: 1, competencia: 3, ingresoMin: 300_000, ingresoMax: 1_500_000, primerPaso: "Diseña 5 plantillas y muéstralas a 10 restaurantes de tu barrio." },
    { titulo: "Curso corto: tu marca en Canva", descripcion: "Curso grabado de 2 horas para emprendedores que hacen su propio diseño.", tipo: "producto_digital", costoInicio: 250_000, semanasLanzar: 6, dificultad: 3, crecimiento: 5, mantenimiento: 2, competencia: 4, ingresoMin: 400_000, ingresoMax: 3_000_000, primerPaso: "Haz un taller en vivo de 1 hora para 10 personas y graba las preguntas." },
    { titulo: "Kit de identidad para emprendimientos", descripcion: "Logo, paleta y 10 piezas en una semana, con precio fijo.", tipo: "servicio", costoInicio: 50_000, semanasLanzar: 1, dificultad: 2, crecimiento: 2, mantenimiento: 4, competencia: 4, ingresoMin: 800_000, ingresoMax: 2_400_000, primerPaso: "Publica 3 casos antes y después y ofrece 2 cupos con descuento." },
    { titulo: "Membresía de piezas mensuales", descripcion: "Cada mes, 20 piezas nuevas para redes por una cuota fija.", tipo: "servicio", costoInicio: 100_000, semanasLanzar: 4, dificultad: 3, crecimiento: 4, mantenimiento: 4, competencia: 3, ingresoMin: 500_000, ingresoMax: 2_500_000, primerPaso: "Consigue 3 negocios que paguen el primer mes por adelantado." },
    { titulo: "Ilustraciones para imprimir", descripcion: "Láminas descargables de comida colombiana para cocinas y cafés.", tipo: "producto_digital", costoInicio: 60_000, semanasLanzar: 3, dificultad: 2, crecimiento: 3, mantenimiento: 1, competencia: 3, ingresoMin: 100_000, ingresoMax: 600_000, primerPaso: "Sube 6 láminas a una tienda en línea y compártelas en tus historias." },
    { titulo: "Contenido sobre diseño para emprender", descripcion: "Reels con trucos de diseño que llevan a tus plantillas y a tu curso.", tipo: "contenido", costoInicio: 0, semanasLanzar: 1, dificultad: 2, crecimiento: 4, mantenimiento: 4, competencia: 5, ingresoMin: 0, ingresoMax: 800_000, primerPaso: "Publica 3 reels por semana durante un mes y mide los guardados." },
  ],
};

export const PRODUCTO_DEMO = {
  titulo: "Plantillas de Instagram para restaurantes",
  formato: "Paquete de 30 plantillas editables en Canva",
  pasos: [
    { titulo: "Pregunta a 10 restaurantes qué publican y qué les cuesta", semana: 1 },
    { titulo: "Diseña 10 plantillas: menú, promo, historia y horario", semana: 1 },
    { titulo: "Prueba gratis con 3 restaurantes y pide su opinión", semana: 2 },
    { titulo: "Completa las 30 plantillas y una guía de uso en PDF", semana: 2 },
    { titulo: "Crea la página de venta con capturas y precio", semana: 3 },
    { titulo: "Lanza con un precio de estreno por 7 días", semana: 3 },
  ],
  precio: 89_000,
  razonPrecio: "Menos de lo que cuesta una hora de diseño y le sirve todo el año.",
  venta: ["Muéstralas en reels con un antes y después", "Ofrécelas a restaurantes por WhatsApp con una muestra gratis", "Alíate con proveedores de restaurantes para que las recomienden"],
  entrega: "Pago por link y envío automático del enlace de Canva y la guía en PDF.",
  mantenimiento: "Agrega 5 plantillas de temporada cada 3 meses (unas 4 horas).",
};

export const CONTENIDO_DEMO = {
  plataformas: [
    { nombre: "Instagram", frecuencia: "3 reels y 5 historias a la semana", formato: "Trucos de diseño de 30 segundos y antes y después" },
    { nombre: "Boletín por correo", frecuencia: "1 cada 15 días", formato: "Una plantilla gratis y un consejo corto" },
    { nombre: "TikTok", frecuencia: "Los mismos 3 reels", formato: "Reutilizados, con el texto adaptado" },
  ],
  reutilizar: ["Un reel se vuelve carrusel, historia y tema del boletín", "Las preguntas de los comentarios se vuelven lecciones del curso"],
  flujo: [
    { de: "Contenido", a: "Lista de correo", como: "Plantilla gratis a cambio del correo" },
    { de: "Lista de correo", a: "Plantillas", como: "Precio de estreno solo para la lista" },
    { de: "Plantillas", a: "Curso", como: "Quien compra recibe un descuento en el curso" },
    { de: "Clientes", a: "Contenido", como: "Sus casos se vuelven antes y después" },
  ],
  primerMes: ["Graba 12 reels en dos tardes", "Crea la plantilla gratis y el formulario de correo", "Escribe 2 boletines", "Mide guardados y correos nuevos cada semana"],
};
