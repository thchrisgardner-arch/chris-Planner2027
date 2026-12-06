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

let cliente: Anthropic | null = null;

// Cupos (se pueden cambiar en Vercel sin tocar el código)
const CUPOS = {
  porHora: enteroEnv(process.env.CENTAVO_LIMITE_HORA, 15),
  porDia: enteroEnv(process.env.CENTAVO_LIMITE_DIA, 300),
};

/**
 * POST /api/centavo  { pregunta, resumen, tono } → { frase }
 *                    { modo: "salario" | "idea", datos } → { frase }  (herramientas con IA)
 */
export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "La IA no está configurada en el servidor." }, { status: 503 });
  }
  // Solo la propia web o la app nativa, y con cupo: cada pregunta cuesta en la cuenta de Anthropic
  if (!origenPermitido(request)) return Response.json({ error: "Pedido no permitido." }, { status: 403 });
  const cupo = await consumirCupo(contadorServidor(), "centavo", clienteDe(request), CUPOS);
  if (!cupo.ok) {
    const error = cupo.motivo === "cliente" ? "Ya hiciste muchas preguntas esta hora. Prueba más tarde." : "Centavo con IA llegó a su límite de hoy. Vuelve mañana.";
    return Response.json({ error }, { status: 429, headers: { "retry-after": String(cupo.reintentarEn), "cache-control": "no-store" } });
  }
  let cuerpo: { pregunta?: unknown; resumen?: unknown; tono?: unknown; modo?: unknown; datos?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }
  if (cuerpo.modo === "salario" || cuerpo.modo === "idea") return herramienta(cuerpo.modo, cuerpo.datos);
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
