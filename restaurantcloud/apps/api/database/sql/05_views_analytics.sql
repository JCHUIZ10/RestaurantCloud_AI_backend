-- ==============================================================================
-- RESTAURANTCLOUD AI — SCRIPT 05: VISTAS ANALÍTICAS Y DE SUPERVISIÓN SANEADAS
-- Motor: PostgreSQL 16
-- Modelado Canónico: Sobre pedido, pedido_item, local_id y empresa_id
-- ==============================================================================

SET client_encoding = 'UTF8';

-- 1. SUPERVISIÓN CONSOLIDADA DE TENANTS SAAS (CU-SAAS-01)
CREATE OR REPLACE VIEW v_saas_tenants_resumen WITH (security_invoker = true) AS
SELECT 
    e.id AS empresa_id,
    e.razon_social,
    e.tipo_identidad_fiscal,
    e.ruc,
    e.correo_contacto,
    e.telefono,
    p.id AS plan_id,
    p.nombre AS plan_nombre,
    (SELECT COUNT(*) FROM local l WHERE l.empresa_id = e.id AND l.estado = 'activo')::INT AS locales_activos_conteo,
    s.estado AS estado_suscripcion,
    s.dias_gracia_restantes,
    s.fecha_corte_gracia,
    s.fecha_fin_periodo,
    pg.origen_pago AS ultimo_origen_pago,
    pg.monto AS ultimo_pago_monto,
    pg.fecha AS ultimo_pago_fecha,
    e.fecha_registro,
    s.es_prueba
FROM empresa e
JOIN plan p ON p.id = e.plan_id
LEFT JOIN suscripcion s ON s.id = e.ultima_suscripcion_id
LEFT JOIN LATERAL (
    SELECT origen_pago, monto, fecha 
    FROM pago 
    WHERE empresa_id = e.id 
    ORDER BY fecha DESC 
    LIMIT 1
) pg ON true;

-- 2. CURVA HORARIA DE VENTAS Y PICOS ALMUERZO/CENA (CU-ADMIN-13)
CREATE OR REPLACE VIEW v_analitica_ventas_horarias WITH (security_invoker = true) AS
SELECT
    p.local_id,
    DATE(p.created_at) AS fecha,
    EXTRACT(HOUR FROM p.created_at)::INT AS hora,
    CASE 
        WHEN EXTRACT(HOUR FROM p.created_at) BETWEEN 12 AND 15 THEN 'almuerzo'
        WHEN EXTRACT(HOUR FROM p.created_at) BETWEEN 19 AND 22 THEN 'cena'
        ELSE 'resto_jornada'
    END AS franja_horaria,
    COUNT(DISTINCT p.id)::INT AS total_pedidos,
    COALESCE(SUM(c.total), 0) AS facturacion_bruta,
    COALESCE(SUM(c.base_imponible), 0) AS base_imponible,
    COALESCE(SUM(c.igv), 0) AS igv,
    ROUND(COALESCE(AVG(c.total), 0), 2) AS ticket_promedio
FROM pedido p
JOIN comprobante c ON c.pedido_id = p.id AND c.estado = 'emitido'
WHERE p.estado = 'cobrado'
GROUP BY p.local_id, DATE(p.created_at), EXTRACT(HOUR FROM p.created_at);

-- 3. MENÚ ENGINEERING & MATRIZ DE 4 CUADRANTES (CU-ADMIN-13)
CREATE OR REPLACE VIEW v_menu_engineering_cuadrantes WITH (security_invoker = true) AS
WITH metricas_plato AS (
    SELECT 
        pr.local_id,
        pr.id AS producto_id,
        pr.nombre AS producto_nombre,
        cat.nombre AS categoria_nombre,
        pr.precio,
        pr.costo_estandar,
        (pr.precio - pr.costo_estandar) AS margen_contribucion_unitario,
        COALESCE(SUM(pi.cantidad), 0)::INT AS unidades_vendidas,
        COALESCE(SUM(pi.cantidad * pr.precio), 0) AS total_facturado
    FROM producto pr
    JOIN categoria_producto cat ON cat.id = pr.categoria_id
    LEFT JOIN pedido_item pi ON pi.producto_id = pr.id AND pi.estado = 'entregado'
    LEFT JOIN pedido ped ON ped.id = pi.pedido_id AND ped.estado = 'cobrado'
    WHERE pr.activo = true
    GROUP BY pr.local_id, pr.id, pr.nombre, cat.nombre, pr.precio, pr.costo_estandar
),
umbrales_local AS (
    SELECT
        local_id,
        COALESCE(AVG(unidades_vendidas), 0) AS media_popularidad,
        COALESCE(AVG(margen_contribucion_unitario), 0) AS media_rentabilidad
    FROM metricas_plato
    GROUP BY local_id
)
SELECT 
    mp.local_id,
    mp.producto_id,
    mp.producto_nombre,
    mp.categoria_nombre,
    mp.precio,
    mp.costo_estandar,
    mp.margen_contribucion_unitario,
    mp.unidades_vendidas,
    mp.total_facturado,
    u.media_popularidad,
    u.media_rentabilidad,
    CASE 
        WHEN mp.unidades_vendidas >= u.media_popularidad AND mp.margen_contribucion_unitario >= u.media_rentabilidad THEN 'ESTRELLA'
        WHEN mp.unidades_vendidas >= u.media_popularidad AND mp.margen_contribucion_unitario < u.media_rentabilidad THEN 'CABALLITO'
        WHEN mp.unidades_vendidas < u.media_popularidad AND mp.margen_contribucion_unitario >= u.media_rentabilidad THEN 'PUZLE'
        ELSE 'REZAGADO'
    END AS cuadrante
