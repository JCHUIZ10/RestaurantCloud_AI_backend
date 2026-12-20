import sys,re,zipfile,html
sys.path.insert(0,'s2')
from lib import *
SRC='s5/final5.docx'
z,x=load(SRC); ch=children(x); P=[x[s:e] for s,e,n in ch]
esc=lambda t: html.escape(t,quote=False)
def find(pref,style=None):
    m=[i for i,p in enumerate(P) if ch[i][2]=='w:p' and txt(p).startswith(pref) and (style is None or sty(p)==style)]; assert len(m)==1,(pref,m); return m[0]
iPH=find('[POR REDACTAR] Una sola matriz'); iCap=find('Tabla 2 Requerimientos','Descripcin'); iBody=find('El núcleo transaccional mantiene')
iT3=find('Tabla 3 Matriz','Descripcin')
RP='<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/></w:rPr>'
def run(t,b=False): return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>%s</w:rPr><w:t xml:space="preserve">%s</w:t></w:r>'%('<w:b/>' if b else '',esc(t))
def ref(name,shown):
    f=lambda k:'<w:r>%s<w:fldChar w:fldCharType="%s"/></w:r>'%(RP,k)
    return f('begin')+'<w:r>%s<w:instrText xml:space="preserve"> REF %s \\h </w:instrText></w:r>'%(RP,name)+f('separate')+'<w:r>%s<w:t>%s</w:t></w:r>'%(RP,shown)+f('end')
