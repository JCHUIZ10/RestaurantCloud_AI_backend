"""Capítulo III: Ingeniería del Software, Requisitos y Control de Acceso (RBAC)."""

from estilos_apa import (
    add_apa_table,
    add_callout_mejora,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
    add_titulo_nivel_3,
)


def construir_cap_03(doc) -> None:
    """Construye el borrador preliminar completo del Capítulo III."""
    add_titulo_nivel_1(doc, "CAPÍTULO III: INGENIERÍA DEL SOFTWARE Y REQUISITOS")

    add_parrafo(
        doc,
        "En este capítulo se presentan los requerimientos funcionales, los requerimientos no "
        "funcionales y la matriz de control de acceso basada en roles que respaldan la evolución "
        "de RestaurantCloud AI hacia una arquitectura distribuida. Además, se conserva la base "
        "transaccional validada en la Unidad I y se detallan las capacidades incorporadas durante "
        "la Unidad II para analítica, inteligencia artificial y notificaciones en tiempo real.",
    )

    add_titulo_nivel_2(doc, "3.1. Requerimientos del Sistema")

    add_titulo_nivel_3(doc, "3.1.1. Requerimientos Funcionales y Trazabilidad de la Unidad II")
    add_callout_mejora(
        doc,
        "En la Unidad I los requerimientos se listaban de manera aislada sin vincularse con "
        "servicios independientes ni evidencias de prueba. Por esto, se resume la base operativa "
        "vigente y se agrega una matriz trazable que conecta cada nuevo requerimiento de Unidad II "
        "con su caso de uso, servicio responsable y prueba verificada.",
    )
    add_parrafo(
        doc,
        "El núcleo transaccional mantiene operativos los módulos construidos en la primera unidad, "
        "tales como gestión de empresas y sedes, carta digital QR, toma de pedidos en salón, "
        "enrutamiento a cocina, caja con reportes Z, facturación electrónica, compras, inventario "
        "y suscripciones SaaS. Asimismo, durante la segunda unidad se incorporaron cuatro grupos "
        "funcionales principales:",
    )
    add_lista_item(
        doc,
        "Resumen de ventas con comparativo frente al periodo anterior, distribución por hora punta, "
        "ranking de platos con matriz de ingeniería de menú y desempeño por mozo.",
        bold_prefix="Reportes analíticos (CU-ADMIN-13): ",
    )
    add_lista_item(
        doc,
        "Generación de pronósticos por plato para horizontes de 3, 5 o 7 días, identificación del "
        "nivel de madurez del local entre los niveles 0 y 3 y exportación de la lista sugerida en Excel o PDF.",
        bold_prefix="Pronóstico de demanda (CU-ADMIN-07 y CU-PROP-08): ",
    )
    add_lista_item(
        doc,
        "Cálculo automático de necesidad por insumo a partir de la mediana esperada, la reserva de "
        "seguridad y el inventario vigente, permitiendo al administrador aceptar, ajustar o descartar "
        "cada recomendación antes de generar una ficha de compra.",
        bold_prefix="Reposición asistida de insumos: ",
    )
    add_lista_item(
        doc,
        "Bandeja paginada por rol y usuario, contador de avisos no leídos o críticos y entrega "
        "en vivo al navegador mediante Server-Sent Events.",
        bold_prefix="Notificaciones en tiempo real (CU-TRANS-01): ",
    )

    add_apa_table(
        doc,
        numero=4,
        titulo="Matriz de trazabilidad de requerimientos incorporados en la Unidad II",
        encabezados=["ID", "Módulo / Caso de uso", "Servicio responsable", "Evidencia principal", "Estado"],
        filas=[
            [
                "RF-01",
                "Autenticación y emisión de JWT RS256 (CU-AUTH-01)",
                "núcleo Laravel",
                "Pruebas JwtServiciosTest y script smoke-gateway.sh",
                "Implementado",
            ],
            [
                "RF-02",
                "API Gateway y enrutamiento centralizado",
                "Kong 3.9.1 y Caddy",
                "Script smoke-gateway.sh con 138 verificaciones",
                "Implementado",
            ],
            [
                "RF-03",
                "Publicación asíncrona de eventos Outbox",
                "núcleo Laravel",
                "Pruebas EventosOutboxPublicacionTest y smoke-analitica.sh",
                "Implementado",
            ],
            [
                "RF-04",
                "Reportes analíticos gerenciales (CU-ADMIN-13)",
                "ms-analitica",
                "Más de 180 pruebas pytest, 149 vitest y capturas UI",
                "Implementado",
            ],
            [
                "RF-05",
                "Series continuas y generador sintético aurea_v1",
                "ms-analitica",
                "Corrida de 730 días con 39 036 ventas y 39 checks smoke",
                "Implementado",
            ],
            [
                "RF-06",
                "Pronóstico de demanda y reposición (CU-ADMIN-07)",
                "ms-pronostico y núcleo",
                "266 pruebas pytest en IA y 108 checks smoke-pronostico.sh",
                "Implementado",
            ],
            [
                "RF-07",
                "Predicción multi-sede para propietario (CU-PROP-08)",
                "núcleo Laravel",
                "Pruebas PHPUnit, vitest y capturas verificadas en QA",
                "Implementado",
            ],
            [
                "RF-08",
                "Notificaciones en tiempo real SSE (CU-TRANS-01)",
                "ms-notificaciones",
                "226 pruebas de servicio, 234 web y 129 checks smoke",
                "Implementado",
            ],
            [
                "RF-09",
                "Empaquetado Docker y entorno QA unificado",
                "Docker Compose y Caddy",
                "413 verificaciones automáticas en verificar-despliegue.sh",
                "Implementado",
            ],
            [
                "RF-10",
                "Registro de imágenes, Cloud Run y laboratorio GKE",
                "Google Cloud Platform",
                "Manuales técnicos y cliente AlmacenGcs preparados",
                "Pendiente GCP",
            ],
        ],
        nota="Consolidado a partir de la matriz de trazabilidad del repositorio en doc-informe-u2/01-trazabilidad-y-cambios.",
        col_widths_cm=[1.5, 4.8, 3.2, 4.7, 2.3],
    )

    add_titulo_nivel_3(doc, "3.1.2. Requerimientos No Funcionales")
    add_callout_mejora(
        doc,
        "En lugar de mantener metas teóricas heredadas de la Unidad I, se actualizan los "
        "requerimientos no funcionales con los tiempos de respuesta, controles de resiliencia y "
        "consumo real medidos sobre el entorno integrado en contenedores.",
    )
    add_parrafo(
        doc,
        "La separación en microservicios exige garantizar tiempos de respuesta ágiles para el "
        "usuario y evitar que la indisponibilidad temporal de un servicio secundario detenga la "
        "operación diaria del restaurante. Debido a esto, la Tabla 5 reúne los atributos de "
        "calidad verificados hasta la fecha.",
    )

    add_apa_table(
        doc,
        numero=5,
        titulo="Requerimientos no funcionales actualizados con mediciones reales de Unidad II",
        encabezados=["Categoría", "Atributo requerido", "Valor medido o mecanismo implementado"],
        filas=[
            [
                "Rendimiento",
                "Respuesta de reportes analíticos y pronósticos",
                "Reportes CU-ADMIN-13 por debajo de 0,1 s. Pronóstico completo en ~1,6 s y entrega SSE entre 0,6 s y 3 s.",
            ],
            [
                "Resiliencia",
                "Continuidad del POS ante fallas de microservicios",
                "El cobro sigue operando si cae ms-analitica, ms-pronostico o ms-notificaciones, con pausas automáticas en outbox_entrega y respaldo al modelo base.",
            ],
            [
                "Seguridad",
                "Autenticación entre cliente, gateway y servicios",
                "Tokens JWT RS256 con vigencia de 10 min, firmas HMAC-SHA256 en rutas internas y puertos de servicios cerrados detrás de Caddy.",
            ],
            [
                "Eficiencia",
                "Consumo de memoria del entorno contenerizado",
                "Los 15 contenedores de QA local operan en conjunto con ~1,01 GiB de memoria RAM en reposo.",
            ],
        ],
        nota="Mediciones obtenidas sobre el entorno docker-compose.prod.yml en ejecución local.",
        col_widths_cm=[2.8, 5.2, 8.5],
    )

    add_titulo_nivel_2(doc, "3.2. Usuarios y Matriz de Control de Acceso (RBAC)")
    add_callout_mejora(
        doc,
        "Se amplía la matriz RBAC de la Unidad I para reflejar con exactitud qué roles pueden "
        "consultar reportes analíticos, solicitar pronósticos con inteligencia artificial y recibir "
        "notificaciones en tiempo real.",
    )
    add_parrafo(
        doc,
        "El control de acceso mantiene la separación de permisos definida en la primera entrega y "
        "la extiende a los nuevos endpoints expuestos a través del API Gateway. Además, el propietario "
        "puede cambiar de sede mediante la cabecera X-Local-Id, mientras el administrador de local "
        "opera únicamente sobre su establecimiento asignado. Por su parte, el administrador de la "
        "plataforma SaaS queda excluido de la bandeja operativa de avisos del restaurante.",
    )

    add_apa_table(
        doc,
        numero=6,
        titulo="Ampliación de la matriz RBAC para las funcionalidades de la Unidad II",
        encabezados=["Funcionalidad", "Propietario", "Admin local", "Cajero", "Mozo", "Cocina", "Admin SaaS"],
        filas=[
            ["Reportes de ventas (CU-ADMIN-13)", "Sí (multi-sede)", "Sí (su sede)", "No", "No", "No", "No"],
            ["Pronóstico y reposición (CU-ADMIN-07 / CU-PROP-08)", "Sí (multi-sede)", "Sí (su sede)", "No", "No", "No", "No"],
            ["Bandeja y campana SSE (CU-TRANS-01)", "Sí (empresa)", "Sí (su sede)", "Sí (su sede)", "Sí (su sede)", "Sí (su sede)", "No (403)"],
        ],
        nota="Los permisos operativos previos de Unidad I (salón, KDS, caja, compras y carta QR) permanecen vigentes sin alteraciones.",
        col_widths_cm=[5.2, 2.1, 2.0, 1.6, 1.6, 1.8, 2.2],
    )
