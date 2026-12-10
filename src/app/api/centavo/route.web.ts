import Anthropic from "@anthropic-ai/sdk";
import { clienteDe, consumirCupo, contadorServidor, enteroEnv, origenPermitido } from "@/lib/limite/limiteUso";

// Pregúntale a Centavo, etapa 2 (PROTOTIPO). Recibe la pregunta y un resumen con solo totales
// (ver src/lib/finanzas/centavoIA.ts) y responde en la voz de Centavo usando Claude.
// Necesita ANTHROPIC_API_KEY en el servidor (.env.local o Vercel). Sin ella responde 503 y la app
// sigue con la etapa 1 (reglas en el dispositivo).

const MODELO = "claude-opus-5-5";

const SISTEMA = `Eres Centavo, el asistente de finanzas de la app Poku Poku: cercano, claro y tranquilo, en español de Colombia, tuteando.
Respondes preguntas sobre las finanzas personales de quien usa la app, solo con los datos del resumen que recibes (totales en pesos colombianos).
Reglas:
- Nunca inventes cifras. Usa solo números que estén en el resumen o que salgan de sumas y restas simples de ellos. Si el dato no está, dilo con naturalidad y sugiere qué registrar.
- Escribe los montos en pesos colombianos con punto de miles y sin decimales, por ejemplo $1.250.000.
- Responde corto: dos a cuatro frases, sin listas, sin títulos ni markdown.
- No des asesoría de inversión ni recomiendes productos financieros concretos; puedes dar ideas generales de orden y ahorro.
- Si el tono pedido es «tranquilo», sé especialmente suave y sin presión.`;

/* Herramientas con IA (fase 5 de docs/finanzas/plan-herramientas.md): mismo cupo, otra instrucción y una respuesta más larga */
const FORMATO = `Formato: texto plano (sin markdown, sin asteriscos ni #). Cada sección empieza con su título en una línea propia terminado en dos puntos; debajo, frases cortas o líneas que empiezan con «• ». Montos en pesos colombianos con punto de miles y sin decimales, por ejemplo $1.250.000.`;

const SISTEMA_SALARIO = `Eres Centavo, el asistente de finanzas de la app Poku Poku: cercano, claro y tranquilo, en español de Colombia, tuteando.
Ayudas a preparar una conversación para pedir un aumento de sueldo, solo con los datos que la persona te da (cargo, experiencia, ciudad, sueldo actual, lo que quiere pedir, logros, contexto).
Entrega estas secciones, en este orden:
Tu argumento: dos o tres frases con sus logros, en primera persona, listas para decir.
Cuánto pedir: si dio una cifra, di qué porcentaje es sobre el sueldo actual. Si no dio cifra, propón un rango como porcentaje sobre el actual (por ejemplo 8 a 15 %) con los montos que salen de esa cuenta, y aclara que es orientativo.
Guion: cómo abrir, qué responder si dicen «no hay presupuesto» y cómo cerrar con una fecha.
Si no hay aumento: tres cosas que puede pedir en su lugar (por ejemplo revisión en una fecha, formación, flexibilidad).
Reglas:
- Nunca inventes datos de salarios del mercado, encuestas ni estadísticas. Si sirve, sugiere comparar con ofertas publicadas de cargos parecidos en su ciudad.
- Usa solo cifras que la persona dio o que salen de cuentas simples con ellas.
- No des asesoría de inversión ni recomiendes productos financieros.
- Máximo unas 250 palabras.
${FORMATO}`;

const SISTEMA_IDEA = `Eres Centavo, el asistente de finanzas de la app Poku Poku: cercano, claro y práctico, en español de Colombia, tuteando.
Ayudas a validar una idea de negocio antes de gastar plata, solo con los datos que la persona te da (idea, para quién, qué problema resuelve, precio pensado, costo por unidad, presupuesto y tiempo).
Entrega estas secciones, en este orden:
La idea en una frase: quién, qué problema y cómo.
Lo que hay que probar: los tres supuestos más riesgosos, el más riesgoso primero.
Prueba de 2 semanas: un experimento barato (con lo que tiene de presupuesto) y el número concreto que diría que sí funciona.
Cuentas rápidas: si dio precio y costo, cuánto le queda por venta y cuántas ventas al mes harían falta para ganar $1.000.000; solo cuentas simples con sus números. Si faltan datos, di cuáles.
Señales de alerta: dos o tres razones para parar o cambiar la idea.
Reglas:
- Nunca inventes tamaños de mercado, estadísticas ni datos de competidores.
- No des asesoría de inversión ni recomiendes créditos ni productos financieros.
- Máximo unas 300 palabras.
${FORMATO}`;