FROM metricas_plato mp
JOIN umbrales_local u ON u.local_id = mp.local_id;

-- 4. PRODUCTIVIDAD DEL EQUIPO DE SALÓN Y ROTACIÓN (CU-ADMIN-13)
CREATE OR REPLACE VIEW v_desempeno_mozos_salon WITH (security_invoker = true) AS
SELECT 
    p.local_id,
    u.id AS mozo_id,
    u.nombre AS mozo_nombre,
    DATE(p.created_at) AS fecha,
    COUNT(DISTINCT p.id)::INT AS mesas_atendidas,
    COALESCE(SUM(c.total), 0) AS facturacion_total,
    ROUND(COALESCE(AVG(c.total), 0), 2) AS ticket_promedio,
    ROUND(COALESCE(AVG(EXTRACT(EPOCH FROM (COALESCE(p.precuenta_generada_at, p.updated_at) - p.created_at)) / 60), 0))::INT AS minutos_permanencia_promedio,
    COUNT(DISTINCT p.id) FILTER (WHERE EXISTS (SELECT 1 FROM pedido_item pi WHERE pi.pedido_id = p.id AND pi.numero_ronda > 1))::INT AS mesas_con_upselling,
    COALESCE(COUNT(pa.id), 0)::INT AS anulaciones_registradas
FROM usuario u
JOIN pedido p ON p.mozo_id = u.id AND p.estado = 'cobrado'
LEFT JOIN comprobante c ON c.pedido_id = p.id AND c.estado = 'emitido'
LEFT JOIN pedido_anulacion pa ON pa.pedido_id = p.id
WHERE u.rol = 'mozo'
GROUP BY p.local_id, u.id, u.nombre, DATE(p.created_at);

-- 6. HISTORIAL DINÁMICO DE CONSUMO POR COMENSAL (CU-CAJA-03)
CREATE OR REPLACE VIEW vw_cliente_resumen_consumo WITH (security_invoker = true) AS
SELECT 
    cl.empresa_id,
    cl.id AS cliente_id,
    cl.tipo_documento,
    cl.numero_documento,
    cl.nombre_identificativo,
    COUNT(comp.id)::INT AS total_visitas,
    COALESCE(SUM(comp.total), 0) AS gasto_acumulado,
    ROUND(COALESCE(AVG(comp.total), 0), 2) AS ticket_promedio,
    MAX(comp.fecha) AS ultima_visita
FROM cliente cl
JOIN empresa c ON c.id = cl.empresa_id
LEFT JOIN comprobante comp ON comp.cliente_id = cl.id AND comp.estado = 'emitido'
GROUP BY cl.empresa_id, cl.id, cl.tipo_documento, cl.numero_documento, cl.nombre_identificativo;


-- 7. DETALLE DE ANULACIONES CON LOS NOMBRES RESUELTOS (CU-ADMIN-12)
-- security_invoker: la vista aplica la RLS de quien consulta, no la de su propietario.
CREATE OR REPLACE VIEW v_pedido_anulacion_detalle WITH (security_invoker = true) AS
SELECT
    pa.*,
    mozo.nombre AS mozo_nombre,
    anulador.nombre AS anulador_nombre,
    revisor.nombre AS revisor_nombre,
    cat.nombre AS categoria_nombre,
    l.nombre AS local_nombre
FROM pedido_anulacion pa
LEFT JOIN usuario mozo ON mozo.id = pa.mozo_id
LEFT JOIN usuario anulador ON anulador.id = pa.anulado_por
LEFT JOIN usuario revisor ON revisor.id = pa.revisado_por
LEFT JOIN producto prod ON prod.id = pa.producto_id
LEFT JOIN categoria_producto cat ON cat.id = prod.categoria_id
LEFT JOIN local l ON l.id = pa.local_id;
