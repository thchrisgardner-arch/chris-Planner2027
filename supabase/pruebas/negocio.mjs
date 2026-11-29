// Prueba el esquema `negocio` (migraciones 1001+) en un Postgres real (PGlite), con un auth mínimo como el de Supabase.
// Verifica la matriz de roles (dueño, administrador, miembro, contador) y que nada se cruce entre negocios.
// Uso: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "supabase/migrations";
const db = new PGlite();
let ok = 0;
let fallos = 0;
const check = (nombre, cond, extra = "") => {
  if (cond) ok++;
  else fallos++;
  console.log(`${cond ? "OK   " : "FALLA"} ${nombre}${extra ? " · " + extra : ""}`);
};
const falla = async (nombre, sql, params) => {
  try {
    await db.query(sql, params);
    check(nombre, false, "no dio error");
  } catch (e) {
    check(nombre, true, e.message.split("\n")[0]);
  }
};
const n = async (sql, params) => (await db.query(sql, params)).rows[0].n;

await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
// Storage mínimo (como el de Supabase: buckets, objects con RLS y foldername)
await db.exec(`
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid);
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create function storage.filename(name text) returns text language sql immutable as
    $$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
  grant execute on function storage.foldername(text) to anon, authenticated;
  grant execute on function storage.filename(text) to anon, authenticated;
`);

const correr = async (f) => db.exec(readFileSync(join(dir, f), "utf8"));
await correr("1001_negocio_base.sql");
await correr("1001_negocio_base.sql");
check("1001 se ejecuta dos veces sin errores", true);
await correr("1002_negocio_cobros.sql");
await correr("1002_negocio_cobros.sql");
check("1002 se ejecuta dos veces sin errores", true);
await correr("1003_negocio_caja.sql");
await correr("1003_negocio_caja.sql");
check("1003 se ejecuta dos veces sin errores", true);
await correr("1004_negocio_modulos.sql");
await correr("1004_negocio_modulos.sql");
check("1004 se ejecuta dos veces sin errores", true);
await correr("1005_referencia_valores.sql");
await correr("1005_referencia_valores.sql");
check("1005 (valores de referencia) se ejecuta dos veces sin errores", true);
await correr("1006_negocio_herramientas.sql");
await correr("1006_negocio_herramientas.sql");
check("1006 se ejecuta dos veces sin errores", true);
await correr("1007_negocio_fiado.sql");
await correr("1007_negocio_fiado.sql");
check("1007 se ejecuta dos veces sin errores", true);
await correr("1008_negocio_ventas.sql");
await correr("1008_negocio_ventas.sql");
check("1008 se ejecuta dos veces sin errores", true);
await correr("1009_negocio_cobrar.sql");
await correr("1009_negocio_cobrar.sql");
check("1009 se ejecuta dos veces sin errores", true);
await correr("1010_negocio_equipo_perfil.sql");
await correr("1010_negocio_equipo_perfil.sql");
check("1010 se ejecuta dos veces sin errores", true);
await correr("1011_negocio_pagos_demo.sql");
await correr("1011_negocio_pagos_demo.sql");
check("1011 se ejecuta dos veces sin errores", true);
await correr("1012_negocio_asignaciones.sql");
await correr("1012_negocio_asignaciones.sql");
check("1012 se ejecuta dos veces sin errores", true);
await correr("1013_negocio_inventario.sql");
await correr("1013_negocio_inventario.sql");
check("1013 se ejecuta dos veces sin errores", true);
await correr("1014_negocio_cotizaciones.sql");
await correr("1014_negocio_cotizaciones.sql");
check("1014 se ejecuta dos veces sin errores", true);
await correr("1015_negocio_simplificacion.sql");
await correr("1015_negocio_simplificacion.sql");
check("1015 se ejecuta dos veces sin errores", true);
await correr("1016_negocio_pagos.sql");
await correr("1016_negocio_pagos.sql");
check("1016 se ejecuta dos veces sin errores", true);

// Usuarios: dueña, admin, miembro, contador, intruso (otro negocio) y alguien sin negocio
const U = {
  duena: "aaaaaaaa-0000-0000-0000-000000000001",
  admin: "aaaaaaaa-0000-0000-0000-000000000002",
  miembro: "aaaaaaaa-0000-0000-0000-000000000003",
  contador: "aaaaaaaa-0000-0000-0000-000000000004",
  intruso: "bbbbbbbb-0000-0000-0000-000000000005",
  otra: "bbbbbbbb-0000-0000-0000-000000000006",
};
await db.exec(`insert into auth.users values ${Object.values(U).map((u) => `('${u}')`).join(",")};`);

const como = async (rol, uid, email = "") => {
  const claims = JSON.stringify({ sub: uid ?? "", email });
  await db.exec(`reset role;
    select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);
    select set_config('request.jwt.claims', '${claims}', false);
    set role ${rol};`);
};

// ── Crear negocio ──
await como("authenticated", U.duena, "ana@estudio.co");
await falla("no se puede insertar un negocio directo (solo con crear_negocio)", `insert into negocio.negocios (nombre, dueno_id, tratamiento_aceptado_en, tratamiento_version) values ('X', '${U.duena}', now(), 'v1')`);
await falla("crear negocio exige aceptar el tratamiento de datos", `select negocio.crear_negocio('Estudio', 'estudio', '')`);
const N = (await db.query(`select negocio.crear_negocio('Estudio Ejemplo', 'estudio', '2026-11-v1') as id`)).rows[0].id;
const neg = (await db.query(`select * from negocio.negocios where id = $1`, [N])).rows[0];
check("la dueña ve su negocio recién creado", !!neg);
check("tratamiento aceptado con fecha y versión", !!neg.tratamiento_aceptado_en && neg.tratamiento_version === "2026-11-v1");
check("«Ocultar mi sueldo a los administradores» viene encendida", neg.ocultar_sueldo_admins === true);
check("la dueña queda como dueño", (await db.query(`select negocio.mi_rol($1) as r`, [N])).rows[0].r === "dueno");
await falla("no se puede insertar un miembro directo", `insert into negocio.miembros (negocio_id, user_id, rol) values ('${N}', '${U.intruso}', 'admin')`);

// ── Invitaciones ──
const tokAdmin = (await db.query(`select negocio.crear_invitacion($1, 'admin') as t`, [N])).rows[0].t;
const tokMiembro = (await db.query(`select negocio.crear_invitacion($1, 'miembro') as t`, [N])).rows[0].t;
const tokContador = (await db.query(`select negocio.crear_invitacion($1, 'contador', 'conta@firma.co', now() + interval '30 days') as t`, [N])).rows[0].t;
const tokVencida = (await db.query(`select negocio.crear_invitacion($1, 'miembro') as t`, [N])).rows[0].t;
await db.query(`update negocio.invitaciones set vence_en = now() - interval '1 day' where token_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')`, [tokVencida]);
check("el token tiene 64 caracteres", tokAdmin.length === 64);
const guardado = await n(`select count(*)::int n from negocio.invitaciones where token_hash = $1`, [tokAdmin]);
check("en la base se guarda el hash, no el token", guardado === 0);
await falla("no se puede invitar como dueño", `select negocio.crear_invitacion('${N}', 'dueno')`);
await falla("una invitación de contador exige vencimiento", `select negocio.crear_invitacion('${N}', 'contador')`);

await como("authenticated", U.admin, "leo@estudio.co");
const vista = (await db.query(`select * from negocio.ver_invitacion($1)`, [tokAdmin])).rows[0];
check("quien abre el enlace ve el negocio y el rol", vista.negocio_nombre === "Estudio Ejemplo" && vista.rol === "admin" && vista.vigente === true);
check("sin aceptar todavía no ve el negocio", (await n(`select count(*)::int n from negocio.negocios`)) === 0);
await db.query(`select negocio.aceptar_invitacion($1, 'Leo')`, [tokAdmin]);
check("el admin entra con su rol", (await db.query(`select negocio.mi_rol($1) as r`, [N])).rows[0].r === "admin");
await falla("la invitación no se puede usar dos veces", `select negocio.aceptar_invitacion('${tokAdmin}')`);

await como("authenticated", U.miembro, "sofi@estudio.co");
await falla("una invitación vencida no sirve", `select negocio.aceptar_invitacion('${tokVencida}')`);
await falla("la invitación del contador es solo para su correo", `select negocio.aceptar_invitacion('${tokContador}')`);
await db.query(`select negocio.aceptar_invitacion($1, 'Sofi')`, [tokMiembro]);
check("la miembro entra con su rol", (await db.query(`select negocio.mi_rol($1) as r`, [N])).rows[0].r === "miembro");

await como("authenticated", U.contador, "Conta@Firma.co");
await db.query(`select negocio.aceptar_invitacion($1)`, [tokContador]);
check("el contador entra con acceso vigente", (await db.query(`select negocio.mi_rol($1) as r`, [N])).rows[0].r === "contador");

// ── Datos de prueba (como la dueña) ──
await como("authenticated", U.duena, "ana@estudio.co");
const ids = (await db.query(`select id, rol from negocio.miembros where negocio_id = $1`, [N])).rows;
const mid = (rol) => ids.find((r) => r.rol === rol).id;
const C = (await db.query(`insert into negocio.clientes (negocio_id, nombre, whatsapp) values ($1, 'Café La Loma', '+573001234567') returning id`, [N])).rows[0].id;
const C2 = (await db.query(`insert into negocio.clientes (negocio_id, nombre) values ($1, 'Tienda Mora') returning id`, [N])).rows[0].id;
const P1 = (await db.query(`insert into negocio.proyectos_negocio (negocio_id, cliente_id, nombre) values ($1, $2, 'Marca Café') returning id`, [N, C])).rows[0].id;
const P2 = (await db.query(`insert into negocio.proyectos_negocio (negocio_id, cliente_id, nombre) values ($1, $2, 'Web Mora') returning id`, [N, C2])).rows[0].id;
const P3 = (await db.query(`insert into negocio.proyectos_negocio (negocio_id, nombre) values ($1, 'Interno') returning id`, [N])).rows[0].id;
await db.query(`insert into negocio.proyectos_finanzas (proyecto_id, negocio_id, presupuesto) values ($1, $2, 300000000)`, [P1, N]);
const T1 = (await db.query(`insert into negocio.tareas_negocio (negocio_id, proyecto_id, titulo, responsable_id) values ($1, $2, 'Bocetos', $3) returning id`, [N, P1, mid("miembro")])).rows[0].id;
await db.query(`insert into negocio.tareas_negocio (negocio_id, proyecto_id, titulo, responsable_id) values ($1, $2, 'Home', $3)`, [N, P2, mid("admin")]);
await db.query(`insert into negocio.cobros (negocio_id, cliente_id, concepto, monto, vence_en) values ($1, $2, 'Anticipo', 85000000, current_date + 4)`, [N, C]);
await db.query(`insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ($1, 'ingreso', 'Proyectos', 85000000)`, [N]);
await db.query(`insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ($1, 'gasto', 'Sueldo del dueño', 400000000)`, [N]);
await db.query(`insert into negocio.costos_miembro (miembro_id, negocio_id, costo_hora) values ($1, $2, 2500000)`, [mid("miembro"), N]);
check("la dueña registra clientes, proyectos, cobros y movimientos", true);