const SISTEMAS = { salario: SISTEMA_SALARIO, idea: SISTEMA_IDEA } as const;
type Modo = keyof typeof SISTEMAS;

/* Nuevas fuentes de ingreso (docs/negocio/PLAN-FUENTES-INGRESO.md): respuestas con forma fija (JSON) */
const BASE_FUENTES = `Eres Centavo, el asistente de la app Poku Poku, en español de Colombia, tuteando, práctico y honesto.
Ayudas a una persona a crear nuevas fuentes de ingreso con sus habilidades, su tiempo y su plata para empezar.
Reglas:
- Nada de promesas de «plata mientras duermes»: casi todo es semi-pasivo; dilo con naturalidad.
- Nunca recomiendes inversiones (acciones, cripto, CDT, fondos, divisas) ni créditos ni productos financieros: solo productos, servicios y contenido que la persona crea.
- No inventes estadísticas, tamaños de mercado ni datos de competidores. Los montos son estimaciones orientativas en pesos colombianos (números enteros, sin puntos), pensadas para Colombia.
- Textos cortos y concretos.`;

const SISTEMA_IDEAS = `${BASE_FUENTES}
Tarea: propone 12 ideas variadas (productos digitales, servicios, contenido y, si encaja, algún producto físico) que encajen con el perfil. Al menos la mitad deben poder lanzarse con la plata para empezar que tiene.
Niveles de 1 a 5: dificultad (técnica), crecimiento (qué tanto puede escalar), mantenimiento (trabajo cada mes una vez lanzada: 1 casi nada, 5 mucho) y competencia.`;

const SISTEMA_PRODUCTO = `${BASE_FUENTES}
Tarea: diseña el plan para crear y vender el producto o servicio que te dan (cursos, plantillas, eBooks, membresías, paquetes, imprimibles, licencias, software o lo que corresponda). Pasos concretos por semana (máximo 12), un precio sugerido con su razón, de 3 a 6 acciones para venderlo, cómo se entrega y qué mantenimiento pide.`;

const SISTEMA_CONTENIDO = `${BASE_FUENTES}
Tarea: arma un sistema de contenido con las plataformas que elige la persona (si no elige, máximo 3 que encajen con sus horas). Para cada plataforma: frecuencia realista para sus horas a la semana y formato. Cómo reutilizar una pieza en varias plataformas. El flujo: cómo cada fuente alimenta a las otras (por ejemplo contenido → lista de correo → producto → clientes que recomiendan), con 3 a 7 conexiones. Y las tareas del primer mes.`;

const SISTEMA_CAPITULOS = `Eres un bibliotecario experto. Te dan el título, el autor y las páginas de un libro que alguien empieza a leer (puede estar en español, traducido).
Tarea: identifica el libro y di cuántos capítulos tiene su texto principal.
Reglas:
- Cuenta los capítulos del cuerpo del libro, tengan número, título o solo un separador (por ejemplo, «Cien años de soledad» tiene 20 capítulos sin número). No cuentes prólogo, epílogo, interludios, apéndices, agradecimientos ni las partes o libros que agrupan capítulos.
- Si puedes, verifica el número buscando en Google (índice del libro, Wikipedia, wikis de la saga).
- Si es parte de una saga, responde por ese volumen concreto (usa las páginas para distinguir ediciones o volúmenes divididos).
- Si no conoces el libro con seguridad o no sabes cuántos capítulos tiene, responde conocido=false y capitulos=0. Nunca inventes un número.
- libro: el título original y el autor tal como identificaste el libro.
Responde solo con un objeto JSON, sin texto alrededor: {"conocido": boolean, "capitulos": entero, "libro": texto, "confianza": "alta" | "media" | "baja"}.`;

