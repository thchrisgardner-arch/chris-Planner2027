const sharp=require("sharp"),fs=require("fs"),path=require("path");
const [,,LAM,SAL]=process.argv;
const P=["Centavo","Brote","Tuerca","Tic","Cima","Antojo"];
const POSES=["01-feliz","02-celebrando","03-saludando","04-pensando","05-preocupado","06-dormido","07-trabajando","08-icono"];
const CX=[370,517,667,818,972,1126,1288,1453],LY=[160,349,533,701,861,1005];
(async()=>{
 const {data,info}=await sharp(LAM).removeAlpha().raw().toBuffer({resolveWithObject:true});
 const W=info.width,H=info.height,N=W*H;
 const fondo=i=>{const r=data[i*3],g=data[i*3+1],b=data[i*3+2];const mn=Math.min(r,g,b),mx=Math.max(r,g,b);return mn>226&&mx-mn<28 || (mn>205&&mx>236&&mx-mn<45&&r>=b);}; // blanco o beige de las píldoras
 const bg=new Uint8Array(N);const st=[];for(let x=0;x<W;x++)st.push(x,(H-1)*W+x);for(let y=0;y<H;y++)st.push(y*W,y*W+W-1);
 while(st.length){const i=st.pop();if(bg[i]||!fondo(i))continue;bg[i]=1;const x=i%W,y=(i/W)|0;if(x>0)st.push(i-1);if(x<W-1)st.push(i+1);if(y>0)st.push(i-W);if(y<H-1)st.push(i+W);}
 const comp=new Int32Array(N).fill(-1);const C=[];
 for(let s=0;s<N;s++){if(bg[s]||comp[s]>=0)continue;const id=C.length;const c={a:0,sx:0,sy:0,x0:W,y0:H,x1:0,y1:0};const q=[s];comp[s]=id;
  while(q.length){const i=q.pop();const x=i%W,y=(i/W)|0;c.a++;c.sx+=x;c.sy+=y;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const j=ny*W+nx;if(!bg[j]&&comp[j]<0){comp[j]=id;q.push(j);}}}
  C.push(c);}
 const celda=Array.from({length:6},()=>Array.from({length:8},()=>[]));
 C.forEach((c,id)=>{const cx=c.sx/c.a,cy=c.sy/c.a;if(c.a<25||cx<295)return;
  let r=LY.findIndex(l=>cy<l+16);if(r<0)return;
  if(cy>LY[r]-15&&c.y1-c.y0<34)return; // texto de la píldora
  let k=0;for(let j=0;j<8;j++)if(Math.abs(cx-CX[j])<Math.abs(cx-CX[k]))k=j;
  celda[r][k].push(id);});
 // elementos sueltos (destellos, gotas): a la figura principal más cercana de la misma fila
 const princ=celda.map(f=>f.map(ids=>{let m=-1;for(const id of ids)if(m<0||C[id].a>C[m].a)m=id;return m;}));
 for(let r=0;r<6;r++){const sueltos=[];for(let k=0;k<8;k++){celda[r][k]=celda[r][k].filter(id=>{if(id!==princ[r][k]&&C[id].a<1500){sueltos.push(id);return false;}return true;});}
  for(const id of sueltos){const c=C[id],cx=c.sx/c.a,cy=c.sy/c.a;let mk=0,md=1e9;for(let k=0;k<8;k++){const p=C[princ[r][k]];const dx=Math.max(p.x0-cx,0,cx-p.x1),dy=Math.max(p.y0-cy,0,cy-p.y1);const d=Math.hypot(dx,dy);if(d<md){md=d;mk=k;}}celda[r][mk].push(id);}}
 const raros=[];
 for(let r=0;r<6;r++)for(let k=0;k<8;k++){const ids=celda[r][k];let x0=W,y0=H,x1=0,y1=0;for(const id of ids){const c=C[id];x0=Math.min(x0,c.x0);y0=Math.min(y0,c.y0);x1=Math.max(x1,c.x1);y1=Math.max(y1,c.y1);}
  // etiqueta (píldora beige + texto): se detecta por filas con mucho beige y se excluye
  const beige=i=>{const r=data[i*3],g=data[i*3+1],bb=data[i*3+2];return r>232&&g>216&&bb>188&&r-bb>=12&&r-bb<=60;};
  let py0=-1,py1=-1,px0=W,px1=0;
  for(let y=LY[r]-24;y<=Math.min(H-1,LY[r]+22);y++){let n=0,mi=W,ma=0;for(let x=CX[k]-75;x<=CX[k]+75;x++){if(beige(y*W+x)){n++;if(x<mi)mi=x;if(x>ma)ma=x;}}
   if(n>45){if(py0<0)py0=y;py1=y;px0=Math.min(px0,mi);px1=Math.max(px1,ma);}}
  const dentroPildora=(x,y)=>py0>=0&&y>=py0-1&&y<=py1+1&&x>=px0-2&&x<=px1+2;
  const set=new Set(ids);x0=W;y0=H;x1=0;y1=0;
  for(const id of ids){const c=C[id];for(let y=c.y0;y<=c.y1;y++)for(let x=c.x0;x<=c.x1;x++){const i=y*W+x;if(comp[i]===id&&!dentroPildora(x,y)){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}}
  const pad=10;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);const w=x1-x0+1,h=y1-y0+1;
  if(w>215||h>200)raros.push(`${P[r]} ${POSES[k]} ${w}x${h}`);
  const out=Buffer.alloc(w*h*3,255);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y0+y)*W+x0+x;if(set.has(comp[i])&&!dentroPildora(x0+x,y0+y)){out.set(data.subarray(i*3,i*3+3),(y*w+x)*3);}}
  fs.mkdirSync(path.join(SAL,P[r]),{recursive:true});
  await sharp(out,{raw:{width:w,height:h,channels:3}}).resize({width:w*4,kernel:"lanczos3"}).png().toFile(path.join(SAL,P[r],`${P[r]}_${POSES[k]}.png`));}
 console.log("revisar:",raros.length?raros.join(" | "):"ninguno");
})();
