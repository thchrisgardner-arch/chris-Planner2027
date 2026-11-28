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

const correr = async (f) => db.exec(readFileSync(join(dir, f), "utf8"));
await correr("1001_negocio_base.sql");
await correr("1001_negocio_base.sql");
check("1001 se ejecuta dos veces sin errores", true);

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

// ── Otro negocio: aislamiento total ──
await como("authenticated", U.intruso, "x@otro.co");
const N2 = (await db.query(`select negocio.crear_negocio('Otro Taller', 'tecnico', '2026-11-v1') as id`)).rows[0].id;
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