ppr=re.search(r'<w:pPr>.*?</w:pPr>',P[iBody],re.S).group(0)
def para(*runs): return '<w:p>%s%s</w:p>'%(ppr,''.join(runs))
# ---- datos
G=lambda t:('G',t)
R=lambda *a:('R',)+a
ROWS=[
G('Requerimientos funcionales (RF01 a RF39)'),
R('RF01','Autenticación y selección de sede','HU001 / CU-AUTH-01','POST /api/v1/auth/login; POST /auth/seleccionar-cuenta','JwtServiciosTest; ActivacionCuentaTest; CP-AUTH-01 a 04','Implementado'),
R('RF02','Recuperación de credenciales','HU002 / CU-AUTH-02','POST /auth/password/solicitar-otp, /verificar-otp y /restablecer','RecuperacionPasswordTest; RecuperacionPasswordMailTest','Implementado'),
R('RF03','Registro y onboarding de restaurante','HU006 / CU-PROP-01','POST /public/registro/iniciar, /verificar-otp y /completar','RegistroOnboardingTest; CP-PROP-01 a 03','Implementado'),
R('RF04','Gestión de suscripción y cambio de plan','HU007, HU008 / CU-PROP-02, CU-PROP-03','GET /propietario/suscripcion; POST /suscripcion/simular-upgrade, /ejecutar-upgrade y /programar-cambio','SuscripcionCobrosTest; CambioPlanTest; SuscripcionRegistroTest; CP-PROP-04','Implementado'),
R('RF05','Supervisión global de restaurantes (SaaS)','HU004 / CU-SAAS-01','GET /saas/tenants; GET /saas/tenants/{id}','SaasTenantControllerTest; CP-SAAS-01','Implementado'),
R('RF06','Alta manual de clientes corporativos B2B','HU004 / CU-SAAS-01','POST /saas/tenants/alta-manual','TenantProvisioningAltaManualTest','Implementado'),
R('RF07','Suspensión y baja formal conforme a ley','HU005 / CU-SAAS-02','POST /saas/tenants/{id}/suspender y /reactivar','SaasTenantControllerTest','Parcial: suspensión y reactivación; la baja definitiva no está implementada'),
R('RF08','Gestión de locales y administradores','HU009, HU010 / CU-PROP-04, CU-PROP-05','/propietario/locales; /propietario/administradores','LocalTest; LocalServiceTest; AdministradorTest; CP-SEDES-01 a 06','Implementado'),
R('RF09','Configuración del plano de salón y mesas','HU012 / CU-ADMIN-01','/admin/pisos; POST /admin/pisos/{id}/mesas','PlanoMesasTest; CP-MESAS-01 a 03','Implementado'),
R('RF10','Monitor de estado de salón en tiempo real','HU029 / CU-MOZO-01','GET /mozo/plano; GET /notificaciones/stream (SSE)','MozoCoreOperativoTest; smoke-notificaciones.sh','Implementado'),
R('RF11','Fusión y división de mesas','HU032 / CU-MOZO-04','POST /mozo/mesas/unir; POST /mozo/mesas/{id}/separar','MozoMesasUnionTest; CP-MOZO-03','Implementado'),
R('RF12','Toma de pedidos y comanda móvil','HU030, HU031 / CU-MOZO-02','POST /mozo/mesas/{id}/pedidos','MozoCoreOperativoTest; CP-MOZO-02','Implementado'),
R('RF13','Anulación autónoma de órdenes en salón','HU034 / CU-MOZO-06','POST /mozo/mesas/{id}/items/{itemId}/anular; POST /mozo/mesas/{id}/anular-comanda','MozoAnulacionAuditoriaTest; AdminAnulacionesTest; CP-MOZO-04','Implementado'),
R('RF14','Visualización de cocina (monitor KDS)','HU038 / CU-COCINA-01','GET /cocina/comandas','CocinaComandasTransicionesTest; CP-COCINA-01','Implementado'),
R('RF15','Semáforo de tiempos de preparación','HU027 / CU-ADMIN-18','GET y PUT /admin/configuracion-kds; GET /cocina/configuracion','ConfiguracionKdsAdminTest; CP-PARAM-02','Implementado'),
R('RF16','Control de pase y despacho de platos','HU039 / CU-COCINA-02','PATCH /cocina/items/{id}/estado; POST /cocina/items/{id}/deshacer; POST /cocina/pedidos/{id}/despachar','CocinaComandasTransicionesTest; CocinaConsolidadoTandasTest; CP-COCINA-02 a 04','Implementado'),
R('RF17','Parada de cocina por anulación','HU042 / CU-COCINA-05','Evento de anulación por Outbox hacia ms-notificaciones (SSE)','MozoAnulacionAuditoriaTest; EventosOutboxPublicacionTest','Implementado; prueba manual pendiente'),
R('RF18','Declaración de platos agotados (quiebres)','HU041 / CU-COCINA-04','POST /cocina/productos/{id}/marcar-agotado, /resolver-fuego y /reactivar','CocinaDisponibilidadQuiebresTest; CP-COCINA-05','Implementado'),
R('RF19','Sustitución de platos en mesa','HU035 / CU-MOZO-07','GET /mozo/mesas/{id}/items/{itemId}/catalogo-sustitucion; POST .../sustituir','MozoQuiebreSustitucionTest','Implementado'),
R('RF20','Gestión y recepción de reservas','HU033, HU021 / CU-MOZO-05, CU-ADMIN-10','/mozo/reservas; /admin/reservas/politicas','MozoReservasTest; PoliticasReservaAdminTest; HorarioExcepcionReservasTest','Implementado'),
R('RF21','Precuenta digital en mesa','HU036 / CU-MOZO-08','GET /mozo/mesas/{id}/precuenta','MozoCoreOperativoTest; CP-MOZO-05','Implementado'),
R('RF22','Subdivisión de comanda en mesa','HU037 / CU-MOZO-09','POST /mozo/mesas/{id}/dividir-cuenta','MozoDividirCuentaBoletaLimiteTest; MozoDividirCuentaMontoMinimoTest; MozoDividirCuentaPromocionTest','Implementado'),
R('RF23','Apertura de turno de caja','HU043 / CU-CAJA-01','POST /caja/apertura','CajaCoreOperativoTest; CP-CAJA-01 y 02','Implementado'),
R('RF24','Cobro y liquidación de cuentas','HU044, HU045 / CU-CAJA-02, CU-CAJA-03','GET /caja/mesas/{id}/cuenta; POST /caja/cobrar','CobroFiscalComprobanteTest; CP-CAJA-03','Implementado'),
R('RF25','Emisión de comprobantes electrónicos con QR','HU045 / CU-CAJA-03','POST /caja/cobrar','CobroFiscalComprobanteTest; CajaCorrelativoPorLocalTest','Implementado'),
R('RF26','Anulación de comprobantes con nota de crédito','HU046 / CU-CAJA-04','POST /caja/comprobantes/{id}/nota-credito','MermasYNotaCreditoStockTest','Implementado'),
R('RF27','Cierre de turno y arqueo Z oficial','HU047, HU025 / CU-CAJA-05, CU-ADMIN-15','POST /caja/cierre; GET /caja/ultimo-reporte-z','CajaCoreOperativoTest; CP-CAJA-04 a 06','Implementado'),
R('RF28','Flujo de caja y gastos operativos','HU024 / CU-ADMIN-14','GET /admin/finanzas/flujo-caja; POST /admin/finanzas/gastos','AdminFlujoCajaTest','Implementado'),
R('RF29','Catálogo de insumos y factores de conversión','HU014 / CU-ADMIN-03','/admin/insumos','InsumoTest; CP-INV-02','Implementado'),
R('RF30','Recetas obligatorias por producto','HU015 / CU-ADMIN-04','GET y PUT /admin/productos/{id}/receta','RecetaTest; CP-INV-01','Implementado'),
R('RF31','Deducción automática de stock por receta','HU040 / CU-COCINA-03','PATCH /cocina/items/{id}/estado','CocinaStockDeduccionTest; CP-COCINA-02','Implementado'),
R('RF32','Registro de compras a proveedores','HU016, HU017 / CU-ADMIN-05, CU-ADMIN-06','/admin/proveedores; POST /admin/compras','FichaCompraTest; ProveedorTest; CP-INV-03','Implementado'),
R('RF33','Consulta pública de carta digital por QR','HU048 / CU-CLIENTE-01','GET /public/locales/{slug}/carta','CartaPublicaTest; CP-PUB-01','Implementado'),
R('RF34','Visor digital de comprobantes para el cliente','HU049 / CU-CLIENTE-02','GET /public/comprobantes/{token} y /{token}/pdf','ComprobantePublicoPdfTest; CP-PUB-02','Implementado'),
R('RF35','Reportes de ventas y Menú Engineering','HU023 / CU-ADMIN-13','GET /analitica/ventas/resumen, /ventas/por-hora y /productos/ranking','pytest de ms-analitica; smoke-analitica.sh; CP-06','Implementado'),
R('RF36','Reporte de rendimiento de personal','HU023 / CU-ADMIN-13','GET /analitica/personal/desempeno','pytest de ms-analitica; smoke-analitica.sh; CP-06','Implementado'),
R('RF37','Panel de notificaciones reactivas','HU003 / CU-TRANS-01','GET /notificaciones; GET /notificaciones/no-leidas/total; GET /notificaciones/stream','Vitest de ms-notificaciones; smoke-notificaciones.sh','Implementado'),
R('RF38','Predicción de demanda con IA','HU011 / CU-PROP-08','POST /admin/pronosticos; GET /propietario/pronosticos','PronosticoReposicionTest; pytest de ms-pronostico y rc_pronostico; smoke-pronostico.sh','Implementado'),
R('RF39','Recomendación inteligente de compras','HU018 / CU-ADMIN-07','GET /admin/pronosticos/ultimo; PATCH /admin/reposiciones/{id}','PronosticoReposicionTest; ReposicionCalculoTest; ReposicionExportacionNotaPreciosTest','Implementado'),
G('Requerimientos no funcionales (RNF01 a RNF11)'),
R('RNF01','Aislamiento de datos multi-tenant (RLS)','Transversal','Rol rc_app sin BYPASSRLS; 04_rls_security.sql','RlsAislamientoTest; AislamientoEntreEmpresasTest; ContextoBdTest','Implementado'),
R('RNF02','Latencia de comunicación en tiempo real','Transversal','GET /notificaciones/stream (SSE)','smoke-notificaciones.sh; entrega entre 0,6 s y 3 s (Tabla 5)','Implementado'),
R('RNF03','Rendimiento y tiempos de respuesta','Transversal','Consultas operativas de la API REST','Reportes por debajo de 0,1 s (Tabla 5); prueba de carga con p95 pendiente (8.4)','Parcial: falta la prueba de carga'),
R('RNF04','Seguridad de contraseñas y sesiones','HU001, HU002','POST /auth/login; POST /auth/logout','JwtServiciosTest; RecuperacionPasswordTest','Implementado'),
R('RNF05','SSE como canal de notificaciones en tiempo real','HU003, HU029','GET /notificaciones/stream','Vitest de ms-notificaciones; smoke-notificaciones.sh','Implementado'),
R('RNF06','Accesibilidad visual y ergonomía','Transversal','Interfaz React (relación de contraste 4.5:1)','Sin medición automatizada de contraste','Parcial: falta verificar'),
R('RNF07','Política cero papel y comprobantes digitales','HU045, HU049','GET /public/comprobantes/{token}','ComprobantePublicoPdfTest','Implementado'),
R('RNF08','Protección de datos personales (Ley N.° 29733)','HU049 / CU-CLIENTE-02','Acceso a comprobantes solo por token de alta entropía','ComprobantePublicoPdfTest','Implementado'),
R('RNF09','Concurrencia transaccional en comprobantes (ACID)','HU045 / CU-CAJA-03','POST /caja/cobrar','CajaCorrelativoPorLocalTest; CobroFiscalComprobanteTest','Implementado'),
R('RNF10','Arquitectura monolítica modular API-First','Transversal','Kong /api/v1/*; Caddy','smoke-gateway.sh (138 comprobaciones); verificar-despliegue.sh (413)','Implementado'),
R('RNF11','Pasarela de pagos SaaS mediante Stripe','HU006, HU007, HU008','POST /public/webhooks/stripe; /propietario/suscripcion/metodo-pago','SuscripcionCobrosTest; CambioPlanTest','Implementado'),
G('Requerimientos técnicos de la Unidad II (RT-01 a RT-05, que agrupan los RF-01 a RF-03, RF-05, RF-09 y RF-10 de la Tabla 3; los demás están en RF35 a RF39)'),
R('RT-01','Autenticación de servicios con JWT RS256 y gateway','Transversal','POST /auth/token-servicios; Kong 3.9.1','JwtServiciosTest; smoke-gateway.sh','Implementado'),
R('RT-02','Publicación asíncrona de eventos (Outbox)','Transversal','outbox:despachar-eventos; POST /interno/eventos','EventosOutboxPublicacionTest; EventosOutboxEntregaTest; EventosOutboxResilienciaTest','Implementado'),
R('RT-03','Series continuas y generador sintético','Transversal','GET /interno/series/ventas-diarias; python -m app.sinteticos','pytest de ms-analitica; smoke-analitica.sh','Implementado'),
R('RT-04','Empaquetado Docker y entorno QA unificado','Transversal','docker-compose.prod.yml; scripts/qa.sh','verificar-despliegue.sh (413 comprobaciones)','Implementado'),
R('RT-05','Registro de imágenes, Cloud Run y laboratorio GKE','Transversal','Artifact Registry; Cloud Run; GKE','Sin ejecución en GCP todavía (etapa 8.2)','Pendiente de despliegue'),
]
W=[700,1400,1100,1850,2154,1300]; assert sum(W)==8504
def cell(w,t,hdr=False,span=None,shade=None,bold=False):
    tcpr='<w:tcW w:w="%d" w:type="dxa"/>'%w
    if span: tcpr+='<w:gridSpan w:val="%d"/>'%span
    if hdr: tcpr+='<w:tcBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="111827"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="111827"/></w:tcBorders>'
    if shade: tcpr+='<w:shd w:val="clear" w:color="auto" w:fill="%s"/>'%shade
    tcpr+='<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tcMar>'
    b='<w:b/>' if (hdr or bold) else ''
    return '<w:tc><w:tcPr>%s</w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>%s<w:sz w:val="%d"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r></w:p></w:tc>'%(tcpr,b,18 if not hdr else 19,esc(t))
