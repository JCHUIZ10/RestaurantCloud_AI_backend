const fs=require('fs');
const L=require('@iconify-json/logos/icons.json'),S=require('@iconify-json/simple-icons/icons.json'),C=require('@iconify-json/lucide/icons.json');
let uid=0,out,labels;
const NAVY='#0F2440',GOLD='#C8963E',INK='#334155',GCP='#1A73E8',AWS='#E07B00';
function icon(spec,x,y,s){const [set,name,color]=spec.split(':');const J={l:L,s:S,c:C}[set];const i=J.icons[name];if(!i)throw name;
 const w=i.width||J.width||24,h=i.height||J.height||24;uid++;let b=i.body;const ids=[...b.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 for(const d of ids)b=b.split(`id="${d}"`).join(`id="u${uid}${d}"`).split(`#${d})`).join(`#u${uid}${d})`).split(`"#${d}"`).join(`"#u${uid}${d}"`);
 return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" color="${color?'#'+color:NAVY}">${b}</svg>`}
const T=(x,y,t,{s=18,w=400,c=INK,a='start'}={})=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${c}" text-anchor="${a}">${t}</text>`;
const zone=(x,y,w,h,t,ic,fill,col,dash,tx=0)=>{out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${fill}" stroke="${col}" stroke-width="2" ${dash?'stroke-dasharray="7 6"':''}/>`+(ic?icon(ic,x+16+tx,y+11,30):'')+(t?T(x+tx+(ic?56:18),y+33,t,{s:20,w:700,c:col}):'')};
// tarjeta horizontal: icono a la izquierda
const H=(x,y,w,h,ic,n,sub=[],o={})=>{const is=o.is||44;out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#fff" stroke="${o.c||'#CBD5E1'}" stroke-width="${o.c?2.5:1.6}" filter="url(#sh)"/>`+icon(ic,x+14,y+(h-is)/2,is);
 const lh=20,tot=22+sub.length*lh;let ty=y+(h-tot)/2+18;out+=T(x+is+28,ty,n,{s:o.s||21,w:700,c:NAVY});sub.forEach((t,i)=>out+=T(x+is+28,ty+(i+1)*lh,t,{s:16}))};
// tarjeta vertical: icono arriba
const V=(x,y,w,h,ic,n,sub=[],mini)=>{out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#fff" stroke="#CBD5E1" stroke-width="1.6" filter="url(#sh)"/>`;
 const lh=19,tot=46+26+sub.length*lh;let ty=y+(h-tot)/2;out+=icon(ic,x+w/2-22,ty,44);out+=T(x+w/2,ty+66,n,{s:20,w:700,c:NAVY,a:'middle'});sub.forEach((t,i)=>out+=T(x+w/2,ty+66+(i+1)*lh,t,{s:16,a:'middle'}));if(mini)out+=icon(mini,x+w-34,y+10,24)};
// línea ortogonal con esquinas redondeadas
const A=(pts,{d=false,c=NAVY,end=true}={})=>{let p=`M${pts[0]}`;const r=12;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=pts[i+1];if(!n){p+=`L${b}`;break}
  const u=(q,z)=>{const dx=z[0]-q[0],dy=z[1]-q[1],l=Math.hypot(dx,dy),k=Math.min(r,l/2)/l;return [q[0]+dx*k,q[1]+dy*k]};p+=`L${u(b,a)}Q${b} ${u(b,n)}`}
 out+=`<path d="${p}" fill="none" stroke="${c}" stroke-width="2.6" ${d?'stroke-dasharray="8 6"':''} ${end?`marker-end="url(#m${c.slice(1)})"`:''}/>`};
const B=(x,y,ls,c=NAVY)=>{ls=[].concat(ls);const w=Math.max(...ls.map(t=>[...t].reduce((a,q)=>a+(/[A-Z]/.test(q)?11:7.7),0)))+14,h=ls.length*19+8;labels+=`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="${c}" stroke-opacity=".35"/>`;ls.forEach((t,i)=>labels+=T(x,y-h/2+19+i*19,t,{s:15.5,w:600,c,a:'middle'}))};
function save(name,W,Hh,f){out='';labels='';f();const mk=[NAVY,GOLD,GCP,AWS].map(c=>`<marker id="m${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" font-family="Segoe UI, Arial, sans-serif"><defs>${mk}<filter id="sh" x="-5%" y="-10%" width="110%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0F2440" flood-opacity=".14"/></filter></defs><rect width="100%" height="100%" fill="#fff"/>${out}${labels}</svg>`;
 fs.writeFileSync(name+'.svg',svg);fs.writeFileSync(name+'.html',`<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>${svg}`)}

const datos=(y,xs,pg)=>{V(xs[0],y,150,120,'l:postgresql',"PostgreSQL",[pg]);V(xs[1],y,150,120,'l:mongodb-icon','MongoDB',['Avisos']);V(xs[2],y,150,120,'l:redis','Redis',['Sesiones y colas']);V(xs[3],y,150,120,'s:minio:C72E49','MinIO',['Archivos'])};

save('fig17',1100,1070,()=>{
 H(30,45,300,95,'c:monitor-smartphone:C8963E','Navegador web',['Personal, cliente y','propietario'],{c:GOLD});
 zone(520,15,560,165,'Amazon Web Services','l:aws','#FFF8EE',AWS);
 H(540,70,250,90,'l:aws-cloudfront','CloudFront',['HTTPS con ACM']);H(830,70,230,90,'l:aws-s3','Amazon S3',['SPA de React']);
 A([[330,92],[540,92]],{c:AWS});A([[790,115],[830,115]],{c:AWS});B(425,92,['1. Descarga la web','app.aurea.it.com'],AWS);
 zone(20,265,1060,790,'Google Cloud · southamerica-west1 (Santiago)','l:google-cloud','#F3F8FF',GCP,false,175);
 zone(40,325,690,710,'VM rc-vm-prod · e2-medium · Docker Compose','c:server:475569','#FFFFFF','#475569',false,155);
 A([[180,140],[180,385]],{c:GOLD});B(180,222,['2. Llama a la API con JWT','api.aurea.it.com'],GOLD);
 H(65,385,290,85,'s:caddy:1F88C0','Caddy',['Proxy y HTTPS (443)']);H(415,385,290,85,'l:kong-icon','Kong',['API Gateway']);A([[355,427],[415,427]]);
 zone(55,520,660,200,'Servicios de la aplicación','','#FBF7EF','#B0833A');A([[560,470],[560,520]]);
 V(70,565,200,140,'c:bell-ring:7C3AED','ms-notificaciones',['Node.js'],'l:nodejs-icon');V(285,565,200,140,'c:chart-column:0D9488','ms-analítica',['Python · FastAPI'],'l:python');V(500,565,200,140,'l:laravel','Núcleo Laravel',['Cola y planificador']);
 zone(55,820,660,195,'Datos (sin puertos públicos)','','#F8FAFC','#64748B',false,110);datos(865,[70,228,386,550],'3 bases');
 A([[90,720],[90,820]]);
 zone(755,325,305,240,'Servicios de apoyo','','#FFFFFF','#64748B',true);
 H(770,372,275,54,'c:package:1A73E8','Artifact Registry',[],{is:32,s:19});H(770,434,275,54,'c:key-round:1A73E8','Secret Manager',[],{is:32,s:19});H(770,496,275,54,'c:activity:1A73E8','Logging y Monitoring',[],{is:32,s:19});
 H(790,590,270,110,'l:google-cloud-run','Cloud Run',['ms-pronóstico (IA)','0 a 2 instancias'],{c:GCP});
 A([[700,628],[790,628]]);B(745,604,'HMAC');
 A([[830,700],[830,770],[385,770],[385,705]],{c:GCP});A([[400,770],[145,770],[145,865]],{c:GCP});
 B(600,770,'Red privada · 5434 y 8001',GCP);
 H(790,810,270,90,'c:brain-circuit:1A73E8','Cloud Storage',['Modelo de IA (privado)']);A([[960,700],[960,810]],{c:GCP});B(960,752,'Lee el modelo',GCP);
 H(790,925,270,90,'c:archive:1A73E8','Cloud Storage',['Respaldos diarios']);A([[715,970],[790,970]]);
});

save('fig18',1100,1235,()=>{
 H(40,30,290,95,'l:react','Navegador web',['React 18 · TypeScript'],{c:GOLD});H(400,30,290,95,'s:caddy:1F88C0','Caddy 2.8.4',['Proxy inverso y TLS','Puertos 80 y 443']);H(760,30,310,95,'l:kong-icon','Kong 3.9.1',['API Gateway: JWT RS256,','CORS y límite de tasa']);
 A([[330,77],[400,77]],{c:GOLD});A([[690,77],[760,77]]);
 zone(110,205,880,385,'Aplicación principal (núcleo transaccional)','','#FBF7EF','#B0833A');
 H(130,255,840,115,'l:laravel','Laravel 13 · PHP 8.3 (Octane y FrankenPHP)',['Salón · Cocina · Caja · Inventario · Reservas · Autenticación · Outbox'],{is:64,s:24});
 A([[900,125],[900,255]]);
 for(const [x,i,n,s] of [[170,'l:postgresql','PostgreSQL 16','Núcleo: 48 tablas'],[435,'s:minio:C72E49','MinIO','Archivos y PDF'],[700,'l:redis','Redis 7','Sesiones y colas']]){H(x,455,230,95,i,n,[s]);A([[x+115,370],[x+115,455]])}
 zone(110,690,880,385,'Microservicios independientes','','#F0FBF8','#0D9488',false,45);
 V(130,745,240,150,'c:bell-ring:7C3AED','ms-notificaciones',['Puerto 8003','Node 22 · Fastify'],'l:nodejs-icon');V(430,745,240,150,'c:brain-circuit:1A73E8','ms-pronóstico',['Puerto 8002','Python 3.12 · FastAPI'],'l:python');V(730,745,240,150,'c:chart-column:0D9488','ms-analítica',['Puerto 8001','Python 3.12 · FastAPI'],'l:python');
 H(130,955,240,95,'l:mongodb-icon','MongoDB',['Notificaciones']);H(430,955,240,95,'l:postgresql','PostgreSQL 16',['Pronóstico']);H(730,955,240,95,'l:postgresql','PostgreSQL 16',['Analítica']);
 for(const x of [250,550,850])A([[x,895],[x,955]]);
 A([[150,370],[150,745]],{d:true,c:GOLD});A([[950,370],[950,745]],{d:true,c:GOLD});A([[417,370],[417,665],[550,665],[550,745]]);
 B(165,630,['Eventos Outbox','(HMAC)'],GOLD);B(935,630,['Eventos Outbox','(HMAC)'],GOLD);B(417,628,['Solicita pronóstico','(HTTP con HMAC)']);
 A([[670,820],[730,820]]);B(700,796,'series');
 A([[830,125],[830,170],[70,170],[70,800],[130,800]]);A([[1035,125],[1035,820],[970,820]]);
 A([[130,850],[35,850],[35,148],[480,148],[480,125]],{d:true,c:'#1A73E8'});B(255,148,'Avisos en tiempo real (SSE)',GCP);
 H(560,1130,300,90,'s:googlecloudstorage:1A73E8','Cloud Storage',['Modelos de IA (.skops)']);A([[650,895],[650,925],[700,925],[700,1130]]);B(700,1095,'Descarga el modelo');
 A([[130,1165],[200,1165]],{});out+=T(215,1171,'Comunicación síncrona',{s:16});A([[130,1200],[200,1200]],{d:true,c:GOLD});out+=T(215,1206,'Comunicación asíncrona o en tiempo real',{s:16});
});

save('fig28',1100,960,()=>{
 H(50,25,300,95,'c:monitor-smartphone:C8963E','Usuarios',['Restaurantes','Navegador por HTTPS'],{c:GOLD});H(745,25,315,95,'c:package:1A73E8','Artifact Registry',['Imágenes Docker','etiquetadas'],{c:GCP});
 zone(20,215,690,725,'Compute Engine · VM (rehost con Docker)','c:server:1A73E8','#F3F8FF',GCP,false,175);
 A([[180,120],[180,275]],{c:GOLD});B(180,170,'HTTPS 443',GOLD);
 H(45,275,290,90,'s:caddy:1F88C0','Caddy 2.8.4',['TLS automático','Let’s Encrypt']);H(395,275,290,90,'l:kong-icon','Kong 3.9.1',['API Gateway']);A([[335,320],[395,320]]);
 zone(35,415,660,200,'Servicios de la aplicación','','#FBF7EF','#B0833A');A([[540,365],[540,415]]);
 V(50,460,200,140,'c:bell-ring:7C3AED','ms-notificaciones',['Node.js'],'l:nodejs-icon');V(265,460,200,140,'c:chart-column:0D9488','ms-analítica',['Python · FastAPI'],'l:python');V(480,460,200,140,'l:laravel','Núcleo Laravel',['Queue y Scheduler']);
 zone(35,725,660,195,'Datos','','#FFFFFF','#64748B',false,110);datos(770,[50,208,366,530],'3 bases');A([[75,615],[75,725]]);
 zone(755,215,305,170,'GKE · Laboratorio','l:kubernetes','#FFF8EE',AWS);H(770,270,275,95,'c:container:326CE5','Pods',['Deployment y Service']);
 zone(755,430,305,180,'Cloud Run · Serverless','l:google-cloud-run','#F0FBF8','#0D9488');H(770,488,275,100,'c:brain-circuit:1A73E8','ms-pronóstico',['IA · escala a cero']);
 A([[680,520],[770,520]]);B(725,546,'HMAC');
 A([[810,588],[810,670],[365,670],[365,600]],{c:GCP});A([[380,670],[125,670],[125,770]],{c:GCP});B(560,670,'Red privada: series y su base',GCP);
 H(770,770,290,95,'s:googlecloudstorage:1A73E8','Cloud Storage',['Bucket privado','Modelos de IA']);A([[950,588],[950,770]],{c:GCP});B(950,690,'Lectura con IAM',GCP);
 A([[745,72],[560,72],[560,215]],{d:true});A([[900,120],[900,215]],{d:true});A([[1060,72],[1084,72],[1084,538],[1045,538]],{d:true});B(560,150,'Despliega imágenes');B(900,168,'Despliega');
});
