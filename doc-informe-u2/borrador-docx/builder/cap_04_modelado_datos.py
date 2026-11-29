"""Capítulo IV: Modelado del Negocio, Diseño de Datos y Persistencia Distribuida."""

from pathlib import Path
from estilos_apa import (
    add_apa_figure,
    add_apa_table,
    add_callout_mejora,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
)


def construir_cap_04(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar completo del Capítulo IV."""
    add_titulo_nivel_1(doc, "CAPÍTULO IV: MODELADO DEL NEGOCIO Y DISEÑO DE DATOS")

    add_titulo_nivel_2(doc, "4.1. Procesos del Negocio Actualizados")
    add_callout_mejora(
        doc,
        "Se incorpora el flujo de negocio de pronóstico y reposición asistida por inteligencia "
        "artificial, el cual no existía en la Unidad I. En este proceso se deja explícito que el "
        "sistema sugiere cantidades y el administrador conserva siempre la decisión final de compra.",
    )
    add_parrafo(
        doc,
        "Los procesos centrales de toma de pedidos, cocina, caja y facturación definidos en la "
        "Unidad I siguen operando sin cambios en el núcleo. A estos flujos se suma ahora el ciclo "
        "de planificación semanal de compras, en el que el núcleo solicita el pronóstico al "
        "microservicio de inteligencia artificial, transforma los platos esperados en insumos según "
        "las recetas vigentes y presenta recomendaciones editables antes de crear una ficha de compra.",
    )

    fig_proceso = root_dir / "doc-informe-u2" / "03-diagramas" / "exportados" / "05-proceso-negocio-reposicion-ia.png"
    add_apa_figure(
        doc,
        numero=1,
        titulo="Proceso de negocio para pronóstico de demanda y reposición asistida de insumos",
        image_path=fig_proceso,
        nota="El flujo combina el historial consolidado en ms-analitica, la inferencia en ms-pronostico y la validación humana en el núcleo.",
    )

    add_titulo_nivel_2(doc, "4.2. Modelado Funcional y Nuevos Casos de Uso")
    add_parrafo(
        doc,
        "Para documentar la evolución funcional del producto sin duplicar las 57 historias base de "
        "la primera entrega, se resumen los nuevos casos de uso incorporados al catálogo del sistema. "
        "De este modo, el equipo de evaluación puede verificar la cobertura desde el cierre de caja "
        "del administrador hasta el envío de alertas en vivo.",
    )
    add_lista_item(
        doc,
        "Gestión de flujo de caja, auditoría de turnos y registro estructurado de gastos operativos.",
        bold_prefix="CU-ADMIN-14: ",
    )
    add_lista_item(
        doc,
        "Consulta gerencial de ventas, horas punta, ingeniería de menú y rendimiento de mozos.",
        bold_prefix="CU-ADMIN-13: ",
    )
    add_lista_item(
        doc,
        "Generación de pronósticos de demanda por plato y sugerencias de reposición con niveles de "
        "madurez 0 a 3 y reserva mínima de seguridad del 35 % para locales nuevos.",
        bold_prefix="CU-ADMIN-07 y CU-PROP-08: ",
    )
    add_lista_item(
        doc,
        "Recepción de siete tipos de alertas operativas por bandeja paginada y canal SSE en tiempo real.",
        bold_prefix="CU-TRANS-01: ",
    )

    add_titulo_nivel_2(doc, "4.3. Modelo Conceptual y Lógico Distribuido")
    add_callout_mejora(
        doc,
        "En la Unidad I la tabla de compras figuraba escrita como «Fica_Compra» y toda la "
        "información residía en una sola base de datos. Por esto, se corrige la denominación a "
        "«Ficha_Compra» y se documenta el aislamiento de almacenamiento propio para cada microservicio.",
    )
    add_parrafo(
        doc,
        "Con la transición a microservicios se adoptó el principio de propiedad de datos por "
        "servicio, evitando enlaces directos o consultas cruzadas entre tablas de distintos módulos. "
        "Además, dentro del núcleo Laravel se consolidaron 48 tablas reales en PostgreSQL, sumando "
        "las entidades de outbox, pronósticos y flujo de caja, y retirando las tablas obsoletas "
        "notificacion y snapshot_stock_diario. Por su parte, Redis 7 continúa gestionando sesiones "
        "activas y caché operativa de baja latencia.",
    )

    add_apa_table(
        doc,
        numero=7,
        titulo="Distribución de almacenamiento y colecciones por servicio en la Unidad II",
        encabezados=["Servicio", "Motor de datos", "Tablas o colecciones principales", "Propósito"],
        filas=[
            [
                "núcleo Laravel",
                "PostgreSQL 16 (48 tablas)",
                "Tablas operativas base, Ficha_Compra, outbox_entrega, solicitud_pronostico y recomendacion_reposicion.",
                "Transacciones ACID del restaurante, publicación Outbox y trazabilidad de reposición.",
            ],
            [
                "ms-analitica",
                "PostgreSQL 16 (esquema analitica)",
                "evento_procesado, venta, venta_item, anulacion, producto_visto y serie_venta_diaria.",
                "Modelo de lectura CQRS, idempotencia de eventos y series diarias para reportes e IA.",
            ],
            [
                "ms-pronostico",
                "PostgreSQL 16 (esquema pronostico)",
                "modelo_version, ejecucion y prediccion.",
                "Registro auditable de versiones del modelo y resultados de inferencia por plato y sede.",
            ],
            [
                "ms-notificaciones",
                "MongoDB",
                "Colección notificaciones con validador $jsonSchema e índice TTL de 30 días en expira_en.",
                "Persistencia flexible de avisos por usuario, estado de lectura y limpieza automática.",
            ],
        ],
        nota="Los usuarios de aplicación en los microservicios operan sin permisos DDL sobre sus esquemas.",
        col_widths_cm=[3.2, 3.6, 5.2, 4.5],
    )

    add_titulo_nivel_2(doc, "4.4. Migraciones, Scripts SQL y Reproducibilidad del Esquema")
    add_callout_mejora(
        doc,
        "La sección 4.5 de la Unidad I mencionaba «13 migraciones», cifra que ya no corresponde al "
        "repositorio actual. Debido a esto, se reemplaza por completo ese apartado para explicar la "
        "arquitectura reproducible vigente en SQL, Alembic y MongoDB.",
    )
    add_parrafo(
        doc,
        "La creación y actualización de las bases de datos se ejecuta mediante mecanismos "
        "automatizados y separados por cada servicio. En el núcleo Laravel, la estructura principal "
        "se define en 9 scripts SQL ordenados dentro de la carpeta database/sql, complementados por "
        "2 migraciones activas en database/migrations y validados por el script schema-check.sh. "
        "Después, los servicios Python ms-analitica y ms-pronostico versionan sus cambios con "
        "Alembic mediante contenedores efímeros que ejecutan las migraciones con credenciales "
        "administrativas antes de levantar las aplicaciones con usuarios de permisos mínimos. "
        "Finalmente, ms-notificaciones ejecuta el script idempotente esquema.ts para aplicar su "
        "validador e índices en MongoDB.",
    )

    add_titulo_nivel_2(doc, "4.5. Transición desde la Arquitectura Inicial")
    add_callout_mejora(
        doc,
        "En la Unidad I la sección 4.6 carecía de texto explicativo y duplicaba la arquitectura "
        "general mediante una Figura 9 redundante. Por esto, se retira dicha figura y se establece "
        "una transición directa hacia el diseño distribuido.",
    )
    add_parrafo(
        doc,
        "La arquitectura monolítica inicial cumplió su objetivo durante la primera etapa al validar "
        "todos los flujos transaccionales del restaurante en un único bloque desplegable. Sin embargo, "
        "al incorporar consultas analíticas históricas, inferencia con modelos de aprendizaje "
        "automático y entrega continua de eventos en tiempo real, resultó necesario desacoplar "
        "esas cargas en servicios especializados. Por esta razón, el Capítulo V detalla la "
        "arquitectura distribuida definitiva de la Unidad II.",
    )