def tr(cs,hdr=False):
    return '<w:tr><w:trPr><w:cantSplit/>%s<w:jc w:val="center"/></w:trPr>%s</w:tr>'%('<w:tblHeader/>' if hdr else '',''.join(cs))
rowsx=[tr([cell(W[i],h,hdr=True) for i,h in enumerate(['ID','Requerimiento','Historia de usuario / caso de uso','Endpoint principal','Prueba y evidencia','Estado'])],hdr=True)]
for r in ROWS:
    if r[0]=='G': rowsx.append(tr([cell(sum(W),r[1],span=6,shade='E7E6E6',bold=True)]))
    else: rowsx.append(tr([cell(W[i],v) for i,v in enumerate(r[1:])]))
TBL='<w:tbl><w:tblPr><w:tblW w:w="8504" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="10" w:type="dxa"/><w:right w:w="10" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid>%s</w:tblGrid>%s</w:tbl>'%(''.join('<w:gridCol w:w="%d"/>'%w for w in W),''.join(rowsx))
# caption
bm_id=max(int(i) for i in re.findall(r'<w:bookmarkStart w:id="(\d+)"',x))+1
c=re.sub(r' w14:paraId="[^"]*"| w14:textId="[^"]*"','',P[iCap])
c=re.sub(r'<w:bookmarkStart w:id="\d+" w:name="_Toc\d+"/>','',c)
c=re.sub(r'<w:bookmarkEnd w:id="(\d+)"/>',lambda m:m.group(0),c)
m=re.search(r'<w:bookmarkStart w:id="(\d+)" w:name="_Ref700000002"/>',c); oid=m.group(1)
c=c.replace('w:id="%s" w:name="_Ref700000002"'%oid,'w:id="%d" w:name="_Ref700000200"'%bm_id).replace('<w:bookmarkEnd w:id="%s"/>'%oid,'<w:bookmarkEnd w:id="%d"/>'%bm_id)
# remove orphan bookmarkEnd of the _Toc
ids=re.findall(r'<w:bookmarkEnd w:id="(\d+)"/>',c)
for i in ids:
    if i!=str(bm_id): c=c.replace('<w:bookmarkEnd w:id="%s"/>'%i,'')
