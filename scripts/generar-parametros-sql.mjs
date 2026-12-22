// Genera supabase/migrations/1005_referencia_valores.sql desde supabase/datos/parametros-legales.json
// (fuente única: la misma que usa el demo). Uso: npm run datos:parametros
// En el JSON los montos van en pesos; en la base, el «fijo» de las tarifas va en centavos (como todo el dinero del esquema).
import { readFileSync, writeFileSync } from "node:fs";

const datos = JSON.parse(readFileSync("supabase/datos/parametros-legales.json", "utf8"));
const q = (v) => (v === null || v === undefined ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

const filas = datos.parametros.map(
  (p) =>
    `  (${[p.clave, p.vigente_desde, p.vigente_hasta, p.valor, p.unidad, p.descripcion, p.fuente_nombre, p.fuente_url, p.verificado_en ?? datos.verificado_en, p.verificado_en ?? datos.verificado_en, p.notas].map(q).join(", ")})`,
);
const temporadas = datos.temporadas.map((t) => `  (${[t.clave, t.nombre, t.descripcion, t.regla_fecha, t.orden].map(q).join(", ")})`);
const tarifas = datos.tarifas_medio_pago.map((t) => `  (${[t.clave, t.medio, t.nombre, t.pct, Math.round(t.fijo * 100), t.iva_sobre_comision, t.retencion_pct, t.fecha_referencia, t.fuente].map((v) => (typeof v === "boolean" ? String(v) : q(v))).join(", ")})`);

const sql = `-- ═══════════════════════════════════════════════════════════════
-- Poku Poku Negocio · C1 · Valores de referencia (parámetros legales, temporadas, tarifas)
-- GENERADO por scripts/generar-parametros-sql.mjs desde supabase/datos/parametros-legales.json.
-- No editar a mano: cambia el JSON y vuelve a correr «npm run datos:parametros».
-- Ejecutar después de 1004. Se puede ejecutar más de una vez (no pisa lo que el admin ya editó).
-- Verificado el ${datos.verificado_en}. Revisar cada diciembre y la tasa de usura cada mes.
-- ═══════════════════════════════════════════════════════════════

insert into referencia.parametros_legales
  (clave, vigente_desde, vigente_hasta, valor, unidad, descripcion, fuente_nombre, fuente_url, fuente_fecha, verificado_en, notas)
values
${filas.join(",\n")}
on conflict (clave, vigente_desde) do nothing;

insert into referencia.temporadas_plantilla (clave, nombre, descripcion, regla_fecha, orden)
values
${temporadas.join(",\n")}
on conflict (clave) do nothing;

insert into referencia.tarifas_medio_pago_ref (clave, medio, nombre, pct, fijo, iva_sobre_comision, retencion_pct, fecha_referencia, fuente)
values
${tarifas.join(",\n")}
on conflict (clave) do nothing;
`;
writeFileSync("supabase/migrations/1005_referencia_valores.sql", sql);
console.log(`1005 generada: ${filas.length} parámetros, ${temporadas.length} temporadas, ${tarifas.length} tarifas.`);