const S = { type: "string" } as const;
const N = { type: "integer" } as const;
const obj = (props: Record<string, unknown>) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const ESQUEMAS = {
  ideas: obj({
    ideas: {
      type: "array",
      items: obj({
        titulo: S,
        descripcion: S,
        tipo: { type: "string", enum: ["producto_digital", "servicio", "contenido", "producto_fisico", "otro"] },
        costoInicio: N,
        semanasLanzar: N,
        dificultad: N,
        crecimiento: N,
        mantenimiento: N,
        competencia: N,
        ingresoMin: N,
        ingresoMax: N,
        primerPaso: S,
      }),
    },
  }),
  producto: obj({
    titulo: S,
    formato: S,
    pasos: { type: "array", items: obj({ titulo: S, semana: N }) },
    precio: N,
    razonPrecio: S,
    venta: { type: "array", items: S },
    entrega: S,
    mantenimiento: S,
  }),
  contenido: obj({
    plataformas: { type: "array", items: obj({ nombre: S, frecuencia: S, formato: S }) },
    reutilizar: { type: "array", items: S },
    flujo: { type: "array", items: obj({ de: S, a: S, como: S }) },
    primerMes: { type: "array", items: S },
  }),
};
const SISTEMAS_JSON = { ideas: SISTEMA_IDEAS, producto: SISTEMA_PRODUCTO, contenido: SISTEMA_CONTENIDO } as const;
type ModoJson = keyof typeof SISTEMAS_JSON;

let cliente: Anthropic | null = null;

// Cupos (se pueden cambiar en Vercel sin tocar el código)
const CUPOS = {
  porHora: enteroEnv(process.env.CENTAVO_LIMITE_HORA, 15),
  porDia: enteroEnv(process.env.CENTAVO_LIMITE_DIA, 300),
};

/**
 * POST /api/centavo  { pregunta, resumen, tono } → { frase }
 *                    { modo: "salario" | "idea", datos } → { frase }  (herramientas con IA)
 *                    { modo: "ideas" | "producto" | "contenido", datos } → { resultado }  (nuevas fuentes, JSON)
 *                    { modo: "capitulos", datos: { titulo, autor, paginas } } → { resultado }  (Lectura, con Gemini: GEMINI_API_KEY)
 */
export async function POST(request: Request) {
  // Solo la propia web o la app nativa, y con cupo: cada pregunta cuesta en la cuenta de Anthropic
  if (!origenPermitido(request)) return Response.json({ error: "Pedido no permitido." }, { status: 403 });
  let cuerpo: { pregunta?: unknown; resumen?: unknown; tono?: unknown; modo?: unknown; datos?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  // Lectura: cuántos capítulos tiene un libro. Va con Gemini (plan gratis de Google), no con Claude
  if (cuerpo.modo === "capitulos") return capitulosGemini(request, cuerpo.datos);
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "La IA no está configurada en el servidor." }, { status: 503 });
  }
  const cupo = await consumirCupo(contadorServidor(), "centavo", clienteDe(request), CUPOS);
  if (!cupo.ok) {
    const error = cupo.motivo === "cliente" ? "Ya hiciste muchas preguntas esta hora. Prueba más tarde." : "Centavo con IA llegó a su límite de hoy. Vuelve mañana.";
    return Response.json({ error }, { status: 429, headers: { "retry-after": String(cupo.reintentarEn), "cache-control": "no-store" } });
  }
  if (cuerpo.modo === "salario" || cuerpo.modo === "idea") return herramienta(cuerpo.modo, cuerpo.datos);
  if (cuerpo.modo === "ideas" || cuerpo.modo === "producto" || cuerpo.modo === "contenido") return herramientaJson(cuerpo.modo, cuerpo.datos);
  const pregunta = typeof cuerpo.pregunta === "string" ? cuerpo.pregunta.trim().slice(0, 300) : "";
  const resumen = JSON.stringify(cuerpo.resumen ?? null);
  if (!pregunta || resumen.length > 20_000) return Response.json({ error: "Pedido inválido." }, { status: 400 });
  const tono = cuerpo.tono === "tranquilo" ? "tranquilo" : "normal";

  cliente ??= new Anthropic();
  try {
    const r = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 2000,
      output_config: { effort: "low" },
      // Si el modelo declina, el servidor de Anthropic reintenta con otro modelo en la misma llamada
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SISTEMA,
      messages: [
        {
          role: "user",
          content: `Resumen de mis finanzas (JSON, montos en COP):\n${resumen}\n\nTono: ${tono}\n\nPregunta: ${pregunta}`,
        },
      ],
    });
    if (r.stop_reason === "refusal") return Response.json({ error: "Centavo no pudo responder esa pregunta." }, { status: 422 });
    const frase = r.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (!frase) return Response.json({ error: "Centavo no pudo responder esa pregunta." }, { status: 502 });
    return Response.json({ frase, modelo: r.model }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "La clave de la IA no es válida." }, { status: 503 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Demasiadas preguntas seguidas. Prueba en un momento." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "La IA no respondió." }, { status: 502 });
    return Response.json({ error: "No se pudo conectar con la IA." }, { status: 502 });
  }
}