c=c.replace('Requerimientos Funcionales del Sistema','Matriz de trazabilidad final de requerimientos de las tres unidades')
c=c.replace('<w:pStyle w:val="Descripcin"/>','<w:pStyle w:val="Descripcin"/><w:keepNext/>')
assert 'Matriz de trazabilidad final' in c
i3=P[iT3]; m3=re.search(r'w:name="(_Ref\d+)"',i3).group(1)
INTRO=para(run('La '),ref('_Ref700000200','Tabla 8'),run(' reúne en una sola matriz los requerimientos de las tres unidades. Cada requerimiento funcional (RF01 a RF39) y no funcional (RNF01 a RNF11) se enlaza con su historia de usuario y caso de uso del Capítulo III, el endpoint principal que lo atiende, las pruebas que lo verifican y su estado actual. Las pruebas se identifican por el nombre de la clase PHPUnit, por el código de caso de prueba del Capítulo VIII (CP-…) o por el script de verificación que las ejecuta. El estado se expresa como implementado, parcial o excluido. Los requerimientos técnicos de la Unidad II, que la '),ref(m3,'Tabla 3'),run(' numeraba como RF-01 a RF-10, se incorporan, los que no son funcionales de negocio, con el prefijo RT para no confundirlos con los RF de la Tabla 2.'))
NOTA=('<w:p><w:pPr><w:spacing w:before="80" w:after="240" w:line="360" w:lineRule="auto"/></w:pPr>'
 +'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:i/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">Nota. </w:t></w:r>'
 +'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="20"/></w:rPr><w:t>Las historias HU013, HU019, HU020, HU026 y HU028 corresponden a funciones de configuración (categorías, personal, horarios, promociones y medios de pago) que respaldan varios requerimientos y no tienen un RF propio. HU022 respalda a RF13. Ningún requerimiento está excluido del alcance. De los 55 requerimientos de la matriz, 51 están implementados (RF17 con la prueba manual pendiente), 3 son parciales (RF07, RNF03 y RNF06) y 1 espera el despliegue en GCP (RT-05).</w:t></w:r></w:p>')
