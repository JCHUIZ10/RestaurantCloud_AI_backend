"""Esquema inicial de ms-analítica: las 7 tablas del diseño (doc-2u/servicios/ms-analitica.md, sección 2).

Revision ID: 0001
Revises:
"""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

# Los identificadores se guardan como texto, igual que en aurea-mysql.sql.
UUID = "CHAR(36) CHARACTER SET ascii COLLATE ascii_general_ci"
OPCIONES = "ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_as_ci"

TABLAS = [
    f"""
    CREATE TABLE venta (
        comprobante_id   {UUID} PRIMARY KEY,
        empresa_id       {UUID} NOT NULL,
        local_id         {UUID} NOT NULL,
        pedido_id        {UUID} NOT NULL,
        tipo             varchar(15) NOT NULL CHECK (tipo IN ('boleta','factura','nota_venta')),
        fecha            TIMESTAMP(6) NOT NULL,
        fecha_operativa  date NOT NULL,
        mozo_id          {UUID} NOT NULL,
        mozo_nombre      varchar(150) NOT NULL,
        comensales       smallint,
        medio_pago       varchar(20) NOT NULL CHECK (medio_pago IN ('efectivo','tarjeta','billetera_digital')),
        subtotal_consumo DECIMAL(12,2) NOT NULL,
        descuento        DECIMAL(12,2) NOT NULL DEFAULT 0,
        monto_recargo    DECIMAL(12,2) NOT NULL DEFAULT 0,
        total            DECIMAL(12,2) NOT NULL,
        promocion_id     {UUID},
        estado           varchar(10) NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente','anulada')),
        anulada_en       TIMESTAMP(6) NULL,
        recibido_en      TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        KEY ix_venta_local_jornada (local_id, fecha_operativa),
        KEY ix_venta_local_fecha (local_id, fecha),
        KEY ix_venta_local_mozo (local_id, mozo_id, fecha_operativa)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE venta_item (
        id               BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        comprobante_id   {UUID} NOT NULL,
        local_id         {UUID} NOT NULL,
        fecha_operativa  date NOT NULL,
        producto_id      {UUID} NOT NULL,
        producto_nombre  varchar(150) NOT NULL,
        categoria_id     {UUID},
        categoria_nombre varchar(100),
        cantidad         integer NOT NULL CHECK (cantidad > 0),
        precio_unitario  DECIMAL(10,2) NOT NULL,
        subtotal         DECIMAL(12,2) NOT NULL,
        costo_estandar   DECIMAL(10,2),
        KEY ix_item_local_producto (local_id, producto_id, fecha_operativa),
        KEY ix_item_comprobante (comprobante_id),
        FOREIGN KEY (comprobante_id) REFERENCES venta(comprobante_id) ON DELETE CASCADE
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE producto_visto (
        producto_id      {UUID} PRIMARY KEY,
        empresa_id       {UUID} NOT NULL,
        local_id         {UUID} NOT NULL,
        nombre           varchar(150) NOT NULL,
        categoria_nombre varchar(100),
        primera_venta    date NOT NULL,
        ultima_venta     date NOT NULL,
        KEY ix_producto_local (local_id)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE venta_diaria_producto (
        local_id        {UUID} NOT NULL,
        producto_id     {UUID} NOT NULL,
        fecha_operativa date NOT NULL,
        empresa_id      {UUID} NOT NULL,
        unidades        integer NOT NULL,
        ingreso         DECIMAL(14,2) NOT NULL,
        PRIMARY KEY (local_id, producto_id, fecha_operativa)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE anulacion (
        anulacion_id       {UUID} PRIMARY KEY,
        empresa_id         {UUID} NOT NULL,
        local_id           {UUID} NOT NULL,
        pedido_id          {UUID} NOT NULL,
        pedido_item_id     {UUID},
        producto_id        {UUID},
        producto_nombre    varchar(150),
        cantidad           integer NOT NULL,
        monto_total        DECIMAL(12,2) NOT NULL,
        tipo_anulacion     varchar(30) NOT NULL,
        motivo_categoria   varchar(50),
        es_merma           boolean NOT NULL DEFAULT false,
        costo_merma        DECIMAL(10,2),
        minutos_espera     integer,
        mozo_id            {UUID},
        mozo_nombre        varchar(150),
        anulado_por_id     {UUID},
        anulado_por_nombre varchar(150),
        anulado_en         TIMESTAMP(6) NOT NULL,
        fecha_operativa    date NOT NULL,
        KEY ix_anulacion_local_jornada (local_id, fecha_operativa)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE evento_procesado (
        evento_id    {UUID} PRIMARY KEY,
        tipo         varchar(60) NOT NULL,
        procesado_en TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE anulacion_pendiente (
        comprobante_id {UUID} PRIMARY KEY,
        anulada_en     TIMESTAMP(6) NOT NULL,
        recibido_en    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    ) {OPCIONES}
    """,
]

ORDEN_DE_BORRADO = [
    "anulacion_pendiente",
    "evento_procesado",
    "anulacion",
    "venta_diaria_producto",
    "producto_visto",
    "venta_item",
    "venta",
]


def upgrade() -> None:
    for sentencia in TABLAS:
        op.execute(sentencia)


def downgrade() -> None:
    for tabla in ORDEN_DE_BORRADO:
        op.execute(f"DROP TABLE IF EXISTS {tabla}")
