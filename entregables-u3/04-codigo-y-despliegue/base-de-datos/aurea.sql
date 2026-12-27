-- ============================================================================
-- Aurea (RestaurantCloud AI): creación de la base de datos
--
-- Basta con ejecutar este archivo completo, una sola vez, en la base de datos donde se instalará.
-- Es SQL puro. No necesita extensiones, otros archivos ni pasos posteriores: crea las tablas, los
-- usuarios, los permisos y los datos iniciales.
-- Funciona desde PostgreSQL 13. Si algo falla, no queda nada a medias.
--
-- ÍNDICE
--   1. Comprobación previa
--   2. Usuarios
--   3. Sistema principal (esquema public)
--      3.1 Identificadores   3.2 Tablas   3.3 Índices   3.4 Funciones
--      3.5 Disparadores      3.6 Vistas   3.7 Seguridad por filas (RLS)
--   4. Servicio de analítica (esquema analitica)
--   5. Servicio de pronóstico (esquema pronostico)
--   6. Versiones del esquema
--   7. Datos iniciales: planes, administrador y UBIGEO del Perú
--   8. Permisos
--   9. Dueño del sistema
-- ============================================================================
SET client_encoding = 'UTF8';

BEGIN;

SET LOCAL search_path = public;

-- ============================================================================
-- 1. COMPROBACIÓN PREVIA
-- ============================================================================
DO $$
DECLARE
    v text;
BEGIN
    IF current_setting('server_version_num')::int < 130000 THEN
        RAISE EXCEPTION 'Se necesita PostgreSQL 13 o superior. No se modificó nada.';
    END IF;
    SELECT string_agg(schemaname || '.' || tablename, ', ') INTO v FROM pg_tables
    WHERE schemaname IN ('analitica', 'pronostico')
       OR (schemaname = 'public' AND tablename = ANY (ARRAY[
            'plan', 'empresa', 'suscripcion', 'departamento', 'provincia', 'distrito', 'local',
            'usuario', 'suscripcion_suspension', 'pago', 'horario_atencion', 'horario_excepcion',
            'configuracion_kds', 'politicas_reserva', 'piso', 'mesa', 'categoria_producto',
            'proveedor', 'insumo', 'proveedor_insumo_habitual', 'producto', 'producto_insumo',
            'auditoria_stock_ajuste', 'ficha_compra', 'ficha_compra_detalle', 'reserva',
            'reserva_mesa', 'promocion', 'metodo_pago_local', 'pedido', 'pedido_item',
            'pedido_subcuenta', 'pedido_subcuenta_item', 'cliente', 'caja', 'comprobante_serie',
            'comprobante', 'comprobante_item', 'gasto_manual', 'caja_movimiento',
            'auditoria_caja_cierre', 'log_auditoria', 'pedido_anulacion', 'outbox_event',
            'outbox_entrega', 'solicitud_pronostico', 'recomendacion_reposicion', 'archivo',
            'migrations'
       ]));
    IF v IS NOT NULL THEN
        RAISE EXCEPTION 'El sistema ya está instalado en esta base. No se modificó nada. Tablas encontradas: %', v;
    END IF;
END $$;

-- ============================================================================
-- 2. USUARIOS
-- ============================================================================
-- Aquí solo están los hashes de sus claves. Cada servicio trabaja en su propio esquema.
--   rc_app, analitica_app y pronostico_app: los usa la aplicación.
--   aurea_admin: dueño de las tablas, para mantenimiento. No es superusuario.
-- Si quien ejecuta el archivo no puede crear usuarios, se omite este paso y el resto continúa.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rc_app') THEN
        CREATE ROLE rc_app LOGIN PASSWORD 'SCRAM-SHA-256$4096:0JoT6A0QndbwKj5J/ETdgA==$ovSvJyHrR3GpZ2906Tw/N7Fi9IDvFhy28nE2B+pOm40=:YtHw9vgu04AksNXFqcc89LeNnOtHSlqo6tzXXETe4+c=';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'analitica_app') THEN
        CREATE ROLE analitica_app LOGIN PASSWORD 'SCRAM-SHA-256$4096:UWKwwuGejLXAmvf/vXjvWQ==$B7b81w3iP7V/r9fQIq4maqUtSNBSWeVtFO+TaS6QOUc=:fz/gQXgiHYgOeeE9KNls7eIZufoN8zVPzE6645a2hBs=';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pronostico_app') THEN
        CREATE ROLE pronostico_app LOGIN PASSWORD 'SCRAM-SHA-256$4096:TiP+gPVe3lQdnWaizGP0nw==$+PnUfWk//fcvBsY+94+Uy0AS1r7aimpwwVRHhfSCSFY=:/mUHypfqJFCFOylL2jOAIOBkcclNaKY75TfYcfPyJUI=';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aurea_admin') THEN
        CREATE ROLE aurea_admin LOGIN PASSWORD 'SCRAM-SHA-256$4096:F8aX+05Qubg+8p9Pj74qcg==$fjLuBNGoEpEL1UcpAQryRCesMRr9Dl8E3aWdb0668pw=:6u8amwjZIY2F9ws1Jk/qozh38PhAwuZKD7ZYeaR0ncQ=';
    END IF;
    ALTER ROLE analitica_app SET search_path = analitica;
    ALTER ROLE pronostico_app SET search_path = pronostico;
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'No se crearon los usuarios: se usará el usuario actual. La instalación continúa.';
END $$;

-- ============================================================================
-- 3. SISTEMA PRINCIPAL
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 3.1 Identificadores: generador de UUID v8 (RFC 9562), ordenados por fecha de creación
-- ----------------------------------------------------------------------------
CREATE FUNCTION fn_uuid_v8()
RETURNS UUID AS $$
DECLARE
    v_time BIGINT;
    v_bytes BYTEA;
BEGIN
    -- Timestamp Unix en milisegundos
    v_time := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::BIGINT;

    -- 16 bytes criptográficos
    v_bytes := uuid_send(gen_random_uuid());

    -- Inyectar timestamp en los primeros 6 bytes (48 bits)
    v_bytes := set_byte(v_bytes, 0, ((v_time >> 40) & 255)::INT);
    v_bytes := set_byte(v_bytes, 1, ((v_time >> 32) & 255)::INT);
    v_bytes := set_byte(v_bytes, 2, ((v_time >> 24) & 255)::INT);
    v_bytes := set_byte(v_bytes, 3, ((v_time >> 16) & 255)::INT);
    v_bytes := set_byte(v_bytes, 4, ((v_time >> 8) & 255)::INT);
    v_bytes := set_byte(v_bytes, 5, (v_time & 255)::INT);

    -- Fijar versión 8 (0b1000) en el nibble superior del byte 6
    v_bytes := set_byte(v_bytes, 6, ((get_byte(v_bytes, 6) & 15) | 128)::INT);

    -- Fijar variante RFC 9562 (0b10) en los 2 bits superiores del byte 8
    v_bytes := set_byte(v_bytes, 8, ((get_byte(v_bytes, 8) & 63) | 128)::INT);

    RETURN encode(v_bytes, 'hex')::UUID;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- ----------------------------------------------------------------------------
-- 3.2 Tablas
-- ----------------------------------------------------------------------------

-- 3.2.1 Plataforma, empresas y suscripciones

-- Catálogo de Planes de Suscripción (CU-SAAS-03)
CREATE TABLE plan (
    id INT PRIMARY KEY, -- 1: Starter, 2: Pro, 3: Enterprise
    nombre VARCHAR(50) NOT NULL UNIQUE,
    slug VARCHAR(60) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    precio_mensual DECIMAL(10, 2) NOT NULL CHECK (precio_mensual >= 0),
    precio_anual DECIMAL(10, 2) NOT NULL CHECK (precio_anual >= 0),
    max_locales INT NOT NULL CHECK (max_locales >= 1),
    max_pisos INT NOT NULL CHECK (max_pisos >= 1),
    max_mesas INT NOT NULL CHECK (max_mesas >= 1),
    max_usuarios INT NOT NULL CHECK (max_usuarios >= 1),
    incluye_reservas BOOL NOT NULL DEFAULT false,
    incluye_reportes_avanzados BOOL NOT NULL DEFAULT false,
    incluye_asistente_ia BOOL NOT NULL DEFAULT false,
    incluye_prediccion_ia BOOL NOT NULL DEFAULT false,
    activo BOOL NOT NULL DEFAULT true,
    visible_publico BOOL NOT NULL DEFAULT true,
    stripe_product_id VARCHAR(100),
    stripe_price_id_mensual VARCHAR(100),
    stripe_price_id_anual VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tenant Principal: Empresa Gastronómica (CU-PROP-01, CU-SAAS-01)
CREATE TABLE empresa (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    razon_social VARCHAR(150) NOT NULL,
    tipo_identidad_fiscal VARCHAR(10) NOT NULL CHECK (tipo_identidad_fiscal IN ('RUC_20', 'RUC_10')),
    ruc VARCHAR(11) NOT NULL UNIQUE CHECK (ruc ~ '^[0-9]{11}$'),
    correo_contacto VARCHAR(100) NOT NULL,
    telefono VARCHAR(20) NOT NULL,
    plan_id INT NOT NULL REFERENCES plan(id) ON DELETE RESTRICT,
    ultima_suscripcion_id UUID, -- FK agregada posterior a la tabla suscripcion
    estado VARCHAR(30) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'periodo_gracia', 'suspendida', 'pendiente_baja', 'eliminada')),
    origen_alta VARCHAR(30) NOT NULL DEFAULT 'autoservicio_stripe' CHECK (origen_alta IN ('autoservicio_stripe', 'manual_admin')),
    nota_alta TEXT,
    stripe_customer_id VARCHAR(100),
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ciclo de Vida y Dunning de Suscripción Stripe (CU-PROP-02, CU-PROP-03)
CREATE TABLE suscripcion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    plan_id INT NOT NULL REFERENCES plan(id) ON DELETE RESTRICT,
    proximo_plan_id INT REFERENCES plan(id) ON DELETE RESTRICT,
    fecha_inicio TIMESTAMPTZ NOT NULL,
    fecha_fin_periodo TIMESTAMPTZ NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'en_gracia', 'pendiente_ajuste', 'cancelada', 'suspendida')),
    dias_gracia_restantes INT NOT NULL DEFAULT 5 CHECK (dias_gracia_restantes BETWEEN 0 AND 5),
    fecha_corte_gracia TIMESTAMPTZ,
    ultimo_error_cobro TEXT,
    reintentos_stripe_conteo INT NOT NULL DEFAULT 0,
    recursos_conciliados BOOL NOT NULL DEFAULT false,
    config_downgrade JSONB,
    ciclo_facturacion VARCHAR(10) NOT NULL DEFAULT 'mensual' CHECK (ciclo_facturacion IN ('mensual', 'anual')),
    es_prueba BOOLEAN NOT NULL DEFAULT false, -- Prueba gratuita del alta manual: al vencer se suspende sin cobrar
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Catálogo Maestro de Ubicación Geográfica Nacional (UBIGEO INEI / SUNAT)
CREATE TABLE departamento (
    codigo CHAR(2) PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL
);

CREATE TABLE provincia (
    codigo CHAR(4) PRIMARY KEY,
    departamento_codigo CHAR(2) NOT NULL REFERENCES departamento(codigo) ON DELETE RESTRICT,
    nombre VARCHAR(50) NOT NULL
);

CREATE TABLE distrito (
    codigo CHAR(6) PRIMARY KEY,
    provincia_codigo CHAR(4) NOT NULL REFERENCES provincia(codigo) ON DELETE RESTRICT,
    departamento_codigo CHAR(2) NOT NULL REFERENCES departamento(codigo) ON DELETE RESTRICT,
    nombre VARCHAR(50) NOT NULL
);

-- Sedes Físicas / Locales de la Empresa (CU-PROP-04)
CREATE TABLE local (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    direccion VARCHAR(200) NOT NULL,
    ubigeo_cod CHAR(6) NOT NULL REFERENCES distrito(codigo) ON DELETE RESTRICT,
    departamento VARCHAR(50) NOT NULL DEFAULT 'Áncash',
    provincia VARCHAR(50) NOT NULL DEFAULT 'Santa',
    distrito VARCHAR(50) NOT NULL DEFAULT 'Chimbote',
    ciudad VARCHAR(100) NOT NULL DEFAULT 'Chimbote',
    referencia VARCHAR(200),
    telefono VARCHAR(20) NOT NULL,
    zona_horaria VARCHAR(50) NOT NULL DEFAULT 'America/Lima',
    moneda VARCHAR(3) NOT NULL DEFAULT 'PEN',
    giro_negocio VARCHAR(30) NOT NULL DEFAULT 'en_blanco' CHECK (giro_negocio IN ('polleria', 'cevicheria', 'chifa', 'en_blanco')),
    estado VARCHAR(20) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Colaboradores y Usuarios del Sistema (CU-AUTH-01, CU-PROP-05, CU-ADMIN-08)
CREATE TABLE usuario (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID REFERENCES empresa(id) ON DELETE CASCADE, -- NULL para admin_saas
    local_id UUID REFERENCES local(id) ON DELETE SET NULL,     -- NULL para admin_saas y propietario
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(20),
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin_saas', 'propietario', 'admin_local', 'mozo', 'cocina', 'cajero')),
    estado VARCHAR(25) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo', 'pendiente_activacion')),
    ultimo_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuario_empresa_correo UNIQUE (empresa_id, correo)
);

-- Protocolo Legal de Suspensión y Retención de 30 Días (CU-SAAS-02)
CREATE TABLE suscripcion_suspension (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    suscripcion_id UUID NOT NULL REFERENCES suscripcion(id) ON DELETE CASCADE,
    tipo_evento VARCHAR(30) NOT NULL CHECK (tipo_evento IN ('suspension_temporal', 'baja_definitiva')),
    motivo VARCHAR(100) NOT NULL,
    detalle_justificacion TEXT NOT NULL CHECK (LENGTH(detalle_justificacion) >= 15),
    fecha_inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_reactivacion TIMESTAMPTZ,
    reactivado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    nota_reactivacion TEXT,
    ejecutado_por UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    fecha_eliminacion_programada TIMESTAMPTZ,
    token_portabilidad VARCHAR(255),
    token_portabilidad_expira_at TIMESTAMPTZ,
    estado VARCHAR(30) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'resuelta_reactivada', 'ejecutada_baja')),
    creado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Historial de Pagos de Suscripción SaaS (CU-PROP-02, CU-SAAS-01)
CREATE SEQUENCE pago_numero_recibo_seq;

CREATE TABLE pago (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE RESTRICT,
    suscripcion_id UUID REFERENCES suscripcion(id) ON DELETE SET NULL,
    plan_id INT NOT NULL REFERENCES plan(id) ON DELETE RESTRICT,
    monto DECIMAL(10, 2) NOT NULL CHECK (monto > 0),
    fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    estado VARCHAR(20) NOT NULL CHECK (estado IN ('exitoso', 'fallido', 'reembolsado')),
    origen_pago VARCHAR(40) NOT NULL DEFAULT 'stripe' CHECK (origen_pago IN ('stripe', 'transferencia_bancaria', 'deposito_bancario', 'yape_empresa', 'efectivo')),
    stripe_payment_id VARCHAR(100),
    numero_operacion VARCHAR(100),
    nota TEXT,
    numero_recibo VARCHAR(30) NOT NULL UNIQUE DEFAULT ('RS-' || lpad(nextval('pago_numero_recibo_seq')::text, 8, '0')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER SEQUENCE pago_numero_recibo_seq OWNED BY pago.numero_recibo;

-- 3.2.2 Sede, salón y configuración

-- Horario Semanal de Atención (CU-ADMIN-09)
CREATE TABLE horario_atencion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    dia_semana SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7), -- 1: Lunes .. 7: Domingo
    nombre_turno VARCHAR(50) NOT NULL DEFAULT 'Principal',
    atiende BOOL NOT NULL DEFAULT true,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_horario_atencion UNIQUE (local_id, dia_semana, hora_inicio)
);

-- Feriados y Cierres Extraordinarios (CU-ADMIN-09)
CREATE TABLE horario_excepcion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    cerrado BOOL NOT NULL DEFAULT true,
    hora_inicio TIME,
    hora_fin TIME,
    motivo VARCHAR(150) NOT NULL,
    created_by UUID REFERENCES usuario(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_horario_excepcion UNIQUE (local_id, fecha)
);

