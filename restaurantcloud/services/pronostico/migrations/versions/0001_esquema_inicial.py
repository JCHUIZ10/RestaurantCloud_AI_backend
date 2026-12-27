"""Esquema inicial de ms-pronóstico: las 3 tablas del diseño (doc-2u/servicios/ms-pronostico.md, sección 2).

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
    CREATE TABLE modelo_version (
        id                {UUID} PRIMARY KEY,
        empresa_id        {UUID} NOT NULL,
        local_id          {UUID} NOT NULL,
        algoritmo         varchar(80) NOT NULL,
        version_variables varchar(10) NOT NULL,
        datos_desde       date NOT NULL,
        datos_hasta       date NOT NULL,
        metricas          JSON NOT NULL DEFAULT (JSON_OBJECT()),
        ficha             JSON NOT NULL,
        artefacto_uri     text NOT NULL,
        artefacto_sha256  char(64) NOT NULL,
        estado            varchar(10) NOT NULL CHECK (estado IN ('vigente','retirado')),
        publicado_en      TIMESTAMP(6) NOT NULL,
        registrado_en     TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        retirado_en       TIMESTAMP(6) NULL,
        UNIQUE KEY uq_modelo_vigente ((IF(estado = 'vigente', local_id, NULL)))
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE ejecucion (
        id                       {UUID} PRIMARY KEY,
        solicitud_id             {UUID} NOT NULL,
        empresa_id               {UUID} NOT NULL,
        local_id                 {UUID} NOT NULL,
        solicitada_por           {UUID} NOT NULL,
        modelo_version_id        {UUID},
        version_rc_pronostico    varchar(20) NOT NULL,
        jornada_actual           date NOT NULL,
        fecha_inicio             date NOT NULL,
        horizonte_dias           smallint NOT NULL CHECK (horizonte_dias BETWEEN 1 AND 7),
        datos_desde              date,
        datos_hasta              date,
        huella_datos             char(64),
        calendario               JSON NOT NULL DEFAULT (JSON_OBJECT()),
        datos_actualizados_hasta TIMESTAMP(6) NULL,
        estado                   varchar(12) NOT NULL CHECK (estado IN ('completada','fallida')),
        error                    varchar(40),
        duracion_ms              integer,
        creada_en                TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        KEY ix_ejecucion_local (local_id, creada_en DESC),
        UNIQUE KEY uq_ejecucion_solicitud ((IF(estado = 'completada', solicitud_id, NULL))),
        FOREIGN KEY (modelo_version_id) REFERENCES modelo_version(id)
    ) {OPCIONES}
    """,
    f"""
    CREATE TABLE prediccion (
        ejecucion_id    {UUID} NOT NULL,
        producto_id     {UUID} NOT NULL,
        fecha           date NOT NULL,
        producto_nombre varchar(150) NOT NULL,
        unidades_p50    DECIMAL(10,2) NOT NULL CHECK (unidades_p50 >= 0),
        unidades_p90    DECIMAL(10,2) NOT NULL,
        metodo          varchar(14) NOT NULL CHECK (metodo IN ('modelo','baseline','cerrado','sin_historial')),
        motivo          varchar(40)
                        CHECK (motivo IN ('historial_minimo','modelo_no_disponible',
                                          'producto_no_visto','historial_reciente_insuficiente')),
        PRIMARY KEY (ejecucion_id, producto_id, fecha),
        CHECK (unidades_p90 >= unidades_p50),
        CHECK ((metodo = 'baseline') = (motivo IS NOT NULL)),
        FOREIGN KEY (ejecucion_id) REFERENCES ejecucion(id) ON DELETE CASCADE
    ) {OPCIONES}
    """,
]


def upgrade() -> None:
    for sentencia in TABLAS:
        op.execute(sentencia)


def downgrade() -> None:
    op.execute("DROP TABLE prediccion")
    op.execute("DROP TABLE ejecucion")
    op.execute("DROP TABLE modelo_version")