CIERRE=para(run('De los 55 requerimientos de la matriz, 49 están implementados, 4 parciales (RF07, RNF03, RNF06 y RT-05 según el caso) y 1 pendiente de despliegue.'))
out=P[:iPH]+[INTRO,c,TBL,NOTA]+P[iPH+1:]
newx=x[:ch[0][0]]+''.join(out)+x[ch[-1][1]:]
open('s5/new6.xml','w',encoding='utf8').write(newx)
zo=zipfile.ZipFile('s5/pre6.docx','w',zipfile.ZIP_DEFLATED)
for it in z.infolist():
    d=newx.encode('utf8') if it.filename=='word/document.xml' else z.read(it.filename)
    zo.writestr(it,d)
zo.close()
n=[r for r in ROWS if r[0]=='R']
x2=newx.replace('OTP válido solo por 15 minutos','OTP válido solo por 10 minutos'); assert x2!=newx
zr=zipfile.ZipFile(SRC)
zo=zipfile.ZipFile('s5/pre6b.docx','w',zipfile.ZIP_DEFLATED)
for it in zr.infolist(): zo.writestr(it.filename,x2.encode('utf8') if it.filename=='word/document.xml' else zr.read(it.filename))
zo.close()
print(len(n), sum(1 for r in n if r[-1].startswith('Implementado')), [r[0] for r in n if not r[-1].startswith('Implementado')])