// ── Sueldo del dueño ──
check("la dueña ve su sueldo", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Sueldo del dueño'`)) === 1);
await como("authenticated", U.admin, "leo@estudio.co");
check("con la opción encendida, el admin NO ve el sueldo del dueño", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Sueldo del dueño'`)) === 0);
check("el admin sí ve los demás movimientos", (await n(`select count(*)::int n from negocio.movimientos_negocio`)) === 1);
await falla("el admin no puede registrar un «Sueldo del dueño» oculto", `insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ('${N}', 'gasto', 'Sueldo del dueño', 1000)`);
const disfraz = await db.query(`update negocio.movimientos_negocio set categoria = 'Sueldo del dueño' where categoria = 'Proyectos'`).catch((e) => e);
check("el admin no puede pasar un movimiento a «Sueldo del dueño»", disfraz instanceof Error);
const mod = await db.query(`update negocio.movimientos_negocio set monto = 1 where categoria = 'Sueldo del dueño'`);
check("el admin no puede editar el sueldo oculto", mod.affectedRows === 0);
await falla("el admin no puede apagar «Ocultar mi sueldo»", `update negocio.negocios set ocultar_sueldo_admins = false where id = '${N}'`);
await como("authenticated", U.contador, "conta@firma.co");
check("el contador sí ve el sueldo del dueño", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Sueldo del dueño'`)) === 1);
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.negocios set ocultar_sueldo_admins = false where id = $1`, [N]);
await como("authenticated", U.admin, "leo@estudio.co");
check("si la dueña apaga la opción, el admin ve el sueldo", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Sueldo del dueño'`)) === 1);
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.negocios set ocultar_sueldo_admins = true where id = $1`, [N]);

// ── Administrador ──
await como("authenticated", U.admin, "leo@estudio.co");
check("el admin ve los cobros", (await n(`select count(*)::int n from negocio.cobros`)) === 1);
check("el admin ve los costos por hora", (await n(`select count(*)::int n from negocio.costos_miembro`)) === 1);
const borrarN = await db.query(`delete from negocio.negocios where id = $1`, [N]);
check("el admin no puede borrar el negocio", borrarN.affectedRows === 0);
await falla("el admin no puede volverse dueño", `update negocio.miembros set rol = 'dueno' where user_id = '${U.admin}'`);
await falla("el admin no puede cambiarse su propio rol", `update negocio.miembros set rol = 'miembro' where user_id = '${U.admin}'`);
await falla("el admin no puede desactivar al dueño", `update negocio.miembros set activo = false where rol = 'dueno'`);
await falla("el admin no puede quitar al dueño", `delete from negocio.miembros where rol = 'dueno'`);

// ── Miembro ──
await como("authenticated", U.miembro, "sofi@estudio.co");
for (const t of ["cobros", "movimientos_negocio", "pagos_cobro", "clientes", "cotizaciones", "proyectos_finanzas", "costos_miembro", "bolsillo_impuestos", "config_impuestos", "invitaciones", "accesos_contador", "resumen_semanal"]) {
  check(`el miembro no ve ${t}`, (await n(`select count(*)::int n from negocio.${t}`)) === 0);
}
await falla("el miembro no puede crear cobros", `insert into negocio.cobros (negocio_id, concepto, monto) values ('${N}', 'x', 1)`);
const proyM = (await db.query(`select id from negocio.proyectos_negocio`)).rows.map((r) => r.id);
check("el miembro solo ve el proyecto donde tiene tareas", proyM.length === 1 && proyM[0] === P1);
check("el miembro solo ve sus tareas", (await n(`select count(*)::int n from negocio.tareas_negocio`)) === 1);
const cb = (await db.query(`select nombre from negocio.clientes_basicos`)).rows.map((r) => r.nombre);
check("el miembro ve solo el nombre del cliente de su proyecto", cb.length === 1 && cb[0] === "Café La Loma");
await falla("la vista de clientes es solo de lectura", `insert into negocio.clientes_basicos (negocio_id, nombre) values ('${N}', 'Intruso')`);
await db.query(`update negocio.tareas_negocio set estado = 'hecha' where id = $1`, [T1]);
check("el miembro cambia el estado de su tarea", (await db.query(`select estado from negocio.tareas_negocio where id = $1`, [T1])).rows[0].estado === "hecha");
await falla("el miembro no puede reasignar su tarea", `update negocio.tareas_negocio set responsable_id = '${mid("admin")}' where id = '${T1}'`);
await falla("el miembro no puede renombrar su tarea", `update negocio.tareas_negocio set titulo = 'Otra' where id = '${T1}'`);
const ajena = await db.query(`update negocio.tareas_negocio set estado = 'hecha' where titulo = 'Home'`);
check("el miembro no toca tareas ajenas", ajena.affectedRows === 0);
await db.query(`insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, minutos) values ($1, $2, $3, 90)`, [N, mid("miembro"), P1]);
check("el miembro registra horas en su proyecto", (await n(`select count(*)::int n from negocio.registros_horas`)) === 1);
await falla("el miembro no registra horas a nombre de otro", `insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, minutos) values ('${N}', '${mid("admin")}', '${P1}', 30)`);
await falla("el miembro no registra horas en un proyecto ajeno", `insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, minutos) values ('${N}', '${mid("miembro")}', '${P2}', 30)`);
await falla("el miembro no se crea tareas en un proyecto ajeno", `insert into negocio.tareas_negocio (negocio_id, proyecto_id, titulo, responsable_id) values ('${N}', '${P3}', 'Colarme', '${mid("miembro")}')`);
await falla("el miembro no puede subirse de rol", `update negocio.miembros set rol = 'admin' where user_id = '${U.miembro}'`);

// Proyecto visible por horas (sin tarea): la dueña le carga horas en P3
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, minutos) values ($1, $2, $3, 60)`, [N, mid("miembro"), P3]);
await como("authenticated", U.miembro, "sofi@estudio.co");
const proyM2 = (await db.query(`select nombre from negocio.proyectos_negocio order by nombre`)).rows.map((r) => r.nombre);
check("el miembro también ve el proyecto donde tiene horas registradas", proyM2.join() === "Interno,Marca Café");

// ── Contador ──
await como("authenticated", U.contador, "conta@firma.co");
check("el contador ve cobros", (await n(`select count(*)::int n from negocio.cobros`)) === 1);
check("el contador ve clientes", (await n(`select count(*)::int n from negocio.clientes`)) === 2);
check("el contador no ve proyectos ni tareas", (await n(`select count(*)::int n from negocio.proyectos_negocio`)) === 0 && (await n(`select count(*)::int n from negocio.tareas_negocio`)) === 0);
check("el contador no ve costos por hora", (await n(`select count(*)::int n from negocio.costos_miembro`)) === 0);
check("el contador no ve la lista del equipo", (await n(`select count(*)::int n from negocio.miembros where user_id <> '${U.contador}'`)) === 0);
await falla("el contador no puede crear movimientos", `insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ('${N}', 'gasto', 'x', 1)`);
const edC = await db.query(`update negocio.cobros set monto = 1`);
check("el contador no puede editar cobros", edC.affectedRows === 0);
// Acceso vencido
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.accesos_contador set vence_en = now() - interval '1 minute' where negocio_id = $1`, [N]);
await como("authenticated", U.contador, "conta@firma.co");
check("con el acceso vencido, el contador no ve nada", (await n(`select count(*)::int n from negocio.cobros`)) === 0 && (await n(`select count(*)::int n from negocio.movimientos_negocio`)) === 0 && (await n(`select count(*)::int n from negocio.negocios`)) === 0);
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.accesos_contador set vence_en = now() + interval '10 days', revocado_en = now() where negocio_id = $1`, [N]);
await como("authenticated", U.contador, "conta@firma.co");
check("con el acceso revocado, el contador no ve nada", (await n(`select count(*)::int n from negocio.cobros`)) === 0);

