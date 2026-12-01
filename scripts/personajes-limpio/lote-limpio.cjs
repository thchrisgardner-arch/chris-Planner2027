const fs=require("fs"),path=require("path");const limpio=require("./limpio.cjs");
// Opciones por personaje (lo que no está aquí usa los valores de Centavo, que ya está aprobado)
// Brote: contorno verde + café (libro y lápiz), la lengua rosada y el verde de las placas del caparazón como color plano
const OPCIONES={Brote:{contorno:["verde","naranja"],lengua:true,extras:[[56,-50,56]],minTramo:32,minPunto:60,haloTinta:6,haloCroma:95,engrosar:3},
 // Tuerca: una sola máscara de contorno (tono de Centavo) sin la cola, que es relleno; la orilla oscura de la cola sí es línea.
 // Cada tramo toma su color (café, naranja del casco o café medio de la rejilla). Nariz sólida unida a la boca.
 Tuerca:{contorno:"naranja",rellenoOscuro:22,bordeOscuro:"cafe",colorPorTono:["cafe","casco","rejilla"],extras:[[50,30,52]],tintaGruesa:7,minTramo:32},
 // Tic: el cuerpo negro es relleno (no tinta) y su orilla más oscura es la línea; borde naranja de los audífonos continuo; rosado claro de las mejillas
 Tic:{contorno:["naranja","auricular"],colorPorTono:["auricular","naranja"],tintaAncha:14,haloCroma:95,minTramo:32,extras:[[88,14,6]],extrasFijos:true,bordeTinta:15},
 // Cima: una sola línea continua: café oscuro (cuernos), café claro (cuerpo), café de la boca y verde de la bandera y la bufanda; cuernos, roca, mejillas y lengua con su color exacto
 Cima:{contorno:["cafe","cuerpoCima","boca","verde"],colorPorTono:["cafe","cuerpoCima","boca","verde"],extras:[[76,22,48],[66,1,4],[86,16,10],[71,37,24]],extrasFijos:true,minTramo:32},
 // Antojo: el antifaz y los anillos de la cola (gris casi negro) son relleno (los puntos chicos no); la orilla más oscura es la línea; lengua rosada; el carrito de la bolsa se calca como forma
 Antojo:{tintaAncha:8,tintaAnchaMin:150,bordeTinta:15,minTramo:32,lengua:true,tintaChicaForma:80}};
const [,,ENT,SAL,quien]=process.argv;
(async()=>{for(const p of fs.readdirSync(ENT).filter(d=>!quien||d===quien)){fs.mkdirSync(path.join(SAL,p),{recursive:true});
 for(const f of fs.readdirSync(path.join(ENT,p)).filter(f=>f.endsWith(".png")).sort()){const r=await limpio(path.join(ENT,p,f),path.join(SAL,p,f.replace(".png",".svg")),OPCIONES[p]);console.log(p,f,Math.round(r.bytes/1024)+"KB");}}})();