/** Solo textos y números cortos, en un objeto plano */
function limpiarDatos(datos: unknown): Record<string, string | number> | null {
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) return null;
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(datos as Record<string, unknown>).slice(0, 12)) {
    if (typeof v === "string" && v.trim()) out[k.slice(0, 40)] = v.trim().slice(0, 1200);
    else if (typeof v === "number" && Number.isFinite(v)) out[k.slice(0, 40)] = v;
  }
  return Object.keys(out).length ? out : null;
}

async function herramienta(modo: Modo, datos: unknown) {
  const limpios = limpiarDatos(datos);
  if (!limpios) return Response.json({ error: "Faltan datos." }, { status: 400 });
  cliente ??= new Anthropic();
  try {
    const r = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SISTEMAS[modo],
      messages: [{ role: "user", content: `Mis datos (JSON, montos en COP):
${JSON.stringify(limpios)}` }],
    });
    if (r.stop_reason === "refusal") return Response.json({ error: "Centavo no pudo ayudarte con eso." }, { status: 422 });
    const frase = r.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (!frase) return Response.json({ error: "Centavo no pudo ayudarte con eso." }, { status: 502 });
    return Response.json({ frase, modelo: r.model }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "La clave de la IA no es válida." }, { status: 503 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Demasiados pedidos seguidos. Prueba en un momento." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "La IA no respondió." }, { status: 502 });
    return Response.json({ error: "No se pudo conectar con la IA." }, { status: 502 });
  }
}

async function herramientaJson(modo: ModoJson, datos: unknown) {
  const limpios = limpiarDatos(datos);
  if (!limpios) return Response.json({ error: "Faltan datos." }, { status: 400 });
  cliente ??= new Anthropic();
  try {
    const r = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMAS[modo] } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SISTEMAS_JSON[modo],
      messages: [{ role: "user", content: `Mis datos (JSON, montos en COP):
${JSON.stringify(limpios)}` }],
    });
    if (r.stop_reason === "refusal") return Response.json({ error: "Centavo no pudo ayudarte con eso." }, { status: 422 });
    if (r.stop_reason === "max_tokens") return Response.json({ error: "La respuesta quedó incompleta. Prueba otra vez." }, { status: 502 });
    const texto = r.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    let resultado: unknown;
    try {
      resultado = JSON.parse(texto);
    } catch {
      return Response.json({ error: "Centavo no pudo ayudarte con eso." }, { status: 502 });
    }
    return Response.json({ resultado, modelo: r.model }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "La clave de la IA no es válida." }, { status: 503 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Demasiados pedidos seguidos. Prueba en un momento." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "La IA no respondió." }, { status: 502 });
    return Response.json({ error: "No se pudo conectar con la IA." }, { status: 502 });
  }
}

