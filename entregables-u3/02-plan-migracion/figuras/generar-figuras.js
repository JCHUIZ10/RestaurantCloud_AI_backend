// Figuras del plan de migración. Reutiliza las funciones y la paleta de ../../01-informe/diagramas/generar-diagramas.js.
// Uso: NODE_PATH=<carpeta con @iconify-json/{logos,simple-icons,lucide}>/node_modules node generar-figuras.js <salida>
// Escribe un .svg y un .html por figura; el .png se obtiene capturando el .html con Edge o Chrome a escala 2,5.
const path=require('path');const base=require('fs').readFileSync(path.join(__dirname,'../../01-informe/diagramas/generar-diagramas.js'),'utf8');
process.chdir(process.argv[2]||'.');
const corte=base.indexOf("save('fig17'"),bloque=n=>{const i=base.indexOf(`save('${n}'`),j=base.indexOf("\nsave('",i+5);return base.slice(i,j<0?undefined:j)};
// Nombres en lenguaje sencillo para las dos figuras de arquitectura del informe
const simple=(s,pares)=>{for(const [a,b] of pares){if(!s.includes(a))throw 'No está: '+a;s=s.split(a).join(b)}return s};
const comunes=[["'ms-notificaciones'","'Notificaciones'"],["'ms-analítica'","'Analítica'"],["'Núcleo Laravel'","'Núcleo'"],["B(745,604,'HMAC')","B(745,604,'Firma')"]];
const desplegada=simple(bloque('fig17'),[...comunes,["save('fig17'","save('arquitectura-desplegada'"],["Google Cloud · southamerica-west1 (Santiago)","Google Cloud · Santiago de Chile"],["'VM rc-vm-prod · e2-medium · Docker Compose'","'Máquina virtual con contenedores'"],["['Cola y planificador']","['Laravel · PHP']"],["'ms-pronóstico (IA)'","'Pronóstico (IA)'"],["'2. Llama a la API con JWT'","'2. Pide los datos'"],["'Red privada · 5434 y 8001'","'Red privada'"],["['Proxy y HTTPS (443)']","['Conexión segura']"],["['API Gateway']","['Puerta de enlace']"],["['HTTPS con ACM']","['Distribuye la web']"],["['SPA de React']","['Guarda la web']"]]);
const prevista=simple(bloque('fig28'),[["'ms-notificaciones'","'Notificaciones'"],["'ms-analítica'","'Analítica'"],["'Núcleo Laravel'","'Núcleo'"],["'HMAC'","'Firma'"],["save('fig28'","save('arquitectura-prevista'"],["'Compute Engine · VM (rehost con Docker)'","'Máquina virtual con contenedores'"],["['Queue y Scheduler']","['Laravel · PHP']"],["'ms-pronóstico'","'Pronóstico'"],["['IA · escala a cero']","['Inteligencia artificial']"],["'Red privada: series y su base'","'Red privada'"],["'Lectura con IAM'","'Lee el modelo'"],["['API Gateway']","['Puerta de enlace']"],["['TLS automático','Let’s Encrypt']","['Conexión segura']"],["'Cloud Run · Serverless'","'Cloud Run'"],["['Imágenes Docker','etiquetadas']","['Imágenes con versión']"],["['Deployment y Service']","['Práctica temporal']"]]);