-- Configuración de Tiempos y Semáforo KDS de Cocina (CU-ADMIN-18)
CREATE TABLE configuracion_kds (
    local_id UUID PRIMARY KEY REFERENCES local(id) ON DELETE CASCADE,
    tiempo_optimo_verde_min INT NOT NULL DEFAULT 15 CHECK (tiempo_optimo_verde_min BETWEEN 3 AND 60),
    tiempo_alerta_ambar_min INT NOT NULL DEFAULT 25 CHECK (tiempo_alerta_ambar_min BETWEEN 5 AND 120),
    tiempo_maximo_pase_min INT NOT NULL DEFAULT 3 CHECK (tiempo_maximo_pase_min BETWEEN 1 AND 30),
    alerta_sonora_nueva_comanda BOOL NOT NULL DEFAULT true,
    alerta_sonora_comanda_roja BOOL NOT NULL DEFAULT true,
    intervalo_sonido_rojo_seg INT NOT NULL DEFAULT 60 CHECK (intervalo_sonido_rojo_seg BETWEEN 15 AND 300),
    vista_predeterminada VARCHAR(20) NOT NULL DEFAULT 'fifo' CHECK (vista_predeterminada IN ('fifo', 'all_day')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_kds_umbrales_coherentes CHECK (tiempo_alerta_ambar_min > tiempo_optimo_verde_min)
);

-- Políticas y Parámetros de Reserva de Salón (CU-ADMIN-10)
CREATE TABLE politicas_reserva (
    local_id UUID PRIMARY KEY REFERENCES local(id) ON DELETE CASCADE,
    acepta_reservas BOOL NOT NULL DEFAULT false,
    duracion_reserva_min INT NOT NULL DEFAULT 90 CHECK (duracion_reserva_min BETWEEN 30 AND 240),
    buffer_reserva_min INT NOT NULL DEFAULT 15 CHECK (buffer_reserva_min BETWEEN 0 AND 60),
    tolerancia_no_show_min INT NOT NULL DEFAULT 15 CHECK (tolerancia_no_show_min BETWEEN 5 AND 60),
    minutos_bloqueo_previo INT NOT NULL DEFAULT 30 CHECK (minutos_bloqueo_previo BETWEEN 0 AND 120),
    margen_recordatorio_min INT NOT NULL DEFAULT 120 CHECK (margen_recordatorio_min >= 0),
    anticipacion_minima_horas INT NOT NULL DEFAULT 2 CHECK (anticipacion_minima_horas BETWEEN 0 AND 48),
    anticipacion_maxima_dias INT NOT NULL DEFAULT 30 CHECK (anticipacion_maxima_dias BETWEEN 1 AND 90),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pisos o Ambientes Físicos del Local (CU-ADMIN-01)
CREATE TABLE piso (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    nombre VARCHAR(60) NOT NULL,
    columnas INT NOT NULL DEFAULT 5 CHECK (columnas BETWEEN 1 AND 12),
    filas INT NOT NULL DEFAULT 3 CHECK (filas BETWEEN 1 AND 10),
    estado VARCHAR(20) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Mesas de Salón y Grupos Unidos (CU-ADMIN-01, CU-MOZO-01, CU-MOZO-04)
CREATE TABLE mesa (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    piso_id UUID NOT NULL REFERENCES piso(id) ON DELETE CASCADE,
    numero VARCHAR(10) NOT NULL,
    capacidad INT NOT NULL CHECK (capacidad BETWEEN 1 AND 20),
    forma VARCHAR(20) NOT NULL DEFAULT 'cuadrada' CHECK (forma IN ('cuadrada', 'redonda', 'rectangular')),
    posicion_x INT NOT NULL DEFAULT 0,
    posicion_y INT NOT NULL DEFAULT 0,
    permite_union BOOL NOT NULL DEFAULT true,
    mesa_principal_id UUID REFERENCES mesa(id) ON DELETE SET NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'inactiva', 'bloqueada')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_mesa_piso_numero UNIQUE (local_id, piso_id, numero),
    CONSTRAINT chk_mesa_no_auto_referencia CHECK (mesa_principal_id IS NULL OR mesa_principal_id != id)
);

-- 3.2.3 Carta, insumos y proveedores

-- Categorías de la Carta Gastronómica (CU-ADMIN-02)
CREATE TABLE categoria_producto (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    nombre VARCHAR(60) NOT NULL,
    orden INT NOT NULL DEFAULT 0 CHECK (orden >= 0),
    activa BOOL NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Directorio Comercial de Proveedores de Insumos (CU-ADMIN-05)
CREATE TABLE proveedor (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    contacto VARCHAR(80),
    telefono VARCHAR(20),
    email VARCHAR(100),
    direccion VARCHAR(150),
    activo BOOL NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Catálogo de Insumos e Ingredientes en Bodega (CU-ADMIN-03, CU-COCINA-03)
CREATE TABLE insumo (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    nombre VARCHAR(80) NOT NULL,
    unidad_medida VARCHAR(20) NOT NULL CHECK (unidad_medida IN ('kg', 'L', 'und', 'botella', 'saco', 'lata', 'caja', 'paquete', 'bidon', 'jaba')),
    stock_actual DECIMAL(12, 3) NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo DECIMAL(12, 3) NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    costo_unitario DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (costo_unitario >= 0),
    moneda VARCHAR(3) NOT NULL DEFAULT 'PEN',
    ultimo_proveedor_id UUID REFERENCES proveedor(id) ON DELETE SET NULL,
    fecha_ultima_compra TIMESTAMPTZ,
    estado VARCHAR(20) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'agotado', 'inactivo')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insumos Habituales Suministrados por Proveedor (CU-ADMIN-05)
CREATE TABLE proveedor_insumo_habitual (
    proveedor_id UUID NOT NULL REFERENCES proveedor(id) ON DELETE CASCADE,
    insumo_id UUID NOT NULL REFERENCES insumo(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (proveedor_id, insumo_id)
);

-- Platos y Productos de la Carta Gastronómica (CU-ADMIN-04, CU-COCINA-04, CU-CLIENTE-01)
CREATE TABLE producto (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    categoria_id UUID NOT NULL REFERENCES categoria_producto(id) ON DELETE RESTRICT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10, 2) NOT NULL CHECK (precio >= 0),
    costo_estandar DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (costo_estandar >= 0),
    moneda VARCHAR(3) NOT NULL DEFAULT 'PEN',
    foto_url VARCHAR(255),
    disponibilidad VARCHAR(20) NOT NULL DEFAULT 'disponible' CHECK (disponibilidad IN ('disponible', 'agotado')),
    motivo_agotado VARCHAR(30) CHECK (motivo_agotado IN ('quiebre_stock_receta', 'apagado_manual_cocina', 'decision_admin')),
    usuario_modifico_disp_id UUID REFERENCES usuario(id) ON DELETE SET NULL,
    fecha_modificacion_disp TIMESTAMPTZ,
    requiere_preparacion BOOL NOT NULL DEFAULT true, -- true = fogones/KDS; false = despacho directo mozo
    activo BOOL NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fichas Técnicas / Recetas Culinarias por Producto (CU-ADMIN-04, CU-COCINA-03)
CREATE TABLE producto_insumo (
    producto_id UUID NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
    insumo_id UUID NOT NULL REFERENCES insumo(id) ON DELETE RESTRICT,
    modo_calculo VARCHAR(20) NOT NULL DEFAULT 'rendimiento' CHECK (modo_calculo IN ('rendimiento', 'exacto')),
    rendimiento_platos DECIMAL(10, 2),
    cantidad_descuenta DECIMAL(12, 5) NOT NULL CHECK (cantidad_descuenta > 0),
    PRIMARY KEY (producto_id, insumo_id)
);

-- Auditoría de Ajustes Físicos de Stock e Inconsistencias (CU-ADMIN-03, CU-COCINA-03)
CREATE TABLE auditoria_stock_ajuste (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    insumo_id UUID NOT NULL REFERENCES insumo(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    stock_anterior DECIMAL(12, 3) NOT NULL,
    stock_nuevo DECIMAL(12, 3) NOT NULL CHECK (stock_nuevo >= 0),
    diferencia DECIMAL(12, 3) NOT NULL,
    motivo VARCHAR(40) NOT NULL CHECK (motivo IN ('conteo_fisico_inventario', 'merma_desperdicio', 'ingreso_manual', 'vencimiento_caducidad', 'rotura_accidente', 'inconsistencia_cocina')),
    notas TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2.4 Compras

-- Fichas de Compra de Insumos (CU-ADMIN-06)
CREATE TABLE ficha_compra (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    proveedor_id UUID NOT NULL REFERENCES proveedor(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    tipo_comprobante VARCHAR(20) NOT NULL DEFAULT 'factura' CHECK (tipo_comprobante IN ('factura', 'boleta', 'nota_venta', 'guia_remision', 'recibo')),
    numero_comprobante VARCHAR(30) NOT NULL,
    es_autogenerado BOOL NOT NULL DEFAULT false,
    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
    metodo_pago VARCHAR(30) NOT NULL DEFAULT 'efectivo' CHECK (metodo_pago IN ('efectivo', 'transferencia', 'tarjeta_debito', 'credito_proveedor')),
    desglosa_igv BOOL NOT NULL DEFAULT true,
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    impuestos DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10, 2) NOT NULL CHECK (total >= 0),
    moneda VARCHAR(3) NOT NULL DEFAULT 'PEN',
    estado VARCHAR(20) NOT NULL DEFAULT 'registrada' CHECK (estado IN ('registrada', 'anulada')),
    motivo_anulacion TEXT,
    anulado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    anulado_at TIMESTAMPTZ,
    notas TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Detalle de Ítems Reabastecidos en la Compra (CU-ADMIN-06)
CREATE TABLE ficha_compra_detalle (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    ficha_compra_id UUID NOT NULL REFERENCES ficha_compra(id) ON DELETE CASCADE,
    insumo_id UUID NOT NULL REFERENCES insumo(id) ON DELETE RESTRICT,
    cantidad DECIMAL(10, 4) NOT NULL CHECK (cantidad > 0),
    precio_unitario DECIMAL(10, 4) NOT NULL CHECK (precio_unitario >= 0),
    subtotal DECIMAL(10, 2) NOT NULL CHECK (subtotal >= 0)
);

-- 3.2.5 Reservas, pedidos y promociones

-- Reservas de Mesas en Salón (CU-MOZO-05)
CREATE TABLE reserva (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    cliente_nombre VARCHAR(100) NOT NULL,
    cliente_telefono VARCHAR(20) NOT NULL,
    fecha_hora TIMESTAMPTZ NOT NULL,
    num_personas INT NOT NULL CHECK (num_personas > 0),
    estado VARCHAR(20) NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada', 'bloqueada', 'atendida', 'cancelada', 'no_show')),
    creado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    excepcion_id UUID REFERENCES horario_excepcion(id) ON DELETE SET NULL,
    motivo_cancelacion TEXT,
    notas TEXT,
    notificado_cliente BOOL NOT NULL DEFAULT false,
    metodo_notificacion VARCHAR(20) NOT NULL DEFAULT 'ninguno' CHECK (metodo_notificacion IN ('ninguno', 'whatsapp', 'llamada', 'presencial')),
    notificado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    fecha_notificado TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Asignación N:M de Mesas a Reservas (CU-MOZO-05)
CREATE TABLE reserva_mesa (
    reserva_id UUID NOT NULL REFERENCES reserva(id) ON DELETE CASCADE,
    mesa_id UUID NOT NULL REFERENCES mesa(id) ON DELETE CASCADE,
    PRIMARY KEY (reserva_id, mesa_id)
);

-- Promociones Comerciales de Sede (CU-ADMIN-17, CU-CAJA-02)
CREATE TABLE promocion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    tipo_descuento VARCHAR(20) NOT NULL CHECK (tipo_descuento IN ('porcentaje', 'monto_fijo')),
    valor DECIMAL(10, 2) NOT NULL CHECK (valor > 0),
    tope_maximo_descuento DECIMAL(10, 2) CHECK (tope_maximo_descuento > 0),
    monto_minimo_consumo DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (monto_minimo_consumo >= 0),
    dias_semana SMALLINT[] DEFAULT '{1,2,3,4,5,6,7}',
    hora_inicio TIME,
    hora_fin TIME,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    tipo_limite_usos VARCHAR(20) NOT NULL DEFAULT 'sin_limite' CHECK (tipo_limite_usos IN ('sin_limite', 'diario', 'global')),
    limite_usos INT CHECK (limite_usos > 0),
    usos_actuales INT NOT NULL DEFAULT 0 CHECK (usos_actuales >= 0),
    usos_hoy INT NOT NULL DEFAULT 0 CHECK (usos_hoy >= 0),
    fecha_ultimo_uso DATE,
    activa BOOL NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_promocion_fechas CHECK (fecha_inicio <= fecha_fin)
);

-- Formas de Pago y Comisiones de Pasarela por Sede (CU-ADMIN-19)
CREATE TABLE metodo_pago_local (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    codigo VARCHAR(30) NOT NULL CONSTRAINT chk_metodo_pago_local_codigo_operativo
        CHECK (codigo IN ('efectivo', 'tarjeta', 'billetera_digital')),
    nombre VARCHAR(60) NOT NULL,
    activo BOOL NOT NULL DEFAULT true,
    comision_porcentaje DECIMAL(5, 2) NOT NULL DEFAULT 0.00 CHECK (comision_porcentaje >= 0 AND comision_porcentaje <= 50.00),
    datos_adicionales JSONB DEFAULT '{}'::jsonb,
    icono VARCHAR(30) NOT NULL DEFAULT 'wallet',
    orden INT NOT NULL DEFAULT 1 CHECK (orden >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_metodo_pago_local UNIQUE (local_id, codigo)
);

-- Comandas y Cuentas Abiertas por Mesa (CU-MOZO-02, CU-MOZO-08, CU-CAJA-02)
CREATE TABLE pedido (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    numero_comanda INT NOT NULL, -- Identificador legible para cocina KDS y salón (ej. #42)
    mesa_id UUID NOT NULL REFERENCES mesa(id) ON DELETE RESTRICT,
    mozo_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado VARCHAR(20) NOT NULL DEFAULT 'enviado' CHECK (estado IN ('borrador', 'enviado', 'cuenta_pedida', 'cobrado', 'anulado')),
    comensales INT NOT NULL DEFAULT 1 CHECK (comensales > 0),
    precuenta_generada_at TIMESTAMPTZ,
    promocion_id UUID REFERENCES promocion(id) ON DELETE RESTRICT,
    tipo_comprobante_sugerido VARCHAR(20) DEFAULT NULL CHECK (tipo_comprobante_sugerido IN ('boleta', 'factura', 'nota_venta')),
    documento_cliente_sugerido VARCHAR(20) DEFAULT NULL,
    nombre_cliente_sugerido VARCHAR(255) DEFAULT NULL,
    medio_pago_sugerido VARCHAR(30) DEFAULT NULL CHECK (medio_pago_sugerido IN ('efectivo', 'tarjeta', 'billetera_digital')),
    numero_operacion_sugerido VARCHAR(100) DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ítems Culinarios Despachados por Rondas a Cocina/Bar (CU-MOZO-02, CU-COCINA-01..03)
CREATE TABLE pedido_item (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    pedido_id UUID NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario DECIMAL(10, 2) NOT NULL CHECK (precio_unitario >= 0),
    nota_cocina VARCHAR(200),
    estado VARCHAR(20) NOT NULL DEFAULT 'en_cola' CHECK (estado IN ('en_cola', 'en_preparacion', 'listo', 'entregado', 'no_disponible', 'anulado')),
    numero_ronda INT NOT NULL DEFAULT 1 CHECK (numero_ronda >= 1),
    motivo_anulacion VARCHAR(255),
    anulado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    es_merma BOOL NOT NULL DEFAULT false,
    stock_descontado BOOL NOT NULL DEFAULT false,
    fecha_inicio_coccion TIMESTAMPTZ,
    fecha_listo_cocina TIMESTAMPTZ,
    estado_pago VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado_pago IN ('pendiente', 'cobrado')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cocina_tiempos_coherentes CHECK (fecha_listo_cocina IS NULL OR fecha_inicio_coccion IS NULL OR fecha_listo_cocina >= fecha_inicio_coccion)
);

-- Subcuentas para División de Cuentas en Mesa/Counter (CU-MOZO-09, CU-CAJA-03)
CREATE TABLE pedido_subcuenta (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    pedido_id UUID NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
    numero_subcuenta INT NOT NULL CHECK (numero_subcuenta >= 1),
    promocion_id UUID REFERENCES promocion(id) ON DELETE RESTRICT,
    tipo_comprobante VARCHAR(20) NOT NULL CHECK (tipo_comprobante IN ('boleta', 'factura', 'nota_venta')),
    documento_cliente VARCHAR(20),
    nombre_cliente VARCHAR(150) NOT NULL,
    direccion_cliente VARCHAR(255),
    metodo_pago_id UUID REFERENCES metodo_pago_local(id) ON DELETE RESTRICT,
    medio_pago VARCHAR(30) NOT NULL CHECK (medio_pago IN ('efectivo', 'tarjeta', 'billetera_digital')),
    numero_operacion_sugerido VARCHAR(100) DEFAULT NULL, -- N° de operación Yape/Plin validado por el mozo
    subtotal_bruto DECIMAL(10, 2) NOT NULL CHECK (subtotal_bruto > 0),
    descuento DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    monto_recargo DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10, 2) NOT NULL CHECK (total > 0),
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'cobrado', 'anulado')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_pedido_subcuenta UNIQUE (pedido_id, numero_subcuenta)
);

-- Asignación Fraccionada de Ítems a Subcuentas (CU-MOZO-09)
CREATE TABLE pedido_subcuenta_item (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    subcuenta_id UUID NOT NULL REFERENCES pedido_subcuenta(id) ON DELETE CASCADE,
    pedido_item_id UUID NOT NULL REFERENCES pedido_item(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario DECIMAL(10, 2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal DECIMAL(10, 2) NOT NULL CHECK (subtotal >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2.6 Caja y comprobantes

-- Directorio Fiscal de Clientes y Comensales (CU-CAJA-03)
CREATE TABLE cliente (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    tipo_documento VARCHAR(10) NOT NULL CHECK (tipo_documento IN ('DNI', 'RUC')),
    numero_documento VARCHAR(20) NOT NULL,
    nombre_identificativo VARCHAR(255) NOT NULL,
    telefono VARCHAR(20),
    email VARCHAR(100),
    detalle JSONB NOT NULL DEFAULT '{}'::jsonb, -- Payload oficial ApiPerú
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cliente_empresa_documento UNIQUE (empresa_id, tipo_documento, numero_documento)
);

-- Turnos de Caja y Terminal Única de Sede (CU-CAJA-01, CU-CAJA-05, CU-ADMIN-14)
CREATE TABLE caja (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    cajero_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    correlativo SERIAL NOT NULL, -- Turno #042 por sede
    fecha_apertura TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    monto_apertura DECIMAL(10, 2) NOT NULL CHECK (monto_apertura >= 0.00),
    notas_apertura TEXT,
    fecha_cierre TIMESTAMPTZ,
    monto_esperado DECIMAL(10, 2),
    monto_real DECIMAL(10, 2),
    discrepancia DECIMAL(10, 2),
    comentario_discrepancia TEXT,
    notas_cierre TEXT,
    revisado BOOL NOT NULL DEFAULT false,
    revisado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    revisado_at TIMESTAMPTZ,
    notas_auditoria TEXT,
    visado_resultado VARCHAR(12) CHECK (visado_resultado IN ('conforme', 'observado')),
    observacion_resuelta_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    observacion_resuelta_at TIMESTAMPTZ,
    observacion_resolucion TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_caja_id_local UNIQUE (id, local_id) -- Referenciada por comprobante (caja_id, local_id)
);

-- Control Monótono de Series y Correlativos Oficiales (CU-CAJA-03, CU-CAJA-04)
CREATE TABLE comprobante_serie (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    tipo_comprobante VARCHAR(20) NOT NULL CHECK (tipo_comprobante IN ('factura', 'boleta', 'nota_venta', 'nota_credito')),
    serie VARCHAR(10) NOT NULL, -- F001, B001, NV01, FC01, BC01
    correlativo_actual INT NOT NULL DEFAULT 0 CHECK (correlativo_actual >= 0),
    activo BOOL NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_comprobante_serie_local UNIQUE (local_id, tipo_comprobante, serie)
);

-- Comprobantes Electrónicos Oficiales y Notas de Crédito (CU-CAJA-03, CU-CAJA-04, CU-CLIENTE-02)
CREATE TABLE comprobante (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    pedido_id UUID REFERENCES pedido(id) ON DELETE SET NULL,
    caja_id UUID NOT NULL REFERENCES caja(id) ON DELETE RESTRICT,
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE RESTRICT, -- La numeración es por sede; lo completa el trigger si falta
    cliente_id UUID REFERENCES cliente(id) ON DELETE SET NULL,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('boleta', 'factura', 'nota_venta', 'nota_credito')),
    serie VARCHAR(10) NOT NULL,
    correlativo INT NOT NULL,
    documento_cliente VARCHAR(20),
    nombre_cliente VARCHAR(150) NOT NULL,
    telefono_envio VARCHAR(20),
    email_envio VARCHAR(100),
    metodo_pago_id UUID REFERENCES metodo_pago_local(id) ON DELETE SET NULL,
    medio_pago VARCHAR(30) NOT NULL CHECK (medio_pago IN ('tarjeta', 'billetera_digital', 'efectivo')),
    numero_operacion VARCHAR(30), -- N° de operación Yape/Plin; único por sede entre comprobantes emitidos
    subtotal_consumo DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    descuento DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    porcentaje_recargo DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    monto_recargo DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    monto_recibido DECIMAL(10, 2),
    vuelto DECIMAL(10, 2),
    total DECIMAL(10, 2) NOT NULL,
    base_imponible DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    igv DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    promocion_id UUID REFERENCES promocion(id) ON DELETE RESTRICT,
    token_qr UUID NOT NULL UNIQUE DEFAULT fn_uuid_v8(),
    impreso BOOL NOT NULL DEFAULT false,
    -- Campos exclusivos para Notas de Crédito (CU-CAJA-04)
    comprobante_modificado_id UUID REFERENCES comprobante(id) ON DELETE RESTRICT,
    motivo_codigo_sunat VARCHAR(10), -- Catálogo 09 SUNAT (01: anulación total, 02: error, 06: devolución)
    sustento_motivo TEXT,
    fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    estado VARCHAR(20) NOT NULL DEFAULT 'emitido' CHECK (estado IN ('emitido', 'anulado')),
    subcuenta_id UUID REFERENCES pedido_subcuenta(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_comprobante_local_serie_correlativo UNIQUE (local_id, serie, correlativo),
    -- El local del comprobante es el de su caja: de él depende la política RLS
    CONSTRAINT fk_comprobante_caja_local FOREIGN KEY (caja_id, local_id) REFERENCES caja(id, local_id) ON DELETE RESTRICT
);

-- Líneas de Venta Inmutables de Comprobante Fiscal (UBL 2.1 SUNAT / CU-CAJA-03)
CREATE TABLE comprobante_item (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    comprobante_id UUID NOT NULL REFERENCES comprobante(id) ON DELETE CASCADE,
    pedido_item_id UUID REFERENCES pedido_item(id) ON DELETE SET NULL,
    producto_id UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    descripcion VARCHAR(150) NOT NULL,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario DECIMAL(10, 2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal DECIMAL(10, 2) NOT NULL CHECK (subtotal >= 0),
    base_imponible DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    igv DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Gastos Operativos de Sede y Compras Menores (CU-ADMIN-14)
CREATE TABLE gasto_manual (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    categoria VARCHAR(60) NOT NULL CHECK (categoria IN ('alquiler', 'servicios_basicos', 'limpieza_aseo', 'mantenimiento', 'caja_chica', 'otros')),
    monto DECIMAL(12, 2) NOT NULL CHECK (monto > 0.00),
    origen_fondos VARCHAR(30) NOT NULL DEFAULT 'transferencia_bancaria' CHECK (origen_fondos IN ('transferencia_bancaria', 'efectivo_caja')),
    caja_id UUID REFERENCES caja(id) ON DELETE SET NULL, -- Si afectó la gaveta activa del turno
    proveedor_nombre VARCHAR(120) NOT NULL,
    tipo_comprobante VARCHAR(50) DEFAULT 'recibo_interno',
    numero_documento VARCHAR(80),
    descripcion TEXT NOT NULL,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    registrado_por UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Un gasto mal registrado no se borra: se anula con motivo y deja de contar en el flujo y en la gaveta
    estado VARCHAR(20) NOT NULL DEFAULT 'registrado' CHECK (estado IN ('registrado', 'anulado')),
    motivo_anulacion TEXT,
    anulado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    anulado_at TIMESTAMPTZ
);

-- Asientos Contables de Flujo de Gaveta de Caja (CU-CAJA-03, CU-CAJA-04, CU-CAJA-05, CU-ADMIN-14)
CREATE TABLE caja_movimiento (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    caja_id UUID NOT NULL REFERENCES caja(id) ON DELETE CASCADE,
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('apertura', 'ingreso_venta', 'egreso_devolucion', 'egreso_gasto_manual', 'egreso_compra_insumo', 'cierre')),
    monto DECIMAL(12, 2) NOT NULL, -- Positivo = entrada; Negativo = salida
    metodo_pago VARCHAR(30) NOT NULL DEFAULT 'efectivo',
    comprobante_id UUID REFERENCES comprobante(id) ON DELETE SET NULL,
    gasto_manual_id UUID REFERENCES gasto_manual(id) ON DELETE SET NULL,
    ficha_compra_id UUID REFERENCES ficha_compra(id) ON DELETE SET NULL, -- Compra de insumos pagada con efectivo de la gaveta
    descripcion TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Archivo Inmutable del Reporte Z Oficial del Turno (CU-CAJA-05, CU-ADMIN-14)
CREATE TABLE auditoria_caja_cierre (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    caja_id UUID NOT NULL REFERENCES caja(id) ON DELETE CASCADE,
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    cajero_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    reporte_z_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2.7 Auditoría, eventos, pronóstico y archivos

-- Log de Auditoría para Acciones Sensibles de la Plataforma
CREATE TABLE log_auditoria (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    local_id UUID REFERENCES local(id) ON DELETE CASCADE,
    usuario_id UUID REFERENCES usuario(id) ON DELETE SET NULL,
    accion VARCHAR(100) NOT NULL,
    entidad_tipo VARCHAR(60) NOT NULL,
    entidad_id UUID NOT NULL,
    detalle JSONB,
    fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Registro Inmutable de Anulación de Pedidos y Mermas (CU-MOZO-06, CU-ADMIN-12)
CREATE TABLE pedido_anulacion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    pedido_id UUID NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
    pedido_item_id UUID REFERENCES pedido_item(id) ON DELETE CASCADE,
    tipo_anulacion VARCHAR(30) NOT NULL CHECK (tipo_anulacion IN ('item_individual', 'comanda_completa')),
    mesa_id UUID NOT NULL REFERENCES mesa(id) ON DELETE RESTRICT,
    mesa_numero VARCHAR(50) NOT NULL, -- Etiqueta congelada (ej. Mesa 04 o Mesa [ 02 ; 03 ])
    producto_id UUID REFERENCES producto(id) ON DELETE SET NULL,
    producto_nombre VARCHAR(120),
    cantidad INT NOT NULL DEFAULT 1 CHECK (cantidad > 0),
    precio_unitario DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    monto_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    mozo_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    anulado_por UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    motivo_categoria VARCHAR(30) NOT NULL CHECK (motivo_categoria IN ('error_registro', 'demora_cliente', 'queja_calidad', 'cambio_plato', 'retiro_sin_consumo', 'otro')),
    motivo_detalle TEXT NOT NULL CHECK (LENGTH(motivo_detalle) >= 10),
    pedido_created_at TIMESTAMPTZ NOT NULL,
    anulado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    minutos_espera INT NOT NULL,
    estado_anterior VARCHAR(30) NOT NULL,
    es_merma BOOL NOT NULL DEFAULT false,
    costo_merma DECIMAL(10, 2),
    revisado BOOL NOT NULL DEFAULT false,
    revisado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    revisado_at TIMESTAMPTZ,
    notas_supervision TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Outbox transaccional para eventos operativos asincronos (CU-CAJA-03B)
CREATE TABLE outbox_event (
    id UUID PRIMARY KEY,
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    local_id UUID REFERENCES local(id) ON DELETE CASCADE,
    agregado_tipo VARCHAR(50) NOT NULL,
    agregado_id UUID NOT NULL,
    tipo_evento VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'procesando', 'procesado', 'fallido')),
    intentos SMALLINT NOT NULL DEFAULT 0 CHECK (intentos >= 0),
    disponible_desde TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    procesado_at TIMESTAMPTZ,
    ultimo_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Una fila por evento y microservicio destino: cada destino se reintenta por separado.
-- Los destinos de cada tipo de evento se definen en config/eventos.php.
CREATE TABLE outbox_entrega (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    evento_id UUID NOT NULL REFERENCES outbox_event(id) ON DELETE CASCADE,
    destino VARCHAR(40) NOT NULL,
    estado VARCHAR(12) NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'entregado', 'fallido')),
    intentos SMALLINT NOT NULL DEFAULT 0,
    proximo_intento_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ultimo_error TEXT,
    entregado_en TIMESTAMPTZ,
    -- Clasificación del último fallo: un destino caído no gasta intentos (ver PausaDeDestinos)
    motivo_fallo VARCHAR(20)
        CHECK (motivo_fallo IS NULL OR motivo_fallo IN
            ('no_disponible', 'no_autorizado', 'sin_configurar', 'error_receptor', 'rechazado')),
    fallos_receptor SMALLINT NOT NULL DEFAULT 0,
    fallando_desde TIMESTAMPTZ,
    reenvios SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (evento_id, destino)
);

-- Solicitudes de pronóstico y reposición sugerida (CU-ADMIN-07, CU-PROP-08)
-- El pronóstico lo calcula ms-pronóstico; el núcleo guarda cada solicitud y las cantidades sugeridas.
CREATE TABLE solicitud_pronostico (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    ejecucion_id UUID NOT NULL UNIQUE,
    cobertura_dias SMALLINT NOT NULL CHECK (cobertura_dias IN (3, 5, 7)),
    nivel SMALLINT NOT NULL CHECK (nivel BETWEEN 0 AND 3),
    dias_con_ventas INT CHECK (dias_con_ventas >= 0),
    modelo_version UUID,
    solicitada_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE recomendacion_reposicion (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    local_id UUID NOT NULL REFERENCES local(id) ON DELETE CASCADE,
    ejecucion_id UUID NOT NULL,
    insumo_id UUID NOT NULL REFERENCES insumo(id) ON DELETE CASCADE,
    cobertura_dias SMALLINT NOT NULL CHECK (cobertura_dias IN (3, 5, 7)),
    consumo_previsto DECIMAL(12, 3) NOT NULL CHECK (consumo_previsto >= 0),
    margen_seguridad DECIMAL(12, 3) NOT NULL DEFAULT 0 CHECK (margen_seguridad >= 0),
    stock_al_calcular DECIMAL(12, 3) NOT NULL CHECK (stock_al_calcular >= 0),
    cantidad_sugerida DECIMAL(12, 3) NOT NULL CHECK (cantidad_sugerida >= 0),
    estado VARCHAR(12) NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'aceptada', 'ajustada', 'descartada')),
    cantidad_final DECIMAL(12, 3) CHECK (cantidad_final >= 0),
    decidido_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    decidido_en TIMESTAMPTZ,
    prioridad VARCHAR(10) NOT NULL DEFAULT 'cubierto' CHECK (prioridad IN ('urgente', 'pronto', 'cubierto')),
    motivo VARCHAR(12) NOT NULL DEFAULT 'consumo' CHECK (motivo IN ('consumo', 'bajo_minimo')),
    alcanza_dias SMALLINT,
    stock_minimo_al_calcular DECIMAL(12, 3) NOT NULL DEFAULT 0,
    costo_unitario_al_calcular DECIMAL(10, 2) NOT NULL DEFAULT 0,
    proveedor_id UUID REFERENCES proveedor(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ejecucion_id, insumo_id)
);

-- Almacenamiento Centralizado de Archivos y Metadatos de MinIO (CU-SAAS-02, CU-ADMIN-04, CU-ADMIN-11, CU-CAJA-03, CU-CAJA-05)
CREATE TABLE archivo (
    id UUID PRIMARY KEY DEFAULT fn_uuid_v8(),
    empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    local_id UUID REFERENCES local(id) ON DELETE SET NULL,
    bucket VARCHAR(63) NOT NULL DEFAULT 'restaurantcloud',
    object_key VARCHAR(500) NOT NULL UNIQUE,
    nombre_original VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    tamanio_bytes BIGINT NOT NULL CHECK (tamanio_bytes >= 0),
    sha256 CHAR(64),
    visibilidad VARCHAR(20) NOT NULL CHECK (visibilidad IN ('catalogo', 'privado', 'temporal')),
    entidad_tipo VARCHAR(50) NOT NULL, -- 'producto', 'comprobante', 'caja_cierre', 'portabilidad', 'gasto_manual'
    entidad_id UUID NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'disponible' CHECK (estado IN ('pendiente', 'disponible', 'fallido', 'eliminado', 'expirado')),
    creado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    expira_at TIMESTAMPTZ, -- Obligatorio para exportaciones temporales y CU-SAAS-02 (30 días)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- 3.2.8 Referencias entre tablas que dependen una de otra

-- Última suscripción de la empresa
ALTER TABLE empresa
    ADD CONSTRAINT fk_empresa_ultima_suscripcion
    FOREIGN KEY (ultima_suscripcion_id) REFERENCES suscripcion(id) ON DELETE SET NULL;

-- Vincular subcuenta a comprobante (CU-MOZO-09, CU-CAJA-03)
ALTER TABLE pedido_subcuenta
    ADD COLUMN comprobante_id UUID REFERENCES comprobante(id) ON DELETE SET NULL;

-- Origen del efectivo de una compra de insumos (CU-ADMIN-06, CU-ADMIN-14)
--   gaveta_turno = salió de la gaveta del turno abierto (descuenta del efectivo esperado del cajero)
--   caja_chica   = salió de un fondo fuera del POS (no toca la gaveta)
ALTER TABLE ficha_compra
    ADD COLUMN origen_efectivo VARCHAR(20) CHECK (origen_efectivo IN ('gaveta_turno', 'caja_chica')),
    ADD COLUMN caja_id UUID REFERENCES caja(id) ON DELETE SET NULL;

ALTER TABLE ficha_compra ADD CONSTRAINT chk_ficha_compra_origen_efectivo CHECK (
    (origen_efectivo IS NULL OR metodo_pago = 'efectivo')
    AND (origen_efectivo IS DISTINCT FROM 'gaveta_turno' OR caja_id IS NOT NULL)
);

-- Pago de las compras a crédito del proveedor (CU-ADMIN-06, CU-ADMIN-14): el egreso cuenta en la fecha de pago.
ALTER TABLE ficha_compra
    ADD COLUMN fecha_pago DATE,
    ADD COLUMN pagada_at TIMESTAMPTZ,
    ADD COLUMN pagada_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    ADD COLUMN pago_metodo VARCHAR(20) CHECK (pago_metodo IN ('efectivo', 'transferencia', 'tarjeta_debito')),
    ADD COLUMN pago_origen_efectivo VARCHAR(20) CHECK (pago_origen_efectivo IN ('gaveta_turno', 'caja_chica')),
    ADD COLUMN pago_caja_id UUID REFERENCES caja(id) ON DELETE SET NULL;

ALTER TABLE ficha_compra ADD CONSTRAINT chk_ficha_compra_pago CHECK (
    (fecha_pago IS NULL OR metodo_pago = 'credito_proveedor')
    AND ((fecha_pago IS NULL) = (pago_metodo IS NULL))
    AND (pago_origen_efectivo IS NULL OR pago_metodo = 'efectivo')
    AND (pago_origen_efectivo IS DISTINCT FROM 'gaveta_turno' OR pago_caja_id IS NOT NULL)
);

-- ----------------------------------------------------------------------------
-- 3.3 Índices
-- ----------------------------------------------------------------------------

-- 3.3.1 Unicidad y reglas de negocio

CREATE UNIQUE INDEX uq_categoria_local_nombre
    ON categoria_producto (local_id, LOWER(nombre));

CREATE UNIQUE INDEX uq_proveedor_local_nombre
    ON proveedor (local_id, LOWER(nombre));

CREATE UNIQUE INDEX uq_insumo_local_nombre
    ON insumo (local_id, LOWER(nombre));

CREATE UNIQUE INDEX uq_producto_local_nombre
    ON producto (local_id, LOWER(nombre));

CREATE UNIQUE INDEX uq_promocion_local_codigo
    ON promocion (local_id, codigo);

CREATE UNIQUE INDEX uq_promocion_local_nombre
    ON promocion (local_id, LOWER(nombre));

CREATE UNIQUE INDEX uq_outbox_comprobante_documento
    ON outbox_event (agregado_id, tipo_evento)
    WHERE tipo_evento = 'comprobante.digital.solicitado';

-- Terminal Única de Caja por Sede (CU-CAJA-01, CU-CAJA-05)
-- Impide estrictamente que dos cajeros abran turnos concurrentes en el mismo local
CREATE UNIQUE INDEX uq_caja_abierta_local
    ON caja(local_id)
    WHERE estado = 'abierta';

-- Unicidad de Correo para Administradores Globales SaaS
CREATE UNIQUE INDEX uq_usuario_admin_saas_correo
    ON usuario(correo)
    WHERE empresa_id IS NULL;

-- Acceso Ultrarrápido (< 0.5ms) a Comprobantes Digitales por Token QR (CU-CLIENTE-02)
CREATE UNIQUE INDEX idx_comprobante_token_qr
    ON comprobante(token_qr);

-- Un N° de operación Yape/Plin no puede respaldar dos comprobantes emitidos de la misma sede
CREATE UNIQUE INDEX uq_comprobante_local_numero_operacion
    ON comprobante(local_id, numero_operacion)
    WHERE numero_operacion IS NOT NULL AND estado = 'emitido';

-- 3.3.2 Operación en curso

CREATE INDEX idx_outbox_event_pendientes
    ON outbox_event (estado, disponible_desde, created_at)
    WHERE estado IN ('pendiente', 'fallido');

CREATE INDEX ix_outbox_entrega_pendiente
    ON outbox_entrega (proximo_intento_en) WHERE estado = 'pendiente';

-- Los fallidos son los que revisa y reenvía un operador.
CREATE INDEX ix_outbox_entrega_fallido
    ON outbox_entrega (destino, created_at) WHERE estado = 'fallido';

-- Salón: Comandas activas por Mozo y Mesa (CU-MOZO-01)
CREATE INDEX idx_pedido_mozo_activo
    ON pedido(local_id, mozo_id, mesa_id)
    WHERE estado IN ('borrador', 'enviado');

-- Salón: Mesas que integran grupos unidos (CU-MOZO-04)
CREATE INDEX idx_mesa_uniones
    ON mesa(local_id, piso_id, mesa_principal_id)
    WHERE mesa_principal_id IS NOT NULL;

-- Salón: Reservas confirmadas inminentes para bloqueo preventivo (CU-MOZO-05, CU-ADMIN-10)
CREATE INDEX idx_reserva_bloqueo_inminente
    ON reserva(local_id, estado, fecha_hora)
    WHERE estado = 'confirmada';

-- Cocina KDS: Comandas en curso del turno (CU-COCINA-01, CU-COCINA-02)
CREATE INDEX idx_pedido_item_cocina_activo
    ON pedido_item(pedido_id, estado, fecha_listo_cocina)
    WHERE estado IN ('en_cola', 'en_preparacion', 'listo');

-- Cocina KDS: Platos despachados en los últimos 30 min para Deshacer/Recuperar (CU-COCINA-02)
CREATE INDEX idx_pedido_item_despachados_recientes
    ON pedido_item(pedido_id, fecha_listo_cocina)
    WHERE estado = 'listo';

-- Caja y Salón: Ítems con cobro pendiente para precuentas y liquidación anti-sobrecobro (CU-CAJA-02, CU-MOZO-08)
CREATE INDEX idx_pedido_item_cobro_pendiente
    ON pedido_item(pedido_id, estado_pago)
    WHERE estado_pago = 'pendiente' AND estado != 'anulado';

-- Carta y KDS: Filtrado de platos que requieren preparación vs despacho directo (CU-ADMIN-04, CU-COCINA-01)
CREATE INDEX idx_producto_requiere_prep
    ON producto(local_id, requiere_preparacion)
    WHERE activo = true;

-- Carta y Salón: Platos activos y su estado de disponibilidad (CU-COCINA-04)
CREATE INDEX idx_producto_disponibilidad
    ON producto(local_id, disponibilidad)
    WHERE activo = true;

-- Caja POS: Promociones activas filtradas por rango de vigencia (CU-ADMIN-17, CU-CAJA-02)
CREATE INDEX idx_promocion_caja_vigencia
    ON promocion(local_id, fecha_inicio, fecha_fin)
    WHERE activa = true;

-- Caja POS: Métodos de pago activos ordenados para la botonera (CU-ADMIN-19)
CREATE INDEX idx_metodo_pago_local_pos
    ON metodo_pago_local(local_id, orden)
    WHERE activo = true;

-- Caja POS: Búsqueda rápida de clientes recurrentes por identidad tributaria (CU-CAJA-03)
CREATE INDEX idx_cliente_busqueda_pos
    ON cliente(empresa_id, tipo_documento, numero_documento);

-- Suspensiones activas y bajas legales pendientes en 30 días (CU-SAAS-02)
CREATE INDEX idx_suspension_activa
    ON suscripcion_suspension(empresa_id)
    WHERE estado = 'activa';

CREATE INDEX idx_suspension_bajas_pendientes
    ON suscripcion_suspension(fecha_eliminacion_programada)
    WHERE estado = 'activa' AND tipo_evento = 'baja_definitiva';

-- 3.3.3 Claves foráneas y reportes

-- Acceso a Menú Digital Público por Slug de Sede (CU-CLIENTE-01)
CREATE INDEX idx_local_slug
    ON local(slug)
    WHERE estado = 'activo';

-- Índices de Búsqueda Geográfica Nacional y Localización (UBIGEO INEI)
CREATE INDEX idx_provincia_departamento
    ON provincia(departamento_codigo);

CREATE INDEX idx_distrito_provincia
    ON distrito(provincia_codigo);

CREATE INDEX idx_local_ubigeo
    ON local(ubigeo_cod);

CREATE INDEX idx_pedido_local_fecha
    ON pedido(local_id, created_at DESC);

CREATE INDEX idx_pedido_mesa_estado
    ON pedido(mesa_id, estado);

CREATE INDEX idx_comprobante_caja_fecha
    ON comprobante(caja_id, fecha DESC);

CREATE INDEX idx_comprobante_local_serie_correlativo
    ON comprobante(local_id, serie, correlativo);

CREATE INDEX idx_comprobante_subcuenta
    ON comprobante(subcuenta_id);

CREATE INDEX idx_pedido_subcuenta_comprobante_id
    ON pedido_subcuenta(comprobante_id);

CREATE INDEX idx_comprobante_item_comprobante
    ON comprobante_item(comprobante_id);

CREATE INDEX idx_caja_movimiento_caja_fecha
    ON caja_movimiento(caja_id, created_at ASC);

CREATE INDEX idx_caja_movimiento_ficha_compra
    ON caja_movimiento(ficha_compra_id) WHERE ficha_compra_id IS NOT NULL;

CREATE INDEX idx_caja_movimiento_gasto_manual
    ON caja_movimiento(gasto_manual_id) WHERE gasto_manual_id IS NOT NULL;

CREATE INDEX idx_gasto_manual_local_fecha
    ON gasto_manual(local_id, fecha DESC);

CREATE INDEX idx_ficha_compra_local_fecha
    ON ficha_compra(local_id, fecha_emision DESC);

CREATE INDEX idx_pedido_anulacion_local_fecha
    ON pedido_anulacion(local_id, anulado_at DESC);

-- Índices para el Dominio de Archivos y Metadatos MinIO S3
CREATE INDEX idx_archivo_tenant_entidad
    ON archivo(empresa_id, entidad_tipo, entidad_id);

CREATE INDEX idx_archivo_local
    ON archivo(local_id)
    WHERE local_id IS NOT NULL;

CREATE INDEX idx_archivo_expiracion
    ON archivo(expira_at)
    WHERE expira_at IS NOT NULL AND estado = 'disponible';

-- Límites del plan por sede: conteo de pisos, mesas y usuarios activos (CU-PROP-03)
CREATE INDEX idx_piso_local_estado ON piso(local_id, estado);

CREATE INDEX idx_mesa_local_estado ON mesa(local_id, estado);

CREATE INDEX idx_usuario_local_estado ON usuario(local_id, estado);

-- Pronóstico y reposición sugerida (CU-ADMIN-07, CU-PROP-08)
CREATE INDEX ix_solicitud_pronostico_local
    ON solicitud_pronostico (local_id, created_at DESC);

CREATE INDEX ix_recomendacion_local
    ON recomendacion_reposicion (local_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3.4 Funciones
-- ----------------------------------------------------------------------------

-- 3.4.1 Fecha de actualización automática
CREATE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3.4.2 Seguridad: administrador de la plataforma
CREATE FUNCTION fn_es_admin_saas()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN current_setting('app.current_user_role', true) = 'admin_saas';
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- 3.4.3 Seguridad: pertenencia a la sede o empresa
CREATE FUNCTION fn_pertenece_tenant(p_local_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    -- 1. Bypass para Administrador Global SaaS
    IF fn_es_admin_saas() THEN
        RETURN true;
    END IF;

    -- 2. Coincidencia directa de sede si está fijada en la sesión
    IF NULLIF(current_setting('app.current_local_id', true), '') IS NOT NULL THEN
        RETURN p_local_id = current_setting('app.current_local_id', true)::UUID;
    END IF;

    -- 3. Acceso multisede para Propietario (resuelto vía empresa_id)
    IF NULLIF(current_setting('app.current_empresa_id', true), '') IS NOT NULL THEN
        RETURN EXISTS (
            SELECT 1 FROM local
            WHERE id = p_local_id
              AND empresa_id = current_setting('app.current_empresa_id', true)::UUID
        );
    END IF;

    -- El acceso público (carta QR, comprobante) siempre fija la sede y se resuelve en el paso 2:
    -- sin sede no da acceso a ninguna tabla de sede.

    -- Falla cerrado por defecto
    RETURN false;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- 3.4.4 Siguiente correlativo de una serie de comprobantes
-- Aplica bloqueo exclusivo a nivel de fila (FOR UPDATE) sobre la serie electrónica
-- garantizando incremento monótono sin saltos ni duplicados bajo concurrencia.
CREATE FUNCTION fn_obtener_siguiente_correlativo(
    p_local_id UUID,
    p_tipo_comprobante VARCHAR,
    p_serie VARCHAR
)
RETURNS INT AS $$
DECLARE
    v_siguiente INT;
    v_max_existente INT;
BEGIN
    SELECT correlativo_actual
    INTO v_siguiente
    FROM comprobante_serie
    WHERE local_id = p_local_id
      AND tipo_comprobante = p_tipo_comprobante
      AND serie = p_serie
      AND activo = true
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_SERIE_NO_ENCONTRADA: Serie % de tipo % no activa para sede %', p_serie, p_tipo_comprobante, p_local_id;
    END IF;

    -- Verificar el mayor correlativo físico ya emitido en esta sede para la serie
    SELECT COALESCE(MAX(correlativo), 0)
    INTO v_max_existente
    FROM comprobante
    WHERE local_id = p_local_id
      AND serie = p_serie;

    -- El siguiente correlativo es estrictamente mayor tanto al acumulador de la serie como al máximo emitido
    v_siguiente := GREATEST(v_siguiente, v_max_existente) + 1;

    UPDATE comprobante_serie
    SET correlativo_actual = v_siguiente,
        updated_at = NOW()
    WHERE local_id = p_local_id
      AND tipo_comprobante = p_tipo_comprobante
      AND serie = p_serie;

    RETURN v_siguiente;
END;
$$ LANGUAGE plpgsql;

-- 3.4.5 Sede del comprobante según su caja
CREATE FUNCTION trg_fn_comprobante_asignar_local()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.local_id IS NULL THEN
        SELECT local_id INTO NEW.local_id FROM caja WHERE id = NEW.caja_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3.4.6 Código de promoción por sede
CREATE FUNCTION fn_generar_codigo_promocion(p_local_id UUID)
RETURNS VARCHAR AS $$
DECLARE
    v_year VARCHAR(4);
    v_seq INT;
    v_codigo VARCHAR(20);
BEGIN
    v_year := TO_CHAR(CURRENT_DATE, 'YYYY');
    SELECT COALESCE(MAX(NULLIF(regexp_replace(codigo, '^PROMO-' || v_year || '-', ''), '')::INT), 0) + 1
    INTO v_seq
    FROM promocion
    WHERE local_id = p_local_id AND codigo LIKE 'PROMO-' || v_year || '-%';

    v_codigo := 'PROMO-' || v_year || '-' || LPAD(v_seq::TEXT, 3, '0');
    RETURN v_codigo;
END;
$$ LANGUAGE plpgsql;

-- 3.4.7 Asignación del código de promoción
CREATE FUNCTION trg_fn_asignar_codigo_promocion()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.codigo IS NULL OR TRIM(NEW.codigo) = '' THEN
        NEW.codigo := fn_generar_codigo_promocion(NEW.local_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3.4.8 Ajuste físico de stock con auditoría
-- Aplica bloqueo exclusivo a nivel de fila (FOR UPDATE) sobre el insumo.
-- Registra inmutablemente la diferencia en auditoria_stock_ajuste.
-- Si el stock llega a 0, conmuta insumo.estado = 'agotado' y en cascada
-- apaga la disponibilidad de los platos dependientes en la carta (producto)
-- observando pedidos en cola en cocina (pedido_item.estado = 'no_disponible').
CREATE FUNCTION fn_inventario_ajustar_stock(
    p_insumo_id UUID,
    p_local_id UUID,
    p_usuario_id UUID,
    p_stock_nuevo DECIMAL,
    p_motivo VARCHAR,
    p_notas TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_insumo RECORD;
    v_stock_anterior DECIMAL(12, 3);
    v_diferencia DECIMAL(12, 3);
    v_estado_resultante VARCHAR(20);
    v_auditoria_id UUID;
    v_platos_bloqueados JSONB := '[]'::JSONB;
    v_pedidos_observados JSONB := '[]'::JSONB;
BEGIN
    -- 1. Bloqueo exclusivo de fila
    SELECT id, nombre, stock_actual, estado, local_id
    INTO v_insumo
    FROM insumo
    WHERE id = p_insumo_id AND local_id = p_local_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_INSUMO_NO_ENCONTRADO: Insumo % no existe en sede %', p_insumo_id, p_local_id;
    END IF;

    IF p_stock_nuevo < 0 THEN
        RAISE EXCEPTION 'ERR_STOCK_NEGATIVO: El stock físico no puede ser menor a 0';
    END IF;

    v_stock_anterior := v_insumo.stock_actual;
    v_diferencia := p_stock_nuevo - v_stock_anterior;

    -- 2. Estado resultante
    IF p_stock_nuevo = 0 THEN
        v_estado_resultante := 'agotado';
    ELSIF v_insumo.estado = 'agotado' AND p_stock_nuevo > 0 THEN
        v_estado_resultante := 'activo';
    ELSE
        v_estado_resultante := v_insumo.estado;
    END IF;

    -- 3. Inserción inmutable de auditoría
    v_auditoria_id := fn_uuid_v8();

    INSERT INTO auditoria_stock_ajuste (
        id, local_id, insumo_id, usuario_id,
        stock_anterior, stock_nuevo, diferencia,
        motivo, notas, created_at
    ) VALUES (
        v_auditoria_id, p_local_id, p_insumo_id, p_usuario_id,
        v_stock_anterior, p_stock_nuevo, v_diferencia,
        p_motivo, p_notas, NOW()
    );

    -- 4. Actualizar insumo
    UPDATE insumo
    SET stock_actual = p_stock_nuevo,
        estado = v_estado_resultante,
        updated_at = NOW()
    WHERE id = p_insumo_id;

    -- 5. Cascada a carta si stock = 0
    IF p_stock_nuevo = 0 THEN
        WITH platos_afectados AS (
            UPDATE producto p
            SET disponibilidad = 'agotado',
                motivo_agotado = 'quiebre_stock_receta',
                updated_at = NOW()
            FROM producto_insumo pi
            WHERE pi.producto_id = p.id
              AND pi.insumo_id = p_insumo_id
              AND p.disponibilidad = 'disponible'
            RETURNING p.id, p.nombre
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre)), '[]'::JSONB)
        INTO v_platos_bloqueados
        FROM platos_afectados;

        -- Identificar pedidos en cola en cocina para marcar 'no_disponible'
        WITH items_afectados AS (
            UPDATE pedido_item pit
            SET estado = 'no_disponible',
                updated_at = NOW()
            FROM producto_insumo pi, pedido ped, mesa m
            WHERE pit.producto_id = pi.producto_id
              AND pi.insumo_id = p_insumo_id
              AND pit.estado = 'en_cola'
              AND pit.pedido_id = ped.id
              AND ped.mesa_id = m.id
              AND ped.local_id = p_local_id
            RETURNING ped.id as pedido_id, m.numero as mesa, pit.producto_id, ped.mozo_id
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'pedido_id', pedido_id,
            'mesa', mesa,
            'producto', p.nombre,
            'mozo_id', mozo_id,
            'alerta_emitida', true
        )), '[]'::JSONB)
        INTO v_pedidos_observados
        FROM items_afectados ia
        JOIN producto p ON p.id = ia.producto_id;
    END IF;

    RETURN jsonb_build_object(
        'insumo_id', p_insumo_id,
        'nombre', v_insumo.nombre,
        'stock_anterior', v_stock_anterior,
        'stock_nuevo', p_stock_nuevo,
        'diferencia', v_diferencia,
        'estado_resultante', v_estado_resultante,
        'auditoria_id', v_auditoria_id,
        'platos_bloqueados_en_carta', v_platos_bloqueados,
        'pedidos_en_cola_observados', v_pedidos_observados,
        'mensaje', FORMAT('Stock de "%s" ajustado de %s a %s (Dif: %s).', v_insumo.nombre, v_stock_anterior, p_stock_nuevo, v_diferencia)
    );
END;
$$ LANGUAGE plpgsql VOLATILE;

-- 3.4.9 Guardado de recetas
-- Valida pertenencia de insumos al mismo local_id.
-- Reemplaza atómicamente producto_insumo, recalcula costo_estandar en producto
-- y evalúa disponibilidad (quiebre vs reactivación automática).
CREATE FUNCTION fn_receta_guardar(
    p_producto_id UUID,
    p_local_id UUID,
    p_items JSONB
)
RETURNS JSONB AS $$
DECLARE
    v_producto RECORD;
    v_item JSONB;
    v_insumo_id UUID;
    v_modo_calculo VARCHAR(20);
    v_rendimiento_platos DECIMAL(10, 2);
    v_cantidad_descuenta DECIMAL(12, 5);
    v_insumo_count INT;
    v_costo_teorico DECIMAL(10, 2) := 0.00;
    v_margen_bruto_pct DECIMAL(5, 1) := 0.0;
    v_hay_quiebre BOOLEAN := false;
    v_disponibilidad_nueva VARCHAR(20);
    v_motivo_agotado_nuevo VARCHAR(30);
    v_total_ingredientes INT := 0;
BEGIN
    -- 1. Validar que el producto existe y pertenece al local
    SELECT id, local_id, nombre, precio, disponibilidad, motivo_agotado
    INTO v_producto
    FROM producto
    WHERE id = p_producto_id AND local_id = p_local_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_PRODUCTO_NO_ENCONTRADO: El producto % no existe en la sede %', p_producto_id, p_local_id;
    END IF;

    -- 2. Limpiar receta anterior
    DELETE FROM producto_insumo WHERE producto_id = p_producto_id;

    -- 3. Si p_items tiene elementos, procesar e insertar cada ingrediente
    IF p_items IS NOT NULL AND jsonb_array_length(p_items) > 0 THEN
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
        LOOP
            v_insumo_id := (v_item->>'insumo_id')::UUID;
            v_modo_calculo := COALESCE(v_item->>'modo_calculo', 'exacto');

            IF v_item ? 'rendimiento_platos' AND (v_item->>'rendimiento_platos') IS NOT NULL AND (v_item->>'rendimiento_platos') <> '' THEN
                v_rendimiento_platos := (v_item->>'rendimiento_platos')::DECIMAL;
            ELSE
                v_rendimiento_platos := NULL;
            END IF;

            v_cantidad_descuenta := (v_item->>'cantidad_descuenta')::DECIMAL;

            -- Validar que el insumo pertenece a la misma sede y está activo/agotado (no inactivo)
            SELECT COUNT(*) INTO v_insumo_count
            FROM insumo
            WHERE id = v_insumo_id AND local_id = p_local_id AND estado != 'inactivo';

            IF v_insumo_count = 0 THEN
                RAISE EXCEPTION 'ERR_INSUMO_INVALIDO: El insumo % no pertenece a la sede o está inactivo', v_insumo_id;
            END IF;

            IF v_cantidad_descuenta <= 0 THEN
                RAISE EXCEPTION 'ERR_DOSIS_INVALIDA: La dosis a descontar debe ser mayor a 0 para el insumo %', v_insumo_id;
            END IF;

            INSERT INTO producto_insumo (
                producto_id, insumo_id, modo_calculo, rendimiento_platos, cantidad_descuenta
            ) VALUES (
                p_producto_id, v_insumo_id, v_modo_calculo, v_rendimiento_platos, v_cantidad_descuenta
            );

            v_total_ingredientes := v_total_ingredientes + 1;
        END LOOP;
    END IF;

    -- 4. Calcular costo teórico en base a la receta real
    SELECT COALESCE(SUM(pi.cantidad_descuenta * i.costo_unitario), 0.00)
    INTO v_costo_teorico
    FROM producto_insumo pi
    JOIN insumo i ON i.id = pi.insumo_id
    WHERE pi.producto_id = p_producto_id;

    -- 5. Calcular margen bruto (%)
    IF v_producto.precio > 0 THEN
        v_margen_bruto_pct := ROUND((((v_producto.precio - v_costo_teorico) / v_producto.precio) * 100)::NUMERIC, 1);
    ELSE
        v_margen_bruto_pct := 0.0;
    END IF;

    -- 6. Evaluar quiebre de stock de insumos
    SELECT EXISTS (
        SELECT 1
        FROM producto_insumo pi
        JOIN insumo i ON i.id = pi.insumo_id
        WHERE pi.producto_id = p_producto_id
          AND (i.stock_actual <= 0 OR i.estado = 'agotado')
    ) INTO v_hay_quiebre;

    v_disponibilidad_nueva := v_producto.disponibilidad;
    v_motivo_agotado_nuevo := v_producto.motivo_agotado;

    IF v_hay_quiebre THEN
        v_disponibilidad_nueva := 'agotado';
        v_motivo_agotado_nuevo := 'quiebre_stock_receta';
    ELSIF v_producto.disponibilidad = 'agotado' AND v_producto.motivo_agotado = 'quiebre_stock_receta' THEN
        v_disponibilidad_nueva := 'disponible';
        v_motivo_agotado_nuevo := NULL;
    END IF;

    -- 7. Actualizar tabla producto
    UPDATE producto
    SET costo_estandar = v_costo_teorico,
        disponibilidad = v_disponibilidad_nueva,
        motivo_agotado = v_motivo_agotado_nuevo,
        updated_at = NOW()
    WHERE id = p_producto_id;

    RETURN jsonb_build_object(
        'producto_id', p_producto_id,
        'nombre', v_producto.nombre,
        'costo_teorico', v_costo_teorico,
        'margen_bruto_pct', v_margen_bruto_pct,
        'disponibilidad', v_disponibilidad_nueva,
        'motivo_agotado', v_motivo_agotado_nuevo,
        'total_ingredientes', v_total_ingredientes,
        'mensaje', FORMAT('Receta de "%s" guardada exitosamente (%s ingredientes).', v_producto.nombre, v_total_ingredientes)
    );
END;
$$ LANGUAGE plpgsql VOLATILE;

-- 3.4.10 Capacidad de producción según el stock
CREATE FUNCTION fn_receta_calcular_capacidad(
    p_producto_id UUID,
    p_local_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_producto RECORD;
    v_detalles JSONB := '[]'::JSONB;
    v_capacidad_maxima INT := 0;
    v_cuello_botella_id UUID := NULL;
    v_cuello_botella_nombre VARCHAR := '';
    v_min_raciones INT := 2147483647;
    r RECORD;
BEGIN
    SELECT id, local_id, nombre INTO v_producto
    FROM producto
    WHERE id = p_producto_id AND local_id = p_local_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_PRODUCTO_NO_ENCONTRADO: El producto % no existe en la sede %', p_producto_id, p_local_id;
    END IF;

    -- Si no tiene receta, capacidad es 0
    IF NOT EXISTS (SELECT 1 FROM producto_insumo WHERE producto_id = p_producto_id) THEN
        RETURN jsonb_build_object(
            'capacidad_maxima_platos', 0,
            'insumo_cuello_botella_id', NULL,
            'insumo_cuello_botella_nombre', 'Sin receta asignada',
            'detalles', '[]'::JSONB
        );
    END IF;

    FOR r IN
        SELECT
            pi.insumo_id,
            i.nombre as insumo_nombre,
            i.stock_actual,
            i.unidad_medida,
            pi.cantidad_descuenta,
            CASE
                WHEN pi.cantidad_descuenta > 0 THEN FLOOR(i.stock_actual / pi.cantidad_descuenta)::INT
                ELSE 0
            END as platos_posibles
        FROM producto_insumo pi
        JOIN insumo i ON i.id = pi.insumo_id
        WHERE pi.producto_id = p_producto_id
        ORDER BY platos_posibles ASC
    LOOP
        IF r.platos_posibles < v_min_raciones THEN
            v_min_raciones := r.platos_posibles;
            v_cuello_botella_id := r.insumo_id;
            v_cuello_botella_nombre := r.insumo_nombre;
        END IF;

        v_detalles := v_detalles || jsonb_build_object(
            'insumo_id', r.insumo_id,
            'insumo_nombre', r.insumo_nombre,
            'stock_actual', r.stock_actual,
            'unidad_medida', r.unidad_medida,
            'cantidad_descuenta', r.cantidad_descuenta,
            'platos_posibles', r.platos_posibles,
            'es_cuello_botella', false
        );
    END LOOP;

    IF v_min_raciones = 2147483647 THEN
        v_capacidad_maxima := 0;
    ELSE
        v_capacidad_maxima := v_min_raciones;
    END IF;

    -- Marcar el cuello de botella en el array JSONB
    SELECT COALESCE(
        jsonb_agg(
            jsonb_set(
                elem,
                '{es_cuello_botella}',
                to_jsonb((elem->>'insumo_id')::UUID = v_cuello_botella_id)
            )
        ),
        '[]'::JSONB
    )
    INTO v_detalles
    FROM jsonb_array_elements(v_detalles) elem;

    RETURN jsonb_build_object(
        'capacidad_maxima_platos', v_capacidad_maxima,
        'insumo_cuello_botella_id', v_cuello_botella_id,
        'insumo_cuello_botella_nombre', v_cuello_botella_nombre,
        'detalles', v_detalles
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- 3.4.11 Descuento de insumos al despachar
-- Deduce insumos según receta culinaria y cantidad despachada.
-- Idempotente: Si pedido_item.stock_descontado = true, retorna sin duplicar.
-- Política Poka-Yoke de No-Bloqueo: Si stock < consumo, stock queda en 0 y
-- asienta 'inconsistencia_cocina' en auditoria_stock_ajuste sin detener fogones.
-- Conmuta automáticamente disponibilidad = 'agotado' en carta ante quiebre.
CREATE FUNCTION fn_inventario_descontar_receta(
    p_pedido_item_id UUID,
    p_usuario_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_item RECORD;
    v_producto RECORD;
    v_pedido RECORD;
    v_ing RECORD;
    v_insumo RECORD;
    v_dosis DECIMAL(12, 5);
    v_consumo DECIMAL(12, 3);
    v_stock_anterior DECIMAL(12, 3);
    v_stock_nuevo DECIMAL(12, 3);
    v_insumos_descontados JSONB := '[]'::JSONB;
    v_platos_afectados JSONB := '[]'::JSONB;
    v_inconsistencias INT := 0;
    v_auditoria_id UUID;
    v_quiebres_insumo INT := 0;
BEGIN
    SELECT pi.id, pi.pedido_id, pi.producto_id, pi.cantidad, pi.estado, pi.stock_descontado
    INTO v_item
    FROM pedido_item pi
    WHERE pi.id = p_pedido_item_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_PEDIDO_ITEM_NO_ENCONTRADO: Ítem de pedido % no existe', p_pedido_item_id;
    END IF;

    IF v_item.stock_descontado THEN
        RETURN jsonb_build_object(
            'pedido_item_id', p_pedido_item_id,
            'descontado', false,
            'ya_descontado', true,
            'mensaje', 'El stock de este ítem ya fue descontado previamente.',
            'insumos_descontados', '[]'::JSONB,
            'quiebres_generados', '[]'::JSONB
        );
    END IF;

    SELECT p.id, p.local_id, p.numero_comanda
    INTO v_pedido
    FROM pedido p
    WHERE p.id = v_item.pedido_id;

    SELECT pr.id, pr.nombre, pr.requiere_preparacion
    INTO v_producto
    FROM producto pr
    WHERE pr.id = v_item.producto_id;

    FOR v_ing IN
        SELECT
            pi.insumo_id,
            pi.modo_calculo,
            pi.rendimiento_platos,
            pi.cantidad_descuenta
        FROM producto_insumo pi
        WHERE pi.producto_id = v_item.producto_id
    LOOP
        IF v_ing.modo_calculo = 'rendimiento' AND v_ing.rendimiento_platos > 0 THEN
            v_dosis := (1.0 / v_ing.rendimiento_platos);
        ELSE
            v_dosis := v_ing.cantidad_descuenta;
        END IF;

        v_consumo := ROUND((v_dosis * v_item.cantidad)::NUMERIC, 3);

        SELECT i.id, i.nombre, i.unidad_medida, i.stock_actual, i.estado
        INTO v_insumo
        FROM insumo i
        WHERE i.id = v_ing.insumo_id AND i.local_id = v_pedido.local_id
        FOR UPDATE;

        IF FOUND THEN
            v_stock_anterior := v_insumo.stock_actual;

            IF v_stock_anterior < v_consumo THEN
                v_inconsistencias := v_inconsistencias + 1;
                v_stock_nuevo := 0.000;

                v_auditoria_id := fn_uuid_v8();
                INSERT INTO auditoria_stock_ajuste (
                    id, local_id, insumo_id, usuario_id,
                    stock_anterior, stock_nuevo, diferencia,
                    motivo, notas, created_at
                ) VALUES (
                    v_auditoria_id, v_pedido.local_id, v_insumo.id, p_usuario_id,
                    v_stock_anterior, 0.000, -v_stock_anterior,
                    'inconsistencia_cocina',
                    FORMAT('Inconsistencia en cocina: Plato "%s" (Comanda #%s) requería %s %s pero solo había %s',
                           v_producto.nombre, v_pedido.numero_comanda, v_consumo, v_insumo.unidad_medida, v_stock_anterior),
                    NOW()
                );
            ELSE
                v_stock_nuevo := v_stock_anterior - v_consumo;
            END IF;

            UPDATE insumo
            SET stock_actual = v_stock_nuevo,
                estado = CASE WHEN v_stock_nuevo <= 0 THEN 'agotado' ELSE estado END,
                updated_at = NOW()
            WHERE id = v_insumo.id;

            IF v_stock_nuevo <= 0 THEN
                v_quiebres_insumo := v_quiebres_insumo + 1;

                WITH platos_quiebre AS (
                    UPDATE producto p
                    SET disponibilidad = 'agotado',
                        motivo_agotado = 'quiebre_stock_receta',
                        updated_at = NOW()
                    FROM producto_insumo pi2
                    WHERE pi2.producto_id = p.id
                      AND pi2.insumo_id = v_insumo.id
                      AND p.disponibilidad = 'disponible'
                      AND p.local_id = v_pedido.local_id
                    RETURNING p.id, p.nombre
                )
                SELECT COALESCE(v_platos_afectados || jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'insumo_agotado', v_insumo.nombre)), v_platos_afectados)
                INTO v_platos_afectados
                FROM platos_quiebre;
            END IF;

            v_insumos_descontados := v_insumos_descontados || jsonb_build_object(
                'insumo_id', v_insumo.id,
                'insumo_nombre', v_insumo.nombre,
                'unidad_medida', v_insumo.unidad_medida,
                'dosis', v_dosis,
                'cantidad_item', v_item.cantidad,
                'consumo_total', v_consumo,
                'stock_anterior', v_stock_anterior,
                'stock_nuevo', v_stock_nuevo,
                'hubo_inconsistencia', (v_stock_anterior < v_consumo)
            );
        END IF;
    END LOOP;

    UPDATE pedido_item
    SET stock_descontado = true,
        updated_at = NOW()
    WHERE id = p_pedido_item_id;

    RETURN jsonb_build_object(
        'pedido_item_id', p_pedido_item_id,
        'descontado', true,
        'ya_descontado', false,
        'producto_nombre', v_producto.nombre,
        'cantidad', v_item.cantidad,
        'insumos_descontados', v_insumos_descontados,
        'inconsistencias', v_inconsistencias,
        'quiebres_generados', v_platos_afectados,
        'mensaje', FORMAT('Receta de "%s" descontada exitosamente (%s insumos procesados).', v_producto.nombre, jsonb_array_length(v_insumos_descontados))
    );
END;
$$ LANGUAGE plpgsql VOLATILE;

-- 3.4.12 Restitución de insumos al deshacer un despacho
-- Restituye el 100% de los insumos consumidos si pedido_item.stock_descontado = true.
-- Reactiva insumos a 'activo' y reactiva platos en carta si el quiebre fue superado.
CREATE FUNCTION fn_inventario_revertir_receta(
    p_pedido_item_id UUID,
    p_usuario_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_item RECORD;
    v_producto RECORD;
    v_pedido RECORD;
    v_ing RECORD;
    v_insumo RECORD;
    v_dosis DECIMAL(12, 5);
    v_consumo DECIMAL(12, 3);
    v_stock_anterior DECIMAL(12, 3);
    v_stock_nuevo DECIMAL(12, 3);
    v_insumos_restituidos JSONB := '[]'::JSONB;
    v_platos_reactivados JSONB := '[]'::JSONB;
BEGIN
    SELECT pi.id, pi.pedido_id, pi.producto_id, pi.cantidad, pi.estado, pi.stock_descontado
    INTO v_item
    FROM pedido_item pi
    WHERE pi.id = p_pedido_item_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_PEDIDO_ITEM_NO_ENCONTRADO: Ítem de pedido % no existe', p_pedido_item_id;
    END IF;

    IF NOT v_item.stock_descontado THEN
        RETURN jsonb_build_object(
            'pedido_item_id', p_pedido_item_id,
            'revertido', false,
            'no_descontado', true,
            'mensaje', 'El stock de este ítem no estaba descontado.',
            'insumos_restituidos', '[]'::JSONB,
            'platos_reactivados', '[]'::JSONB
        );
    END IF;

    SELECT p.id, p.local_id, p.numero_comanda
    INTO v_pedido
    FROM pedido p
    WHERE p.id = v_item.pedido_id;

    SELECT pr.id, pr.nombre
    INTO v_producto
    FROM producto pr
    WHERE pr.id = v_item.producto_id;

    FOR v_ing IN
        SELECT
            pi.insumo_id,
            pi.modo_calculo,
            pi.rendimiento_platos,
            pi.cantidad_descuenta
        FROM producto_insumo pi
        WHERE pi.producto_id = v_item.producto_id
    LOOP
        IF v_ing.modo_calculo = 'rendimiento' AND v_ing.rendimiento_platos > 0 THEN
            v_dosis := (1.0 / v_ing.rendimiento_platos);
        ELSE
            v_dosis := v_ing.cantidad_descuenta;
        END IF;

        v_consumo := ROUND((v_dosis * v_item.cantidad)::NUMERIC, 3);

        SELECT i.id, i.nombre, i.unidad_medida, i.stock_actual, i.estado
        INTO v_insumo
        FROM insumo i
        WHERE i.id = v_ing.insumo_id AND i.local_id = v_pedido.local_id
        FOR UPDATE;

        IF FOUND THEN
            v_stock_anterior := v_insumo.stock_actual;
            v_stock_nuevo := v_stock_anterior + v_consumo;

            UPDATE insumo
            SET stock_actual = v_stock_nuevo,
                estado = CASE WHEN v_insumo.estado = 'agotado' AND v_stock_nuevo > 0 THEN 'activo' ELSE estado END,
                updated_at = NOW()
            WHERE id = v_insumo.id;

            IF v_insumo.estado = 'agotado' AND v_stock_nuevo > 0 THEN
                WITH platos_reactivados AS (
                    UPDATE producto p
                    SET disponibilidad = 'disponible',
                        motivo_agotado = NULL,
                        updated_at = NOW()
                    WHERE p.local_id = v_pedido.local_id
                      AND p.disponibilidad = 'agotado'
                      AND p.motivo_agotado = 'quiebre_stock_receta'
                      AND NOT EXISTS (
                          SELECT 1
                          FROM producto_insumo pi2
                          JOIN insumo i2 ON i2.id = pi2.insumo_id
                          WHERE pi2.producto_id = p.id
                            AND (i2.stock_actual <= 0 OR i2.estado = 'agotado')
                      )
                    RETURNING p.id, p.nombre
                )
                SELECT COALESCE(v_platos_reactivados || jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre)), v_platos_reactivados)
                INTO v_platos_reactivados
                FROM platos_reactivados;
            END IF;

            v_insumos_restituidos := v_insumos_restituidos || jsonb_build_object(
                'insumo_id', v_insumo.id,
                'insumo_nombre', v_insumo.nombre,
                'unidad_medida', v_insumo.unidad_medida,
                'consumo_revertido', v_consumo,
                'stock_anterior', v_stock_anterior,
                'stock_nuevo', v_stock_nuevo
            );
        END IF;
    END LOOP;

    UPDATE pedido_item
    SET stock_descontado = false,
        updated_at = NOW()
    WHERE id = p_pedido_item_id;

    RETURN jsonb_build_object(
        'pedido_item_id', p_pedido_item_id,
        'revertido', true,
        'producto_nombre', v_producto.nombre,
        'insumos_restituidos', v_insumos_restituidos,
        'platos_reactivados', v_platos_reactivados,
        'mensaje', FORMAT('Receta de "%s" restituida exitosamente (%s insumos devueltos a bodega).', v_producto.nombre, jsonb_array_length(v_insumos_restituidos))
    );
END;
$$ LANGUAGE plpgsql VOLATILE;

-- 3.4.13 Anulación de una compra
CREATE FUNCTION fn_inventario_anular_compra(
    p_ficha_compra_id UUID,
    p_usuario_id UUID,
    p_motivo TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_ficha RECORD;
    v_item RECORD;
    v_insumo RECORD;
    v_prod RECORD;
    v_stock_anterior DECIMAL(12, 3);
    v_stock_nuevo DECIMAL(12, 3);
    v_diferencia DECIMAL(12, 3);
    v_deficit DECIMAL(12, 3);
    v_total_deficit DECIMAL(12, 3) := 0.000;
    v_insumos_afectados JSONB := '[]'::JSONB;
    v_platos_afectados JSONB := '[]'::JSONB;
BEGIN
    -- 1. Validación de motivo
    IF p_motivo IS NULL OR LENGTH(TRIM(p_motivo)) < 5 THEN
        RAISE EXCEPTION 'ERR_VALIDACION: Debe ingresar un motivo de anulación válido (mínimo 5 caracteres).';
    END IF;

    -- 2. Bloqueo pesimista y verificación de la ficha de compra
    SELECT fc.id, fc.local_id, fc.proveedor_id, fc.tipo_comprobante, fc.numero_comprobante, fc.es_autogenerado, fc.estado, fc.total
    INTO v_ficha
    FROM ficha_compra fc
    WHERE fc.id = p_ficha_compra_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_FICHA_NO_ENCONTRADA: Ficha de compra % no existe.', p_ficha_compra_id;
    END IF;

    IF v_ficha.estado = 'anulada' THEN
        RAISE EXCEPTION 'ERR_FICHA_YA_ANULADA: La ficha de compra ya se encuentra anulada.';
    END IF;

    -- 3. Iteración atómica por cada ítem de compra con plan de contingencia Piso 0 (GREATEST 0 Floor)
    FOR v_item IN
        SELECT fcd.id, fcd.insumo_id, fcd.cantidad, fcd.precio_unitario, fcd.subtotal,
               i.nombre AS insumo_nombre, i.unidad_medida, i.stock_actual, i.stock_minimo
        FROM ficha_compra_detalle fcd
        JOIN insumo i ON i.id = fcd.insumo_id
        WHERE fcd.ficha_compra_id = p_ficha_compra_id
        ORDER BY fcd.id
    LOOP
        -- Bloquear el insumo para evitar carreras de stock concurrentes
        SELECT id, nombre, unidad_medida, stock_actual, stock_minimo, estado
        INTO v_insumo
        FROM insumo
        WHERE id = v_item.insumo_id
        FOR UPDATE;

        v_stock_anterior := v_insumo.stock_actual;
        -- Aplicar plan de contingencia de piso 0
        v_stock_nuevo := GREATEST(0.000, v_stock_anterior - v_item.cantidad);
        v_diferencia := v_stock_nuevo - v_stock_anterior;
        -- Si la compra superaba el stock disponible, la diferencia fue consumida previamente en fogones
        v_deficit := GREATEST(0.000, v_item.cantidad - v_stock_anterior);
        v_total_deficit := v_total_deficit + v_deficit;

        -- Actualizar insumo físico
        UPDATE insumo
        SET stock_actual = v_stock_nuevo,
            estado = CASE WHEN v_stock_nuevo <= 0.000 THEN 'agotado' ELSE estado END,
            updated_at = NOW()
        WHERE id = v_item.insumo_id;

        -- Asentar contabilidad física inmutable en auditoria_stock_ajuste
        INSERT INTO auditoria_stock_ajuste (
            local_id,
            insumo_id,
            usuario_id,
            stock_anterior,
            stock_nuevo,
            diferencia,
            motivo,
            notas,
            created_at
        ) VALUES (
            v_ficha.local_id,
            v_item.insumo_id,
            p_usuario_id,
            v_stock_anterior,
            v_stock_nuevo,
            v_diferencia,
            'conteo_fisico_inventario',
            format('Anulación Compra #%s. Deducción física con piso 0. Cantidad compra: %s %s. Stock anterior: %s. Déficit cocina absorbido: %s %s. Motivo: %s',
                   v_ficha.numero_comprobante, v_item.cantidad, v_item.unidad_medida, v_stock_anterior, v_deficit, v_item.unidad_medida, p_motivo),
            NOW()
        );

        -- Detectar si este insumo cae en quiebre y apagar platos activos dependientes
        IF v_stock_nuevo <= v_insumo.stock_minimo THEN
            FOR v_prod IN
                SELECT DISTINCT p.id, p.nombre
                FROM producto_insumo pi
                JOIN producto p ON p.id = pi.producto_id
                WHERE pi.insumo_id = v_item.insumo_id
                  AND p.disponibilidad = 'disponible'
                  AND v_stock_nuevo < pi.cantidad_descuenta
            LOOP
                UPDATE producto
                SET disponibilidad = 'agotado',
                    updated_at = NOW()
                WHERE id = v_prod.id;

                v_platos_afectados := v_platos_afectados || jsonb_build_object(
                    'producto_id', v_prod.id,
                    'producto_nombre', v_prod.nombre,
                    'insumo_critico', v_item.insumo_nombre
                );
            END LOOP;
        END IF;

        v_insumos_afectados := v_insumos_afectados || jsonb_build_object(
            'insumo_id', v_item.insumo_id,
            'insumo_nombre', v_item.insumo_nombre,
            'unidad_medida', v_item.unidad_medida,
            'stock_anterior', v_stock_anterior,
            'stock_nuevo', v_stock_nuevo,
            'cantidad_a_restar', v_item.cantidad,
            'deficit_consumido', v_deficit,
            'quedara_en_quiebre', (v_stock_nuevo <= v_insumo.stock_minimo)
        );
    END LOOP;

    -- 4. Marcar ficha de compra como anulada
    UPDATE ficha_compra
    SET estado = 'anulada',
        motivo_anulacion = p_motivo,
        anulado_por = p_usuario_id,
        anulado_at = NOW()
    WHERE id = p_ficha_compra_id;

    RETURN jsonb_build_object(
        'ok', true,
        'ficha_id', p_ficha_compra_id,
        'numero_comprobante', v_ficha.numero_comprobante,
        'estado', 'anulada',
        'motivo_anulacion', p_motivo,
        'total_deficit_consumido', v_total_deficit,
        'insumos_afectados', v_insumos_afectados,
        'platos_agotados', v_platos_afectados
    );
END;
$$ LANGUAGE plpgsql VOLATILE;

-- 3.4.14 Reingreso de productos sellados
-- Aplica a productos no transformados en cocina (bebidas selladas, botellas, latas, empaquetados).
-- Si el cliente devuelve el ítem intacto o se emite una Nota de Crédito en Caja, restituye
-- el stock físico de sus insumos y genera un asiento inmutable en auditoria_stock_ajuste
-- con motivo 'ingreso_manual'. Conmuta pedido_item.stock_descontado = false.
CREATE FUNCTION fn_inventario_reingresar_item_sellado(
    p_pedido_item_id UUID,
    p_usuario_id UUID,
    p_motivo TEXT DEFAULT NULL
)
RETURNS JSONB AS $func$
DECLARE
    v_item RECORD;
    v_producto RECORD;
    v_pedido RECORD;
    v_ing RECORD;
    v_insumo RECORD;
    v_dosis DECIMAL(12, 5);
    v_consumo DECIMAL(12, 3);
    v_stock_anterior DECIMAL(12, 3);
    v_stock_nuevo DECIMAL(12, 3);
    v_auditoria_id UUID;
    v_insumos_restituidos JSONB := '[]'::JSONB;
    v_platos_reactivados JSONB := '[]'::JSONB;
BEGIN
    -- 1. Obtener y bloquear el pedido_item
    SELECT pi.id, pi.pedido_id, pi.producto_id, pi.cantidad, pi.estado, pi.stock_descontado, pi.es_merma
    INTO v_item
    FROM pedido_item pi
    WHERE pi.id = p_pedido_item_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ERR_PEDIDO_ITEM_NO_ENCONTRADO: Ítem de pedido % no existe', p_pedido_item_id;
    END IF;

    -- Si NO estaba descontado, retornar de forma idempotente sin error
    IF NOT v_item.stock_descontado THEN
        RETURN jsonb_build_object(
            'pedido_item_id', p_pedido_item_id,
            'reingresado', false,
            'no_descontado', true,
            'mensaje', 'El stock de este ítem no estaba descontado previamente.',
            'insumos_restituidos', '[]'::JSONB,
            'platos_reactivados', '[]'::JSONB
        );
    END IF;

    -- 2. Obtener datos del pedido y local
    SELECT p.id, p.local_id, p.numero_comanda
    INTO v_pedido
    FROM pedido p
    WHERE p.id = v_item.pedido_id;

    -- 3. Obtener datos del producto
    SELECT pr.id, pr.nombre, pr.requiere_preparacion
    INTO v_producto
    FROM producto pr
    WHERE pr.id = v_item.producto_id;

    -- 4. Iterar sobre la receta culinaria de producto_insumo
    FOR v_ing IN
        SELECT
            pi.insumo_id,
            pi.modo_calculo,
            pi.rendimiento_platos,
            pi.cantidad_descuenta
        FROM producto_insumo pi
        WHERE pi.producto_id = v_item.producto_id
    LOOP
        IF v_ing.modo_calculo = 'rendimiento' AND v_ing.rendimiento_platos > 0 THEN
            v_dosis := (1.0 / v_ing.rendimiento_platos);
        ELSE
            v_dosis := v_ing.cantidad_descuenta;
        END IF;

        v_consumo := ROUND((v_dosis * v_item.cantidad)::NUMERIC, 3);

        SELECT i.id, i.nombre, i.unidad_medida, i.stock_actual, i.estado
        INTO v_insumo
        FROM insumo i
        WHERE i.id = v_ing.insumo_id AND i.local_id = v_pedido.local_id
        FOR UPDATE;

        IF FOUND THEN
            v_stock_anterior := v_insumo.stock_actual;
            v_stock_nuevo := v_stock_anterior + v_consumo;

            -- Actualizar existencias del insumo y reactivar si estaba agotado
            UPDATE insumo
            SET stock_actual = v_stock_nuevo,
                estado = CASE WHEN v_insumo.estado = 'agotado' AND v_stock_nuevo > 0 THEN 'activo' ELSE estado END,
                updated_at = NOW()
            WHERE id = v_insumo.id;

            -- Asentar movimiento inmutable en auditoria_stock_ajuste con motivo 'ingreso_manual'
            v_auditoria_id := fn_uuid_v8();
            INSERT INTO auditoria_stock_ajuste (
                id, local_id, insumo_id, usuario_id,
                stock_anterior, stock_nuevo, diferencia,
                motivo, notas, created_at
            ) VALUES (
                v_auditoria_id, v_pedido.local_id, v_insumo.id, p_usuario_id,
                v_stock_anterior, v_stock_nuevo, v_consumo,
                'ingreso_manual',
                FORMAT('Reingreso de ítem sellado: %s x "%s" (Comanda #%s). Motivo: %s',
                       v_item.cantidad, v_producto.nombre, v_pedido.numero_comanda, COALESCE(p_motivo, 'Restitución asistida de ítem sellado')),
                NOW()
            );

            -- Reactivación de platos en carta que estaban agotados por quiebre_stock_receta
            IF v_insumo.estado = 'agotado' AND v_stock_nuevo > 0 THEN
                WITH platos_reactivados AS (
                    UPDATE producto p
                    SET disponibilidad = 'disponible',
                        motivo_agotado = NULL,
                        updated_at = NOW()
                    WHERE p.local_id = v_pedido.local_id
                      AND p.disponibilidad = 'agotado'
                      AND p.motivo_agotado = 'quiebre_stock_receta'
                      AND NOT EXISTS (
                          SELECT 1
                          FROM producto_insumo pi2
                          JOIN insumo i2 ON i2.id = pi2.insumo_id
                          WHERE pi2.producto_id = p.id
                            AND (i2.stock_actual <= 0 OR i2.estado = 'agotado')
                      )
                    RETURNING p.id, p.nombre
                )
                SELECT COALESCE(v_platos_reactivados || jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre)), v_platos_reactivados)
                INTO v_platos_reactivados
                FROM platos_reactivados;
            END IF;

            v_insumos_restituidos := v_insumos_restituidos || jsonb_build_object(
                'insumo_id', v_insumo.id,
                'insumo_nombre', v_insumo.nombre,
                'unidad_medida', v_insumo.unidad_medida,
                'consumo_revertido', v_consumo,
                'stock_anterior', v_stock_anterior,
                'stock_nuevo', v_stock_nuevo,
                'auditoria_id', v_auditoria_id
            );
        END IF;
    END LOOP;

    -- 5. Conmutar el ítem a stock_descontado = false y descartar merma
    UPDATE pedido_item
    SET stock_descontado = false,
        es_merma = false,
        updated_at = NOW()
    WHERE id = p_pedido_item_id;

    RETURN jsonb_build_object(
        'pedido_item_id', p_pedido_item_id,
        'reingresado', true,
        'producto_nombre', v_producto.nombre,
        'cantidad', v_item.cantidad,
        'insumos_restituidos', v_insumos_restituidos,
        'platos_reactivados', v_platos_reactivados,
        'mensaje', FORMAT('Ítem sellado "%s" reingresado a bodega exitosamente (%s insumos devueltos).', v_producto.nombre, jsonb_array_length(v_insumos_restituidos))
    );
END;
$func$ LANGUAGE plpgsql VOLATILE;

-- ----------------------------------------------------------------------------
-- 3.5 Disparadores
-- ----------------------------------------------------------------------------
-- Código de promoción
CREATE TRIGGER trg_asignar_codigo_promocion
    BEFORE INSERT ON promocion
    FOR EACH ROW EXECUTE FUNCTION trg_fn_asignar_codigo_promocion();

-- Sede del comprobante
CREATE TRIGGER trg_comprobante_asignar_local
    BEFORE INSERT ON comprobante
    FOR EACH ROW EXECUTE FUNCTION trg_fn_comprobante_asignar_local();

-- Fecha de actualización
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'plan', 'empresa', 'suscripcion', 'local', 'usuario', 'horario_atencion',
        'configuracion_kds', 'politicas_reserva', 'piso', 'mesa', 'categoria_producto', 'proveedor',
        'insumo', 'producto', 'reserva', 'promocion', 'metodo_pago_local', 'pedido', 'pedido_item',
        'pedido_subcuenta', 'cliente', 'caja', 'comprobante_serie', 'comprobante', 'outbox_event',
        'archivo'
    ] LOOP
        EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();', t);
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3.6 Vistas
-- ----------------------------------------------------------------------------

-- 3.6.1 Resumen de empresas y suscripciones
CREATE VIEW v_saas_tenants_resumen AS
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

-- 3.6.2 Ventas por hora
CREATE VIEW v_analitica_ventas_horarias AS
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

-- 3.6.3 Clasificación de platos por rentabilidad
CREATE VIEW v_menu_engineering_cuadrantes AS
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

-- 3.6.4 Desempeño de los mozos
CREATE VIEW v_desempeno_mozos_salon AS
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

-- 3.6.5 Consumo por cliente
CREATE VIEW vw_cliente_resumen_consumo AS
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

-- 3.6.6 Detalle de anulaciones
CREATE VIEW v_pedido_anulacion_detalle AS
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

-- 3.6.7 Las vistas respetan la seguridad por filas de quien consulta
-- Antes de PostgreSQL 15 no existe security_invoker: en su lugar, rc_app pasa a ser su dueño.
DO $$
DECLARE
    v text;
BEGIN
    FOREACH v IN ARRAY ARRAY[
        'v_saas_tenants_resumen', 'v_analitica_ventas_horarias', 'v_menu_engineering_cuadrantes',
        'v_desempeno_mozos_salon', 'vw_cliente_resumen_consumo', 'v_pedido_anulacion_detalle'
    ] LOOP
        IF current_setting('server_version_num')::int >= 150000 THEN
            EXECUTE format('ALTER VIEW %I SET (security_invoker = true)', v);
        ELSIF (SELECT rolsuper FROM pg_roles WHERE rolname = current_user)
              AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rc_app') THEN
            EXECUTE format('ALTER VIEW %I OWNER TO rc_app', v);
        END IF;
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3.7 Seguridad por filas (RLS): cada empresa y sede ve solo su información
-- ----------------------------------------------------------------------------

-- 3.7.1 Tablas de empresa

ALTER TABLE empresa ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_empresa_isolation ON empresa
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
        -- Acceso público: solo la empresa de la sede fijada (emisor del comprobante QR)
        OR (
            current_setting('app.public_access', true) = 'true'
            AND id = (SELECT l.empresa_id FROM local l WHERE l.id = NULLIF(current_setting('app.current_local_id', true), '')::UUID)
        )
    );

ALTER TABLE suscripcion ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_suscripcion_isolation ON suscripcion
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
    );

ALTER TABLE pago ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_pago_isolation ON pago
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
    );

ALTER TABLE usuario ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_usuario_isolation ON usuario
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
        OR id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
    );

ALTER TABLE cliente ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_cliente_isolation ON cliente
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
    );

ALTER TABLE suscripcion_suspension ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_suscripcion_suspension_isolation ON suscripcion_suspension
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
    );

ALTER TABLE log_auditoria ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_log_auditoria_isolation ON log_auditoria
    FOR ALL
    USING (
        fn_es_admin_saas()
        OR empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
    );

-- 3.7.2 Tablas de sede

DO $$
DECLARE
    t text;
    tables text[] := ARRAY[
        'local', 'horario_atencion', 'horario_excepcion', 'configuracion_kds',
        'politicas_reserva', 'piso', 'mesa', 'reserva', 'categoria_producto',
        'producto', 'insumo', 'auditoria_stock_ajuste', 'proveedor',
        'ficha_compra', 'promocion', 'metodo_pago_local', 'pedido',
        'caja', 'comprobante_serie', 'gasto_manual', 'caja_movimiento',
        'auditoria_caja_cierre', 'pedido_anulacion',
        'solicitud_pronostico', 'recomendacion_reposicion'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
        IF t = 'local' THEN
            EXECUTE format('CREATE POLICY %I ON %I FOR ALL USING (fn_es_admin_saas() OR empresa_id = NULLIF(current_setting(''app.current_empresa_id'', true), '''')::UUID OR (current_setting(''app.public_access'', true) = ''true'' AND estado = ''activo''));', 'p_' || t || '_tenant', t);
        ELSE
            EXECUTE format('CREATE POLICY %I ON %I FOR ALL USING (fn_pertenece_tenant(local_id));', 'p_' || t || '_tenant', t);
        END IF;
    END LOOP;
END $$;

-- 3.7.3 Tablas de detalle, según su tabla principal

ALTER TABLE reserva_mesa ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_reserva_mesa_tenant ON reserva_mesa
    FOR ALL
    USING (EXISTS (SELECT 1 FROM reserva r WHERE r.id = reserva_mesa.reserva_id AND fn_pertenece_tenant(r.local_id)));

ALTER TABLE producto_insumo ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_producto_insumo_tenant ON producto_insumo
    FOR ALL
    USING (EXISTS (SELECT 1 FROM producto p WHERE p.id = producto_insumo.producto_id AND fn_pertenece_tenant(p.local_id)));

ALTER TABLE proveedor_insumo_habitual ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_prov_insumo_hab_tenant ON proveedor_insumo_habitual
    FOR ALL
    USING (EXISTS (SELECT 1 FROM proveedor pr WHERE pr.id = proveedor_insumo_habitual.proveedor_id AND fn_pertenece_tenant(pr.local_id)));

ALTER TABLE ficha_compra_detalle ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_ficha_compra_detalle_tenant ON ficha_compra_detalle
    FOR ALL
    USING (EXISTS (SELECT 1 FROM ficha_compra fc WHERE fc.id = ficha_compra_detalle.ficha_compra_id AND fn_pertenece_tenant(fc.local_id)));

ALTER TABLE pedido_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_pedido_item_tenant ON pedido_item
    FOR ALL
    USING (EXISTS (SELECT 1 FROM pedido p WHERE p.id = pedido_item.pedido_id AND fn_pertenece_tenant(p.local_id)));

ALTER TABLE pedido_subcuenta ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_pedido_subcuenta_tenant ON pedido_subcuenta
    FOR ALL
    USING (EXISTS (SELECT 1 FROM pedido p WHERE p.id = pedido_subcuenta.pedido_id AND fn_pertenece_tenant(p.local_id)));

ALTER TABLE pedido_subcuenta_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_pedido_subcuenta_item_tenant ON pedido_subcuenta_item
    FOR ALL
    USING (EXISTS (SELECT 1 FROM pedido_subcuenta ps JOIN pedido p ON p.id = ps.pedido_id WHERE ps.id = pedido_subcuenta_item.subcuenta_id AND fn_pertenece_tenant(p.local_id)));

-- 3.7.4 Comprobantes y archivos, con acceso público por código QR

ALTER TABLE comprobante ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_comprobante_tenant ON comprobante
    FOR ALL
    USING (
        fn_pertenece_tenant(local_id)
        OR (current_setting('app.public_access', true) = 'true' AND token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID)
    );

ALTER TABLE comprobante_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_comprobante_item_tenant ON comprobante_item
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM comprobante c
            JOIN caja ca ON ca.id = c.caja_id
            WHERE c.id = comprobante_item.comprobante_id
            AND (
                fn_pertenece_tenant(ca.local_id)
                OR (
                    current_setting('app.public_access', true) = 'true'
                    AND c.token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID
                )
            )
        )
    );

ALTER TABLE archivo ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_archivo_tenant ON archivo
    FOR ALL
    USING (
        -- 1. Bypass para Administrador Global SaaS
        fn_es_admin_saas()
        -- 2. Aislamiento por tenant para archivos privados/temporales
        OR (
            empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
            AND (local_id IS NULL OR fn_pertenece_tenant(local_id))
        )
        -- 3. Archivos públicos de catálogo para cartas QR abiertas
        OR (visibilidad = 'catalogo' AND (local_id IS NULL OR fn_pertenece_tenant(local_id)))
        -- 4. Acceso público controlado a comprobantes mediante token QR (CU-CLIENTE-02)
        OR (
            current_setting('app.public_access', true) = 'true'
            AND entidad_tipo = 'comprobante_pdf'
            AND EXISTS (
                SELECT 1 FROM comprobante c
                WHERE c.id = archivo.entidad_id
                  AND c.token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID
            )
        )
    );

-- 3.7.5 Aplicación de las políticas también al dueño de las tablas

DO $$
DECLARE
    t text;
BEGIN
    FOR t IN
        SELECT c.relname FROM pg_class c
        WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
          AND c.relname = ANY (ARRAY[
              'plan', 'empresa', 'suscripcion', 'departamento', 'provincia', 'distrito', 'local',
              'usuario', 'suscripcion_suspension', 'pago', 'horario_atencion', 'horario_excepcion',
              'configuracion_kds', 'politicas_reserva', 'piso', 'mesa', 'categoria_producto',
              'proveedor', 'insumo', 'proveedor_insumo_habitual', 'producto', 'producto_insumo',
              'auditoria_stock_ajuste', 'ficha_compra', 'ficha_compra_detalle', 'reserva',
              'reserva_mesa', 'promocion', 'metodo_pago_local', 'pedido', 'pedido_item',
              'pedido_subcuenta', 'pedido_subcuenta_item', 'cliente', 'caja', 'comprobante_serie',
              'comprobante', 'comprobante_item', 'gasto_manual', 'caja_movimiento',
              'auditoria_caja_cierre', 'log_auditoria', 'pedido_anulacion', 'outbox_event',
              'outbox_entrega', 'solicitud_pronostico', 'recomendacion_reposicion', 'archivo'
          ])
    LOOP
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    END LOOP;
END $$;

-- ============================================================================
-- 4. SERVICIO DE ANALÍTICA
-- ============================================================================

CREATE SCHEMA analitica;

-- ----------------------------------------------------------------------------
-- 4.1 Tablas
-- ----------------------------------------------------------------------------
-- Ventas recibidas del sistema principal
CREATE TABLE analitica.venta (
    comprobante_id   uuid PRIMARY KEY,
    empresa_id       uuid NOT NULL,
    local_id         uuid NOT NULL,
    pedido_id        uuid NOT NULL,
    tipo             varchar(15) NOT NULL CHECK (tipo IN ('boleta','factura','nota_venta')),
    fecha            timestamptz NOT NULL,
    fecha_operativa  date NOT NULL,
    mozo_id          uuid NOT NULL,
    mozo_nombre      varchar(150) NOT NULL,
    comensales       smallint,
    medio_pago       varchar(20) NOT NULL CHECK (medio_pago IN ('efectivo','tarjeta','billetera_digital')),
    subtotal_consumo numeric(12,2) NOT NULL,
    descuento        numeric(12,2) NOT NULL DEFAULT 0,
    monto_recargo    numeric(12,2) NOT NULL DEFAULT 0,
    total            numeric(12,2) NOT NULL,
    promocion_id     uuid,
    estado           varchar(10) NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente','anulada')),
    anulada_en       timestamptz,
    recibido_en      timestamptz NOT NULL DEFAULT now()
);

-- Productos de cada venta
CREATE TABLE analitica.venta_item (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    comprobante_id   uuid NOT NULL REFERENCES analitica.venta (comprobante_id) ON DELETE CASCADE,
    local_id         uuid NOT NULL,
    fecha_operativa  date NOT NULL,
    producto_id      uuid NOT NULL,
    producto_nombre  varchar(150) NOT NULL,
    categoria_id     uuid,
    categoria_nombre varchar(100),
    cantidad         integer NOT NULL CHECK (cantidad > 0),
    precio_unitario  numeric(10,2) NOT NULL,
    subtotal         numeric(12,2) NOT NULL,
    costo_estandar   numeric(10,2)
);

-- Productos con ventas registradas
CREATE TABLE analitica.producto_visto (
    producto_id      uuid PRIMARY KEY,
    empresa_id       uuid NOT NULL,
    local_id         uuid NOT NULL,
    nombre           varchar(150) NOT NULL,
    categoria_nombre varchar(100),
    primera_venta    date NOT NULL,
    ultima_venta     date NOT NULL
);

-- Ventas diarias por producto
CREATE TABLE analitica.venta_diaria_producto (
    local_id        uuid NOT NULL,
    producto_id     uuid NOT NULL,
    fecha_operativa date NOT NULL,
    empresa_id      uuid NOT NULL,
    unidades        integer NOT NULL,
    ingreso         numeric(14,2) NOT NULL,
    PRIMARY KEY (local_id, producto_id, fecha_operativa)
);

-- Anulaciones de pedidos
CREATE TABLE analitica.anulacion (
    anulacion_id       uuid PRIMARY KEY,
    empresa_id         uuid NOT NULL,
    local_id           uuid NOT NULL,
    pedido_id          uuid NOT NULL,
    pedido_item_id     uuid,
    producto_id        uuid,
    producto_nombre    varchar(150),
    cantidad           integer NOT NULL,
    monto_total        numeric(12,2) NOT NULL,
    tipo_anulacion     varchar(30) NOT NULL,
    motivo_categoria   varchar(50),
    es_merma           boolean NOT NULL DEFAULT false,
    costo_merma        numeric(10,2),
    minutos_espera     integer,
    mozo_id            uuid,
    mozo_nombre        varchar(150),
    anulado_por_id     uuid,
    anulado_por_nombre varchar(150),
    anulado_en         timestamptz NOT NULL,
    fecha_operativa    date NOT NULL
);

-- Eventos ya procesados, para no repetirlos
CREATE TABLE analitica.evento_procesado (
    evento_id    uuid PRIMARY KEY,
    tipo         varchar(60) NOT NULL,
    procesado_en timestamptz NOT NULL DEFAULT now()
);

-- Anulaciones que llegaron antes que su venta
CREATE TABLE analitica.anulacion_pendiente (
    comprobante_id uuid PRIMARY KEY,
    anulada_en     timestamptz NOT NULL,
    recibido_en    timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4.2 Índices
-- ----------------------------------------------------------------------------
CREATE INDEX ix_venta_local_jornada ON analitica.venta (local_id, fecha_operativa);
CREATE INDEX ix_venta_local_fecha ON analitica.venta (local_id, fecha);
CREATE INDEX ix_venta_local_mozo ON analitica.venta (local_id, mozo_id, fecha_operativa);
CREATE INDEX ix_item_local_producto ON analitica.venta_item (local_id, producto_id, fecha_operativa);
CREATE INDEX ix_item_comprobante ON analitica.venta_item (comprobante_id);
CREATE INDEX ix_producto_local ON analitica.producto_visto (local_id);
CREATE INDEX ix_anulacion_local_jornada ON analitica.anulacion (local_id, fecha_operativa);

-- ============================================================================
-- 5. SERVICIO DE PRONÓSTICO
-- ============================================================================

CREATE SCHEMA pronostico;

-- ----------------------------------------------------------------------------
-- 5.1 Tablas
-- ----------------------------------------------------------------------------
-- Versiones del modelo de cada local
CREATE TABLE pronostico.modelo_version (
    id                uuid PRIMARY KEY,
    empresa_id        uuid NOT NULL,
    local_id          uuid NOT NULL,
    algoritmo         varchar(80) NOT NULL,
    version_variables varchar(10) NOT NULL,
    datos_desde       date NOT NULL,
    datos_hasta       date NOT NULL,
    metricas          jsonb NOT NULL DEFAULT '{}',
    ficha             jsonb NOT NULL,
    artefacto_uri     text NOT NULL,
    artefacto_sha256  char(64) NOT NULL,
    estado            varchar(10) NOT NULL CHECK (estado IN ('vigente','retirado')),
    publicado_en      timestamptz NOT NULL,
    registrado_en     timestamptz NOT NULL DEFAULT now(),
    retirado_en       timestamptz
);

-- Ejecuciones del pronóstico
CREATE TABLE pronostico.ejecucion (
    id                       uuid PRIMARY KEY,
    solicitud_id             uuid NOT NULL,
    empresa_id               uuid NOT NULL,
    local_id                 uuid NOT NULL,
    solicitada_por           uuid NOT NULL,
    modelo_version_id        uuid REFERENCES pronostico.modelo_version (id),
    version_rc_pronostico    varchar(20) NOT NULL,
    jornada_actual           date NOT NULL,
    fecha_inicio             date NOT NULL,
    horizonte_dias           smallint NOT NULL CHECK (horizonte_dias BETWEEN 1 AND 7),
    datos_desde              date,
    datos_hasta              date,
    huella_datos             char(64),
    calendario               jsonb NOT NULL DEFAULT '{}',
    datos_actualizados_hasta timestamptz,
    estado                   varchar(12) NOT NULL CHECK (estado IN ('completada','fallida')),
    error                    varchar(40),
    duracion_ms              integer,
    creada_en                timestamptz NOT NULL DEFAULT now(),
    dias_con_ventas          integer CHECK (dias_con_ventas >= 0)
);

-- Predicciones por producto y fecha
CREATE TABLE pronostico.prediccion (
    ejecucion_id    uuid NOT NULL REFERENCES pronostico.ejecucion (id) ON DELETE CASCADE,
    producto_id     uuid NOT NULL,
    fecha           date NOT NULL,
    producto_nombre varchar(150) NOT NULL,
    unidades_p50    numeric(10,2) NOT NULL CHECK (unidades_p50 >= 0),
    unidades_p90    numeric(10,2) NOT NULL,
    metodo          varchar(14) NOT NULL
                    CHECK (metodo IN ('modelo','baseline','cerrado','sin_historial')),
    motivo          varchar(40)
                    CHECK (motivo IN ('historial_minimo','modelo_no_disponible',
                                      'producto_no_visto','historial_reciente_insuficiente')),
    PRIMARY KEY (ejecucion_id, producto_id, fecha),
    CHECK (unidades_p90 >= unidades_p50),
    CHECK ((metodo = 'baseline') = (motivo IS NOT NULL))
);

-- ----------------------------------------------------------------------------
-- 5.2 Índices
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX uq_modelo_vigente ON pronostico.modelo_version (local_id) WHERE estado = 'vigente';
CREATE INDEX ix_ejecucion_local ON pronostico.ejecucion (local_id, creada_en DESC);
CREATE UNIQUE INDEX uq_ejecucion_solicitud ON pronostico.ejecucion (solicitud_id) WHERE estado = 'completada';

-- ============================================================================
-- 6. VERSIONES DEL ESQUEMA
-- ============================================================================
-- Indican a la aplicación que las tablas ya existen, para que no intente crearlas de nuevo
CREATE TABLE migrations (
    id SERIAL PRIMARY KEY,
    migration VARCHAR(255) NOT NULL,
    batch INT NOT NULL
);
INSERT INTO migrations (migration, batch) VALUES
    ('2026_11_02_021504_crear_esquema_base', 1),
    ('2026_11_25_104757_retirar_tabla_snapshot_stock_diario', 1),
    ('2026_12_10_101336_rls_endurecer_politicas', 1),
    ('2026_12_11_000000_rls_comprobante_por_local', 1),
    ('2026_12_14_000000_suscripcion_marca_de_prueba', 1);

CREATE TABLE analitica.alembic_version (
    version_num varchar(32) NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);
INSERT INTO analitica.alembic_version (version_num) VALUES ('0001');

CREATE TABLE pronostico.alembic_version (
    version_num varchar(32) NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);
INSERT INTO pronostico.alembic_version (version_num) VALUES ('0003');

-- ============================================================================
-- 7. DATOS INICIALES
-- ============================================================================
-- Permite registrar al administrador con la seguridad por filas activa; vale solo en esta transacción
SET LOCAL app.current_user_role = 'admin_saas';

-- ----------------------------------------------------------------------------
-- 7.1 Planes comerciales: límites de pisos, mesas y usuarios por sede; de locales, por empresa
-- ----------------------------------------------------------------------------
INSERT INTO plan (
    id, nombre, slug, descripcion, precio_mensual, precio_anual,
    max_locales, max_pisos, max_mesas, max_usuarios,
    incluye_reservas, incluye_reportes_avanzados, incluye_asistente_ia, incluye_prediccion_ia,
    activo, visible_publico
) VALUES
(
    1,
    'Starter',
    'plan-starter',
    'Ideal para restaurantes pequeños y pollerías de salón único con hasta 25 mesas.',
    40.00,
    400.00,
    1,
    1,
    25,
    6,
    false,
    false,
    false,
    false,
    true,
    true
),
(
    2,
    'Pro',
    'plan-pro',
    'Para restaurantes en expansión con múltiples ambientes, reservas de salón y KDS.',
    80.00,
    800.00,
    3,
    3,
    40,
    12,
    true,
    true,
    true,
    true,
    true,
    true
),
(
    3,
    'Enterprise',
    'plan-enterprise',
    'Para cadenas gastronómicas y franquicias con operaciones complejas y suite completa de IA.',
    160.00,
    1600.00,
    10,
    5,
    80,
    25,
    true,
    true,
    true,
    true,
    true,
    true
)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    slug = EXCLUDED.slug,
    descripcion = EXCLUDED.descripcion,
    precio_mensual = EXCLUDED.precio_mensual,
    precio_anual = EXCLUDED.precio_anual,
    max_locales = EXCLUDED.max_locales,
    max_pisos = EXCLUDED.max_pisos,
    max_mesas = EXCLUDED.max_mesas,
    max_usuarios = EXCLUDED.max_usuarios,
    incluye_reservas = EXCLUDED.incluye_reservas,
    incluye_reportes_avanzados = EXCLUDED.incluye_reportes_avanzados,
    incluye_asistente_ia = EXCLUDED.incluye_asistente_ia,
    incluye_prediccion_ia = EXCLUDED.incluye_prediccion_ia,
    activo = EXCLUDED.activo,
    visible_publico = EXCLUDED.visible_publico,
    updated_at = NOW();

-- ----------------------------------------------------------------------------
-- 7.2 Administrador de la plataforma: admin@restaurantcloud.pe, con su clave entregada aparte
-- ----------------------------------------------------------------------------
INSERT INTO usuario (
    id, empresa_id, local_id, nombre, correo, password_hash, telefono, rol, estado
) VALUES (
    fn_uuid_v8(),
    NULL,
    NULL,
    'Super Administrador SaaS',
    'admin@restaurantcloud.pe',
    '$2a$12$c1sT40gdJD2rSIspZwzYLugXWfoIdUPSQJbillWhIblzeD4qV7wUW',
    '+51 930 723 537',
    'admin_saas',
    'activo'
)
ON CONFLICT (correo) WHERE empresa_id IS NULL DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7.3 UBIGEO del Perú
-- ----------------------------------------------------------------------------

-- 7.3.1 Departamentos (25)
INSERT INTO departamento (codigo, nombre) VALUES
('01', 'Amazonas'),
('02', 'Áncash'),
('03', 'Apurímac'),
('04', 'Arequipa'),
('05', 'Ayacucho'),
('06', 'Cajamarca'),
('07', 'Callao'),
('08', 'Cusco'),
('09', 'Huancavelica'),
('10', 'Huánuco'),
('11', 'Ica'),
('12', 'Junín'),
('13', 'La Libertad'),
('14', 'Lambayeque'),
('15', 'Lima'),
('16', 'Loreto'),
('17', 'Madre de Dios'),
('18', 'Moquegua'),
('19', 'Pasco'),
('20', 'Piura'),
('21', 'Puno'),
('22', 'San Martín'),
('23', 'Tacna'),
('24', 'Tumbes'),
('25', 'Ucayali')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- 7.3.2 Provincias (196)
INSERT INTO provincia (codigo, departamento_codigo, nombre) VALUES
('0101', '01', 'Chachapoyas'),
('0102', '01', 'Bagua'),
('0103', '01', 'Bongará'),
('0104', '01', 'Condorcanqui'),
('0105', '01', 'Luya'),
('0106', '01', 'Rodríguez de Mendoza'),
('0107', '01', 'Utcubamba'),
('0201', '02', 'Huaraz'),
('0202', '02', 'Aija'),
('0203', '02', 'Antonio Raymondi'),
('0204', '02', 'Asunción'),
('0205', '02', 'Bolognesi'),
('0206', '02', 'Carhuaz'),
('0207', '02', 'Carlos Fermín Fitzcarrald'),
('0208', '02', 'Casma'),
('0209', '02', 'Corongo'),
('0210', '02', 'Huari'),
('0211', '02', 'Huarmey'),
('0212', '02', 'Huaylas'),
('0213', '02', 'Mariscal Luzuriaga'),
('0214', '02', 'Ocros'),
('0215', '02', 'Pallasca'),
('0216', '02', 'Pomabamba'),
('0217', '02', 'Recuay'),
('0218', '02', 'Santa'),
('0219', '02', 'Sihuas'),
('0220', '02', 'Yungay'),
('0301', '03', 'Abancay'),
('0302', '03', 'Andahuaylas'),
('0303', '03', 'Antabamba'),
('0304', '03', 'Aymaraes'),
('0305', '03', 'Cotabambas'),
('0306', '03', 'Chincheros'),
('0307', '03', 'Grau'),
('0401', '04', 'Arequipa'),
('0402', '04', 'Camaná'),
('0403', '04', 'Caravelí'),
('0404', '04', 'Castilla'),
('0405', '04', 'Caylloma'),
('0406', '04', 'Condesuyos'),
('0407', '04', 'Islay'),
('0408', '04', 'La Uniòn'),
('0501', '05', 'Huamanga'),
('0502', '05', 'Cangallo'),
('0503', '05', 'Huanca Sancos'),
('0504', '05', 'Huanta'),
('0505', '05', 'La Mar'),
('0506', '05', 'Lucanas'),
('0507', '05', 'Parinacochas'),
('0508', '05', 'Pàucar del Sara Sara'),
('0509', '05', 'Sucre'),
('0510', '05', 'Víctor Fajardo'),
('0511', '05', 'Vilcas Huamán'),
('0601', '06', 'Cajamarca'),
('0602', '06', 'Cajabamba'),
('0603', '06', 'Celendín'),
('0604', '06', 'Chota'),
('0605', '06', 'Contumazá'),
('0606', '06', 'Cutervo'),
('0607', '06', 'Hualgayoc'),
('0608', '06', 'Jaén'),
('0609', '06', 'San Ignacio'),
('0610', '06', 'San Marcos'),
('0611', '06', 'San Miguel'),
('0612', '06', 'San Pablo'),
('0613', '06', 'Santa Cruz'),
('0701', '07', 'Prov. Const. del Callao'),
('0801', '08', 'Cusco'),
('0802', '08', 'Acomayo'),
('0803', '08', 'Anta'),
('0804', '08', 'Calca'),
('0805', '08', 'Canas'),
('0806', '08', 'Canchis'),
('0807', '08', 'Chumbivilcas'),
('0808', '08', 'Espinar'),
('0809', '08', 'La Convención'),
('0810', '08', 'Paruro'),
('0811', '08', 'Paucartambo'),
('0812', '08', 'Quispicanchi'),
('0813', '08', 'Urubamba'),
('0901', '09', 'Huancavelica'),
('0902', '09', 'Acobamba'),
('0903', '09', 'Angaraes'),
('0904', '09', 'Castrovirreyna'),
('0905', '09', 'Churcampa'),
('0906', '09', 'Huaytará'),
('0907', '09', 'Tayacaja'),
('1001', '10', 'Huánuco'),
('1002', '10', 'Ambo'),
('1003', '10', 'Dos de Mayo'),
('1004', '10', 'Huacaybamba'),
('1005', '10', 'Huamalíes'),
('1006', '10', 'Leoncio Prado'),
('1007', '10', 'Marañón'),
('1008', '10', 'Pachitea'),
('1009', '10', 'Puerto Inca'),
('1010', '10', 'Lauricocha'),
('1011', '10', 'Yarowilca'),
('1101', '11', 'Ica'),
('1102', '11', 'Chincha'),
('1103', '11', 'Nasca'),
('1104', '11', 'Palpa'),
('1105', '11', 'Pisco'),
('1201', '12', 'Huancayo'),
('1202', '12', 'Concepción'),
('1203', '12', 'Chanchamayo'),
('1204', '12', 'Jauja'),
('1205', '12', 'Junín'),
('1206', '12', 'Satipo'),
('1207', '12', 'Tarma'),
('1208', '12', 'Yauli'),
('1209', '12', 'Chupaca'),
('1301', '13', 'Trujillo'),
('1302', '13', 'Ascope'),
('1303', '13', 'Bolívar'),
('1304', '13', 'Chepén'),
('1305', '13', 'Julcán'),
('1306', '13', 'Otuzco'),
('1307', '13', 'Pacasmayo'),
('1308', '13', 'Pataz'),
('1309', '13', 'Sánchez Carrión'),
('1310', '13', 'Santiago de Chuco'),
('1311', '13', 'Gran Chimú'),
('1312', '13', 'Virú'),
('1401', '14', 'Chiclayo'),
('1402', '14', 'Ferreñafe'),
('1403', '14', 'Lambayeque'),
('1501', '15', 'Lima'),
('1502', '15', 'Barranca'),
('1503', '15', 'Cajatambo'),
('1504', '15', 'Canta'),
('1505', '15', 'Cañete'),
('1506', '15', 'Huaral'),
('1507', '15', 'Huarochirí'),
('1508', '15', 'Huaura'),
('1509', '15', 'Oyón'),
('1510', '15', 'Yauyos'),
('1601', '16', 'Maynas'),
('1602', '16', 'Alto Amazonas'),
('1603', '16', 'Loreto'),
('1604', '16', 'Mariscal Ramón Castilla'),
('1605', '16', 'Requena'),
('1606', '16', 'Ucayali'),
('1607', '16', 'Datem del Marañón'),
('1608', '16', 'Putumayo'),
('1701', '17', 'Tambopata'),
('1702', '17', 'Manu'),
('1703', '17', 'Tahuamanu'),
('1801', '18', 'Mariscal Nieto'),
('1802', '18', 'General Sánchez Cerro'),
('1803', '18', 'Ilo'),
('1901', '19', 'Pasco'),
('1902', '19', 'Daniel Alcides Carrión'),
('1903', '19', 'Oxapampa'),
('2001', '20', 'Piura'),
('2002', '20', 'Ayabaca'),
('2003', '20', 'Huancabamba'),
('2004', '20', 'Morropón'),
('2005', '20', 'Paita'),
('2006', '20', 'Sullana'),
('2007', '20', 'Talara'),
('2008', '20', 'Sechura'),
('2101', '21', 'Puno'),
('2102', '21', 'Azángaro'),
('2103', '21', 'Carabaya'),
('2104', '21', 'Chucuito'),
('2105', '21', 'El Collao'),
('2106', '21', 'Huancané'),
('2107', '21', 'Lampa'),
('2108', '21', 'Melgar'),
('2109', '21', 'Moho'),
('2110', '21', 'San Antonio de Putina'),
('2111', '21', 'San Román'),
('2112', '21', 'Sandia'),
('2113', '21', 'Yunguyo'),
('2201', '22', 'Moyobamba'),
('2202', '22', 'Bellavista'),
('2203', '22', 'El Dorado'),
('2204', '22', 'Huallaga'),
('2205', '22', 'Lamas'),
('2206', '22', 'Mariscal Cáceres'),
('2207', '22', 'Picota'),
('2208', '22', 'Rioja'),
('2209', '22', 'San Martín (Tarapoto)'),
('2210', '22', 'Tocache'),
('2301', '23', 'Tacna'),
('2302', '23', 'Candarave'),
('2303', '23', 'Jorge Basadre'),
('2304', '23', 'Tarata'),
('2401', '24', 'Tumbes'),
('2402', '24', 'Contralmirante Villar'),
('2403', '24', 'Zarumilla'),
('2501', '25', 'Coronel Portillo'),
('2502', '25', 'Atalaya'),
('2503', '25', 'Padre Abad'),
('2504', '25', 'Purús')
ON CONFLICT (codigo) DO UPDATE SET
    departamento_codigo = EXCLUDED.departamento_codigo,
    nombre = EXCLUDED.nombre;

-- 7.3.3 Distritos (1891)
INSERT INTO distrito (codigo, provincia_codigo, departamento_codigo, nombre) VALUES
('010101', '0101', '01', 'Chachapoyas'),
('010102', '0101', '01', 'Asunción'),
('010103', '0101', '01', 'Balsas'),
('010104', '0101', '01', 'Cheto'),
('010105', '0101', '01', 'Chiliquin'),
('010106', '0101', '01', 'Chuquibamba'),
('010107', '0101', '01', 'Granada'),
('010108', '0101', '01', 'Huancas'),
('010109', '0101', '01', 'La Jalca'),
('010110', '0101', '01', 'Leimebamba'),
('010111', '0101', '01', 'Levanto'),
('010112', '0101', '01', 'Magdalena'),
('010113', '0101', '01', 'Mariscal Castilla'),
('010114', '0101', '01', 'Molinopampa'),
('010115', '0101', '01', 'Montevideo'),
('010116', '0101', '01', 'Olleros'),
('010117', '0101', '01', 'Quinjalca'),
('010118', '0101', '01', 'San Francisco de Daguas'),
('010119', '0101', '01', 'San Isidro de Maino'),
('010120', '0101', '01', 'Soloco'),
('010121', '0101', '01', 'Sonche'),
('010201', '0102', '01', 'Bagua'),
('010202', '0102', '01', 'Aramango'),
('010203', '0102', '01', 'Copallin'),
('010204', '0102', '01', 'El Parco'),
('010205', '0102', '01', 'Imaza'),
('010206', '0102', '01', 'La Peca'),
('010301', '0103', '01', 'Jumbilla'),
('010302', '0103', '01', 'Chisquilla'),
('010303', '0103', '01', 'Churuja'),
('010304', '0103', '01', 'Corosha'),
('010305', '0103', '01', 'Cuispes'),
('010306', '0103', '01', 'Florida'),
('010307', '0103', '01', 'Jazan'),
('010308', '0103', '01', 'Recta'),
('010309', '0103', '01', 'San Carlos'),
('010310', '0103', '01', 'Shipasbamba'),
('010311', '0103', '01', 'Valera'),
('010312', '0103', '01', 'Yambrasbamba'),
('010401', '0104', '01', 'Nieva'),
('010402', '0104', '01', 'El Cenepa'),
('010403', '0104', '01', 'Río Santiago'),
('010501', '0105', '01', 'Lamud'),
('010502', '0105', '01', 'Camporredondo'),
('010503', '0105', '01', 'Cocabamba'),
('010504', '0105', '01', 'Colcamar'),
('010505', '0105', '01', 'Conila'),
('010506', '0105', '01', 'Inguilpata'),
('010507', '0105', '01', 'Longuita'),
('010508', '0105', '01', 'Lonya Chico'),
('010509', '0105', '01', 'Luya'),
('010510', '0105', '01', 'Luya Viejo'),
('010511', '0105', '01', 'María'),
('010512', '0105', '01', 'Ocalli'),
('010513', '0105', '01', 'Ocumal'),
('010514', '0105', '01', 'Pisuquia'),
('010515', '0105', '01', 'Providencia'),
('010516', '0105', '01', 'San Cristóbal'),
('010517', '0105', '01', 'San Francisco de Yeso'),
('010518', '0105', '01', 'San Jerónimo'),
('010519', '0105', '01', 'San Juan de Lopecancha'),
('010520', '0105', '01', 'Santa Catalina'),
('010521', '0105', '01', 'Santo Tomas'),
('010522', '0105', '01', 'Tingo'),
('010523', '0105', '01', 'Trita'),
('010601', '0106', '01', 'San Nicolás'),
('010602', '0106', '01', 'Chirimoto'),
('010603', '0106', '01', 'Cochamal'),
('010604', '0106', '01', 'Huambo'),
('010605', '0106', '01', 'Limabamba'),
('010606', '0106', '01', 'Longar'),
('010607', '0106', '01', 'Mariscal Benavides'),
('010608', '0106', '01', 'Milpuc'),
('010609', '0106', '01', 'Omia'),
('010610', '0106', '01', 'Santa Rosa'),
('010611', '0106', '01', 'Totora'),
('010612', '0106', '01', 'Vista Alegre'),
('010701', '0107', '01', 'Bagua Grande'),
('010702', '0107', '01', 'Cajaruro'),
('010703', '0107', '01', 'Cumba'),
('010704', '0107', '01', 'El Milagro'),
('010705', '0107', '01', 'Jamalca'),
('010706', '0107', '01', 'Lonya Grande'),
('010707', '0107', '01', 'Yamon'),
('020101', '0201', '02', 'Huaraz'),
('020102', '0201', '02', 'Cochabamba'),
('020103', '0201', '02', 'Colcabamba'),
('020104', '0201', '02', 'Huanchay'),
('020105', '0201', '02', 'Independencia'),
('020106', '0201', '02', 'Jangas'),
('020107', '0201', '02', 'La Libertad'),
('020108', '0201', '02', 'Olleros'),
('020109', '0201', '02', 'Pampas Grande'),
('020110', '0201', '02', 'Pariacoto'),
('020111', '0201', '02', 'Pira'),
('020112', '0201', '02', 'Tarica'),
('020201', '0202', '02', 'Aija'),
('020202', '0202', '02', 'Coris'),
('020203', '0202', '02', 'Huacllan'),
('020204', '0202', '02', 'La Merced'),
('020205', '0202', '02', 'Succha'),
('020301', '0203', '02', 'Llamellin'),
('020302', '0203', '02', 'Aczo'),
('020303', '0203', '02', 'Chaccho'),
('020304', '0203', '02', 'Chingas'),
('020305', '0203', '02', 'Mirgas'),
('020306', '0203', '02', 'San Juan de Rontoy'),
('020401', '0204', '02', 'Chacas'),
('020402', '0204', '02', 'Acochaca'),
('020501', '0205', '02', 'Chiquian'),
('020502', '0205', '02', 'Abelardo Pardo Lezameta'),
('020503', '0205', '02', 'Antonio Raymondi'),
('020504', '0205', '02', 'Aquia'),
('020505', '0205', '02', 'Cajacay'),
('020506', '0205', '02', 'Canis'),
('020507', '0205', '02', 'Colquioc'),
('020508', '0205', '02', 'Huallanca'),
('020509', '0205', '02', 'Huasta'),
('020510', '0205', '02', 'Huayllacayan'),
('020511', '0205', '02', 'La Primavera'),
('020512', '0205', '02', 'Mangas'),
('020513', '0205', '02', 'Pacllon'),
('020514', '0205', '02', 'San Miguel de Corpanqui'),
('020515', '0205', '02', 'Ticllos'),
('020601', '0206', '02', 'Carhuaz'),
('020602', '0206', '02', 'Acopampa'),
('020603', '0206', '02', 'Amashca'),
('020604', '0206', '02', 'Anta'),
('020605', '0206', '02', 'Ataquero'),
('020606', '0206', '02', 'Marcara'),
('020607', '0206', '02', 'Pariahuanca'),
('020608', '0206', '02', 'San Miguel de Aco'),
('020609', '0206', '02', 'Shilla'),
('020610', '0206', '02', 'Tinco'),
('020611', '0206', '02', 'Yungar'),
('020701', '0207', '02', 'San Luis'),
('020702', '0207', '02', 'San Nicolás'),
('020703', '0207', '02', 'Yauya'),
('020801', '0208', '02', 'Casma'),
('020802', '0208', '02', 'Buena Vista Alta'),
('020803', '0208', '02', 'Comandante Noel'),
('020804', '0208', '02', 'Yaután'),
('020901', '0209', '02', 'Corongo'),
('020902', '0209', '02', 'Aco'),
('020903', '0209', '02', 'Bambas'),
('020904', '0209', '02', 'Cusca'),
('020905', '0209', '02', 'La Pampa'),
('020906', '0209', '02', 'Yanac'),
('020907', '0209', '02', 'Yupan'),
('021001', '0210', '02', 'Huari'),
('021002', '0210', '02', 'Anra'),
('021003', '0210', '02', 'Cajay'),
('021004', '0210', '02', 'Chavin de Huantar'),
('021005', '0210', '02', 'Huacachi'),
('021006', '0210', '02', 'Huacchis'),
('021007', '0210', '02', 'Huachis'),
('021008', '0210', '02', 'Huantar'),
('021009', '0210', '02', 'Masin'),
('021010', '0210', '02', 'Paucas'),
('021011', '0210', '02', 'Ponto'),
('021012', '0210', '02', 'Rahuapampa'),
('021013', '0210', '02', 'Rapayan'),
('021014', '0210', '02', 'San Marcos'),
('021015', '0210', '02', 'San Pedro de Chana'),
('021016', '0210', '02', 'Uco'),
('021101', '0211', '02', 'Huarmey'),
('021102', '0211', '02', 'Cochapeti'),
('021103', '0211', '02', 'Culebras'),
('021104', '0211', '02', 'Huayan'),
('021105', '0211', '02', 'Malvas'),
('021201', '0212', '02', 'Caraz'),
('021202', '0212', '02', 'Huallanca'),
('021203', '0212', '02', 'Huata'),
('021204', '0212', '02', 'Huaylas'),
('021205', '0212', '02', 'Mato'),
('021206', '0212', '02', 'Pamparomas'),
('021207', '0212', '02', 'Pueblo Libre'),
('021208', '0212', '02', 'Santa Cruz'),
('021209', '0212', '02', 'Santo Toribio'),
('021210', '0212', '02', 'Yuracmarca'),
('021301', '0213', '02', 'Piscobamba'),
('021302', '0213', '02', 'Casca'),
('021303', '0213', '02', 'Eleazar Guzmán Barron'),
('021304', '0213', '02', 'Fidel Olivas Escudero'),
('021305', '0213', '02', 'Llama'),
('021306', '0213', '02', 'Llumpa'),
('021307', '0213', '02', 'Lucma'),
('021308', '0213', '02', 'Musga'),
('021401', '0214', '02', 'Ocros'),
('021402', '0214', '02', 'Acas'),
('021403', '0214', '02', 'Cajamarquilla'),
('021404', '0214', '02', 'Carhuapampa'),
('021405', '0214', '02', 'Cochas'),
('021406', '0214', '02', 'Congas'),
('021407', '0214', '02', 'Llipa'),
('021408', '0214', '02', 'San Cristóbal de Rajan'),
('021409', '0214', '02', 'San Pedro'),
('021410', '0214', '02', 'Santiago de Chilcas'),
('021501', '0215', '02', 'Cabana'),
('021502', '0215', '02', 'Bolognesi'),
('021503', '0215', '02', 'Conchucos'),
('021504', '0215', '02', 'Huacaschuque'),
('021505', '0215', '02', 'Huandoval'),
('021506', '0215', '02', 'Lacabamba'),
('021507', '0215', '02', 'Llapo'),
('021508', '0215', '02', 'Pallasca'),
('021509', '0215', '02', 'Pampas'),
('021510', '0215', '02', 'Santa Rosa'),
('021511', '0215', '02', 'Tauca'),
('021601', '0216', '02', 'Pomabamba'),
('021602', '0216', '02', 'Huayllan'),
('021603', '0216', '02', 'Parobamba'),
('021604', '0216', '02', 'Quinuabamba'),
('021701', '0217', '02', 'Recuay'),
('021702', '0217', '02', 'Catac'),
('021703', '0217', '02', 'Cotaparaco'),
('021704', '0217', '02', 'Huayllapampa'),
('021705', '0217', '02', 'Llacllin'),
('021706', '0217', '02', 'Marca'),
('021707', '0217', '02', 'Pampas Chico'),
('021708', '0217', '02', 'Pararin'),
('021709', '0217', '02', 'Tapacocha'),
('021710', '0217', '02', 'Ticapampa'),
('021801', '0218', '02', 'Chimbote'),
('021802', '0218', '02', 'Cáceres del Perú (Jimbe)'),
('021803', '0218', '02', 'Coishco'),
('021804', '0218', '02', 'Macate'),
('021805', '0218', '02', 'Moro'),
('021806', '0218', '02', 'Nepeña'),
('021807', '0218', '02', 'Samanco'),
('021808', '0218', '02', 'Santa'),
('021809', '0218', '02', 'Nuevo Chimbote'),
('021901', '0219', '02', 'Sihuas'),
('021902', '0219', '02', 'Acobamba'),
('021903', '0219', '02', 'Alfonso Ugarte'),
('021904', '0219', '02', 'Cashapampa'),
('021905', '0219', '02', 'Chingalpo'),
('021906', '0219', '02', 'Huayllabamba'),
('021907', '0219', '02', 'Quiches'),
('021908', '0219', '02', 'Ragash'),
('021909', '0219', '02', 'San Juan'),
('021910', '0219', '02', 'Sicsibamba'),
('022001', '0220', '02', 'Yungay'),
('022002', '0220', '02', 'Cascapara'),
('022003', '0220', '02', 'Mancos'),
('022004', '0220', '02', 'Matacoto'),
('022005', '0220', '02', 'Quillo'),
('022006', '0220', '02', 'Ranrahirca'),
('022007', '0220', '02', 'Shupluy'),
('022008', '0220', '02', 'Yanama'),
('030101', '0301', '03', 'Abancay'),
('030102', '0301', '03', 'Chacoche'),
('030103', '0301', '03', 'Circa'),
('030104', '0301', '03', 'Curahuasi'),
('030105', '0301', '03', 'Huanipaca'),
('030106', '0301', '03', 'Lambrama'),
('030107', '0301', '03', 'Pichirhua'),
('030108', '0301', '03', 'San Pedro de Cachora'),
('030109', '0301', '03', 'Tamburco'),
('030201', '0302', '03', 'Andahuaylas'),
('030202', '0302', '03', 'Andarapa'),
('030203', '0302', '03', 'Chiara'),
('030204', '0302', '03', 'Huancarama'),
('030205', '0302', '03', 'Huancaray'),
('030206', '0302', '03', 'Huayana'),
('030207', '0302', '03', 'Kishuara'),
('030208', '0302', '03', 'Pacobamba'),
('030209', '0302', '03', 'Pacucha'),
('030210', '0302', '03', 'Pampachiri'),
('030211', '0302', '03', 'Pomacocha'),
('030212', '0302', '03', 'San Antonio de Cachi'),
('030213', '0302', '03', 'San Jerónimo'),
('030214', '0302', '03', 'San Miguel de Chaccrampa'),
('030215', '0302', '03', 'Santa María de Chicmo'),
('030216', '0302', '03', 'Talavera'),
('030217', '0302', '03', 'Tumay Huaraca'),
('030218', '0302', '03', 'Turpo'),
('030219', '0302', '03', 'Kaquiabamba'),
('030220', '0302', '03', 'José María Arguedas'),
('030301', '0303', '03', 'Antabamba'),
('030302', '0303', '03', 'El Oro'),
('030303', '0303', '03', 'Huaquirca'),
('030304', '0303', '03', 'Juan Espinoza Medrano'),
('030305', '0303', '03', 'Oropesa'),
('030306', '0303', '03', 'Pachaconas'),
('030307', '0303', '03', 'Sabaino'),
('030401', '0304', '03', 'Chalhuanca'),
('030402', '0304', '03', 'Capaya'),
('030403', '0304', '03', 'Caraybamba'),
('030404', '0304', '03', 'Chapimarca'),
('030405', '0304', '03', 'Colcabamba'),
('030406', '0304', '03', 'Cotaruse'),
('030407', '0304', '03', 'Ihuayllo'),
('030408', '0304', '03', 'Justo Apu Sahuaraura'),
('030409', '0304', '03', 'Lucre'),
('030410', '0304', '03', 'Pocohuanca'),
('030411', '0304', '03', 'San Juan de Chacña'),
('030412', '0304', '03', 'Sañayca'),
('030413', '0304', '03', 'Soraya'),
('030414', '0304', '03', 'Tapairihua'),
('030415', '0304', '03', 'Tintay'),
('030416', '0304', '03', 'Toraya'),
('030417', '0304', '03', 'Yanaca'),
('030501', '0305', '03', 'Tambobamba'),
('030502', '0305', '03', 'Cotabambas'),
('030503', '0305', '03', 'Coyllurqui'),
('030504', '0305', '03', 'Haquira'),
('030505', '0305', '03', 'Mara'),
('030506', '0305', '03', 'Challhuahuacho'),
('030601', '0306', '03', 'Chincheros'),
('030602', '0306', '03', 'Anco_Huallo'),
('030603', '0306', '03', 'Cocharcas'),
('030604', '0306', '03', 'Huaccana'),
('030605', '0306', '03', 'Ocobamba'),
('030606', '0306', '03', 'Ongoy'),
('030607', '0306', '03', 'Uranmarca'),
('030608', '0306', '03', 'Ranracancha'),
('030609', '0306', '03', 'Rocchacc'),
('030610', '0306', '03', 'El Porvenir'),
('030611', '0306', '03', 'Los Chankas'),
('030612', '0306', '03', 'Ahuayro'),
('030701', '0307', '03', 'Chuquibambilla'),
('030702', '0307', '03', 'Curpahuasi'),
('030703', '0307', '03', 'Gamarra'),
('030704', '0307', '03', 'Huayllati'),
('030705', '0307', '03', 'Mamara'),
('030706', '0307', '03', 'Micaela Bastidas'),
('030707', '0307', '03', 'Pataypampa'),
('030708', '0307', '03', 'Progreso'),
('030709', '0307', '03', 'San Antonio'),
('030710', '0307', '03', 'Santa Rosa'),
('030711', '0307', '03', 'Turpay'),
('030712', '0307', '03', 'Vilcabamba'),
('030713', '0307', '03', 'Virundo'),
('030714', '0307', '03', 'Curasco'),
('040101', '0401', '04', 'Arequipa'),
('040102', '0401', '04', 'Alto Selva Alegre'),
('040103', '0401', '04', 'Cayma'),
('040104', '0401', '04', 'Cerro Colorado'),
('040105', '0401', '04', 'Characato'),
('040106', '0401', '04', 'Chiguata'),
('040107', '0401', '04', 'Jacobo Hunter'),
('040108', '0401', '04', 'La Joya'),
('040109', '0401', '04', 'Mariano Melgar'),
('040110', '0401', '04', 'Miraflores'),
('040111', '0401', '04', 'Mollebaya'),
('040112', '0401', '04', 'Paucarpata'),
('040113', '0401', '04', 'Pocsi'),
('040114', '0401', '04', 'Polobaya'),
('040115', '0401', '04', 'Quequeña'),
('040116', '0401', '04', 'Sabandia'),
('040117', '0401', '04', 'Sachaca'),
('040118', '0401', '04', 'San Juan de Siguas'),
('040119', '0401', '04', 'San Juan de Tarucani'),
('040120', '0401', '04', 'Santa Isabel de Siguas'),
('040121', '0401', '04', 'Santa Rita de Siguas'),
('040122', '0401', '04', 'Socabaya'),
('040123', '0401', '04', 'Tiabaya'),
('040124', '0401', '04', 'Uchumayo'),
('040125', '0401', '04', 'Vitor'),
('040126', '0401', '04', 'Yanahuara'),
('040127', '0401', '04', 'Yarabamba'),
('040128', '0401', '04', 'Yura'),
('040129', '0401', '04', 'José Luis Bustamante Y Rivero'),
('040201', '0402', '04', 'Camaná'),
('040202', '0402', '04', 'José María Quimper'),
('040203', '0402', '04', 'Mariano Nicolás Valcárcel'),
('040204', '0402', '04', 'Mariscal Cáceres'),
('040205', '0402', '04', 'Nicolás de Pierola'),
('040206', '0402', '04', 'Ocoña'),
('040207', '0402', '04', 'Quilca'),
('040208', '0402', '04', 'Samuel Pastor'),
('040301', '0403', '04', 'Caravelí'),
('040302', '0403', '04', 'Acarí'),
('040303', '0403', '04', 'Atico'),
('040304', '0403', '04', 'Atiquipa'),
('040305', '0403', '04', 'Bella Unión'),
('040306', '0403', '04', 'Cahuacho'),
('040307', '0403', '04', 'Chala'),
('040308', '0403', '04', 'Chaparra'),
('040309', '0403', '04', 'Huanuhuanu'),
('040310', '0403', '04', 'Jaqui'),
('040311', '0403', '04', 'Lomas'),
('040312', '0403', '04', 'Quicacha'),
('040313', '0403', '04', 'Yauca'),
('040401', '0404', '04', 'Aplao'),
('040402', '0404', '04', 'Andagua'),
('040403', '0404', '04', 'Ayo'),
('040404', '0404', '04', 'Chachas'),
('040405', '0404', '04', 'Chilcaymarca'),
('040406', '0404', '04', 'Choco'),
('040407', '0404', '04', 'Huancarqui'),
('040408', '0404', '04', 'Machaguay'),
('040409', '0404', '04', 'Orcopampa'),
('040410', '0404', '04', 'Pampacolca'),
('040411', '0404', '04', 'Tipan'),
('040412', '0404', '04', 'Uñon'),
('040413', '0404', '04', 'Uraca'),
('040414', '0404', '04', 'Viraco'),
('040501', '0405', '04', 'Chivay'),
('040502', '0405', '04', 'Achoma'),
('040503', '0405', '04', 'Cabanaconde'),
('040504', '0405', '04', 'Callalli'),
('040505', '0405', '04', 'Caylloma'),
('040506', '0405', '04', 'Coporaque'),
('040507', '0405', '04', 'Huambo'),
('040508', '0405', '04', 'Huanca'),
('040509', '0405', '04', 'Ichupampa'),
('040510', '0405', '04', 'Lari'),
('040511', '0405', '04', 'Lluta'),
('040512', '0405', '04', 'Maca'),
('040513', '0405', '04', 'Madrigal'),
('040514', '0405', '04', 'San Antonio de Chuca'),
('040515', '0405', '04', 'Sibayo'),
('040516', '0405', '04', 'Tapay'),
('040517', '0405', '04', 'Tisco'),
('040518', '0405', '04', 'Tuti'),
('040519', '0405', '04', 'Yanque'),
('040520', '0405', '04', 'Majes'),
('040601', '0406', '04', 'Chuquibamba'),
('040602', '0406', '04', 'Andaray'),
('040603', '0406', '04', 'Cayarani'),
('040604', '0406', '04', 'Chichas'),
('040605', '0406', '04', 'Iray'),
('040606', '0406', '04', 'Río Grande'),
('040607', '0406', '04', 'Salamanca'),
('040608', '0406', '04', 'Yanaquihua'),
('040701', '0407', '04', 'Mollendo'),
('040702', '0407', '04', 'Cocachacra'),
('040703', '0407', '04', 'Dean Valdivia'),
('040704', '0407', '04', 'Islay'),
('040705', '0407', '04', 'Mejia'),
('040706', '0407', '04', 'Punta de Bombón'),
('040801', '0408', '04', 'Cotahuasi'),
('040802', '0408', '04', 'Alca'),
('040803', '0408', '04', 'Charcana'),
('040804', '0408', '04', 'Huaynacotas'),
('040805', '0408', '04', 'Pampamarca'),
('040806', '0408', '04', 'Puyca'),
('040807', '0408', '04', 'Quechualla'),
('040808', '0408', '04', 'Sayla'),
('040809', '0408', '04', 'Tauria'),
('040810', '0408', '04', 'Tomepampa'),
('040811', '0408', '04', 'Toro'),
('050101', '0501', '05', 'Ayacucho'),
('050102', '0501', '05', 'Acocro'),
('050103', '0501', '05', 'Acos Vinchos'),
('050104', '0501', '05', 'Carmen Alto'),
('050105', '0501', '05', 'Chiara'),
('050106', '0501', '05', 'Ocros'),
('050107', '0501', '05', 'Pacaycasa'),
('050108', '0501', '05', 'Quinua'),
('050109', '0501', '05', 'San José de Ticllas'),
('050110', '0501', '05', 'San Juan Bautista'),
('050111', '0501', '05', 'Santiago de Pischa'),
('050112', '0501', '05', 'Socos'),
('050113', '0501', '05', 'Tambillo'),
('050114', '0501', '05', 'Vinchos'),
('050115', '0501', '05', 'Jesús Nazareno'),
('050116', '0501', '05', 'Andrés Avelino Cáceres Dorregaray'),
('050201', '0502', '05', 'Cangallo'),
('050202', '0502', '05', 'Chuschi'),
('050203', '0502', '05', 'Los Morochucos'),
('050204', '0502', '05', 'María Parado de Bellido'),
('050205', '0502', '05', 'Paras'),
('050206', '0502', '05', 'Totos'),
('050301', '0503', '05', 'Sancos'),
('050302', '0503', '05', 'Carapo'),
('050303', '0503', '05', 'Sacsamarca'),
('050304', '0503', '05', 'Santiago de Lucanamarca'),
('050401', '0504', '05', 'Huanta'),
('050402', '0504', '05', 'Ayahuanco'),
('050403', '0504', '05', 'Huamanguilla'),
('050404', '0504', '05', 'Iguain'),
('050405', '0504', '05', 'Luricocha'),
('050406', '0504', '05', 'Santillana'),
('050407', '0504', '05', 'Sivia'),
('050408', '0504', '05', 'Llochegua'),
('050409', '0504', '05', 'Canayre'),
('050410', '0504', '05', 'Uchuraccay'),
('050411', '0504', '05', 'Pucacolpa'),
('050412', '0504', '05', 'Chaca'),
('050413', '0504', '05', 'Putis'),
('050501', '0505', '05', 'San Miguel'),
('050502', '0505', '05', 'Anco'),
('050503', '0505', '05', 'Ayna'),
('050504', '0505', '05', 'Chilcas'),
('050505', '0505', '05', 'Chungui'),
('050506', '0505', '05', 'Luis Carranza'),
('050507', '0505', '05', 'Santa Rosa'),
('050508', '0505', '05', 'Tambo'),
('050509', '0505', '05', 'Samugari'),
('050510', '0505', '05', 'Anchihuay'),
('050511', '0505', '05', 'Oronccoy'),
('050512', '0505', '05', 'Unión Progreso'),
('050513', '0505', '05', 'Río Magdalena'),
('050514', '0505', '05', 'Ninabamba'),
('050515', '0505', '05', 'Patibamba'),
('050601', '0506', '05', 'Puquio'),
('050602', '0506', '05', 'Aucara'),
('050603', '0506', '05', 'Cabana'),
('050604', '0506', '05', 'Carmen Salcedo'),
('050605', '0506', '05', 'Chaviña'),
('050606', '0506', '05', 'Chipao'),
('050607', '0506', '05', 'Huac-Huas'),
('050608', '0506', '05', 'Laramate'),
('050609', '0506', '05', 'Leoncio Prado'),
('050610', '0506', '05', 'Llauta'),
('050611', '0506', '05', 'Lucanas'),
('050612', '0506', '05', 'Ocaña'),
('050613', '0506', '05', 'Otoca'),
('050614', '0506', '05', 'Saisa'),
('050615', '0506', '05', 'San Cristóbal'),
('050616', '0506', '05', 'San Juan'),
('050617', '0506', '05', 'San Pedro'),
('050618', '0506', '05', 'San Pedro de Palco'),
('050619', '0506', '05', 'Sancos'),
('050620', '0506', '05', 'Santa Ana de Huaycahuacho'),
('050621', '0506', '05', 'Santa Lucia'),
('050701', '0507', '05', 'Coracora'),
('050702', '0507', '05', 'Chumpi'),
('050703', '0507', '05', 'Coronel Castañeda'),
('050704', '0507', '05', 'Pacapausa'),
('050705', '0507', '05', 'Pullo'),
('050706', '0507', '05', 'Puyusca'),
('050707', '0507', '05', 'San Francisco de Ravacayco'),
('050708', '0507', '05', 'Upahuacho'),
('050801', '0508', '05', 'Pausa'),
('050802', '0508', '05', 'Colta'),
('050803', '0508', '05', 'Corculla'),
('050804', '0508', '05', 'Lampa'),
('050805', '0508', '05', 'Marcabamba'),
('050806', '0508', '05', 'Oyolo'),
('050807', '0508', '05', 'Pararca'),
('050808', '0508', '05', 'San Javier de Alpabamba'),
('050809', '0508', '05', 'San José de Ushua'),
('050810', '0508', '05', 'Sara Sara'),
('050901', '0509', '05', 'Querobamba'),
('050902', '0509', '05', 'Belén'),
('050903', '0509', '05', 'Chalcos'),
('050904', '0509', '05', 'Chilcayoc'),
('050905', '0509', '05', 'Huacaña'),
('050906', '0509', '05', 'Morcolla'),
('050907', '0509', '05', 'Paico'),
('050908', '0509', '05', 'San Pedro de Larcay'),
('050909', '0509', '05', 'San Salvador de Quije'),
('050910', '0509', '05', 'Santiago de Paucaray'),
('050911', '0509', '05', 'Soras'),
('051001', '0510', '05', 'Huancapi'),
('051002', '0510', '05', 'Alcamenca'),
('051003', '0510', '05', 'Apongo'),
('051004', '0510', '05', 'Asquipata'),
('051005', '0510', '05', 'Canaria'),
('051006', '0510', '05', 'Cayara'),
('051007', '0510', '05', 'Colca'),
('051008', '0510', '05', 'Huamanquiquia'),
('051009', '0510', '05', 'Huancaraylla'),
('051010', '0510', '05', 'Hualla'),
('051011', '0510', '05', 'Sarhua'),
('051012', '0510', '05', 'Vilcanchos'),
('051101', '0511', '05', 'Vilcas Huaman'),
('051102', '0511', '05', 'Accomarca'),
('051103', '0511', '05', 'Carhuanca'),
('051104', '0511', '05', 'Concepción'),
('051105', '0511', '05', 'Huambalpa'),
('051106', '0511', '05', 'Independencia'),
('051107', '0511', '05', 'Saurama'),
('051108', '0511', '05', 'Vischongo'),
('060101', '0601', '06', 'Cajamarca'),
('060102', '0601', '06', 'Asunción'),
('060103', '0601', '06', 'Chetilla'),
('060104', '0601', '06', 'Cospan'),
('060105', '0601', '06', 'Encañada'),
('060106', '0601', '06', 'Jesús'),
('060107', '0601', '06', 'Llacanora'),
('060108', '0601', '06', 'Los Baños del Inca'),
('060109', '0601', '06', 'Magdalena'),
('060110', '0601', '06', 'Matara'),
('060111', '0601', '06', 'Namora'),
('060112', '0601', '06', 'San Juan'),
('060201', '0602', '06', 'Cajabamba'),
('060202', '0602', '06', 'Cachachi'),
('060203', '0602', '06', 'Condebamba'),
('060204', '0602', '06', 'Sitacocha'),
('060301', '0603', '06', 'Celendín'),
('060302', '0603', '06', 'Chumuch'),
('060303', '0603', '06', 'Cortegana'),
('060304', '0603', '06', 'Huasmin'),
('060305', '0603', '06', 'Jorge Chávez'),
('060306', '0603', '06', 'José Gálvez'),
('060307', '0603', '06', 'Miguel Iglesias'),
('060308', '0603', '06', 'Oxamarca'),
('060309', '0603', '06', 'Sorochuco'),
('060310', '0603', '06', 'Sucre'),
('060311', '0603', '06', 'Utco'),
('060312', '0603', '06', 'La Libertad de Pallan'),
('060401', '0604', '06', 'Chota'),
('060402', '0604', '06', 'Anguia'),
('060403', '0604', '06', 'Chadin'),
('060404', '0604', '06', 'Chiguirip'),
('060405', '0604', '06', 'Chimban'),
('060406', '0604', '06', 'Choropampa'),
('060407', '0604', '06', 'Cochabamba'),
('060408', '0604', '06', 'Conchan'),
('060409', '0604', '06', 'Huambos'),
('060410', '0604', '06', 'Lajas'),
('060411', '0604', '06', 'Llama'),
('060412', '0604', '06', 'Miracosta'),
('060413', '0604', '06', 'Paccha'),
('060414', '0604', '06', 'Pion'),
('060415', '0604', '06', 'Querocoto'),
('060416', '0604', '06', 'San Juan de Licupis'),
('060417', '0604', '06', 'Tacabamba'),
('060418', '0604', '06', 'Tocmoche'),
('060419', '0604', '06', 'Chalamarca'),
('060501', '0605', '06', 'Contumaza'),
('060502', '0605', '06', 'Chilete'),
('060503', '0605', '06', 'Cupisnique'),
('060504', '0605', '06', 'Guzmango'),
('060505', '0605', '06', 'San Benito'),
('060506', '0605', '06', 'Santa Cruz de Toledo'),
('060507', '0605', '06', 'Tantarica'),
('060508', '0605', '06', 'Yonan'),
('060601', '0606', '06', 'Cutervo'),
('060602', '0606', '06', 'Callayuc'),
('060603', '0606', '06', 'Choros'),
('060604', '0606', '06', 'Cujillo'),
('060605', '0606', '06', 'La Ramada'),
('060606', '0606', '06', 'Pimpingos'),
('060607', '0606', '06', 'Querocotillo'),
('060608', '0606', '06', 'San Andrés de Cutervo'),
('060609', '0606', '06', 'San Juan de Cutervo'),
('060610', '0606', '06', 'San Luis de Lucma'),
('060611', '0606', '06', 'Santa Cruz'),
('060612', '0606', '06', 'Santo Domingo de la Capilla'),
('060613', '0606', '06', 'Santo Tomas'),
('060614', '0606', '06', 'Socota'),
('060615', '0606', '06', 'Toribio Casanova'),
('060701', '0607', '06', 'Bambamarca'),
('060702', '0607', '06', 'Chugur'),
('060703', '0607', '06', 'Hualgayoc'),
('060801', '0608', '06', 'Jaén'),
('060802', '0608', '06', 'Bellavista'),
('060803', '0608', '06', 'Chontali'),
('060804', '0608', '06', 'Colasay'),
('060805', '0608', '06', 'Huabal'),
('060806', '0608', '06', 'Las Pirias'),
('060807', '0608', '06', 'Pomahuaca'),
('060808', '0608', '06', 'Pucara'),
('060809', '0608', '06', 'Sallique'),
('060810', '0608', '06', 'San Felipe'),
('060811', '0608', '06', 'San José del Alto'),
('060812', '0608', '06', 'Santa Rosa'),
('060901', '0609', '06', 'San Ignacio'),
('060902', '0609', '06', 'Chirinos'),
('060903', '0609', '06', 'Huarango'),
('060904', '0609', '06', 'La Coipa'),
('060905', '0609', '06', 'Namballe'),
('060906', '0609', '06', 'San José de Lourdes'),
('060907', '0609', '06', 'Tabaconas'),
('061001', '0610', '06', 'Pedro Gálvez'),
('061002', '0610', '06', 'Chancay'),
('061003', '0610', '06', 'Eduardo Villanueva'),
('061004', '0610', '06', 'Gregorio Pita'),
('061005', '0610', '06', 'Ichocan'),
('061006', '0610', '06', 'José Manuel Quiroz'),
('061007', '0610', '06', 'José Sabogal'),
('061101', '0611', '06', 'San Miguel'),
('061102', '0611', '06', 'Bolívar'),
('061103', '0611', '06', 'Calquis'),
('061104', '0611', '06', 'Catilluc'),
('061105', '0611', '06', 'El Prado'),
('061106', '0611', '06', 'La Florida'),
('061107', '0611', '06', 'Llapa'),
('061108', '0611', '06', 'Nanchoc'),
('061109', '0611', '06', 'Niepos'),
('061110', '0611', '06', 'San Gregorio'),
('061111', '0611', '06', 'San Silvestre de Cochan'),
('061112', '0611', '06', 'Tongod'),
('061113', '0611', '06', 'Unión Agua Blanca'),
('061201', '0612', '06', 'San Pablo'),
('061202', '0612', '06', 'San Bernardino'),
('061203', '0612', '06', 'San Luis'),
('061204', '0612', '06', 'Tumbaden'),
('061301', '0613', '06', 'Santa Cruz'),
('061302', '0613', '06', 'Andabamba'),
('061303', '0613', '06', 'Catache'),
('061304', '0613', '06', 'Chancaybaños'),
('061305', '0613', '06', 'La Esperanza'),
('061306', '0613', '06', 'Ninabamba'),
('061307', '0613', '06', 'Pulan'),
('061308', '0613', '06', 'Saucepampa'),
('061309', '0613', '06', 'Sexi'),
('061310', '0613', '06', 'Uticyacu'),
('061311', '0613', '06', 'Yauyucan'),
('070101', '0701', '07', 'Callao'),
('070102', '0701', '07', 'Bellavista'),
('070103', '0701', '07', 'Carmen de la Legua Reynoso'),
('070104', '0701', '07', 'La Perla'),
('070105', '0701', '07', 'La Punta'),
('070106', '0701', '07', 'Ventanilla'),
('070107', '0701', '07', 'Mi Perú'),
('080101', '0801', '08', 'Cusco'),
('080102', '0801', '08', 'Ccorca'),
('080103', '0801', '08', 'Poroy'),
('080104', '0801', '08', 'San Jerónimo'),
('080105', '0801', '08', 'San Sebastian'),
('080106', '0801', '08', 'Santiago'),
('080107', '0801', '08', 'Saylla'),
('080108', '0801', '08', 'Wanchaq'),
('080201', '0802', '08', 'Acomayo'),
('080202', '0802', '08', 'Acopia'),
('080203', '0802', '08', 'Acos'),
('080204', '0802', '08', 'Mosoc Llacta'),
('080205', '0802', '08', 'Pomacanchi'),
('080206', '0802', '08', 'Rondocan'),
('080207', '0802', '08', 'Sangarara'),
('080301', '0803', '08', 'Anta'),
('080302', '0803', '08', 'Ancahuasi'),
('080303', '0803', '08', 'Cachimayo'),
('080304', '0803', '08', 'Chinchaypujio'),
('080305', '0803', '08', 'Huarocondo'),
('080306', '0803', '08', 'Limatambo'),
('080307', '0803', '08', 'Mollepata'),
('080308', '0803', '08', 'Pucyura'),
('080309', '0803', '08', 'Zurite'),
('080401', '0804', '08', 'Calca'),
('080402', '0804', '08', 'Coya'),
('080403', '0804', '08', 'Lamay'),
('080404', '0804', '08', 'Lares'),
('080405', '0804', '08', 'Pisac'),
('080406', '0804', '08', 'San Salvador'),
('080407', '0804', '08', 'Taray'),
('080408', '0804', '08', 'Yanatile'),
('080501', '0805', '08', 'Yanaoca'),
('080502', '0805', '08', 'Checca'),
('080503', '0805', '08', 'Kunturkanki'),
('080504', '0805', '08', 'Langui'),
('080505', '0805', '08', 'Layo'),
('080506', '0805', '08', 'Pampamarca'),
('080507', '0805', '08', 'Quehue'),
('080508', '0805', '08', 'Tupac Amaru'),
('080601', '0806', '08', 'Sicuani'),
('080602', '0806', '08', 'Checacupe'),
('080603', '0806', '08', 'Combapata'),
('080604', '0806', '08', 'Marangani'),
('080605', '0806', '08', 'Pitumarca'),
('080606', '0806', '08', 'San Pablo'),
('080607', '0806', '08', 'San Pedro'),
('080608', '0806', '08', 'Tinta'),
('080701', '0807', '08', 'Santo Tomas'),
('080702', '0807', '08', 'Capacmarca'),
('080703', '0807', '08', 'Chamaca'),
('080704', '0807', '08', 'Colquemarca'),
('080705', '0807', '08', 'Livitaca'),
('080706', '0807', '08', 'Llusco'),
('080707', '0807', '08', 'Quiñota'),
('080708', '0807', '08', 'Velille'),
('080801', '0808', '08', 'Espinar'),
('080802', '0808', '08', 'Condoroma'),
('080803', '0808', '08', 'Coporaque'),
('080804', '0808', '08', 'Ocoruro'),
('080805', '0808', '08', 'Pallpata'),
('080806', '0808', '08', 'Pichigua'),
('080807', '0808', '08', 'Suyckutambo'),
('080808', '0808', '08', 'Alto Pichigua'),
('080901', '0809', '08', 'Santa Ana'),
('080902', '0809', '08', 'Echarate'),
('080903', '0809', '08', 'Huayopata'),
('080904', '0809', '08', 'Maranura'),
('080905', '0809', '08', 'Ocobamba'),
('080906', '0809', '08', 'Quellouno'),
('080907', '0809', '08', 'Kimbiri'),
('080908', '0809', '08', 'Santa Teresa'),
('080909', '0809', '08', 'Vilcabamba'),
('080910', '0809', '08', 'Pichari'),
('080911', '0809', '08', 'Inkawasi'),
('080912', '0809', '08', 'Villa Virgen'),
('080913', '0809', '08', 'Villa Kintiarina'),
('080914', '0809', '08', 'Megantoni'),
('080915', '0809', '08', 'Kumpirushiato'),
('080916', '0809', '08', 'Cielo Punco'),
('080917', '0809', '08', 'Manitea'),
('080918', '0809', '08', 'Unión Asháninka'),
('081001', '0810', '08', 'Paruro'),
('081002', '0810', '08', 'Accha'),
('081003', '0810', '08', 'Ccapi'),
('081004', '0810', '08', 'Colcha'),
('081005', '0810', '08', 'Huanoquite'),
('081006', '0810', '08', 'Omachaç'),
('081007', '0810', '08', 'Paccaritambo'),
('081008', '0810', '08', 'Pillpinto'),
('081009', '0810', '08', 'Yaurisque'),
('081101', '0811', '08', 'Paucartambo'),
('081102', '0811', '08', 'Caicay'),
('081103', '0811', '08', 'Challabamba'),
('081104', '0811', '08', 'Colquepata'),
('081105', '0811', '08', 'Huancarani'),
('081106', '0811', '08', 'Kosñipata'),
('081201', '0812', '08', 'Urcos'),
('081202', '0812', '08', 'Andahuaylillas'),
('081203', '0812', '08', 'Camanti'),
('081204', '0812', '08', 'Ccarhuayo'),
('081205', '0812', '08', 'Ccatca'),
('081206', '0812', '08', 'Cusipata'),
('081207', '0812', '08', 'Huaro'),
('081208', '0812', '08', 'Lucre'),
('081209', '0812', '08', 'Marcapata'),
('081210', '0812', '08', 'Ocongate'),
('081211', '0812', '08', 'Oropesa'),
('081212', '0812', '08', 'Quiquijana'),
('081301', '0813', '08', 'Urubamba'),
('081302', '0813', '08', 'Chinchero'),
('081303', '0813', '08', 'Huayllabamba'),
('081304', '0813', '08', 'Machupicchu'),
('081305', '0813', '08', 'Maras'),
('081306', '0813', '08', 'Ollantaytambo'),
('081307', '0813', '08', 'Yucay'),
('090101', '0901', '09', 'Huancavelica'),
('090102', '0901', '09', 'Acobambilla'),
('090103', '0901', '09', 'Acoria'),
('090104', '0901', '09', 'Conayca'),
('090105', '0901', '09', 'Cuenca'),
('090106', '0901', '09', 'Huachocolpa'),
('090107', '0901', '09', 'Huayllahuara'),
('090108', '0901', '09', 'Izcuchaca'),
('090109', '0901', '09', 'Laria'),
('090110', '0901', '09', 'Manta'),
('090111', '0901', '09', 'Mariscal Cáceres'),
('090112', '0901', '09', 'Moya'),
('090113', '0901', '09', 'Nuevo Occoro'),
('090114', '0901', '09', 'Palca'),
('090115', '0901', '09', 'Pilchaca'),
('090116', '0901', '09', 'Vilca'),
('090117', '0901', '09', 'Yauli'),
('090118', '0901', '09', 'Ascensión'),
('090119', '0901', '09', 'Huando'),
('090201', '0902', '09', 'Acobamba'),
('090202', '0902', '09', 'Andabamba'),
('090203', '0902', '09', 'Anta'),
('090204', '0902', '09', 'Caja'),
('090205', '0902', '09', 'Marcas'),
('090206', '0902', '09', 'Paucara'),
('090207', '0902', '09', 'Pomacocha'),
('090208', '0902', '09', 'Rosario'),
('090301', '0903', '09', 'Lircay'),
('090302', '0903', '09', 'Anchonga'),
('090303', '0903', '09', 'Callanmarca'),
('090304', '0903', '09', 'Ccochaccasa'),
('090305', '0903', '09', 'Chincho'),
('090306', '0903', '09', 'Congalla'),
('090307', '0903', '09', 'Huanca-Huanca'),
('090308', '0903', '09', 'Huayllay Grande'),
('090309', '0903', '09', 'Julcamarca'),
('090310', '0903', '09', 'San Antonio de Antaparco'),
('090311', '0903', '09', 'Santo Tomas de Pata'),
('090312', '0903', '09', 'Secclla'),
('090401', '0904', '09', 'Castrovirreyna'),
('090402', '0904', '09', 'Arma'),
('090403', '0904', '09', 'Aurahua'),
('090404', '0904', '09', 'Capillas'),
('090405', '0904', '09', 'Chupamarca'),
('090406', '0904', '09', 'Cocas'),
('090407', '0904', '09', 'Huachos'),
('090408', '0904', '09', 'Huamatambo'),
('090409', '0904', '09', 'Mollepampa'),
('090410', '0904', '09', 'San Juan'),
('090411', '0904', '09', 'Santa Ana'),
('090412', '0904', '09', 'Tantara'),
('090413', '0904', '09', 'Ticrapo'),
('090501', '0905', '09', 'Churcampa'),
('090502', '0905', '09', 'Anco'),
('090503', '0905', '09', 'Chinchihuasi'),
('090504', '0905', '09', 'El Carmen'),
('090505', '0905', '09', 'La Merced'),
('090506', '0905', '09', 'Locroja'),
('090507', '0905', '09', 'Paucarbamba'),
('090508', '0905', '09', 'San Miguel de Mayocc'),
('090509', '0905', '09', 'San Pedro de Coris'),
('090510', '0905', '09', 'Pachamarca'),
('090511', '0905', '09', 'Cosme'),
('090601', '0906', '09', 'Huaytara'),
('090602', '0906', '09', 'Ayavi'),
('090603', '0906', '09', 'Córdova'),
('090604', '0906', '09', 'Huayacundo Arma'),
('090605', '0906', '09', 'Laramarca'),
('090606', '0906', '09', 'Ocoyo'),
('090607', '0906', '09', 'Pilpichaca'),
('090608', '0906', '09', 'Querco'),
('090609', '0906', '09', 'Quito-Arma'),
('090610', '0906', '09', 'San Antonio de Cusicancha'),
('090611', '0906', '09', 'San Francisco de Sangayaico'),
('090612', '0906', '09', 'San Isidro'),
('090613', '0906', '09', 'Santiago de Chocorvos'),
('090614', '0906', '09', 'Santiago de Quirahuara'),
('090615', '0906', '09', 'Santo Domingo de Capillas'),
('090616', '0906', '09', 'Tambo'),
('090701', '0907', '09', 'Pampas'),
('090702', '0907', '09', 'Acostambo'),
('090703', '0907', '09', 'Acraquia'),
('090704', '0907', '09', 'Ahuaycha'),
('090705', '0907', '09', 'Colcabamba'),
('090706', '0907', '09', 'Daniel Hernández'),
('090707', '0907', '09', 'Huachocolpa'),
('090709', '0907', '09', 'Huaribamba'),
('090710', '0907', '09', 'Ñahuimpuquio'),
('090711', '0907', '09', 'Pazos'),
('090713', '0907', '09', 'Quishuar'),
('090714', '0907', '09', 'Salcabamba'),
('090715', '0907', '09', 'Salcahuasi'),
('090716', '0907', '09', 'San Marcos de Rocchac'),
('090717', '0907', '09', 'Surcubamba'),
('090718', '0907', '09', 'Tintay Puncu'),
('090719', '0907', '09', 'Quichuas'),
('090720', '0907', '09', 'Andaymarca'),
('090721', '0907', '09', 'Roble'),
('090722', '0907', '09', 'Pichos'),
('090723', '0907', '09', 'Santiago de Tucuma'),
('090724', '0907', '09', 'Lambras'),
('090725', '0907', '09', 'Cochabamba'),
('100101', '1001', '10', 'Huanuco'),
('100102', '1001', '10', 'Amarilis'),
('100103', '1001', '10', 'Chinchao'),
('100104', '1001', '10', 'Churubamba'),
('100105', '1001', '10', 'Margos'),
('100106', '1001', '10', 'Quisqui (Kichki)'),
('100107', '1001', '10', 'San Francisco de Cayran'),
('100108', '1001', '10', 'San Pedro de Chaulan'),
('100109', '1001', '10', 'Santa María del Valle'),
('100110', '1001', '10', 'Yarumayo'),
('100111', '1001', '10', 'Pillco Marca'),
('100112', '1001', '10', 'Yacus'),
('100113', '1001', '10', 'San Pablo de Pillao'),
('100201', '1002', '10', 'Ambo'),
('100202', '1002', '10', 'Cayna'),
('100203', '1002', '10', 'Colpas'),
('100204', '1002', '10', 'Conchamarca'),
('100205', '1002', '10', 'Huacar'),
('100206', '1002', '10', 'San Francisco'),
('100207', '1002', '10', 'San Rafael'),
('100208', '1002', '10', 'Tomay Kichwa'),
('100301', '1003', '10', 'La Unión'),
('100307', '1003', '10', 'Chuquis'),
('100311', '1003', '10', 'Marías'),
('100313', '1003', '10', 'Pachas'),
('100316', '1003', '10', 'Quivilla'),
('100317', '1003', '10', 'Ripan'),
('100321', '1003', '10', 'Shunqui'),
('100322', '1003', '10', 'Sillapata'),
('100323', '1003', '10', 'Yanas'),
('100401', '1004', '10', 'Huacaybamba'),
('100402', '1004', '10', 'Canchabamba'),
('100403', '1004', '10', 'Cochabamba'),
('100404', '1004', '10', 'Pinra'),
('100501', '1005', '10', 'Llata'),
('100502', '1005', '10', 'Arancay'),
('100503', '1005', '10', 'Chavín de Pariarca'),
('100504', '1005', '10', 'Jacas Grande'),
('100505', '1005', '10', 'Jircan'),
('100506', '1005', '10', 'Miraflores'),
('100507', '1005', '10', 'Monzón'),
('100508', '1005', '10', 'Punchao'),
('100509', '1005', '10', 'Puños'),
('100510', '1005', '10', 'Singa'),
('100511', '1005', '10', 'Tantamayo'),
('100601', '1006', '10', 'Rupa-Rupa'),
('100602', '1006', '10', 'Daniel Alomía Robles'),
('100603', '1006', '10', 'Hermílio Valdizan'),
('100604', '1006', '10', 'José Crespo y Castillo'),
('100605', '1006', '10', 'Luyando'),
('100606', '1006', '10', 'Mariano Damaso Beraun'),
('100607', '1006', '10', 'Pucayacu'),
('100608', '1006', '10', 'Castillo Grande'),
('100609', '1006', '10', 'Pueblo Nuevo'),
('100610', '1006', '10', 'Santo Domingo de Anda'),
('100701', '1007', '10', 'Huacrachuco'),
('100702', '1007', '10', 'Cholon'),
('100703', '1007', '10', 'San Buenaventura'),
('100704', '1007', '10', 'La Morada'),
('100705', '1007', '10', 'Santa Rosa de Alto Yanajanca'),
('100801', '1008', '10', 'Panao'),
('100802', '1008', '10', 'Chaglla'),
('100803', '1008', '10', 'Molino'),
('100804', '1008', '10', 'Umari'),
('100901', '1009', '10', 'Puerto Inca'),
('100902', '1009', '10', 'Codo del Pozuzo'),
('100903', '1009', '10', 'Honoria'),
('100904', '1009', '10', 'Tournavista'),
('100905', '1009', '10', 'Yuyapichis'),
('101001', '1010', '10', 'Jesús'),
('101002', '1010', '10', 'Baños'),
('101003', '1010', '10', 'Jivia'),
('101004', '1010', '10', 'Queropalca'),
('101005', '1010', '10', 'Rondos'),
('101006', '1010', '10', 'San Francisco de Asís'),
('101007', '1010', '10', 'San Miguel de Cauri'),
('101101', '1011', '10', 'Chavinillo'),
('101102', '1011', '10', 'Cahuac'),
('101103', '1011', '10', 'Chacabamba'),
('101104', '1011', '10', 'Aparicio Pomares'),
('101105', '1011', '10', 'Jacas Chico'),
('101106', '1011', '10', 'Obas'),
('101107', '1011', '10', 'Pampamarca'),
('101108', '1011', '10', 'Choras'),
('110101', '1101', '11', 'Ica'),
('110102', '1101', '11', 'La Tinguiña'),
('110103', '1101', '11', 'Los Aquijes'),
('110104', '1101', '11', 'Ocucaje'),
('110105', '1101', '11', 'Pachacutec'),
('110106', '1101', '11', 'Parcona'),
('110107', '1101', '11', 'Pueblo Nuevo'),
('110108', '1101', '11', 'Salas'),
('110109', '1101', '11', 'San José de Los Molinos'),
('110110', '1101', '11', 'San Juan Bautista'),
('110111', '1101', '11', 'Santiago'),
('110112', '1101', '11', 'Subtanjalla'),
('110113', '1101', '11', 'Tate'),
('110114', '1101', '11', 'Yauca del Rosario'),
('110201', '1102', '11', 'Chincha Alta'),
('110202', '1102', '11', 'Alto Laran'),
('110203', '1102', '11', 'Chavin'),
('110204', '1102', '11', 'Chincha Baja'),
('110205', '1102', '11', 'El Carmen'),
('110206', '1102', '11', 'Grocio Prado'),
('110207', '1102', '11', 'Pueblo Nuevo'),
('110208', '1102', '11', 'San Juan de Yanac'),
('110209', '1102', '11', 'San Pedro de Huacarpana'),
('110210', '1102', '11', 'Sunampe'),
('110211', '1102', '11', 'Tambo de Mora'),
('110301', '1103', '11', 'Nasca'),
('110302', '1103', '11', 'Changuillo'),
('110303', '1103', '11', 'El Ingenio'),
('110304', '1103', '11', 'Marcona'),
('110305', '1103', '11', 'Vista Alegre'),
('110401', '1104', '11', 'Palpa'),
('110402', '1104', '11', 'Llipata'),
('110403', '1104', '11', 'Río Grande'),
('110404', '1104', '11', 'Santa Cruz'),
('110405', '1104', '11', 'Tibillo'),
('110501', '1105', '11', 'Pisco'),
('110502', '1105', '11', 'Huancano'),
('110503', '1105', '11', 'Humay'),
('110504', '1105', '11', 'Independencia'),
('110505', '1105', '11', 'Paracas'),
('110506', '1105', '11', 'San Andrés'),
('110507', '1105', '11', 'San Clemente'),
('110508', '1105', '11', 'Tupac Amaru Inca'),
('120101', '1201', '12', 'Huancayo'),
('120104', '1201', '12', 'Carhuacallanga'),
('120105', '1201', '12', 'Chacapampa'),
('120106', '1201', '12', 'Chicche'),
('120107', '1201', '12', 'Chilca'),
('120108', '1201', '12', 'Chongos Alto'),
('120111', '1201', '12', 'Chupuro'),
('120112', '1201', '12', 'Colca'),
('120113', '1201', '12', 'Cullhuas'),
('120114', '1201', '12', 'El Tambo'),
('120116', '1201', '12', 'Huacrapuquio'),
('120117', '1201', '12', 'Hualhuas'),
('120119', '1201', '12', 'Huancan'),
('120120', '1201', '12', 'Huasicancha'),
('120121', '1201', '12', 'Huayucachi'),
('120122', '1201', '12', 'Ingenio'),
('120124', '1201', '12', 'Pariahuanca'),
('120125', '1201', '12', 'Pilcomayo'),
('120126', '1201', '12', 'Pucara'),
('120127', '1201', '12', 'Quichuay'),
('120128', '1201', '12', 'Quilcas'),
('120129', '1201', '12', 'San Agustín'),
('120130', '1201', '12', 'San Jerónimo de Tunan'),
('120132', '1201', '12', 'Saño'),
('120133', '1201', '12', 'Sapallanga'),
('120134', '1201', '12', 'Sicaya'),
('120135', '1201', '12', 'Santo Domingo de Acobamba'),
('120136', '1201', '12', 'Viques'),
('120201', '1202', '12', 'Concepción'),
('120202', '1202', '12', 'Aco'),
('120203', '1202', '12', 'Andamarca'),
('120204', '1202', '12', 'Chambara'),
('120205', '1202', '12', 'Cochas'),
('120206', '1202', '12', 'Comas'),
('120207', '1202', '12', 'Heroínas Toledo'),
('120208', '1202', '12', 'Manzanares'),
('120209', '1202', '12', 'Mariscal Castilla'),
('120210', '1202', '12', 'Matahuasi'),
('120211', '1202', '12', 'Mito'),
('120212', '1202', '12', 'Nueve de Julio'),
('120213', '1202', '12', 'Orcotuna'),
('120214', '1202', '12', 'San José de Quero'),
('120215', '1202', '12', 'Santa Rosa de Ocopa'),
('120301', '1203', '12', 'Chanchamayo'),
('120302', '1203', '12', 'Perene'),
('120303', '1203', '12', 'Pichanaqui'),
('120304', '1203', '12', 'San Luis de Shuaro'),
('120305', '1203', '12', 'San Ramón'),
('120306', '1203', '12', 'Vitoc'),
('120401', '1204', '12', 'Jauja'),
('120402', '1204', '12', 'Acolla'),
('120403', '1204', '12', 'Apata'),
('120404', '1204', '12', 'Ataura'),
('120405', '1204', '12', 'Canchayllo'),
('120406', '1204', '12', 'Curicaca'),
('120407', '1204', '12', 'El Mantaro'),
('120408', '1204', '12', 'Huamali'),
('120409', '1204', '12', 'Huaripampa'),
('120410', '1204', '12', 'Huertas'),
('120411', '1204', '12', 'Janjaillo'),
('120412', '1204', '12', 'Julcán'),
('120413', '1204', '12', 'Leonor Ordóñez'),
('120414', '1204', '12', 'Llocllapampa'),
('120415', '1204', '12', 'Marco'),
('120416', '1204', '12', 'Masma'),
('120417', '1204', '12', 'Masma Chicche'),
('120418', '1204', '12', 'Molinos'),
('120419', '1204', '12', 'Monobamba'),
('120420', '1204', '12', 'Muqui'),
('120421', '1204', '12', 'Muquiyauyo'),
('120422', '1204', '12', 'Paca'),
('120423', '1204', '12', 'Paccha'),
('120424', '1204', '12', 'Pancan'),
('120425', '1204', '12', 'Parco'),
('120426', '1204', '12', 'Pomacancha'),
('120427', '1204', '12', 'Ricran'),
('120428', '1204', '12', 'San Lorenzo'),
('120429', '1204', '12', 'San Pedro de Chunan'),
('120430', '1204', '12', 'Sausa'),
('120431', '1204', '12', 'Sincos'),
('120432', '1204', '12', 'Tunan Marca'),
('120433', '1204', '12', 'Yauli'),
('120434', '1204', '12', 'Yauyos'),
('120501', '1205', '12', 'Junin'),
('120502', '1205', '12', 'Carhuamayo'),
('120503', '1205', '12', 'Ondores'),
('120504', '1205', '12', 'Ulcumayo'),
('120601', '1206', '12', 'Satipo'),
('120602', '1206', '12', 'Coviriali'),
('120603', '1206', '12', 'Llaylla'),
('120604', '1206', '12', 'Mazamari'),
('120605', '1206', '12', 'Pampa Hermosa'),
('120606', '1206', '12', 'Pangoa'),
('120607', '1206', '12', 'Río Negro'),
('120608', '1206', '12', 'Río Tambo'),
('120609', '1206', '12', 'Vizcatan del Ene'),
('120701', '1207', '12', 'Tarma'),
('120702', '1207', '12', 'Acobamba'),
('120703', '1207', '12', 'Huaricolca'),
('120704', '1207', '12', 'Huasahuasi'),
('120705', '1207', '12', 'La Unión'),
('120706', '1207', '12', 'Palca'),
('120707', '1207', '12', 'Palcamayo'),
('120708', '1207', '12', 'San Pedro de Cajas'),
('120709', '1207', '12', 'Tapo'),
('120801', '1208', '12', 'La Oroya'),
('120802', '1208', '12', 'Chacapalpa'),
('120803', '1208', '12', 'Huay-Huay'),
('120804', '1208', '12', 'Marcapomacocha'),
('120805', '1208', '12', 'Morococha'),
('120806', '1208', '12', 'Paccha'),
('120807', '1208', '12', 'Santa Bárbara de Carhuacayan'),
('120808', '1208', '12', 'Santa Rosa de Sacco'),
('120809', '1208', '12', 'Suitucancha'),
('120810', '1208', '12', 'Yauli'),
('120901', '1209', '12', 'Chupaca'),
('120902', '1209', '12', 'Ahuac'),
('120903', '1209', '12', 'Chongos Bajo'),
('120904', '1209', '12', 'Huachac'),
('120905', '1209', '12', 'Huamancaca Chico'),
('120906', '1209', '12', 'San Juan de Iscos'),
('120907', '1209', '12', 'San Juan de Jarpa'),
('120908', '1209', '12', 'Tres de Diciembre'),
('120909', '1209', '12', 'Yanacancha'),
('130101', '1301', '13', 'Trujillo'),
('130102', '1301', '13', 'El Porvenir'),
('130103', '1301', '13', 'Florencia de Mora'),
('130104', '1301', '13', 'Huanchaco'),
('130105', '1301', '13', 'La Esperanza'),
('130106', '1301', '13', 'Laredo'),
('130107', '1301', '13', 'Moche'),
('130108', '1301', '13', 'Poroto'),
('130109', '1301', '13', 'Salaverry'),
('130110', '1301', '13', 'Simbal'),
('130111', '1301', '13', 'Victor Larco Herrera'),
('130112', '1301', '13', 'Alto Trujillo'),
('130201', '1302', '13', 'Ascope'),
('130202', '1302', '13', 'Chicama'),
('130203', '1302', '13', 'Chocope'),
('130204', '1302', '13', 'Magdalena de Cao'),
('130205', '1302', '13', 'Paijan'),
('130206', '1302', '13', 'Rázuri'),
('130207', '1302', '13', 'Santiago de Cao'),
('130208', '1302', '13', 'Casa Grande'),
('130301', '1303', '13', 'Bolívar'),
('130302', '1303', '13', 'Bambamarca'),
('130303', '1303', '13', 'Condormarca'),
('130304', '1303', '13', 'Longotea'),
('130305', '1303', '13', 'Uchumarca'),
('130306', '1303', '13', 'Ucuncha'),
('130401', '1304', '13', 'Chepen'),
('130402', '1304', '13', 'Pacanga'),
('130403', '1304', '13', 'Pueblo Nuevo'),
('130501', '1305', '13', 'Julcan'),
('130502', '1305', '13', 'Calamarca'),
('130503', '1305', '13', 'Carabamba'),
('130504', '1305', '13', 'Huaso'),
('130601', '1306', '13', 'Otuzco'),
('130602', '1306', '13', 'Agallpampa'),
('130604', '1306', '13', 'Charat'),
('130605', '1306', '13', 'Huaranchal'),
('130606', '1306', '13', 'La Cuesta'),
('130608', '1306', '13', 'Mache'),
('130610', '1306', '13', 'Paranday'),
('130611', '1306', '13', 'Salpo'),
('130613', '1306', '13', 'Sinsicap'),
('130614', '1306', '13', 'Usquil'),
('130701', '1307', '13', 'San Pedro de Lloc'),
('130702', '1307', '13', 'Guadalupe'),
('130703', '1307', '13', 'Jequetepeque'),
('130704', '1307', '13', 'Pacasmayo'),
('130705', '1307', '13', 'San José'),
('130801', '1308', '13', 'Tayabamba'),
('130802', '1308', '13', 'Buldibuyo'),
('130803', '1308', '13', 'Chillia'),
('130804', '1308', '13', 'Huancaspata'),
('130805', '1308', '13', 'Huaylillas'),
('130806', '1308', '13', 'Huayo'),
('130807', '1308', '13', 'Ongon'),
('130808', '1308', '13', 'Parcoy'),
('130809', '1308', '13', 'Pataz'),
('130810', '1308', '13', 'Pias'),
('130811', '1308', '13', 'Santiago de Challas'),
('130812', '1308', '13', 'Taurija'),
('130813', '1308', '13', 'Urpay'),
('130901', '1309', '13', 'Huamachuco'),
('130902', '1309', '13', 'Chugay'),
('130903', '1309', '13', 'Cochorco'),
('130904', '1309', '13', 'Curgos'),
('130905', '1309', '13', 'Marcabal'),
('130906', '1309', '13', 'Sanagoran'),
('130907', '1309', '13', 'Sarin'),
('130908', '1309', '13', 'Sartimbamba'),
('131001', '1310', '13', 'Santiago de Chuco'),
('131002', '1310', '13', 'Angasmarca'),
('131003', '1310', '13', 'Cachicadan'),
('131004', '1310', '13', 'Mollebamba'),
('131005', '1310', '13', 'Mollepata'),
('131006', '1310', '13', 'Quiruvilca'),
('131007', '1310', '13', 'Santa Cruz de Chuca'),
('131008', '1310', '13', 'Sitabamba'),
('131101', '1311', '13', 'Cascas'),
('131102', '1311', '13', 'Lucma'),
('131103', '1311', '13', 'Marmot'),
('131104', '1311', '13', 'Sayapullo'),
('131201', '1312', '13', 'Viru'),
('131202', '1312', '13', 'Chao'),
('131203', '1312', '13', 'Guadalupito'),
('140101', '1401', '14', 'Chiclayo'),
('140102', '1401', '14', 'Chongoyape'),
('140103', '1401', '14', 'Eten'),
('140104', '1401', '14', 'Eten Puerto'),
('140105', '1401', '14', 'José Leonardo Ortiz'),
('140106', '1401', '14', 'La Victoria'),
('140107', '1401', '14', 'Lagunas'),
('140108', '1401', '14', 'Monsefu'),
('140109', '1401', '14', 'Nueva Arica'),
('140110', '1401', '14', 'Oyotun'),
('140111', '1401', '14', 'Picsi'),
('140112', '1401', '14', 'Pimentel'),
('140113', '1401', '14', 'Reque'),
('140114', '1401', '14', 'Santa Rosa'),
('140115', '1401', '14', 'Saña'),
('140116', '1401', '14', 'Cayalti'),
('140117', '1401', '14', 'Patapo'),
('140118', '1401', '14', 'Pomalca'),
('140119', '1401', '14', 'Pucala'),
('140120', '1401', '14', 'Tuman'),
('140201', '1402', '14', 'Ferreñafe'),
('140202', '1402', '14', 'Cañaris'),
('140203', '1402', '14', 'Incahuasi'),
('140204', '1402', '14', 'Manuel Antonio Mesones Muro'),
('140205', '1402', '14', 'Pitipo'),
('140206', '1402', '14', 'Pueblo Nuevo'),
('140301', '1403', '14', 'Lambayeque'),
('140302', '1403', '14', 'Chochope'),
('140303', '1403', '14', 'Illimo'),
('140304', '1403', '14', 'Jayanca'),
('140305', '1403', '14', 'Mochumi'),
('140306', '1403', '14', 'Morrope'),
('140307', '1403', '14', 'Motupe'),
('140308', '1403', '14', 'Olmos'),
('140309', '1403', '14', 'Pacora'),
('140310', '1403', '14', 'Salas'),
('140311', '1403', '14', 'San José'),
('140312', '1403', '14', 'Tucume'),
('150101', '1501', '15', 'Lima'),
('150102', '1501', '15', 'Ancón'),
('150103', '1501', '15', 'Ate'),
('150104', '1501', '15', 'Barranco'),
('150105', '1501', '15', 'Breña'),
('150106', '1501', '15', 'Carabayllo'),
('150107', '1501', '15', 'Chaclacayo'),
('150108', '1501', '15', 'Chorrillos'),
('150109', '1501', '15', 'Cieneguilla'),
('150110', '1501', '15', 'Comas'),
('150111', '1501', '15', 'El Agustino'),
('150112', '1501', '15', 'Independencia'),
('150113', '1501', '15', 'Jesús María'),
('150114', '1501', '15', 'La Molina'),
('150115', '1501', '15', 'La Victoria'),
('150116', '1501', '15', 'Lince'),
('150117', '1501', '15', 'Los Olivos'),
('150118', '1501', '15', 'Lurigancho'),
('150119', '1501', '15', 'Lurin'),
('150120', '1501', '15', 'Magdalena del Mar'),
('150121', '1501', '15', 'Pueblo Libre'),
('150122', '1501', '15', 'Miraflores'),
('150123', '1501', '15', 'Pachacamac'),
('150124', '1501', '15', 'Pucusana'),
('150125', '1501', '15', 'Puente Piedra'),
('150126', '1501', '15', 'Punta Hermosa'),
('150127', '1501', '15', 'Punta Negra'),
('150128', '1501', '15', 'Rímac'),
('150129', '1501', '15', 'San Bartolo'),
('150130', '1501', '15', 'San Borja'),
('150131', '1501', '15', 'San Isidro'),
('150132', '1501', '15', 'San Juan de Lurigancho'),
('150133', '1501', '15', 'San Juan de Miraflores'),
('150134', '1501', '15', 'San Luis'),
('150135', '1501', '15', 'San Martín de Porres'),
('150136', '1501', '15', 'San Miguel'),
('150137', '1501', '15', 'Santa Anita'),
('150138', '1501', '15', 'Santa María del Mar'),
('150139', '1501', '15', 'Santa Rosa'),
('150140', '1501', '15', 'Santiago de Surco'),
('150141', '1501', '15', 'Surquillo'),
('150142', '1501', '15', 'Villa El Salvador'),
('150143', '1501', '15', 'Villa María del Triunfo'),
('150201', '1502', '15', 'Barranca'),
('150202', '1502', '15', 'Paramonga'),
('150203', '1502', '15', 'Pativilca'),
('150204', '1502', '15', 'Supe'),
('150205', '1502', '15', 'Supe Puerto'),
('150301', '1503', '15', 'Cajatambo'),
('150302', '1503', '15', 'Copa'),
('150303', '1503', '15', 'Gorgor'),
('150304', '1503', '15', 'Huancapon'),
('150305', '1503', '15', 'Manas'),
('150401', '1504', '15', 'Canta'),
('150402', '1504', '15', 'Arahuay'),
('150403', '1504', '15', 'Huamantanga'),
('150404', '1504', '15', 'Huaros'),
('150405', '1504', '15', 'Lachaqui'),
('150406', '1504', '15', 'San Buenaventura'),
('150407', '1504', '15', 'Santa Rosa de Quives'),
('150501', '1505', '15', 'San Vicente de Cañete'),
('150502', '1505', '15', 'Asia'),
('150503', '1505', '15', 'Calango'),
('150504', '1505', '15', 'Cerro Azul'),
('150505', '1505', '15', 'Chilca'),
('150506', '1505', '15', 'Coayllo'),
('150507', '1505', '15', 'Imperial'),
('150508', '1505', '15', 'Lunahuana'),
('150509', '1505', '15', 'Mala'),
('150510', '1505', '15', 'Nuevo Imperial'),
('150511', '1505', '15', 'Pacaran'),
('150512', '1505', '15', 'Quilmana'),
('150513', '1505', '15', 'San Antonio'),
('150514', '1505', '15', 'San Luis'),
('150515', '1505', '15', 'Santa Cruz de Flores'),
('150516', '1505', '15', 'Zúñiga'),
('150601', '1506', '15', 'Huaral'),
('150602', '1506', '15', 'Atavillos Alto'),
('150603', '1506', '15', 'Atavillos Bajo'),
('150604', '1506', '15', 'Aucallama'),
('150605', '1506', '15', 'Chancay'),
('150606', '1506', '15', 'Ihuari'),
('150607', '1506', '15', 'Lampian'),
('150608', '1506', '15', 'Pacaraos'),
('150609', '1506', '15', 'San Miguel de Acos'),
('150610', '1506', '15', 'Santa Cruz de Andamarca'),
('150611', '1506', '15', 'Sumbilca'),
('150612', '1506', '15', 'Veintisiete de Noviembre'),
('150701', '1507', '15', 'Matucana'),
('150702', '1507', '15', 'Antioquia'),
('150703', '1507', '15', 'Callahuanca'),
('150704', '1507', '15', 'Carampoma'),
('150705', '1507', '15', 'Chicla'),
('150706', '1507', '15', 'Cuenca'),
('150707', '1507', '15', 'Huachupampa'),
('150708', '1507', '15', 'Huanza'),
('150709', '1507', '15', 'Huarochiri'),
('150710', '1507', '15', 'Lahuaytambo'),
('150711', '1507', '15', 'Langa'),
('150712', '1507', '15', 'Laraos'),
('150713', '1507', '15', 'Mariatana'),
('150714', '1507', '15', 'Ricardo Palma'),
('150715', '1507', '15', 'San Andrés de Tupicocha'),
('150716', '1507', '15', 'San Antonio'),
('150717', '1507', '15', 'San Bartolomé'),
('150718', '1507', '15', 'San Damian'),
('150719', '1507', '15', 'San Juan de Iris'),
('150720', '1507', '15', 'San Juan de Tantaranche'),
('150721', '1507', '15', 'San Lorenzo de Quinti'),
('150722', '1507', '15', 'San Mateo'),
('150723', '1507', '15', 'San Mateo de Otao'),
('150724', '1507', '15', 'San Pedro de Casta'),
('150725', '1507', '15', 'San Pedro de Huancayre'),
('150726', '1507', '15', 'Sangallaya'),
('150727', '1507', '15', 'Santa Cruz de Cocachacra'),
('150728', '1507', '15', 'Santa Eulalia'),
('150729', '1507', '15', 'Santiago de Anchucaya'),
('150730', '1507', '15', 'Santiago de Tuna'),
('150731', '1507', '15', 'Santo Domingo de Los Olleros'),
('150732', '1507', '15', 'Surco'),
('150801', '1508', '15', 'Huacho'),
('150802', '1508', '15', 'Ambar'),
('150803', '1508', '15', 'Caleta de Carquin'),
('150804', '1508', '15', 'Checras'),
('150805', '1508', '15', 'Hualmay'),
('150806', '1508', '15', 'Huaura'),
('150807', '1508', '15', 'Leoncio Prado'),
('150808', '1508', '15', 'Paccho'),
('150809', '1508', '15', 'Santa Leonor'),
('150810', '1508', '15', 'Santa María'),
('150811', '1508', '15', 'Sayan'),
('150812', '1508', '15', 'Vegueta'),
('150901', '1509', '15', 'Oyon'),
('150902', '1509', '15', 'Andajes'),
('150903', '1509', '15', 'Caujul'),
('150904', '1509', '15', 'Cochamarca'),
('150905', '1509', '15', 'Navan'),
('150906', '1509', '15', 'Pachangara'),
('151001', '1510', '15', 'Yauyos'),
('151002', '1510', '15', 'Alis'),
('151003', '1510', '15', 'Allauca'),
('151004', '1510', '15', 'Ayaviri'),
('151005', '1510', '15', 'Azángaro'),
('151006', '1510', '15', 'Cacra'),
('151007', '1510', '15', 'Carania'),
('151008', '1510', '15', 'Catahuasi'),
('151009', '1510', '15', 'Chocos'),
('151010', '1510', '15', 'Cochas'),
('151011', '1510', '15', 'Colonia'),
('151012', '1510', '15', 'Hongos'),
('151013', '1510', '15', 'Huampara'),
('151014', '1510', '15', 'Huancaya'),
('151015', '1510', '15', 'Huangascar'),
('151016', '1510', '15', 'Huantan'),
('151017', '1510', '15', 'Huañec'),
('151018', '1510', '15', 'Laraos'),
('151019', '1510', '15', 'Lincha'),
('151020', '1510', '15', 'Madean'),
('151021', '1510', '15', 'Miraflores'),
('151022', '1510', '15', 'Omas'),
('151023', '1510', '15', 'Putinza'),
('151024', '1510', '15', 'Quinches'),
('151025', '1510', '15', 'Quinocay'),
('151026', '1510', '15', 'San Joaquín'),
('151027', '1510', '15', 'San Pedro de Pilas'),
('151028', '1510', '15', 'Tanta'),
('151029', '1510', '15', 'Tauripampa'),
('151030', '1510', '15', 'Tomas'),
('151031', '1510', '15', 'Tupe'),
('151032', '1510', '15', 'Viñac'),
('151033', '1510', '15', 'Vitis'),
('160101', '1601', '16', 'Iquitos'),
('160102', '1601', '16', 'Alto Nanay'),
('160103', '1601', '16', 'Fernando Lores'),
('160104', '1601', '16', 'Indiana'),
('160105', '1601', '16', 'Las Amazonas'),
('160106', '1601', '16', 'Mazan'),
('160107', '1601', '16', 'Napo'),
('160108', '1601', '16', 'Punchana'),
('160110', '1601', '16', 'Torres Causana'),
('160112', '1601', '16', 'Belén'),
('160113', '1601', '16', 'San Juan Bautista'),
('160201', '1602', '16', 'Yurimaguas'),
('160202', '1602', '16', 'Balsapuerto'),
('160205', '1602', '16', 'Jeberos'),
('160206', '1602', '16', 'Lagunas'),
('160210', '1602', '16', 'Santa Cruz'),
('160211', '1602', '16', 'Teniente Cesar López Rojas'),
('160301', '1603', '16', 'Nauta'),
('160302', '1603', '16', 'Parinari'),
('160303', '1603', '16', 'Tigre'),
('160304', '1603', '16', 'Trompeteros'),
('160305', '1603', '16', 'Urarinas'),
('160401', '1604', '16', 'Ramón Castilla'),
('160402', '1604', '16', 'Pebas'),
('160403', '1604', '16', 'Yavari'),
('160404', '1604', '16', 'San Pablo'),
('160501', '1605', '16', 'Requena'),
('160502', '1605', '16', 'Alto Tapiche'),
('160503', '1605', '16', 'Capelo'),
('160504', '1605', '16', 'Emilio San Martín'),
('160505', '1605', '16', 'Maquia'),
('160506', '1605', '16', 'Puinahua'),
('160507', '1605', '16', 'Saquena'),
('160508', '1605', '16', 'Soplin'),
('160509', '1605', '16', 'Tapiche'),
('160510', '1605', '16', 'Jenaro Herrera'),
('160511', '1605', '16', 'Yaquerana'),
('160601', '1606', '16', 'Contamana'),
('160602', '1606', '16', 'Inahuaya'),
('160603', '1606', '16', 'Padre Márquez'),
('160604', '1606', '16', 'Pampa Hermosa'),
('160605', '1606', '16', 'Sarayacu'),
('160606', '1606', '16', 'Vargas Guerra'),
('160701', '1607', '16', 'Barranca'),
('160702', '1607', '16', 'Cahuapanas'),
('160703', '1607', '16', 'Manseriche'),
('160704', '1607', '16', 'Morona'),
('160705', '1607', '16', 'Pastaza'),
('160706', '1607', '16', 'Andoas'),
('160801', '1608', '16', 'Putumayo'),
('160802', '1608', '16', 'Rosa Panduro'),
('160803', '1608', '16', 'Teniente Manuel Clavero'),
('160804', '1608', '16', 'Yaguas'),
('170101', '1701', '17', 'Tambopata'),
('170102', '1701', '17', 'Inambari'),
('170103', '1701', '17', 'Las Piedras'),
('170104', '1701', '17', 'Laberinto'),
('170201', '1702', '17', 'Manu'),
('170202', '1702', '17', 'Fitzcarrald'),
('170203', '1702', '17', 'Madre de Dios'),
('170204', '1702', '17', 'Huepetuhe'),
('170301', '1703', '17', 'Iñapari'),
('170302', '1703', '17', 'Iberia'),
('170303', '1703', '17', 'Tahuamanu'),
('180101', '1801', '18', 'Moquegua'),
('180102', '1801', '18', 'Carumas'),
('180103', '1801', '18', 'Cuchumbaya'),
('180104', '1801', '18', 'Samegua'),
('180105', '1801', '18', 'San Cristóbal'),
('180106', '1801', '18', 'Torata'),
('180107', '1801', '18', 'San Antonio'),
('180201', '1802', '18', 'Omate'),
('180202', '1802', '18', 'Chojata'),
('180203', '1802', '18', 'Coalaque'),
('180204', '1802', '18', 'Ichuña'),
('180205', '1802', '18', 'La Capilla'),
('180206', '1802', '18', 'Lloque'),
('180207', '1802', '18', 'Matalaque'),
('180208', '1802', '18', 'Puquina'),
('180209', '1802', '18', 'Quinistaquillas'),
('180210', '1802', '18', 'Ubinas'),
('180211', '1802', '18', 'Yunga'),
('180301', '1803', '18', 'Ilo'),
('180302', '1803', '18', 'El Algarrobal'),
('180303', '1803', '18', 'Pacocha'),
('190101', '1901', '19', 'Chaupimarca'),
('190102', '1901', '19', 'Huachon'),
('190103', '1901', '19', 'Huariaca'),
('190104', '1901', '19', 'Huayllay'),
('190105', '1901', '19', 'Ninacaca'),
('190106', '1901', '19', 'Pallanchacra'),
('190107', '1901', '19', 'Paucartambo'),
('190108', '1901', '19', 'San Francisco de Asís de Yarusyacan'),
('190109', '1901', '19', 'Simon Bolívar'),
('190110', '1901', '19', 'Ticlacayan'),
('190111', '1901', '19', 'Tinyahuarco'),
('190112', '1901', '19', 'Vicco'),
('190113', '1901', '19', 'Yanacancha'),
('190201', '1902', '19', 'Yanahuanca'),
('190202', '1902', '19', 'Chacayan'),
('190203', '1902', '19', 'Goyllarisquizga'),
('190204', '1902', '19', 'Paucar'),
('190205', '1902', '19', 'San Pedro de Pillao'),
('190206', '1902', '19', 'Santa Ana de Tusi'),
('190207', '1902', '19', 'Tapuc'),
('190208', '1902', '19', 'Vilcabamba'),
('190301', '1903', '19', 'Oxapampa'),
('190302', '1903', '19', 'Chontabamba'),
('190303', '1903', '19', 'Huancabamba'),
('190304', '1903', '19', 'Palcazu'),
('190305', '1903', '19', 'Pozuzo'),
('190306', '1903', '19', 'Puerto Bermúdez'),
('190307', '1903', '19', 'Villa Rica'),
('190308', '1903', '19', 'Constitución'),
('200101', '2001', '20', 'Piura'),
('200104', '2001', '20', 'Castilla'),
('200105', '2001', '20', 'Catacaos'),
('200107', '2001', '20', 'Cura Mori'),
('200108', '2001', '20', 'El Tallan'),
('200109', '2001', '20', 'La Arena'),
('200110', '2001', '20', 'La Unión'),
('200111', '2001', '20', 'Las Lomas'),
('200114', '2001', '20', 'Tambo Grande'),
('200115', '2001', '20', 'Veintiseis de Octubre'),
('200201', '2002', '20', 'Ayabaca'),
('200202', '2002', '20', 'Frias'),
('200203', '2002', '20', 'Jilili'),
('200204', '2002', '20', 'Lagunas'),
('200205', '2002', '20', 'Montero'),
('200206', '2002', '20', 'Pacaipampa'),
('200207', '2002', '20', 'Paimas'),
('200208', '2002', '20', 'Sapillica'),
('200209', '2002', '20', 'Sicchez'),
('200210', '2002', '20', 'Suyo'),
('200301', '2003', '20', 'Huancabamba'),
('200302', '2003', '20', 'Canchaque'),
('200303', '2003', '20', 'El Carmen de la Frontera'),
('200304', '2003', '20', 'Huarmaca'),
('200305', '2003', '20', 'Lalaquiz'),
('200306', '2003', '20', 'San Miguel de El Faique'),
('200307', '2003', '20', 'Sondor'),
('200308', '2003', '20', 'Sondorillo'),
('200401', '2004', '20', 'Chulucanas'),
('200402', '2004', '20', 'Buenos Aires'),
('200403', '2004', '20', 'Chalaco'),
('200404', '2004', '20', 'La Matanza'),
('200405', '2004', '20', 'Morropon'),
('200406', '2004', '20', 'Salitral'),
('200407', '2004', '20', 'San Juan de Bigote'),
('200408', '2004', '20', 'Santa Catalina de Mossa'),
('200409', '2004', '20', 'Santo Domingo'),
('200410', '2004', '20', 'Yamango'),
('200501', '2005', '20', 'Paita'),
('200502', '2005', '20', 'Amotape'),
('200503', '2005', '20', 'Arenal'),
('200504', '2005', '20', 'Colan'),
('200505', '2005', '20', 'La Huaca'),
('200506', '2005', '20', 'Tamarindo'),
('200507', '2005', '20', 'Vichayal'),
('200601', '2006', '20', 'Sullana'),
('200602', '2006', '20', 'Bellavista'),
('200603', '2006', '20', 'Ignacio Escudero'),
('200604', '2006', '20', 'Lancones'),
('200605', '2006', '20', 'Marcavelica'),
('200606', '2006', '20', 'Miguel Checa'),
('200607', '2006', '20', 'Querecotillo'),
('200608', '2006', '20', 'Salitral'),
('200701', '2007', '20', 'Pariñas'),
('200702', '2007', '20', 'El Alto'),
('200703', '2007', '20', 'La Brea'),
('200704', '2007', '20', 'Lobitos'),
('200705', '2007', '20', 'Los Organos'),
('200706', '2007', '20', 'Mancora'),
('200801', '2008', '20', 'Sechura'),
('200802', '2008', '20', 'Bellavista de la Unión'),
('200803', '2008', '20', 'Bernal'),
('200804', '2008', '20', 'Cristo Nos Valga'),
('200805', '2008', '20', 'Vice'),
('200806', '2008', '20', 'Rinconada Llicuar'),
('210101', '2101', '21', 'Puno'),
('210102', '2101', '21', 'Acora'),
('210103', '2101', '21', 'Amantani'),
('210104', '2101', '21', 'Atuncolla'),
('210105', '2101', '21', 'Capachica'),
('210106', '2101', '21', 'Chucuito'),
('210107', '2101', '21', 'Coata'),
('210108', '2101', '21', 'Huata'),
('210109', '2101', '21', 'Mañazo'),
('210110', '2101', '21', 'Paucarcolla'),
('210111', '2101', '21', 'Pichacani'),
('210112', '2101', '21', 'Plateria'),
('210113', '2101', '21', 'San Antonio'),
('210114', '2101', '21', 'Tiquillaca'),
('210115', '2101', '21', 'Vilque'),
('210201', '2102', '21', 'Azángaro'),
('210202', '2102', '21', 'Achaya'),
('210203', '2102', '21', 'Arapa'),
('210204', '2102', '21', 'Asillo'),
('210205', '2102', '21', 'Caminaca'),
('210206', '2102', '21', 'Chupa'),
('210207', '2102', '21', 'José Domingo Choquehuanca'),
('210208', '2102', '21', 'Muñani'),
('210209', '2102', '21', 'Potoni'),
('210210', '2102', '21', 'Saman'),
('210211', '2102', '21', 'San Anton'),
('210212', '2102', '21', 'San José'),
('210213', '2102', '21', 'San Juan de Salinas'),
('210214', '2102', '21', 'Santiago de Pupuja'),
('210215', '2102', '21', 'Tirapata'),
('210301', '2103', '21', 'Macusani'),
('210302', '2103', '21', 'Ajoyani'),
('210303', '2103', '21', 'Ayapata'),
('210304', '2103', '21', 'Coasa'),
('210305', '2103', '21', 'Corani'),
('210306', '2103', '21', 'Crucero'),
('210307', '2103', '21', 'Ituata'),
('210308', '2103', '21', 'Ollachea'),
('210309', '2103', '21', 'San Gaban'),
('210310', '2103', '21', 'Usicayos'),
('210401', '2104', '21', 'Juli'),
('210402', '2104', '21', 'Desaguadero'),
('210403', '2104', '21', 'Huacullani'),
('210404', '2104', '21', 'Kelluyo'),
('210405', '2104', '21', 'Pisacoma'),
('210406', '2104', '21', 'Pomata'),
('210407', '2104', '21', 'Zepita'),
('210501', '2105', '21', 'Ilave'),
('210502', '2105', '21', 'Capazo'),
('210503', '2105', '21', 'Pilcuyo'),
('210504', '2105', '21', 'Santa Rosa'),
('210505', '2105', '21', 'Conduriri'),
('210601', '2106', '21', 'Huancane'),
('210602', '2106', '21', 'Cojata'),
('210603', '2106', '21', 'Huatasani'),
('210604', '2106', '21', 'Inchupalla'),
('210605', '2106', '21', 'Pusi'),
('210606', '2106', '21', 'Rosaspata'),
('210607', '2106', '21', 'Taraco'),
('210608', '2106', '21', 'Vilque Chico'),
('210701', '2107', '21', 'Lampa'),
('210702', '2107', '21', 'Cabanilla'),
('210703', '2107', '21', 'Calapuja'),
('210704', '2107', '21', 'Nicasio'),
('210705', '2107', '21', 'Ocuviri'),
('210706', '2107', '21', 'Palca'),
('210707', '2107', '21', 'Paratia'),
('210708', '2107', '21', 'Pucara'),
('210709', '2107', '21', 'Santa Lucia'),
('210710', '2107', '21', 'Vilavila'),
('210801', '2108', '21', 'Ayaviri'),
('210802', '2108', '21', 'Antauta'),
('210803', '2108', '21', 'Cupi'),
('210804', '2108', '21', 'Llalli'),
('210805', '2108', '21', 'Macari'),
('210806', '2108', '21', 'Nuñoa'),
('210807', '2108', '21', 'Orurillo'),
('210808', '2108', '21', 'Santa Rosa'),
('210809', '2108', '21', 'Umachiri'),
('210901', '2109', '21', 'Moho'),
('210902', '2109', '21', 'Conima'),
('210903', '2109', '21', 'Huayrapata'),
('210904', '2109', '21', 'Tilali'),
('211001', '2110', '21', 'Putina'),
('211002', '2110', '21', 'Ananea'),
('211003', '2110', '21', 'Pedro Vilca Apaza'),
('211004', '2110', '21', 'Quilcapuncu'),
('211005', '2110', '21', 'Sina'),
('211101', '2111', '21', 'Juliaca'),
('211102', '2111', '21', 'Cabana'),
('211103', '2111', '21', 'Cabanillas'),
('211104', '2111', '21', 'Caracoto'),
('211105', '2111', '21', 'San Miguel'),
('211201', '2112', '21', 'Sandia'),
('211202', '2112', '21', 'Cuyocuyo'),
('211203', '2112', '21', 'Limbani'),
('211204', '2112', '21', 'Patambuco'),
('211205', '2112', '21', 'Phara'),
('211206', '2112', '21', 'Quiaca'),
('211207', '2112', '21', 'San Juan del Oro'),
('211208', '2112', '21', 'Yanahuaya'),
('211209', '2112', '21', 'Alto Inambari'),
('211210', '2112', '21', 'San Pedro de Putina Punco'),
('211301', '2113', '21', 'Yunguyo'),
('211302', '2113', '21', 'Anapia'),
('211303', '2113', '21', 'Copani'),
('211304', '2113', '21', 'Cuturapi'),
('211305', '2113', '21', 'Ollaraya'),
('211306', '2113', '21', 'Tinicachi'),
('211307', '2113', '21', 'Unicachi'),
('220101', '2201', '22', 'Moyobamba'),
('220102', '2201', '22', 'Calzada'),
('220103', '2201', '22', 'Habana'),
('220104', '2201', '22', 'Jepelacio'),
('220105', '2201', '22', 'Soritor'),
('220106', '2201', '22', 'Yantalo'),
('220201', '2202', '22', 'Bellavista'),
('220202', '2202', '22', 'Alto Biavo'),
('220203', '2202', '22', 'Bajo Biavo'),
('220204', '2202', '22', 'Huallaga'),
('220205', '2202', '22', 'San Pablo'),
('220206', '2202', '22', 'San Rafael'),
('220301', '2203', '22', 'San José de Sisa'),
('220302', '2203', '22', 'Agua Blanca'),
('220303', '2203', '22', 'San Martín'),
('220304', '2203', '22', 'Santa Rosa'),
('220305', '2203', '22', 'Shatoja'),
('220401', '2204', '22', 'Saposoa'),
('220402', '2204', '22', 'Alto Saposoa'),
('220403', '2204', '22', 'El Eslabón'),
('220404', '2204', '22', 'Piscoyacu'),
('220405', '2204', '22', 'Sacanche'),
('220406', '2204', '22', 'Tingo de Saposoa'),
('220501', '2205', '22', 'Lamas'),
('220502', '2205', '22', 'Alonso de Alvarado'),
('220503', '2205', '22', 'Barranquita'),
('220504', '2205', '22', 'Caynarachi'),
('220505', '2205', '22', 'Cuñumbuqui'),
('220506', '2205', '22', 'Pinto Recodo'),
('220507', '2205', '22', 'Rumisapa'),
('220508', '2205', '22', 'San Roque de Cumbaza'),
('220509', '2205', '22', 'Shanao'),
('220510', '2205', '22', 'Tabalosos'),
('220511', '2205', '22', 'Zapatero'),
('220601', '2206', '22', 'Juanjuí'),
('220602', '2206', '22', 'Campanilla'),
('220603', '2206', '22', 'Huicungo'),
('220604', '2206', '22', 'Pachiza'),
('220605', '2206', '22', 'Pajarillo'),
('220701', '2207', '22', 'Picota'),
('220702', '2207', '22', 'Buenos Aires'),
('220703', '2207', '22', 'Caspisapa'),
('220704', '2207', '22', 'Pilluana'),
('220705', '2207', '22', 'Pucacaca'),
('220706', '2207', '22', 'San Cristóbal'),
('220707', '2207', '22', 'San Hilarión'),
('220708', '2207', '22', 'Shamboyacu'),
('220709', '2207', '22', 'Tingo de Ponasa'),
('220710', '2207', '22', 'Tres Unidos'),
('220801', '2208', '22', 'Rioja'),
('220802', '2208', '22', 'Awajun'),
('220803', '2208', '22', 'Elías Soplin Vargas'),
('220804', '2208', '22', 'Nueva Cajamarca'),
('220805', '2208', '22', 'Pardo Miguel'),
('220806', '2208', '22', 'Posic'),
('220807', '2208', '22', 'San Fernando'),
('220808', '2208', '22', 'Yorongos'),
('220809', '2208', '22', 'Yuracyacu'),
('220901', '2209', '22', 'Tarapoto'),
('220902', '2209', '22', 'Alberto Leveau'),
('220903', '2209', '22', 'Cacatachi'),
('220904', '2209', '22', 'Chazuta'),
('220905', '2209', '22', 'Chipurana'),
('220906', '2209', '22', 'El Porvenir'),
('220907', '2209', '22', 'Huimbayoc'),
('220908', '2209', '22', 'Juan Guerra'),
('220909', '2209', '22', 'La Banda de Shilcayo'),
('220910', '2209', '22', 'Morales'),
('220911', '2209', '22', 'Papaplaya'),
('220912', '2209', '22', 'San Antonio'),
('220913', '2209', '22', 'Sauce'),
('220914', '2209', '22', 'Shapaja'),
('221001', '2210', '22', 'Tocache'),
('221002', '2210', '22', 'Nuevo Progreso'),
('221003', '2210', '22', 'Polvora'),
('221004', '2210', '22', 'Shunte'),
('221005', '2210', '22', 'Uchiza'),
('221006', '2210', '22', 'Santa Lucía'),
('230101', '2301', '23', 'Tacna'),
('230102', '2301', '23', 'Alto de la Alianza'),
('230103', '2301', '23', 'Calana'),
('230104', '2301', '23', 'Ciudad Nueva'),
('230105', '2301', '23', 'Inclan'),
('230106', '2301', '23', 'Pachia'),
('230107', '2301', '23', 'Palca'),
('230108', '2301', '23', 'Pocollay'),
('230109', '2301', '23', 'Sama'),
('230110', '2301', '23', 'Coronel Gregorio Albarracín Lanchipa'),
('230111', '2301', '23', 'La Yarada los Palos'),
('230201', '2302', '23', 'Candarave'),
('230202', '2302', '23', 'Cairani'),
('230203', '2302', '23', 'Camilaca'),
('230204', '2302', '23', 'Curibaya'),
('230205', '2302', '23', 'Huanuara'),
('230206', '2302', '23', 'Quilahuani'),
('230301', '2303', '23', 'Locumba'),
('230302', '2303', '23', 'Ilabaya'),
('230303', '2303', '23', 'Ite'),
('230401', '2304', '23', 'Tarata'),
('230402', '2304', '23', 'Héroes Albarracín'),
('230403', '2304', '23', 'Estique'),
('230404', '2304', '23', 'Estique-Pampa'),
('230405', '2304', '23', 'Sitajara'),
('230406', '2304', '23', 'Susapaya'),
('230407', '2304', '23', 'Tarucachi'),
('230408', '2304', '23', 'Ticaco'),
('240101', '2401', '24', 'Tumbes'),
('240102', '2401', '24', 'Corrales'),
('240103', '2401', '24', 'La Cruz'),
('240104', '2401', '24', 'Pampas de Hospital'),
('240105', '2401', '24', 'San Jacinto'),
('240106', '2401', '24', 'San Juan de la Virgen'),
('240201', '2402', '24', 'Zorritos'),
('240202', '2402', '24', 'Casitas'),
('240203', '2402', '24', 'Canoas de Punta Sal'),
('240301', '2403', '24', 'Zarumilla'),
('240302', '2403', '24', 'Aguas Verdes'),
('240303', '2403', '24', 'Matapalo'),
('240304', '2403', '24', 'Papayal'),
('250101', '2501', '25', 'Calleria'),
('250102', '2501', '25', 'Campoverde'),
('250103', '2501', '25', 'Iparia'),
('250104', '2501', '25', 'Masisea'),
('250105', '2501', '25', 'Yarinacocha'),
('250106', '2501', '25', 'Nueva Requena'),
('250107', '2501', '25', 'Manantay'),
('250201', '2502', '25', 'Raymondi'),
('250202', '2502', '25', 'Sepahua'),
('250203', '2502', '25', 'Tahuania'),
('250204', '2502', '25', 'Yurua'),
('250301', '2503', '25', 'Padre Abad'),
('250302', '2503', '25', 'Irazola'),
('250303', '2503', '25', 'Curimana'),
('250304', '2503', '25', 'Neshuya'),
('250305', '2503', '25', 'Alexander Von Humboldt'),
('250306', '2503', '25', 'Huipoca'),
('250307', '2503', '25', 'Boquerón'),
('250401', '2504', '25', 'Purús')
ON CONFLICT (codigo) DO UPDATE SET
    provincia_codigo = EXCLUDED.provincia_codigo,
    departamento_codigo = EXCLUDED.departamento_codigo,
    nombre = EXCLUDED.nombre;

SET LOCAL app.current_user_role = '';

-- ============================================================================
-- 8. PERMISOS
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rc_app') THEN
        RETURN;
    END IF;
    BEGIN
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO rc_app', current_database());
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales de la base
    END;
    BEGIN
        GRANT USAGE ON SCHEMA public TO rc_app;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales del esquema
    END;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
        plan, empresa, suscripcion, departamento, provincia, distrito, local, usuario,
        suscripcion_suspension, pago, horario_atencion, horario_excepcion, configuracion_kds,
        politicas_reserva, piso, mesa, categoria_producto, proveedor, insumo,
        proveedor_insumo_habitual, producto, producto_insumo, auditoria_stock_ajuste, ficha_compra,
        ficha_compra_detalle, reserva, reserva_mesa, promocion, metodo_pago_local, pedido,
        pedido_item, pedido_subcuenta, pedido_subcuenta_item, cliente, caja, comprobante_serie,
        comprobante, comprobante_item, gasto_manual, caja_movimiento, auditoria_caja_cierre,
        log_auditoria, pedido_anulacion, outbox_event, outbox_entrega, solicitud_pronostico,
        recomendacion_reposicion, archivo, v_saas_tenants_resumen, v_analitica_ventas_horarias,
        v_menu_engineering_cuadrantes, v_desempeno_mozos_salon, vw_cliente_resumen_consumo,
        v_pedido_anulacion_detalle, migrations
    TO rc_app;
    GRANT USAGE, SELECT ON SEQUENCE pago_numero_recibo_seq, migrations_id_seq TO rc_app;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'analitica_app') THEN
        RETURN;
    END IF;
    BEGIN
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO analitica_app', current_database());
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales de la base
    END;
    BEGIN
        GRANT USAGE ON SCHEMA analitica TO analitica_app;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales del esquema
    END;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA analitica TO analitica_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA analitica TO analitica_app;
END $$;

-- En pronóstico, las ejecuciones y las predicciones solo se agregan: no se modifican ni se borran
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pronostico_app') THEN
        RETURN;
    END IF;
    BEGIN
        EXECUTE format('GRANT CONNECT ON DATABASE %I TO pronostico_app', current_database());
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales de la base
    END;
    BEGIN
        GRANT USAGE ON SCHEMA pronostico TO pronostico_app;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL; -- Se conservan los permisos generales del esquema
    END;
    GRANT SELECT ON ALL TABLES IN SCHEMA pronostico TO pronostico_app;
    GRANT INSERT ON pronostico.modelo_version, pronostico.ejecucion, pronostico.prediccion TO pronostico_app;
    GRANT UPDATE (estado, retirado_en) ON pronostico.modelo_version TO pronostico_app;
END $$;

-- ============================================================================
-- 9. DUEÑO DEL SISTEMA
-- ============================================================================
-- aurea_admin pasa a ser dueño de las tablas, para poder mantenerlas sin un superusuario.
-- Si no hay permiso para hacerlo, el dueño sigue siendo quien ejecutó el archivo.
DO $$
DECLARE
    s text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'aurea_admin') THEN
        RETURN;
    END IF;
    IF NOT (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) THEN
        EXECUTE format('GRANT aurea_admin TO %I', current_user);
    END IF;
    EXECUTE format('GRANT CONNECT, CREATE ON DATABASE %I TO aurea_admin', current_database());
    GRANT USAGE, CREATE ON SCHEMA public TO aurea_admin;
    ALTER SCHEMA analitica OWNER TO aurea_admin;
    ALTER SCHEMA pronostico OWNER TO aurea_admin;

    FOR s IN
        SELECT format('ALTER %s %I.%I OWNER TO aurea_admin',
                      CASE c.relkind WHEN 'v' THEN 'VIEW' ELSE 'TABLE' END, n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('r', 'v')
          AND pg_get_userbyid(c.relowner) = current_user
          AND (n.nspname IN ('analitica', 'pronostico')
               OR (n.nspname = 'public' AND c.relname = ANY (ARRAY[
                    'plan', 'empresa', 'suscripcion', 'departamento', 'provincia', 'distrito',
                    'local', 'usuario', 'suscripcion_suspension', 'pago', 'horario_atencion',
                    'horario_excepcion', 'configuracion_kds', 'politicas_reserva', 'piso', 'mesa',
                    'categoria_producto', 'proveedor', 'insumo', 'proveedor_insumo_habitual',
                    'producto', 'producto_insumo', 'auditoria_stock_ajuste', 'ficha_compra',
                    'ficha_compra_detalle', 'reserva', 'reserva_mesa', 'promocion',
                    'metodo_pago_local', 'pedido', 'pedido_item', 'pedido_subcuenta',
                    'pedido_subcuenta_item', 'cliente', 'caja', 'comprobante_serie', 'comprobante',
                    'comprobante_item', 'gasto_manual', 'caja_movimiento', 'auditoria_caja_cierre',
                    'log_auditoria', 'pedido_anulacion', 'outbox_event', 'outbox_entrega',
                    'solicitud_pronostico', 'recomendacion_reposicion', 'archivo',
                    'v_saas_tenants_resumen', 'v_analitica_ventas_horarias',
                    'v_menu_engineering_cuadrantes', 'v_desempeno_mozos_salon',
                    'vw_cliente_resumen_consumo', 'v_pedido_anulacion_detalle', 'migrations'
               ])))
        UNION ALL
        SELECT format('ALTER FUNCTION %s OWNER TO aurea_admin', p.oid::regprocedure)
        FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace
          AND p.proname = ANY (ARRAY[
                    'fn_uuid_v8', 'fn_set_updated_at', 'fn_es_admin_saas', 'fn_pertenece_tenant',
                    'fn_obtener_siguiente_correlativo', 'trg_fn_comprobante_asignar_local',
                    'fn_generar_codigo_promocion', 'trg_fn_asignar_codigo_promocion',
                    'fn_inventario_ajustar_stock', 'fn_receta_guardar',
                    'fn_receta_calcular_capacidad', 'fn_inventario_descontar_receta',
                    'fn_inventario_revertir_receta', 'fn_inventario_anular_compra',
                    'fn_inventario_reingresar_item_sellado'
          ])
    LOOP
        EXECUTE s;
    END LOOP;

    -- Las tablas que aurea_admin cree después quedan disponibles para la aplicación
    ALTER DEFAULT PRIVILEGES FOR ROLE aurea_admin IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO rc_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE aurea_admin IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO rc_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE aurea_admin IN SCHEMA analitica
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO analitica_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE aurea_admin IN SCHEMA analitica
        GRANT USAGE, SELECT ON SEQUENCES TO analitica_app;
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'El dueño de las tablas sigue siendo %.', current_user;
END $$;

COMMIT;