// ── N2: pagos, estado del cobro y QR ──
await como("authenticated", U.duena, "ana@estudio.co");
const K = (await db.query(`insert into negocio.cobros (negocio_id, cliente_id, concepto, monto, vence_en, estado) values ($1, $2, 'Logo', 100000, current_date - 5, 'pagado') returning id, estado`, [N, C])).rows[0];
check("el estado del cobro lo pone el servidor (ignora «pagado» al crear)", K.estado === "pendiente");
await db.query(`update negocio.cobros set estado = 'pagado' where id = $1`, [K.id]);
check("tampoco se puede marcar pagado a mano", (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado === "pendiente");
const p1 = (await db.query(`select negocio.registrar_pago($1, 40000) as id`, [K.id])).rows[0].id;
const est1 = (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado;
check("un abono deja el cobro «abonado»", est1 === "abonado");
const ing = await db.query(`select monto, categoria, cobro_id from negocio.movimientos_negocio where cobro_id = $1`, [K.id]);
check("el abono crea su ingreso en movimientos", ing.rows.length === 1 && Number(ing.rows[0].monto) === 40000 && ing.rows[0].categoria === "Cobros");
await falla("no se puede pagar más de lo que falta", `select negocio.registrar_pago('${K.id}', 70000)`);
await falla("un pago de cero no sirve", `select negocio.registrar_pago('${K.id}', 0)`);
await db.query(`select negocio.registrar_pago($1, 60000)`, [K.id]);
check("completar el saldo deja el cobro «pagado»", (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado === "pagado");
await db.query(`select negocio.deshacer_pago($1)`, [p1]);
const tras = (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado;
check("deshacer un pago vuelve a «abonado» y borra su ingreso", tras === "abonado" && (await n(`select count(*)::int n from negocio.movimientos_negocio where cobro_id = '${K.id}'`)) === 1);
await db.query(`update negocio.cobros set estado = 'anulado' where id = $1`, [K.id]);
check("anular un cobro sí se respeta", (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado === "anulado");
await falla("no se registran pagos en un cobro anulado", `select negocio.registrar_pago('${K.id}', 1000)`);
await db.query(`update negocio.cobros set estado = 'pendiente' where id = $1`, [K.id]);
check("al quitar la anulación, el estado vuelve a salir de los pagos", (await db.query(`select estado from negocio.cobros where id = $1`, [K.id])).rows[0].estado === "abonado");
await db.query(`insert into storage.objects (bucket_id, name) values ('negocio', $1)`, [`${N}/qr.png`]);
check("la dueña sube el QR a la carpeta de su negocio", true);
await como("authenticated", U.admin, "leo@estudio.co");
await db.query(`select negocio.registrar_pago($1, 10000)`, [K.id]);
check("el admin registra pagos", true);
await como("authenticated", U.miembro, "sofi@estudio.co");
await falla("el miembro no registra pagos", `select negocio.registrar_pago('${K.id}', 1000)`);
check("el miembro no ve el QR de cobro", (await n(`select count(*)::int n from storage.objects`)) === 0);
await falla("el miembro no sube archivos al negocio", `insert into storage.objects (bucket_id, name) values ('negocio', '${N}/x.png')`);
await como("authenticated", U.intruso, "x@otro.co");
check("otro negocio no ve el QR", (await n(`select count(*)::int n from storage.objects`)) === 0);
await falla("otro negocio no sube a esta carpeta", `insert into storage.objects (bucket_id, name) values ('negocio', '${N}/intruso.png')`);

// ── N3: caja y bolsillo de impuestos ──
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`insert into negocio.caja (negocio_id, saldo_base, fecha_base) values ($1, 500000000, current_date)`, [N]);
check("la dueña guarda el saldo de caja", (await n(`select count(*)::int n from negocio.caja`)) === 1);
await db.query(`update negocio.config_impuestos set porcentaje_apartar = 20 where negocio_id = $1`, [N]);
const M1 = (await db.query(`insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ($1, 'ingreso', 'Proyectos', 100000000) returning id`, [N])).rows[0].id;
const b1 = await db.query(`select monto_apartado, porcentaje from negocio.bolsillo_impuestos where movimiento_id = $1`, [M1]);
check("cada ingreso aparta el 20 % al bolsillo de impuestos", b1.rows.length === 1 && Number(b1.rows[0].monto_apartado) === 20000000);
await db.query(`insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto) values ($1, 'gasto', 'Arriendo', 100000000)`, [N]);
check("un gasto no aparta nada", (await n(`select count(*)::int n from negocio.bolsillo_impuestos where negocio_id = '${N}'`)) >= 1 && (await n(`select count(*)::int n from negocio.bolsillo_impuestos b join negocio.movimientos_negocio m on m.id = b.movimiento_id where m.tipo = 'gasto'`)) === 0);
await db.query(`insert into negocio.movimientos_negocio (negocio_id, tipo, categoria, monto, es_fijo, recurrencia) values ($1, 'ingreso', 'Retainer', 50000000, true, 'mensual')`, [N]);
check("un ingreso fijo (plantilla) no aparta todavía", (await n(`select count(*)::int n from negocio.bolsillo_impuestos b join negocio.movimientos_negocio m on m.id = b.movimiento_id where m.es_fijo`)) === 0);
await db.query(`update negocio.movimientos_negocio set monto = 200000000 where id = $1`, [M1]);
check("al editar el ingreso, el apartado se recalcula", Number((await db.query(`select monto_apartado from negocio.bolsillo_impuestos where movimiento_id = $1`, [M1])).rows[0].monto_apartado) === 40000000);
await db.query(`delete from negocio.movimientos_negocio where id = $1`, [M1]);
check("al borrar el ingreso, su apartado se va con él", (await n(`select count(*)::int n from negocio.bolsillo_impuestos where movimiento_id = '${M1}'`)) === 0);
await como("authenticated", U.admin, "leo@estudio.co");
check("el admin ve la caja", (await n(`select count(*)::int n from negocio.caja`)) === 1);
await como("authenticated", U.miembro, "sofi@estudio.co");
check("el miembro no ve la caja", (await n(`select count(*)::int n from negocio.caja`)) === 0);
await falla("el miembro no cambia el saldo", `insert into negocio.caja (negocio_id, saldo_base) values ('${N}', 1)`);
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.config_impuestos set porcentaje_apartar = 0 where negocio_id = $1`, [N]);

// ── C1: tipo de negocio, módulos y «Puede registrar ventas» ──
await como("authenticated", U.duena, "ana@estudio.co");
const negC1 = (await db.query(`select tipo_venta, modulos_activos from negocio.negocios where id = $1`, [N])).rows[0];
check("sin decir qué vende, el negocio queda como servicios", negC1.tipo_venta === "servicios");
check("servicios: módulo de servicios encendido, caja del día e inventario apagados", negC1.modulos_activos.servicios === true && negC1.modulos_activos.caja_dia === false && negC1.modulos_activos.inventario === false && negC1.modulos_activos.herramientas === true);
const misC1 = (await db.query(`select * from negocio.mis_negocios()`)).rows[0];
check("mis_negocios trae el tipo y los módulos", misC1.tipo_venta === "servicios" && misC1.modulos_activos.fiado === true);
await falla("no se acepta un módulo desconocido", `update negocio.negocios set modulos_activos = modulos_activos || '{"nomina": true}' where id = '${N}'`);
await falla("un módulo solo puede estar encendido o apagado", `update negocio.negocios set modulos_activos = modulos_activos || '{"fiado": "si"}' where id = '${N}'`);
await falla("no se acepta un tipo de venta inventado", `update negocio.negocios set tipo_venta = 'todo' where id = '${N}'`);
await como("authenticated", U.admin, "leo@estudio.co");
const adminMod = await db.query(`update negocio.negocios set tipo_venta = 'ambos', modulos_activos = negocio.modulos_por_tipo('ambos') where id = $1`, [N]);
check("el admin cambia «¿Qué vendes?» y los módulos", adminMod.affectedRows === 1);
const sofi = mid("miembro");
await db.query(`update negocio.miembros set puede_vender = true where id = $1`, [sofi]);
check("el admin activa «Puede registrar ventas» a la miembro", (await db.query(`select puede_vender from negocio.miembros where id = $1`, [sofi])).rows[0].puede_vender === true);
await como("authenticated", U.miembro, "sofi@estudio.co");
const miembroMod = await db.query(`update negocio.negocios set tipo_venta = 'productos' where id = $1`, [N]);
check("la miembro no cambia el tipo de negocio", miembroMod.affectedRows === 0);
check("con el permiso, la miembro puede registrar ventas", (await db.query(`select negocio.puede_vender($1) as p`, [N])).rows[0].p === true);
await falla("la miembro no se quita ni se pone el permiso sola", `update negocio.miembros set puede_vender = false where id = '${sofi}'`);
await como("authenticated", U.admin, "leo@estudio.co");
await db.query(`update negocio.miembros set puede_vender = false where id = $1`, [sofi]);
await como("authenticated", U.miembro, "sofi@estudio.co");
check("sin el permiso, la miembro no puede registrar ventas", (await db.query(`select negocio.puede_vender($1) as p`, [N])).rows[0].p === false);
await como("authenticated", U.contador, "conta@firma.co");
check("el contador no registra ventas", (await db.query(`select negocio.puede_vender($1) as p`, [N])).rows[0].p === false);
await como("authenticated", U.admin, "leo@estudio.co");
check("el admin siempre puede registrar ventas", (await db.query(`select negocio.puede_vender($1) as p`, [N])).rows[0].p === true);
check("negocio.hoy() da la fecha de Colombia", !!(await db.query(`select negocio.hoy() as h`)).rows[0].h);
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.negocios set tipo_venta = 'servicios', modulos_activos = negocio.modulos_por_tipo('servicios') where id = $1`, [N]);

// ── C1: parámetros legales (esquema referencia) ──
const PARAM = `insert into referencia.parametros_legales (clave, vigente_desde, vigente_hasta, valor, unidad, descripcion, fuente_nombre)`;
await como("anon", null);
check("sin sesión se pueden leer los parámetros legales", Array.isArray((await db.query(`select * from referencia.parametros_legales`)).rows));
await falla("sin sesión no se escriben parámetros", `${PARAM} values ('smlmv', '2030-01-01', null, 1, 'cop', 'x', 'x')`);
await como("authenticated", U.duena, "ana@estudio.co");
await falla("una dueña cualquiera no escribe parámetros legales", `${PARAM} values ('smlmv', '2030-01-01', null, 1, 'cop', 'x', 'x')`);
check("una dueña cualquiera no es admin de plataforma", (await db.query(`select referencia.es_admin_plataforma() as a`)).rows[0].a === false);
await db.exec(`reset role; insert into referencia.admins_plataforma (user_id) values ('${U.otra}') on conflict do nothing;`);
await como("authenticated", U.otra, "otra@x.co");
check("el admin de plataforma se reconoce", (await db.query(`select referencia.es_admin_plataforma() as a`)).rows[0].a === true);
await db.query(`${PARAM} values ('prueba_valor', '2030-01-01', '2030-06-30', 100, 'pct', 'Prueba', 'Fuente de prueba')`);
await db.query(`${PARAM} values ('prueba_valor', '2030-07-01', null, 200, 'pct', 'Prueba', 'Fuente de prueba')`);
check("el admin de plataforma carga valores con vigencia", (await n(`select count(*)::int n from referencia.parametros_legales where clave = 'prueba_valor'`)) === 2);
await falla("dos vigencias de la misma clave no se cruzan", `${PARAM} values ('prueba_valor', '2030-05-01', '2030-08-01', 150, 'pct', 'Prueba', 'Fuente')`);
await falla("la fuente es obligatoria", `${PARAM} values ('prueba_otro', '2030-01-01', null, 1, 'pct', 'Prueba', '')`);
await como("anon", null);
check("el valor vigente sale por fecha (antes del cambio)", Number((await db.query(`select referencia.parametro('prueba_valor', '2030-06-30') as v`)).rows[0].v) === 100);
check("el valor vigente sale por fecha (después del cambio)", Number((await db.query(`select referencia.parametro('prueba_valor', '2030-07-01') as v`)).rows[0].v) === 200);
await falla("si falta el valor vigente, el cálculo no sigue", `select referencia.parametro('prueba_valor', '2029-12-31')`);
await falla("sin sesión no se ve quién es admin de plataforma", `select * from referencia.admins_plataforma`);
await db.exec(`reset role; delete from referencia.parametros_legales where clave = 'prueba_valor';`);
await como("anon", null);
check("el SMLMV vigente hoy viene de la tabla", Number((await db.query(`select referencia.parametro('smlmv', '2026-11-28') as v`)).rows[0].v) === 1750905);
check("recargo dominical: 80 % el 30 jun 2026 y 90 % el 1 jul 2026", Number((await db.query(`select referencia.parametro('recargo_dominical_pct', '2026-06-30') as v`)).rows[0].v) === 80 && Number((await db.query(`select referencia.parametro('recargo_dominical_pct', '2026-07-01') as v`)).rows[0].v) === 90);
check("jornada: 42 h desde el 15 jul 2026", Number((await db.query(`select referencia.parametro('jornada_max_semanal', '2026-07-15') as v`)).rows[0].v) === 42);
check("hay temporadas de plantilla", (await n(`select count(*)::int n from referencia.temporadas_plantilla`)) === 5);

// ── C2: caja de herramientas ──
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`insert into negocio.tarifas_medio_pago (negocio_id, clave, medio, nombre, pct, fijo, iva_sobre_comision) values ($1, 'datafono_bold', 'tarjeta', 'Datáfono', 2.5, 30000, true)`, [N]);
await db.query(`insert into negocio.calculos_guardados (negocio_id, calculadora, nombre, entradas, resultado) values ($1, 'precio', 'Almuerzo ejecutivo', '{"costo": 9000}', '{"precioConIva": 15000}')`, [N]);
check("la dueña guarda su tarifa y un cálculo", (await n(`select count(*)::int n from negocio.calculos_guardados`)) === 1);
await falla("no se repite la misma tarifa en el negocio", `insert into negocio.tarifas_medio_pago (negocio_id, clave, medio, nombre) values ('${N}', 'datafono_bold', 'tarjeta', 'Otra')`);
await falla("una calculadora inventada no se guarda", `insert into negocio.calculos_guardados (negocio_id, calculadora, nombre, entradas, resultado) values ('${N}', 'nomina', 'x', '{}', '{}')`);
await como("authenticated", U.admin, "leo@estudio.co");
check("el admin ve los cálculos guardados", (await n(`select count(*)::int n from negocio.calculos_guardados`)) === 1);
await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
await como("authenticated", U.contador, "conta@firma.co");
check("el contador ve las tarifas del negocio", (await n(`select count(*)::int n from negocio.tarifas_medio_pago`)) === 1);
check("el contador no ve los cálculos guardados (costos y márgenes)", (await n(`select count(*)::int n from negocio.calculos_guardados`)) === 0);
await falla("el contador no cambia tarifas", `insert into negocio.tarifas_medio_pago (negocio_id, clave, medio, nombre) values ('${N}', 'nequi', 'nequi', 'Nequi')`);
await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
await como("authenticated", U.miembro, "sofi@estudio.co");
check("la miembro no ve tarifas ni cálculos", (await n(`select count(*)::int n from negocio.tarifas_medio_pago`)) === 0 && (await n(`select count(*)::int n from negocio.calculos_guardados`)) === 0);
await falla("la miembro no guarda cálculos en el negocio", `insert into negocio.calculos_guardados (negocio_id, calculadora, nombre, entradas, resultado) values ('${N}', 'precio', 'x', '{}', '{}')`);
await como("anon", null);
check("sin sesión se leen las tarifas de referencia", (await n(`select count(*)::int n from referencia.tarifas_medio_pago_ref`)) >= 5);

// ── C3: fiado y ventas a cuotas (patrón G: mostrador) ──
const uno = async (sql, params) => (await db.query(sql, params)).rows[0];
await como("authenticated", U.duena, "ana@estudio.co");
await db.query(`update negocio.clientes set tope_fiado = 20000000 where id = $1`, [C]);
const sofiId = mid("miembro");
await como("authenticated", U.miembro, "sofi@estudio.co");
await falla("sin «Puede registrar ventas», la miembro no crea fiados", `insert into negocio.fiados (negocio_id, cliente_id, total, num_cuotas, frecuencia) values ('${N}', '${C}', 100, 2, 'semanal')`);
await falla("sin el permiso tampoco crea clientes rápidos", `select negocio.crear_cliente_rapido('${N}', 'Don Carlos')`);
check("sin el permiso no ve la lista de clientes del mostrador", (await n(`select count(*)::int n from negocio.clientes_para_venta('${N}')`)) === 0);
await como("authenticated", U.admin, "leo@estudio.co");
await db.query(`update negocio.miembros set puede_vender = true where id = $1`, [sofiId]);
const FA = (await uno(`insert into negocio.fiados (negocio_id, cliente_id, concepto, total, frecuencia) values ($1, $2, 'Mercado de Leo', 5000000, 'libre') returning id`, [N, C2])).id;

await como("authenticated", U.miembro, "sofi@estudio.co");
const lista = (await db.query(`select * from negocio.clientes_para_venta($1)`, [N])).rows;
check("con el permiso ve solo nombres de clientes (sin datos de contacto ni dinero)", lista.length >= 2 && Object.keys(lista[0]).sort().join() === "id,nombre");
const DC = (await uno(`select negocio.crear_cliente_rapido($1, 'Don Carlos', '+573011234567') as id`, [N])).id;
check("crea un cliente rápido en el mostrador", !!DC);
const F1 = (await uno(`insert into negocio.fiados (negocio_id, cliente_id, concepto, total, num_cuotas, frecuencia) values ($1, $2, 'Mercado del mes', 18000000, 4, 'semanal') returning id, estado, creado_por`, [N, DC]));
check("la miembro vendedora crea un fiado a su nombre", F1.estado === "abierto" && F1.creado_por === U.miembro);
await falla("no puede crear un fiado a nombre de otra persona", `insert into negocio.fiados (negocio_id, cliente_id, total, frecuencia, creado_por) values ('${N}', '${DC}', 100, 'libre', '${U.admin}')`);
await falla("un fiado en cuotas necesita el número de cuotas", `insert into negocio.fiados (negocio_id, cliente_id, total, frecuencia) values ('${N}', '${DC}', 100, 'semanal')`);
const paraAbono = (await db.query(`select * from negocio.fiados_para_abono($1)`, [N])).rows;
check("para abonar ve cliente y concepto, sin montos ni saldos", paraAbono.length >= 2 && !("total" in paraAbono[0]) && !("saldo" in paraAbono[0]));
await db.query(`insert into negocio.abonos_fiado (negocio_id, fiado_id, monto, medio_pago) values ($1, $2, 4500000, 'nequi')`, [N, F1.id]);
check("registra un abono", (await n(`select count(*)::int n from negocio.abonos_fiado where fiado_id = '${F1.id}'`)) === 1);
await falla("un abono no puede pasar lo que falta", `insert into negocio.abonos_fiado (negocio_id, fiado_id, monto) values ('${N}', '${F1.id}', 13500001)`);
check("ve sus fiados de hoy", (await n(`select count(*)::int n from negocio.fiados`)) === 1);
check("no ve el fiado que registró otra persona", (await n(`select count(*)::int n from negocio.fiados where id = '${FA}'`)) === 0);
check("no ve movimientos, caja ni cartera", (await n(`select count(*)::int n from negocio.movimientos_negocio`)) === 0 && (await n(`select count(*)::int n from negocio.cobros`)) === 0 && (await n(`select count(*)::int n from negocio.caja`)) === 0);
check("no ve los clientes completos (ni el tope)", (await n(`select count(*)::int n from negocio.clientes where tope_fiado is not null`)) === 0);
await falla("no puede editar su propio fiado", `update negocio.fiados set total = 1 where id = '${F1.id}'`);
await falla("no puede borrar su propio abono", `delete from negocio.abonos_fiado where fiado_id = '${F1.id}'`);
await falla("no puede anular", `select negocio.anular_fiado('${F1.id}', 'error')`);
await db.query(`insert into negocio.fiados (negocio_id, cliente_id, total, frecuencia) values ($1, $2, 15000000, 'libre')`, [N, C]);
const tope = await db.query(`insert into negocio.fiados (negocio_id, cliente_id, total, frecuencia) values ($1, $2, 6000000, 'libre')`, [N, C]).then(() => "", (e) => e.message);
check("un fiado que pasa el tope del cliente se rechaza, sin mostrar cifras", /pasa el tope/.test(tope) && !/\d/.test(tope));

// Zona horaria y días: lo de ayer no se ve; lo de las 11:30 p. m. de hoy (Colombia) sí
await db.exec(`reset role;
  insert into negocio.fiados (negocio_id, cliente_id, concepto, total, frecuencia, creado_por, created_at)
  values ('${N}', '${DC}', 'De ayer', 1000, 'libre', '${U.miembro}', (negocio.hoy() - 1 + time '12:00') at time zone 'America/Bogota'),
         ('${N}', '${DC}', 'Tarde', 1000, 'libre', '${U.miembro}', (negocio.hoy() + time '23:30') at time zone 'America/Bogota');`);
await como("authenticated", U.miembro, "sofi@estudio.co");
const conceptos = (await db.query(`select concepto from negocio.fiados order by concepto`)).rows.map((r) => r.concepto);
check("no ve lo que registró ayer", !conceptos.includes("De ayer"));
check("lo de las 11:30 p. m. hora de Colombia cuenta como hoy", conceptos.includes("Tarde"));

await como("authenticated", U.duena, "ana@estudio.co");
const mov = await uno(`select m.categoria, m.monto from negocio.abonos_fiado a join negocio.movimientos_negocio m on m.id = a.movimiento_id where a.fiado_id = $1`, [F1.id]);
check("el abono creó su ingreso «Abonos de fiado»", mov?.categoria === "Abonos de fiado" && Number(mov.monto) === 4500000);
check("la dueña ve todos los fiados", (await n(`select count(*)::int n from negocio.fiados`)) >= 5);
check("el saldo sale de los abonos", Number((await uno(`select negocio.saldo_fiado($1) as s`, [F1.id])).s) === 13500000);
await falla("anular exige un motivo", `select negocio.anular_abono((select id from negocio.abonos_fiado where fiado_id = '${F1.id}'), '')`);
await falla("no se anula un fiado con abonos vigentes", `select negocio.anular_fiado('${F1.id}', 'error')`);
await como("authenticated", U.admin, "leo@estudio.co");
const AB = (await uno(`select id from negocio.abonos_fiado where fiado_id = $1`, [F1.id])).id;
await db.query(`select negocio.anular_abono($1, 'Se registró dos veces')`, [AB]);
const an = await uno(`select anulado_en, anulado_por, motivo_anulacion, movimiento_id from negocio.abonos_fiado where id = $1`, [AB]);
check("el admin anula un abono y queda quién y por qué", !!an.anulado_en && an.anulado_por === U.admin && an.motivo_anulacion === "Se registró dos veces");
check("al anular el abono se va su ingreso", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Abonos de fiado'`)) === 0);
check("el abono anulado no cuenta en el saldo", Number((await uno(`select negocio.saldo_fiado($1) as s`, [F1.id])).s) === 18000000);
await db.query(`insert into negocio.abonos_fiado (negocio_id, fiado_id, monto) values ($1, $2, 18000000)`, [N, F1.id]);
check("pagado completo, el fiado queda «pagado»", (await uno(`select estado from negocio.fiados where id = $1`, [F1.id])).estado === "pagado");
await falla("a un fiado pagado no se le abona", `insert into negocio.abonos_fiado (negocio_id, fiado_id, monto) values ('${N}', '${F1.id}', 1)`);
await db.query(`select negocio.anular_fiado($1, 'Fue un error')`, [FA]);
check("el admin anula un fiado sin abonos", (await uno(`select estado, anulado_por from negocio.fiados where id = $1`, [FA])).anulado_por === U.admin);
await falla("ni el admin edita un fiado directamente", `update negocio.fiados set total = 1 where id = '${FA}'`);
await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
await como("authenticated", U.contador, "conta@firma.co");
check("el contador ve los fiados", (await n(`select count(*)::int n from negocio.fiados`)) >= 5);
await falla("el contador no crea fiados", `insert into negocio.fiados (negocio_id, cliente_id, total, frecuencia) values ('${N}', '${DC}', 100, 'libre')`);
await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
await como("authenticated", U.intruso, "x@otro.co");
check("otro negocio no ve los fiados", (await n(`select count(*)::int n from negocio.fiados`)) === 0);
await falla("otro negocio no abona a un fiado ajeno (ni en su negocio ni en el ajeno)", `insert into negocio.abonos_fiado (negocio_id, fiado_id, monto) values ('${N}', (select id from negocio.fiados where concepto = 'Tarde' limit 1), 1)`);

// ── D1: ventas, locales y cajas ──
{
  const uno1 = async (sql, params) => (await db.query(sql, params)).rows[0];
  await como("authenticated", U.duena, "ana@estudio.co");
  check("el negocio arranca con «Local principal» y «Caja 1»", (await n(`select count(*)::int n from negocio.locales where negocio_id = '${N}'`)) === 1 && (await uno1(`select nombre from negocio.cajas where negocio_id = $1`, [N])).nombre === "Caja 1");
  const CAJA = (await uno1(`select id from negocio.cajas where negocio_id = $1`, [N])).id;

  await como("authenticated", U.miembro, "sofi@estudio.co");
  const cajasSofi = (await db.query(`select * from negocio.cajas_para_vender($1)`, [N])).rows;
  check("la vendedora ve su caja, cerrada", cajasSofi.length === 1 && cajasSofi[0].turno_id === null && !("esperado_efectivo" in cajasSofi[0]));
  await falla("no se vende con la caja cerrada", `insert into negocio.ventas (negocio_id, caja_id, monto) values ('${N}', '${CAJA}', 100)`);
  const TURNO = (await uno1(`select negocio.abrir_caja($1, 5000000) as id`, [CAJA])).id;
  check("la vendedora abre la caja con base", !!TURNO);
  await falla("una caja no se abre dos veces", `select negocio.abrir_caja('${CAJA}', 0)`);
  const V1 = await uno1(`insert into negocio.ventas (negocio_id, caja_id, monto) values ($1, $2, 2000000) returning id, turno_id, neto, comision, creado_por`, [N, CAJA]);
  check("vende en efectivo, en el turno abierto, a su nombre", V1.turno_id === TURNO && Number(V1.neto) === 2000000 && Number(V1.comision) === 0 && V1.creado_por === U.miembro);
  const V2 = await uno1(`insert into negocio.ventas (negocio_id, caja_id, monto, medio_pago, tarifa_clave) values ($1, $2, 10000000, 'tarjeta', 'datafono_bold') returning id, comision, neto`, [N, CAJA]);
  // Usa la tarifa que el negocio corrigió (C2): 2,5 % + $300 = $2.800 e IVA de la comisión $532 → $3.332
  check("con datáfono descuenta la comisión de la tarifa del negocio y su IVA", Number(V2.comision) === 333200 && Number(V2.neto) === 9666800, `comision ${V2.comision} neto ${V2.neto}`);
  await falla("no vende a nombre de otra persona", `insert into negocio.ventas (negocio_id, caja_id, monto, creado_por) values ('${N}', '${CAJA}', 100, '${U.duena}')`);
  check("ve sus ventas de hoy", (await n(`select count(*)::int n from negocio.ventas`)) === 2);
  check("no ve los turnos (ni el esperado)", (await n(`select count(*)::int n from negocio.turnos_caja`)) === 0);
  await falla("no edita una venta", `update negocio.ventas set monto = 1 where id = '${V1.id}'`);
  await falla("no anula una venta", `select negocio.anular_venta('${V1.id}', 'error')`);
  await falla("no crea locales", `insert into negocio.locales (negocio_id, nombre) values ('${N}', 'Otro')`);
  const FT = (await uno1(`select id from negocio.fiados_para_abono($1) limit 1`, [N])).id;
  await db.query(`insert into negocio.abonos_fiado (negocio_id, fiado_id, monto, turno_id) values ($1, $2, 1000, $3)`, [N, FT, TURNO]);
  const dif = (await uno1(`select negocio.cerrar_caja($1, 7001000, 'Todo bien') as d`, [TURNO])).d;
  check("al cerrar, la vendedora no recibe la diferencia", dif === null);
  await falla("con la caja cerrada ya no se vende", `insert into negocio.ventas (negocio_id, caja_id, monto) values ('${N}', '${CAJA}', 100)`);

  await como("authenticated", U.duena, "ana@estudio.co");
  const T = await uno1(`select esperado_efectivo, contado_efectivo, diferencia, cerrado_por from negocio.turnos_caja where id = $1`, [TURNO]);
  check("el esperado = base + ventas en efectivo + abonos en efectivo del turno", Number(T.esperado_efectivo) === 7001000 && Number(T.diferencia) === 0 && T.cerrado_por === U.miembro);
  check("cada venta crea su ingreso «Ventas» por el neto", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Ventas'`)) === 2 && Number((await uno1(`select m.monto from negocio.movimientos_negocio m join negocio.ventas v on v.movimiento_id = m.id where v.id = $1`, [V2.id])).monto) === 9666800);
  const T2 = (await uno1(`select negocio.abrir_caja($1, 0) as id`, [CAJA])).id;
  await db.query(`insert into negocio.ventas (negocio_id, caja_id, monto) values ($1, $2, 300000)`, [N, CAJA]);
  check("si falta plata, la dueña ve la diferencia al cerrar", Number((await uno1(`select negocio.cerrar_caja($1, 250000) as d`, [T2])).d) === -50000);
  await falla("un turno no se edita directo", `update negocio.turnos_caja set contado_efectivo = 0 where id = '${TURNO}'`);

  await como("authenticated", U.admin, "leo@estudio.co");
  await falla("anular exige motivo", `select negocio.anular_venta('${V2.id}', '')`);
  await db.query(`select negocio.anular_venta($1, 'El cliente devolvió el producto')`, [V2.id]);
  const an = await uno1(`select anulada_por, motivo_anulacion, movimiento_id from negocio.ventas where id = $1`, [V2.id]);
  check("el admin anula la venta, queda quién y por qué, y se va su ingreso", an.anulada_por === U.admin && an.movimiento_id === null && (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Ventas'`)) === 2);
  const L2 = (await uno1(`insert into negocio.locales (negocio_id, nombre) values ($1, 'Puesto del Carnaval') returning id`, [N])).id;
  await db.query(`insert into negocio.cajas (negocio_id, local_id, nombre) values ($1, $2, 'Caja del puesto')`, [N, L2]);
  check("el admin crea otro local con su caja", (await n(`select count(*)::int n from negocio.cajas where negocio_id = '${N}'`)) === 2);

  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador ve ventas y cierres", (await n(`select count(*)::int n from negocio.ventas`)) === 3 && (await n(`select count(*)::int n from negocio.turnos_caja`)) === 2);
  await falla("el contador no abre cajas", `select negocio.abrir_caja('${CAJA}', 0)`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve ventas ni cajas", (await n(`select count(*)::int n from negocio.ventas`)) === 0 && (await n(`select count(*)::int n from negocio.cajas where negocio_id = '${N}'`)) === 0);
  await falla("otro negocio no vende en una caja ajena", `insert into negocio.ventas (negocio_id, caja_id, monto) values ('${N}', '${CAJA}', 100)`);
}

// ── D2: cómo te pagan y cobrar por link ──
{
  const uno2 = async (sql, params) => (await db.query(sql, params)).rows[0];
  await como("authenticated", U.duena, "ana@estudio.co");
  await db.query(`update negocio.negocios set llave_breb = '@estudioejemplo' where id = $1`, [N]);
  await db.query(`insert into negocio.medios_cobro (negocio_id, tipo, valor, etiqueta, orden) values ($1, 'nequi', '3001234567', 'Nequi de Ana', 1), ($1, 'mercadopago', 'https://mpago.la/abc123', 'Tarjeta o PSE', 2)`, [N]);
  await db.query(`insert into negocio.medios_cobro (negocio_id, tipo, valor, activo) values ($1, 'bold', 'https://checkout.bold.co/xyz', false)`, [N]);
  await falla("el link de una pasarela debe ser https", `insert into negocio.medios_cobro (negocio_id, tipo, valor) values ('${N}', 'wompi', 'javascript:alert(1)')`);
  const TOK = (await uno2(`select negocio.crear_link_cobro($1, 'Logo para Café La Loma', 45000000, $2, negocio.hoy() + 10) as t`, [N, C])).t;
  check("la dueña crea un link y puede volver a copiarlo", TOK.length === 64 && (await n(`select count(*)::int n from negocio.links_cobro where token = '${TOK}'`)) === 1);
  await falla("un link de $0 no se crea", `select negocio.crear_link_cobro('${N}', 'x', 0)`);
  await falla("un link no vence en el pasado", `select negocio.crear_link_cobro('${N}', 'x', 100, null, negocio.hoy() - 1)`);
  const LINK = (await uno2(`select id from negocio.links_cobro where concepto = 'Logo para Café La Loma'`)).id;
  await falla("un link no se edita directo", `update negocio.links_cobro set monto = 1 where id = '${LINK}'`);

  await como("anon", null);
  const pub = await uno2(`select * from referencia.ver_link_cobro($1)`, [TOK]);
  check("sin sesión, el link muestra negocio, concepto, monto y estado", pub.negocio_nombre === "Estudio Ejemplo" && pub.concepto === "Logo para Café La Loma" && Number(pub.monto) === 45000000 && pub.estado === "activo");
  check("la página pública no entrega nada más", Object.keys(pub).sort().join() === "concepto,estado,medios,monto,negocio_nombre,vence_en");
  check("muestra la llave Bre-B y los medios activos, en orden (no el desactivado)", JSON.stringify(pub.medios.map((m) => m.tipo)) === JSON.stringify(["breb", "nequi", "mercadopago"]));
  check("un token inventado no muestra nada", (await n(`select count(*)::int n from referencia.ver_link_cobro('inventado')`)) === 0);
  await falla("sin sesión no se leen las tablas de links", `select * from negocio.links_cobro`);
  await falla("sin sesión no se crean links", `select negocio.crear_link_cobro('${N}', 'x', 100)`);

  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la miembro no ve links ni medios de cobro", (await n(`select count(*)::int n from negocio.links_cobro`)) === 0 && (await n(`select count(*)::int n from negocio.medios_cobro`)) === 0);
  await falla("la miembro no crea links (aunque registre ventas)", `select negocio.crear_link_cobro('${N}', 'x', 100)`);

  await como("authenticated", U.admin, "leo@estudio.co");
  await db.query(`select negocio.marcar_link_pagado($1, 'nequi')`, [LINK]);
  const pag = await uno2(`select l.estado, l.medio_pago, m.categoria, m.monto from negocio.links_cobro l join negocio.movimientos_negocio m on m.id = l.movimiento_id where l.id = $1`, [LINK]);
  check("al marcarlo pagado se crea el ingreso «Cobros por link»", pag.estado === "pagado" && pag.medio_pago === "nequi" && pag.categoria === "Cobros por link" && Number(pag.monto) === 45000000);
  await falla("un link pagado no se paga dos veces", `select negocio.marcar_link_pagado('${LINK}')`);
  const TOK2 = (await uno2(`select negocio.crear_link_cobro($1, 'Anticipo', 1000000) as t`, [N])).t;
  const L2 = (await uno2(`select id from negocio.links_cobro where concepto = 'Anticipo'`)).id;
  await db.query(`select negocio.anular_link_cobro($1)`, [L2]);
  const TOK3 = (await uno2(`select negocio.crear_link_cobro($1, 'Viejo', 1000000, null, negocio.hoy()) as t`, [N])).t;
  await db.exec(`reset role; select set_config('negocio.servidor', 'si', false); update negocio.links_cobro set vence_en = negocio.hoy() - 1 where concepto = 'Viejo'; select set_config('negocio.servidor', '', false);`);
  await como("anon", null);
  const pagado = await uno2(`select estado, medios from referencia.ver_link_cobro($1)`, [TOK]);
  check("ya pagado: lo dice y no muestra medios de pago", pagado.estado === "pagado" && pagado.medios.length === 0);
  check("anulado y vencido se ven como tales", (await uno2(`select estado from referencia.ver_link_cobro($1)`, [TOK2])).estado === "anulado" && (await uno2(`select estado from referencia.ver_link_cobro($1)`, [TOK3])).estado === "vencido");

  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador ve los links y los medios", (await n(`select count(*)::int n from negocio.links_cobro`)) === 3 && (await n(`select count(*)::int n from negocio.medios_cobro`)) === 3);
  await falla("el contador no marca links pagados", `select negocio.anular_link_cobro('${LINK}')`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve los links", (await n(`select count(*)::int n from negocio.links_cobro`)) === 0);
  await falla("otro negocio no crea links en el ajeno", `select negocio.crear_link_cobro('${N}', 'x', 100)`);
}

// ── Perfil del equipo: foto, cargo, ingreso y edad ──
{
  const SOFI = mid("miembro");
  const LEO = mid("admin");
  const ANA = mid("dueno");
  await como("authenticated", U.admin, "leo@estudio.co");
  await db.query(`update negocio.miembros set cargo = 'Diseñadora junior', fecha_ingreso = '2025-03-10' where id = $1`, [SOFI]);
  check("el admin pone cargo y fecha de ingreso", (await db.query(`select cargo from negocio.miembros where id = $1`, [SOFI])).rows[0].cargo === "Diseñadora junior");
  await falla("el admin no toca el perfil del dueño", `update negocio.miembros set cargo = 'Otro' where id = '${ANA}'`);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  await falla("la miembro no se cambia el cargo sola", `update negocio.miembros set cargo = 'Directora' where id = '${SOFI}'`);
  await db.query(`update negocio.miembros set foto_path = $1 where id = $2`, [`${N}/equipo/${SOFI}.jpg`, SOFI]);
  check("la miembro pone su propia foto", (await db.query(`select foto_path from negocio.miembros where id = $1`, [SOFI])).rows[0].foto_path.endsWith(`${SOFI}.jpg`));
  await db.query(`insert into negocio.perfiles_miembro (miembro_id, negocio_id, fecha_nacimiento) values ($1, $2, '1999-06-15')`, [SOFI, N]);
  check("la miembro guarda su fecha de nacimiento y la ve", (await n(`select count(*)::int n from negocio.perfiles_miembro`)) === 1);
  await falla("la miembro no pone la fecha de nacimiento de otro", `insert into negocio.perfiles_miembro (miembro_id, negocio_id, fecha_nacimiento) values ('${LEO}', '${N}', '1990-01-01')`);
  await falla("no se acepta una fecha de nacimiento futura", `update negocio.perfiles_miembro set fecha_nacimiento = current_date + 1 where miembro_id = '${SOFI}'`);
  await db.query(`insert into storage.objects (bucket_id, name) values ('negocio', $1)`, [`${N}/equipo/${SOFI}.jpg`]);
  check("la miembro sube su foto", (await n(`select count(*)::int n from storage.objects where name like '%/equipo/%'`)) === 1);
  await falla("la miembro no sube la foto de otro", `insert into storage.objects (bucket_id, name) values ('negocio', '${N}/equipo/${LEO}.jpg')`);
  await falla("la miembro no sube archivos fuera de «equipo»", `insert into storage.objects (bucket_id, name) values ('negocio', '${N}/otra/${SOFI}.jpg')`);
  await como("authenticated", U.admin, "leo@estudio.co");
  await db.query(`insert into negocio.perfiles_miembro (miembro_id, negocio_id, fecha_nacimiento) values ($1, $2, '1990-01-01')`, [LEO, N]);
  check("el admin ve las edades del equipo", (await n(`select count(*)::int n from negocio.perfiles_miembro`)) === 2);
  await db.query(`insert into storage.objects (bucket_id, name) values ('negocio', $1)`, [`${N}/equipo/${LEO}.jpg`]);
  check("todo el equipo ve las fotos", (await n(`select count(*)::int n from storage.objects where name like '%/equipo/%'`)) === 2);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la miembro ve las fotos del equipo pero solo su propia edad", (await n(`select count(*)::int n from storage.objects where name like '%/equipo/%'`)) === 2 && (await n(`select count(*)::int n from negocio.perfiles_miembro`)) === 1);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador no ve edades ni fotos del equipo", (await n(`select count(*)::int n from negocio.perfiles_miembro`)) === 0 && (await n(`select count(*)::int n from storage.objects where name like '%/equipo/%'`)) === 0);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve nada del perfil", (await n(`select count(*)::int n from negocio.perfiles_miembro`)) === 0 && (await n(`select count(*)::int n from storage.objects where name like '%/equipo/%'`)) === 0);
  await falla("otro negocio no sube fotos al equipo ajeno", `insert into storage.objects (bucket_id, name) values ('negocio', '${N}/equipo/${SOFI}.jpg')`);
}

// ── D5: colaboradores por local ──
{
  const uno5 = async (sql, params) => (await db.query(sql, params)).rows[0];
  const SOFI = mid("miembro");
  await como("authenticated", U.duena, "ana@estudio.co");
  await db.query(`update negocio.miembros set puede_vender = true where id = $1`, [SOFI]);
  const PRINCIPAL = (await uno5(`select c.id, c.local_id from negocio.cajas c join negocio.locales l on l.id = c.local_id where c.negocio_id = $1 and l.nombre = 'Local principal'`, [N]));
  const PUESTO = (await uno5(`select id, local_id from negocio.cajas where negocio_id = $1 and nombre = 'Caja del puesto'`, [N]));
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("sin asignaciones, la vendedora ve todas las cajas", (await db.query(`select * from negocio.cajas_para_vender($1)`, [N])).rows.length === 2);
  await falla("la vendedora no se asigna sola", `insert into negocio.asignaciones (negocio_id, miembro_id, local_id) values ('${N}', '${SOFI}', '${PRINCIPAL.local_id}')`);
  await como("authenticated", U.duena, "ana@estudio.co");
  await db.query(`insert into negocio.asignaciones (negocio_id, miembro_id, local_id) values ($1, $2, $3)`, [N, SOFI, PUESTO.local_id]);
  await falla("la caja asignada debe ser de ese local", `insert into negocio.asignaciones (negocio_id, miembro_id, local_id, caja_id) values ('${N}', '${SOFI}', '${PUESTO.local_id}', '${PRINCIPAL.id}')`);
  await falla("no se repite la misma asignación", `insert into negocio.asignaciones (negocio_id, miembro_id, local_id) values ('${N}', '${SOFI}', '${PUESTO.local_id}')`);
  const TP = (await uno5(`select negocio.abrir_caja($1, 0) as id`, [PRINCIPAL.id])).id;
  check("la dueña abre cualquier caja", !!TP);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  const suyas = (await db.query(`select * from negocio.cajas_para_vender($1)`, [N])).rows;
  check("con asignación, la vendedora solo ve las cajas de su local", suyas.length === 1 && suyas[0].caja_id === PUESTO.id);
  check("la vendedora ve su propia asignación", (await n(`select count(*)::int n from negocio.asignaciones`)) === 1);
  await falla("no abre una caja que no le toca", `select negocio.abrir_caja('${PRINCIPAL.id}', 0)`);
  await falla("no vende en una caja abierta que no le toca", `insert into negocio.ventas (negocio_id, caja_id, monto) values ('${N}', '${PRINCIPAL.id}', 100)`);
  await falla("no cierra una caja que no le toca", `select negocio.cerrar_caja('${TP}', 0)`);
  const FT5 = (await uno5(`select id from negocio.fiados_para_abono($1) limit 1`, [N])).id;
  await falla("no recibe abonos en el turno de una caja que no le toca", `insert into negocio.abonos_fiado (negocio_id, fiado_id, monto, turno_id) values ('${N}', '${FT5}', 100, '${TP}')`);
  const TS = (await uno5(`select negocio.abrir_caja($1, 0) as id`, [PUESTO.id])).id;
  await db.query(`insert into negocio.ventas (negocio_id, caja_id, monto) values ($1, $2, 150000)`, [N, PUESTO.id]);
  check("abre, vende y cierra en la caja de su local", (await uno5(`select negocio.cerrar_caja($1, 150000) as d`, [TS])).d === null);
  await como("authenticated", U.admin, "leo@estudio.co");
  check("el admin ve las asignaciones del equipo", (await n(`select count(*)::int n from negocio.asignaciones`)) === 1);
  await db.query(`select negocio.cerrar_caja($1, 0)`, [TP]);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador ve las asignaciones", (await n(`select count(*)::int n from negocio.asignaciones`)) === 1);
  await falla("el contador no asigna", `insert into negocio.asignaciones (negocio_id, miembro_id, local_id) values ('${N}', '${SOFI}', '${PRINCIPAL.local_id}')`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve las asignaciones", (await n(`select count(*)::int n from negocio.asignaciones`)) === 0);
  await como("authenticated", U.duena, "ana@estudio.co");
  await db.query(`delete from negocio.asignaciones where miembro_id = $1`, [SOFI]);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("sin asignaciones de nuevo, vuelve a ver todas las cajas", (await db.query(`select * from negocio.cajas_para_vender($1)`, [N])).rows.length === 2);
}

// ── C5: inventario y proveedores ──
{
  const u = async (sql, params) => (await db.query(sql, params)).rows[0];
  const exist = async (id) => Number((await u(`select existencias from negocio.productos where id = $1`, [id])).existencias);
  const items = (id, cantidad) => JSON.stringify([{ producto_id: id, cantidad }]);
  await como("authenticated", U.duena, "ana@estudio.co");
  const ARROZ = await u(`insert into negocio.productos (negocio_id, nombre, precio, unidad, minimo, existencias) values ($1, 'Arroz', 300000, 'libra', 10, 99) returning id, existencias`, [N]);
  check("un producto nuevo arranca en 0 aunque se mande otra cosa", Number(ARROZ.existencias) === 0);
  await db.query(`insert into negocio.productos_costo (producto_id, negocio_id, costo) values ($1, $2, 220000)`, [ARROZ.id, N]);
  const PROV = (await u(`insert into negocio.proveedores (negocio_id, nombre, whatsapp) values ($1, 'Distribuidora El Prado', '+573001112233') returning id`, [N])).id;
  await db.query(`insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad, proveedor_id) values ($1, $2, 'entrada', 20, $3)`, [N, ARROZ.id, PROV]);
  check("una entrada suma a las existencias", (await exist(ARROZ.id)) === 20);
  await falla("las existencias no se cambian a mano", `update negocio.productos set existencias = 500 where id = '${ARROZ.id}'`);
  await falla("una venta no se registra a mano en el inventario", `insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad) values ('${N}', '${ARROZ.id}', 'venta', -1)`);
  await falla("una entrada no puede restar", `insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad) values ('${N}', '${ARROZ.id}', 'entrada', -5)`);
  const MI = (await u(`select id from negocio.movimientos_inventario where producto_id = $1 limit 1`, [ARROZ.id])).id;
  await falla("un movimiento de inventario no se edita", `update negocio.movimientos_inventario set cantidad = 1 where id = '${MI}'`);
  await falla("el WhatsApp del proveedor va con indicativo", `insert into negocio.proveedores (negocio_id, nombre, whatsapp) values ('${N}', 'X', '3001112233')`);

  const DEUDA = (await u(`insert into negocio.deudas_proveedor (negocio_id, proveedor_id, concepto, monto, vence_en) values ($1, $2, 'Pedido de arroz', 4400000, negocio.hoy() + 8) returning id`, [N, PROV])).id;
  await falla("una deuda no se marca pagada a mano", `update negocio.deudas_proveedor set pagado_en = negocio.hoy() where id = '${DEUDA}'`);
  await db.query(`select negocio.pagar_deuda_proveedor($1)`, [DEUDA]);
  const pagada = await u(`select d.pagado_en, m.categoria, m.monto from negocio.deudas_proveedor d join negocio.movimientos_negocio m on m.id = d.movimiento_id where d.id = $1`, [DEUDA]);
  check("al pagar la deuda se crea el gasto «Pago a proveedor»", !!pagada && pagada.categoria === "Pago a proveedor" && Number(pagada.monto) === 4400000);
  await falla("una deuda pagada no se edita", `update negocio.deudas_proveedor set monto = 1 where id = '${DEUDA}'`);
  await db.query(`select negocio.deshacer_pago_proveedor($1)`, [DEUDA]);
  check("deshacer el pago quita el gasto", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Pago a proveedor'`)) === 0);

  const CAJA5 = (await u(`select c.id from negocio.cajas c join negocio.locales l on l.id = c.local_id where c.negocio_id = $1 and l.nombre = 'Local principal'`, [N])).id;
  const T5 = (await u(`select negocio.abrir_caja($1, 0) as id`, [CAJA5])).id;
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la vendedora ve los productos pero no sus costos", (await n(`select count(*)::int n from negocio.productos`)) === 1 && (await n(`select count(*)::int n from negocio.productos_costo`)) === 0);
  check("la vendedora no ve proveedores ni movimientos de inventario", (await n(`select count(*)::int n from negocio.proveedores`)) === 0 && (await n(`select count(*)::int n from negocio.movimientos_inventario`)) === 0);
  const V5 = (await u(`select negocio.vender_con_productos($1, $2, $3::jsonb) as id`, [N, CAJA5, items(ARROZ.id, 3)])).id;
  check("vende 3 libras: el total sale del precio del producto", Number((await u(`select monto from negocio.ventas where id = $1`, [V5])).monto) === 900000);
  check("la venta descuenta las existencias", (await exist(ARROZ.id)) === 17);
  check("la vendedora ve los productos de su venta pero no el costo", (await n(`select count(*)::int n from negocio.venta_items where venta_id = '${V5}'`)) === 1 && (await n(`select count(*)::int n from negocio.venta_items_costo`)) === 0);
  await falla("no agrega productos a una venta a mano", `insert into negocio.venta_items (negocio_id, venta_id, producto_id, nombre, cantidad, precio_unitario) values ('${N}', '${V5}', '${ARROZ.id}', 'Arroz', 1, 1)`);
  await falla("no vende cantidades en cero", `select negocio.vender_con_productos('${N}', '${CAJA5}', '${items(ARROZ.id, 0)}'::jsonb)`);
  await falla("no hace entradas de inventario", `insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad) values ('${N}', '${ARROZ.id}', 'entrada', 5)`);

  await como("authenticated", U.duena, "ana@estudio.co");
  check("queda la foto del costo al vender", Number((await u(`select c.costo_unitario from negocio.venta_items_costo c join negocio.venta_items i on i.id = c.venta_item_id where i.venta_id = $1`, [V5])).costo_unitario) === 220000);
  await db.query(`select negocio.anular_venta($1, 'Se equivocó de producto')`, [V5]);
  check("anular la venta devuelve el inventario", (await exist(ARROZ.id)) === 20 && (await n(`select count(*)::int n from negocio.movimientos_inventario where tipo = 'anulacion'`)) === 1);
  await db.query(`insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad, nota) values ($1, $2, 'ajuste', -2, 'Conteo')`, [N, ARROZ.id]);
  check("un ajuste corrige las existencias", (await exist(ARROZ.id)) === 18);
  await db.query(`update negocio.productos set activo = false where id = $1`, [ARROZ.id]);
  await falla("un producto desactivado no se vende", `select negocio.vender_con_productos('${N}', '${CAJA5}', '${items(ARROZ.id, 1)}'::jsonb)`);
  await db.query(`update negocio.productos set activo = true where id = $1`, [ARROZ.id]);
  await db.query(`select negocio.cerrar_caja($1, 0)`, [T5]);
  await falla("con la caja cerrada no se vende con productos", `select negocio.vender_con_productos('${N}', '${CAJA5}', '${items(ARROZ.id, 1)}'::jsonb)`);

  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador ve productos, costos, proveedores y deudas", (await n(`select count(*)::int n from negocio.productos_costo`)) === 1 && (await n(`select count(*)::int n from negocio.proveedores`)) === 1 && (await n(`select count(*)::int n from negocio.deudas_proveedor`)) === 1);
  await falla("el contador no hace entradas", `insert into negocio.movimientos_inventario (negocio_id, producto_id, tipo, cantidad) values ('${N}', '${ARROZ.id}', 'entrada', 1)`);
  await falla("el contador no paga deudas", `select negocio.pagar_deuda_proveedor('${DEUDA}')`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve inventario ni proveedores", (await n(`select count(*)::int n from negocio.productos`)) === 0 && (await n(`select count(*)::int n from negocio.proveedores`)) === 0 && (await n(`select count(*)::int n from negocio.deudas_proveedor`)) === 0);
  await falla("otro negocio no vende productos ajenos", `select negocio.vender_con_productos('${N}', '${CAJA5}', '${items(ARROZ.id, 1)}'::jsonb)`);
}

// ── N4: de la cotización al cobro ──
{
  const u = async (sql, params) => (await db.query(sql, params)).rows[0];
  const SOFI = mid("miembro");
  await como("authenticated", U.duena, "ana@estudio.co");
  const K1 = await u(`insert into negocio.cotizaciones (negocio_id, cliente_id, numero, estado, total) values ($1, $2, 99, 'aprobada', 5) returning id, numero, estado, total`, [N, C]);
  check("la cotización arranca en borrador, con su número y sin totales inventados", K1.estado === "borrador" && Number(K1.total) === 0 && K1.numero >= 1);
  const K2 = await u(`insert into negocio.cotizaciones (negocio_id, cliente_id, incluye_iva) values ($1, $2, true) returning id, numero`, [N, C]);
  check("el número es consecutivo por negocio", K2.numero === K1.numero + 1);
  await db.query(`insert into negocio.cotizacion_items (negocio_id, cotizacion_id, descripcion, cantidad, valor_unitario) values ($1, $2, 'Logo', 1, 120000000), ($1, $2, 'Horas de ajuste', 2.5, 8000000)`, [N, K2.id]);
  const tot = await u(`select subtotal, iva, total from negocio.cotizaciones where id = $1`, [K2.id]);
  check("el servidor suma los ítems y el IVA", Number(tot.subtotal) === 140000000 && Number(tot.iva) === 26600000 && Number(tot.total) === 166600000, JSON.stringify(tot));
  await db.query(`update negocio.cotizaciones set total = 1 where id = $1`, [K2.id]);
  check("los totales no se cambian a mano", Number((await u(`select total from negocio.cotizaciones where id = $1`, [K2.id])).total) === 166600000);
  await falla("no se aprueba cambiando el estado a mano", `update negocio.cotizaciones set estado = 'aprobada' where id = '${K2.id}'`);
  await db.query(`update negocio.cotizaciones set estado = 'enviada' where id = $1`, [K2.id]);
  await falla("una cotización enviada no cambia sus ítems", `insert into negocio.cotizacion_items (negocio_id, cotizacion_id, descripcion, valor_unitario) values ('${N}', '${K2.id}', 'Extra', 100)`);
  await falla("una cotización enviada no cambia su IVA", `update negocio.cotizaciones set incluye_iva = false where id = '${K2.id}'`);
  await db.query(`update negocio.cotizaciones set estado = 'enviada' where id = $1`, [K1.id]);
  await db.query(`update negocio.cotizaciones set estado = 'rechazada' where id = $1`, [K1.id]);
  await falla("de rechazada no se vuelve a enviada sin pasar por borrador", `update negocio.cotizaciones set estado = 'enviada' where id = '${K1.id}'`);
  await db.query(`update negocio.cotizaciones set estado = 'borrador' where id = $1`, [K1.id]);
  await falla("sin ítems no se aprueba", `select negocio.aprobar_cotizacion('${K1.id}', 'Vacía', 100)`);

  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la miembro no ve cotizaciones", (await n(`select count(*)::int n from negocio.cotizaciones`)) === 0);
  await falla("la miembro no aprueba cotizaciones", `select negocio.aprobar_cotizacion('${K2.id}', 'X', 50)`);

  await como("authenticated", U.duena, "ana@estudio.co");
  const cobrosAntes = await n(`select count(*)::int n from negocio.cobros`);
  const PROY = (await u(`select negocio.aprobar_cotizacion($1, 'Marca Café La Loma', 50, negocio.hoy() + 5, negocio.hoy() + 35) as id`, [K2.id])).id;
  const aprob = await u(`select estado, proyecto_id from negocio.cotizaciones where id = $1`, [K2.id]);
  check("al aprobar queda aprobada y enlazada al proyecto", aprob.estado === "aprobada" && aprob.proyecto_id === PROY);
  check("el proyecto nace con el presupuesto de la cotización", Number((await u(`select presupuesto from negocio.proyectos_finanzas where proyecto_id = $1`, [PROY])).presupuesto) === 166600000);
  const cobrosN4 = (await db.query(`select concepto, monto from negocio.cobros where proyecto_id = $1 order by monto`, [PROY])).rows;
  check("con 50 % se crean el anticipo y el saldo", (await n(`select count(*)::int n from negocio.cobros`)) === cobrosAntes + 2 && cobrosN4.reduce((s, c) => s + Number(c.monto), 0) === 166600000 && cobrosN4.some((c) => c.concepto.startsWith("Anticipo 50")));
  await falla("una aprobada no vuelve a borrador", `update negocio.cotizaciones set estado = 'borrador' where id = '${K2.id}'`);
  await falla("no se aprueba dos veces", `select negocio.aprobar_cotizacion('${K2.id}', 'Otra', 100)`);

  // Tareas y horas: la miembro registra horas donde tiene una tarea
  const TAREA = (await u(`insert into negocio.tareas_negocio (negocio_id, proyecto_id, titulo, responsable_id) values ($1, $2, 'Bocetos del logo', $3) returning id`, [N, PROY, SOFI])).id;
  await db.query(`insert into negocio.costos_miembro (miembro_id, negocio_id, costo_hora) values ($1, $2, 3000000) on conflict (miembro_id) do update set costo_hora = 3000000`, [SOFI, N]);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la miembro ve el proyecto donde tiene una tarea, sin su plata", (await n(`select count(*)::int n from negocio.proyectos_negocio where id = '${PROY}'`)) === 1 && (await n(`select count(*)::int n from negocio.proyectos_finanzas`)) === 0);
  check("la miembro no ve su costo por hora", (await n(`select count(*)::int n from negocio.costos_miembro`)) === 0);
  const H = await u(`insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, inicio, fin, origen) values ($1, $2, $3, now() - interval '95 minutes', now() - interval '5 minutes', 'cronometro') returning minutos`, [N, SOFI, PROY]);
  check("con el cronómetro, los minutos salen del inicio y el fin", H.minutos === 90);
  await falla("no registra horas a nombre de otro", `insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, minutos) values ('${N}', '${mid("admin")}', '${PROY}', 30)`);
  await falla("no registra horas en el futuro", `insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, inicio, fin) values ('${N}', '${SOFI}', '${PROY}', now() + interval '1 hour', now() + interval '2 hours')`);
  await falla("el fin va después del inicio", `insert into negocio.registros_horas (negocio_id, miembro_id, proyecto_id, inicio, fin) values ('${N}', '${SOFI}', '${PROY}', now() - interval '1 hour', now() - interval '2 hours')`);
  check("la miembro cambia el estado de su tarea", (await db.query(`update negocio.tareas_negocio set estado = 'hecha' where id = $1 returning estado`, [TAREA])).rows[0]?.estado === "hecha");

  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador no ve cotizaciones, horas ni costos del equipo", (await n(`select count(*)::int n from negocio.cotizaciones`)) === 0 && (await n(`select count(*)::int n from negocio.registros_horas`)) === 0 && (await n(`select count(*)::int n from negocio.costos_miembro`)) === 0);
  check("el contador sí ve los cobros que creó la aprobación", (await n(`select count(*)::int n from negocio.cobros where proyecto_id = '${PROY}'`)) === 2);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve cotizaciones ni proyectos", (await n(`select count(*)::int n from negocio.cotizaciones`)) === 0 && (await n(`select count(*)::int n from negocio.proyectos_negocio where id = '${PROY}'`)) === 0);
  await falla("otro negocio no aprueba cotizaciones ajenas", `select negocio.aprobar_cotizacion('${K1.id}', 'X', 100)`);
}

// ── Simplificación: sin Recargar ni Transferir; «Varios locales» apagado por defecto ──
{
  // Como en una base real con datos: la migración enciende «Varios locales» a quien ya tiene dos locales
  await db.exec(`reset role; update negocio.negocios set modulos_activos = modulos_activos - 'varios_locales' where id = '${N}';`);
  await correr("1015_negocio_simplificacion.sql");
  await como("authenticated", U.duena, "ana@estudio.co");
  check("ya no existe el historial de Recargar y Transferir", (await n(`select count(*)::int n from information_schema.tables where table_schema = 'negocio' and table_name = 'simulaciones_pago'`)) === 0);
  const m = (await db.query(`select modulos_activos from negocio.negocios where id = $1`, [N])).rows[0].modulos_activos;
  check("el negocio con dos locales queda con «Varios locales» encendido y sin pagos_demo", m.varios_locales === true && !("pagos_demo" in m));
  const N2 = (await db.query(`select negocio.crear_negocio('Tienda Nueva', 'tienda', '2026-11-v1', 'productos') as id`)).rows[0].id;
  const m2 = (await db.query(`select modulos_activos from negocio.negocios where id = $1`, [N2])).rows[0].modulos_activos;
  check("un negocio nuevo arranca con «Varios locales» apagado", m2.varios_locales === false && m2.caja_dia === true);
  await falla("el módulo viejo pagos_demo ya no es válido", `update negocio.negocios set modulos_activos = modulos_activos || '{"pagos_demo": true}' where id = '${N2}'`);
  await db.query(`delete from negocio.negocios where id = $1`, [N2]);
}

// ── Pagos (Parte 2): planear la nómina y los pagos, sin mover dinero ──
{
  const u = async (sql, params) => (await db.query(sql, params)).rows[0];
  await como("authenticated", U.duena, "ana@estudio.co");
  const EMP = (await u(`insert into negocio.empleados (negocio_id, nombre, salario, pago_neto, costo_mensual, frecuencia, referencia_pago) values ($1, 'Sofi', 220000000, 107500000, 310000000, 'quincenal', 'Nequi 300 123 4567') returning id`, [N])).id;
  check("la dueña agrega a una persona a la nómina con su pago calculado", !!EMP);
  await falla("un salario no puede ser cero", `insert into negocio.empleados (negocio_id, nombre, salario, pago_neto, costo_mensual) values ('${N}', 'X', 0, 1, 1)`);
  await falla("los pagos de nómina no se escriben a mano", `insert into negocio.pagos_nomina (negocio_id, empleado_id, periodo, concepto, monto, pagado_en) values ('${N}', '${EMP}', '2026-11-2', 'x', 1, current_date)`);
  const gastosAntes = await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Nómina'`);
  const PAGO = (await u(`select negocio.marcar_pago_nomina($1, '2026-11-2', 'Segunda quincena de noviembre', 107500000) as id`, [EMP])).id;
  check("marcar pagado crea el gasto «Nómina»", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Nómina'`)) === gastosAntes + 1);
  await falla("el mismo período no se marca dos veces", `select negocio.marcar_pago_nomina('${EMP}', '2026-11-2', 'otra vez', 1)`);
  await falla("el período tiene formato de mes, quincena o prima", `select negocio.marcar_pago_nomina('${EMP}', 'noviembre', 'x', 1)`);
  await db.query(`select negocio.marcar_pago_nomina($1, 'prima-2026-2', 'Prima de diciembre', 110000000)`, [EMP]);
  check("la prima se marca como su propio período", (await n(`select count(*)::int n from negocio.pagos_nomina where periodo = 'prima-2026-2'`)) === 1);
  await db.query(`select negocio.deshacer_pago_nomina($1)`, [PAGO]);
  check("deshacer el pago quita también el gasto", (await n(`select count(*)::int n from negocio.movimientos_negocio where categoria = 'Nómina'`)) === gastosAntes + 1 && (await n(`select count(*)::int n from negocio.pagos_nomina where id = '${PAGO}'`)) === 0);
  const PROV = (await u(`select id from negocio.proveedores where negocio_id = $1 limit 1`, [N])).id;
  await db.query(`update negocio.proveedores set llave_breb = '@elprado', cuenta_banco = 'Bancolombia ahorros 123-456789-01' where id = $1`, [PROV]);
  check("el proveedor guarda su llave y su cuenta como referencia", (await u(`select llave_breb from negocio.proveedores where id = $1`, [PROV])).llave_breb === "@elprado");

  await como("authenticated", U.admin, "leo@estudio.co");
  check("el admin ve y gestiona la nómina", (await n(`select count(*)::int n from negocio.empleados`)) === 1);
  await como("authenticated", U.miembro, "sofi@estudio.co");
  check("la miembro no ve salarios ni pagos de nómina", (await n(`select count(*)::int n from negocio.empleados`)) === 0 && (await n(`select count(*)::int n from negocio.pagos_nomina`)) === 0);
  await falla("la miembro no marca pagos", `select negocio.marcar_pago_nomina('${EMP}', '2026-12-1', 'x', 1)`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = null, vence_en = now() + interval '10 days' where negocio_id = '${N}';`);
  await como("authenticated", U.contador, "conta@firma.co");
  check("el contador lee la nómina y sus pagos", (await n(`select count(*)::int n from negocio.empleados`)) === 1 && (await n(`select count(*)::int n from negocio.pagos_nomina`)) === 1);
  check("el contador no edita la nómina (la regla no le deja tocar ninguna fila)", (await db.query(`update negocio.empleados set salario = 1 where id = $1 returning id`, [EMP])).rows.length === 0);
  await falla("el contador no marca pagos", `select negocio.marcar_pago_nomina('${EMP}', '2026-12-1', 'x', 1)`);
  await db.exec(`reset role; update negocio.accesos_contador set revocado_en = now() where negocio_id = '${N}';`);
  await como("authenticated", U.intruso, "x@otro.co");
  check("otro negocio no ve la nómina", (await n(`select count(*)::int n from negocio.empleados`)) === 0 && (await n(`select count(*)::int n from negocio.pagos_nomina`)) === 0);
}

// ── Otro negocio: aislamiento total ──
await como("authenticated", U.intruso, "x@otro.co");
const N2 = (await db.query(`select negocio.crear_negocio('Otro Taller', 'tecnico', '2026-11-v1') as id`)).rows[0].id;
const NT = (await db.query(`select negocio.crear_negocio('Tienda Doña Rosa', 'tienda', '2026-11-v1', 'productos') as id`)).rows[0].id;
const mt = (await db.query(`select modulos_activos m from negocio.negocios where id = $1`, [NT])).rows[0].m;
check("productos: caja del día e inventario encendidos, servicios apagado", mt.caja_dia === true && mt.inventario === true && mt.servicios === false);
const C3 = (await db.query(`insert into negocio.clientes (negocio_id, nombre) values ($1, 'Cliente propio') returning id`, [N2])).rows[0].id;
for (const t of ["negocios", "clientes", "cobros", "movimientos_negocio", "proyectos_negocio", "tareas_negocio", "registros_horas"]) {
  const otros = await n(`select count(*)::int n from negocio.${t} where ${t === "negocios" ? "id" : "negocio_id"} = '${N}'`);
  check(`el intruso no ve ${t} del otro negocio`, otros === 0);
}
await falla("el intruso no puede escribir en el otro negocio", `insert into negocio.clientes (negocio_id, nombre) values ('${N}', 'Intruso')`);
await falla("el intruso no puede invitar al otro negocio", `select negocio.crear_invitacion('${N}', 'admin')`);
await falla("no se puede apuntar a un cliente de otro negocio", `insert into negocio.cobros (negocio_id, cliente_id, concepto, monto) values ('${N2}', '${C}', 'x', 1)`);
await como("authenticated", U.duena, "ana@estudio.co");
await falla("la dueña tampoco puede usar un cliente de otro negocio", `insert into negocio.proyectos_negocio (negocio_id, cliente_id, nombre) values ('${N}', '${C3}', 'Cruce')`);
const mis = (await db.query(`select * from negocio.mis_negocios()`)).rows;
check("mis_negocios lista solo los propios", mis.length === 1 && mis[0].nombre === "Estudio Ejemplo" && mis[0].rol === "dueno");

// ── Sin negocio y sin sesión ──
await como("authenticated", U.otra, "otra@x.co");
check("alguien sin negocio no ve nada", (await n(`select count(*)::int n from negocio.negocios`)) === 0 && (await n(`select count(*)::int n from negocio.movimientos_negocio`)) === 0);
await como("anon", null);
await falla("anon no puede leer el esquema negocio", `select * from negocio.negocios`);
await falla("anon no puede crear negocios", `select negocio.crear_negocio('x', 'otro', 'v1')`);

// ── Borrar el negocio: solo la dueña ──
await como("authenticated", U.duena, "ana@estudio.co");
const borra = await db.query(`delete from negocio.negocios where id = $1`, [N]);
check("la dueña sí puede borrar el negocio (y todo lo suyo en cascada)", borra.affectedRows === 1);
await db.exec("reset role");
check("al borrar el negocio no quedan filas huérfanas", (await n(`select count(*)::int n from negocio.movimientos_negocio where negocio_id = '${N}'`)) === 0 && (await n(`select count(*)::int n from negocio.miembros where negocio_id = '${N}'`)) === 0);

console.log(`\n${ok} correctas, ${fallos} fallidas`);
process.exit(fallos ? 1 : 0);