const nuevas=`
const TEAL='#0D9488';
const paso=(x,y,n,c)=>{out+='<circle cx="'+x+'" cy="'+y+'" r="19" fill="'+c+'"/>'+T(x,y+7,n,{s:20,w:700,c:'#fff',a:'middle'})};
save('estrategias',1100,690,()=>{
 const col=(x,n,t,cu,def,c,f)=>{zone(x,20,340,650,'','',f,c);paso(x+34,56,n,c);T;out+=T(x+64,52,t,{s:22,w:700,c})+T(x+64,75,cu,{s:16,w:600});def.forEach((d,i)=>out+=T(x+20,112+i*22,d,{s:16.5}))};
 col(15,1,'Refactor','Noviembre de 2026',['Se rediseñó una parte del sistema','antes de llevarlo a la nube.'],'#B0833A','#FBF7EF');
 col(380,2,'Rehost','20 de diciembre de 2026',['Se trasladó sin cambios importantes','a una máquina virtual.'],GCP,'#F3F8FF');
 col(745,3,'Replatform','20 y 21 de diciembre de 2026',['Se cambió la plataforma donde','funciona, con ajustes pequeños.'],AWS,'#FFF8EE');
 const L=(x,y,ic,n,s)=>H(x+15,y,310,84,ic,n,s,{is:40,s:19});
 L(15,165,'c:chart-column:0D9488','Analítica',['Servicio y base propios']);L(15,263,'c:brain-circuit:1A73E8','Pronóstico',['Servicio y base propios']);L(15,361,'c:bell-ring:7C3AED','Notificaciones',['Servicio y base propios']);
 L(380,165,'l:laravel','Núcleo',['Pedidos, caja e inventario']);L(380,263,'l:kong-icon','Kong y Caddy',['Entrada y conexión segura']);L(380,361,'c:blocks:0D9488','Analítica y notificaciones',['Sin cambios en su código']);L(380,459,'l:postgresql','Bases de datos',['PostgreSQL, MongoDB y Redis']);L(380,557,'s:minio:C72E49','Archivos',['MinIO']);
 L(745,165,'l:react','Aplicación web',['Pasó a Amazon S3 y CloudFront']);L(745,263,'c:brain-circuit:1A73E8','Pronóstico',['Pasó a Cloud Run']);
});
save('linea-de-tiempo',1100,660,()=>{
 const d=[[15,'20 de diciembre','Base del sistema',GCP,'#F3F8FF',[['c:network:1A73E8','Proyecto, red y dominio'],['c:package:1A73E8','Publicación de imágenes'],['c:server:1A73E8','Máquina virtual y bases'],['c:brain-circuit:1A73E8','Pronóstico en Cloud Run'],['c:shield-check:1A73E8','Seguridad y alertas']]],
  [380,'21 de diciembre','Segunda plataforma',AWS,'#FFF8EE',[['c:lock:E07B00','Verificación de HTTPS'],['c:cloud-upload:E07B00','Aplicación web en AWS'],['c:arrow-left-right:E07B00','Cambio de dirección'],['c:gauge:E07B00','Inicio de mediciones']]],
  [745,'22 de diciembre','Comprobación',TEAL,'#F0FBF8',[['c:chart-line:0D9488','Pruebas de carga'],['c:credit-card:0D9488','Registro con pago'],['c:rotate-ccw:0D9488','Recuperación y reversión'],['c:coins:0D9488','Registro de costos']]]];
 out+='<path d="M40 50H1050" stroke="'+NAVY+'" stroke-width="4"/><path d="M1050 38L1076 50L1050 62z" fill="'+NAVY+'"/>';
 d.forEach(([x,f,t,c,bg,ev],k)=>{out+='<circle cx="'+(x+170)+'" cy="50" r="15" fill="#fff" stroke="'+c+'" stroke-width="7"/>';zone(x,95,340,545,'','',bg,c);out+=T(x+170,130,f,{s:22,w:700,c,a:'middle'})+T(x+170,155,t,{s:17,w:600,a:'middle'});ev.forEach(([ic,n],i)=>H(x+15,175+i*91,310,76,ic,n,[],{is:36,s:18}))});
});
save('cambio-de-la-web',1100,520,()=>{
 [[15,1,'Antes','Solo la máquina virtual','#475569','#F8FAFC'],[380,2,'Durante','Ambas copias funcionan',AWS,'#FFF8EE'],[745,3,'Después','CloudFront atiende la web',TEAL,'#F0FBF8']].forEach(([x,n,t,s,c,bg],k)=>{
  zone(x,20,340,480,'','',bg,c);paso(x+34,56,n,c);out+=T(x+64,52,t,{s:22,w:700,c})+T(x+64,75,s,{s:16.5,w:600});
  H(x+50,105,240,80,'c:monitor-smartphone:C8963E','Usuarios',[],{c:GOLD});
  if(k<2)A([[x+170,185],[x+170,250]]);
  if(k<2)H(x+30,250,280,85,'c:server:475569','Máquina virtual',['Copia original']);
  if(k==1){A([[x+290,145],[x+325,145],[x+325,417],[x+310,417]],{c:AWS});H(x+30,375,280,85,'l:aws-cloudfront','CloudFront',['Copia nueva en AWS'])}
  if(k==2){A([[x+170,185],[x+170,250]],{c:AWS});H(x+30,250,280,85,'l:aws-cloudfront','CloudFront',['Copia nueva en AWS']);out+='<g opacity=".75">';H(x+30,375,280,85,'c:server:475569','Máquina virtual',['Copia de respaldo']);out+='</g>'}
 });
});
save('matriz-de-riesgos',1100,625,()=>{
 // nivel = probabilidad x impacto: hasta 2 bajo, 3 o 4 medio, desde 6 alto
 const N=v=>v>=6?['Alto','#B42318','#FDE7E4']:v>=3?['Medio','#8A5A00','#FFF3D1']:['Bajo','#1B7A43','#E6F6EC'];
 const r={'2,2':[['R1','Corte al publicar'],['R7','Cuentas de demostración']],'1,3':[['R2','Pérdida de datos'],['R8','Cuentas propietarias']],'2,3':[['R3','Caída del servidor']],'2,1':[['R4','Servicio secundario']],'1,2':[['R5','Web en AWS']],'3,3':[['R6','Fin del periodo gratuito']]};
 [[3,'Alta'],[2,'Media'],[1,'Baja']].forEach(([p,n],i)=>{const y=20+i*172;out+=T(150,y+78,n,{s:20,w:700,c:NAVY,a:'end'})+T(150,y+102,'('+p+')',{s:17,a:'end'});
  [1,2,3].forEach((m,j)=>{const x=170+j*305,[t,c,bg]=N(p*m);out+='<rect x="'+x+'" y="'+y+'" width="297" height="164" rx="12" fill="'+bg+'" stroke="'+c+'" stroke-width="1.6"/>'+T(x+16,y+30,t+' ('+p*m+')',{s:18,w:700,c});
   (r[p+','+m]||[]).forEach(([k,d],q)=>{const v=y+46+q*56;out+='<rect x="'+(x+12)+'" y="'+v+'" width="273" height="48" rx="10" fill="#fff" stroke="#CBD5E1" stroke-width="1.6"/>'+T(x+26,v+31,k,{s:19,w:700,c:NAVY})+T(x+64,v+31,d,{s:17.5,w:600})})})});
 ['Bajo (1)','Medio (2)','Alto (3)'].forEach((t,j)=>out+=T(170+j*305+148,560,t,{s:20,w:700,c:NAVY,a:'middle'}));
 out+=T(623,600,'Impacto',{s:20,w:600,a:'middle'})+'<g transform="translate(40 274) rotate(-90)">'+T(0,0,'Probabilidad',{s:20,w:600,a:'middle'})+'</g>';
});
save('costos',1100,430,()=>{
 const f=[['Máquina virtual',119.9,'S/ 119,9'],['Disco de 30 GB',14.9,'S/ 14,9'],['Tráfico de red',2.2,'S/ 2,2'],['Otros servicios',1.5,'S/ 1 a 2'],['Copias del disco',1.0,'S/ 1,0']],x0=235,k=6;
 for(let v=0;v<=120;v+=30){out+='<path d="M'+(x0+v*k)+' 20V355" stroke="'+(v?'#E2E8F0':'#64748B')+'" stroke-width="'+(v?1:1.5)+'"/>'+T(x0+v*k,382,v,{s:16,a:'middle'})}
 f.forEach(([n,v,e],i)=>{const y=38+i*64,w=Math.max(v*k,5),r=Math.min(4,w/2);out+=T(x0-14,y+25,n,{s:18,w:600,c:NAVY,a:'end'})+'<path d="M'+x0+' '+y+'H'+(x0+w-r)+'Q'+(x0+w)+' '+y+' '+(x0+w)+' '+(y+r)+'V'+(y+36-r)+'Q'+(x0+w)+' '+(y+36)+' '+(x0+w-r)+' '+(y+36)+'H'+x0+'z" fill="'+GCP+'"/>'+T(x0+w+10,y+25,e,{s:18,w:600,c:NAVY})});
 out+=T(x0+60*k,412,'Soles por cada 30 días',{s:17,a:'middle'});
});`;
eval(base.slice(0,corte)+prevista+desplegada+nuevas);