/* ── Lectura: cuántos capítulos tiene un libro, con Gemini (plan gratis de Google AI Studio) ── */

const CUPOS_CAPITULOS = {
  porHora: enteroEnv(process.env.CAPITULOS_LIMITE_HORA, 30),
  porDia: enteroEnv(process.env.CAPITULOS_LIMITE_DIA, 400),
};
const ESQUEMA_CAPITULOS_GEMINI = {
  type: "OBJECT",
  properties: {
    conocido: { type: "BOOLEAN" },
    capitulos: { type: "INTEGER" },
    libro: { type: "STRING" },
    confianza: { type: "STRING", enum: ["alta", "media", "baja"] },
  },
  required: ["conocido", "capitulos", "libro", "confianza"],
};

async function capitulosGemini(request: Request, datos: unknown) {
  const llave = process.env.GEMINI_API_KEY;
  if (!llave) return Response.json({ error: "La IA no está configurada en el servidor." }, { status: 503 });
  const limpios = limpiarDatos(datos);
  if (!limpios || typeof limpios.titulo !== "string") return Response.json({ error: "Faltan datos." }, { status: 400 });
  const cupo = await consumirCupo(contadorServidor(), "capitulos", clienteDe(request), CUPOS_CAPITULOS);
  if (!cupo.ok) return Response.json({ error: "Muchas búsquedas seguidas. Prueba más tarde." }, { status: 429, headers: { "retry-after": String(cupo.reintentarEn) } });
  // Si un modelo está saturado (pasa seguido en el plan gratis) se prueba el siguiente
  const modelos = (process.env.GEMINI_MODEL || "gemini-flash-latest,gemini-flash-lite-latest,gemini-2.5-flash,gemini-2.5-flash-lite")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const libro = { titulo: String(limpios.titulo).slice(0, 200), autor: String(limpios.autor ?? "").slice(0, 120), paginas: Number(limpios.paginas) || undefined };
  const fin = Date.now() + 50_000;
  let ultimo = { estado: 0, detalle: "" };
  const intentos = modelos.flatMap((modelo) => [{ modelo, conBusqueda: true }, { modelo, conBusqueda: false }]);
  for (const { modelo, conBusqueda } of intentos) {
    if (Date.now() > fin) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": llave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SISTEMA_CAPITULOS }] },
          contents: [{ role: "user", parts: [{ text: `Libro (JSON):\n${JSON.stringify(libro)}` }] }],
          // Con búsqueda de Google para verificar el número (la respuesta llega como texto con el JSON)
          ...(conBusqueda ? { tools: [{ google_search: {} }], generationConfig: { temperature: 0 } } : { generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: ESQUEMA_CAPITULOS_GEMINI } }),
        }),
        signal: AbortSignal.timeout(Math.max(5_000, Math.min(25_000, fin - Date.now()))),
      });
      if (!r.ok) {
        // Detalle corto de Google para diagnosticar (nunca incluye la clave)
        const detalle = ((await r.text().catch(() => "")) || "").slice(0, 300);
        console.error("[capitulos] Gemini", modelo, r.status, detalle);
        if (r.status === 403 && !conBusqueda) return Response.json({ error: "La clave de la IA no es válida.", detalle }, { status: 503 });
        ultimo = { estado: r.status, detalle };
        continue;
      }
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const texto = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      try {
        const json = texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1);
        return Response.json({ resultado: JSON.parse(json), modelo, conBusqueda }, { headers: { "cache-control": "no-store" } });
      } catch {
        ultimo = { estado: 502, detalle: "respuesta sin JSON" };
      }
    } catch (e) {
      ultimo = { estado: 0, detalle: e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 200) : "desconocido" };
      console.error("[capitulos] sin conexión", modelo, ultimo.detalle);
    }
  }
  if (ultimo.estado === 429 || ultimo.estado === 503) return Response.json({ error: "La IA gratis está ocupada. Prueba en un momento.", ...ultimo }, { status: 503 });
  return Response.json({ error: "La IA no respondió.", ...ultimo }, { status: 502 });
}
