"""Capítulo V: Arquitectura Distribuida, Microservicios y Contratos de API."""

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


def construir_cap_05(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar completo del Capítulo V."""
    add_titulo_nivel_1(doc, "CAPÍTULO V: ARQUITECTURA DISTRIBUIDA Y MICROSERVICIOS")

    add_titulo_nivel_2(doc, "5.1. Diagrama de Arquitectura Distribuida")
    add_callout_mejora(
        doc,
        "En la Unidad I existían dos diagramas de arquitectura (Figuras 7 y 9) correspondientes a "
        "un esquema monolítico inicial. Por esto, se unifica la representación en un único diagrama "
        "distribuido que muestra el API Gateway, los tres microservicios, sus bases independientes "
        "y los canales síncronos y asíncronos.",
    )
    add_parrafo(
        doc,
        "La plataforma RestaurantCloud AI opera mediante una arquitectura distribuida de servicios "
        "desacoplados detrás de Caddy y del API Gateway Kong. Cuando un usuario interactúa desde "
        "el navegador, las solicitudes pasan primero por Caddy y luego Kong decide si el tráfico "
        "va hacia el núcleo transaccional en Laravel o hacia alguno de los microservicios. Además, "
        "la comunicación interna sigue dos rutas claras. Por un lado, las consultas de pronóstico "
        "viajan de manera síncrona por HTTP con firma HMAC-SHA256 desde el núcleo hacia "
        "ms-pronostico y de allí hacia ms-analitica. Por otro lado, los eventos de ventas, "
        "anulaciones y stock se despachan de forma asíncrona desde la tabla Outbox hacia "
        "ms-analitica y ms-notificaciones, mientras los avisos llegan al navegador por Server-Sent Events.",
    )

    diag_dir = root_dir / "doc-informe-u2" / "03-diagramas" / "exportados"
    add_apa_figure(
        doc,
        numero=2,
        titulo="Arquitectura distribuida de RestaurantCloud AI en la Unidad II",
        image_path=diag_dir / "01-arquitectura-distribuida.png",
        nota="Reemplaza las Figuras 7 y 9 del primer avance integrando Kong, tres microservicios y almacenamiento aislado.",
    )

    add_titulo_nivel_2(doc, "5.2. Diseño de Microservicios y API Gateway")
    add_parrafo(
        doc,
        "Cada componente cumple una responsabilidad única y mantiene su propia persistencia para "
        "evitar acoplamientos directos entre bases de datos. Debido a esto, si un servicio auxiliar "
        "presenta una caída temporal, el módulo de caja y pedidos continúa operando sin bloqueos. "
        "La Tabla 8 resume la función, tecnología y almacenamiento de cada pieza de la arquitectura.",
    )

    add_apa_table(
        doc,
        numero=8,
        titulo="Diseño de componentes distribuidos y justificación de separación",
        encabezados=["Componente", "Tecnología y puerto", "Base de datos", "Responsabilidad principal"],
        filas=[
            [
                "API Gateway (Kong)",
                "Kong 3.9.1 sin base (8000)",
                "Configuración declarativa",
                "Enrutamiento central, validación JWT RS256, CORS, límite de 120 peticiones por minuto y bloqueo de rutas internas.",
            ],
            [
                "Núcleo Laravel",
                "PHP 8.3 y Laravel 13 (8000 interno)",
                "PostgreSQL (48 tablas) y Redis 7",
                "Operación transaccional del restaurante, emisión de JWT RS256 y publicación Outbox.",
            ],
            [
                "ms-analitica",
                "Python 3.12 y FastAPI (8001)",
                "PostgreSQL (esquema analitica)",
                "Consolidación CQRS de ventas, generación de reportes CU-ADMIN-13 y series diarias para la IA.",
            ],
            [
                "ms-pronostico",
                "Python 3.12 y FastAPI (8002)",
                "PostgreSQL (esquema pronostico)",
                "Inferencia cuantílica P50 y P90 por plato usando artefactos publicados y el paquete rc_pronostico.",
            ],
            [
                "ms-notificaciones",
                "Node 22, TypeScript y Fastify (8003)",
                "MongoDB (notificaciones)",
                "Bandeja paginada de avisos por usuario o rol y canal SSE en tiempo real hacia el navegador.",
            ],
        ],
        nota="Los puertos de microservicios permanecen cerrados al exterior y solo son accesibles desde la red interna.",
        col_widths_cm=[3.2, 3.8, 3.8, 5.7],
    )

    add_titulo_nivel_2(doc, "5.3. Contrato de API y Autenticación")
    add_callout_mejora(
        doc,
        "En la Unidad I no se disponía de una especificación OpenAPI ni de una colección de pruebas "
        "unificada. Por esto, se documentan los contratos REST de los cuatro servicios bajo un "
        "formato estándar de respuesta y autenticación diferenciada.",
    )
    add_parrafo(
        doc,
        "Todas las respuestas JSON de la plataforma mantienen la estructura uniforme ApiResponse "
        "compuesta por los campos exito, datos, errores y meta. Asimismo, el sistema combina dos "
        "esquemas de autenticación según el tipo de consumo. El frontend usa primero un token de "
        "sesión de Laravel respaldado en Redis y obtiene después un token JWT firmado con RS256 de "
        "10 minutos de vigencia para consultar directamente los microservicios a través de Kong. "
        "Además, la comunicación entre servicios dentro de la red privada emplea cabeceras firmadas "
        "con HMAC-SHA256 y marca de tiempo para evitar suplantaciones.",
    )

    add_apa_table(
        doc,
        numero=9,
        titulo="Rutas representativas y esquemas de autenticación de la API distribuida",
        encabezados=["Servicio", "Método y ruta principal", "Autenticación", "Propósito"],
        filas=[
            ["Núcleo Laravel", "POST /api/v1/auth/token-servicios", "Token de sesión", "Emite JWT RS256 de corta duración para Kong."],
            ["Núcleo Laravel", "POST /api/v1/admin/pronosticos", "Sesión + RBAC", "Solicita pronóstico y calcula reposición sugerida."],
            ["ms-analitica", "GET /api/v1/analitica/ventas/resumen", "JWT RS256 en Kong", "Entrega métricas consolidadas y comparativo."],
            ["ms-analitica", "GET /interno/series/ventas-diarias", "Firma HMAC-SHA256", "Provee serie continua de 365 días a ms-pronostico."],
            ["ms-pronostico", "POST /interno/pronosticos", "Firma HMAC-SHA256", "Calcula predicciones P50 y P90 por plato."],
            ["ms-notificaciones", "GET /api/v1/notificaciones/stream", "JWT RS256 en Kong", "Abre el flujo SSE de alertas en tiempo real."],
        ],
        nota="Los contratos completos en formato OpenAPI 3.1 y la colección Postman se encuentran en doc-informe-u2/04-apis-y-contratos.",
        col_widths_cm=[3.2, 5.4, 3.2, 4.7],
    )

    add_titulo_nivel_2(doc, "5.4. Flujos Completos en Diagramas de Secuencia")
    add_parrafo(
        doc,
        "Para demostrar la interacción real entre la interfaz web, el API Gateway, el núcleo y "
        "los microservicios, se presentan tres secuencias principales. Primero, la Figura 3 muestra "
        "el flujo completo desde que el administrador solicita el pronóstico semanal hasta que "
        "persiste y revisa las sugerencias de compra. Después, la Figura 4 detalla la consulta "
        "autenticada de reportes gerenciales mediante JWT RS256 en Kong. Finalmente, la Figura 5 "
        "describe el envío asíncrono de notificaciones en tiempo real desde el Outbox hasta la "
        "campana del navegador.",
    )

    add_apa_figure(
        doc,
        numero=3,
        titulo="Diagrama de secuencia del flujo completo de pronóstico y reposición",
        image_path=diag_dir / "02-secuencia-pronostico-reposicion.png",
        nota="Incluye la comunicación HMAC interna entre el núcleo Laravel, ms-pronostico y ms-analitica.",
    )
    add_apa_figure(
        doc,
        numero=4,
        titulo="Diagrama de secuencia para consulta de reportes vía Kong y JWT RS256",
        image_path=diag_dir / "03-secuencia-reportes-kong-jwt.png",
        nota="Kong verifica la firma RS256 mediante la clave pública antes de reenviar la petición a ms-analitica.",
    )
    add_apa_figure(
        doc,
        numero=5,
        titulo="Diagrama de secuencia de notificaciones asíncronas desde Outbox hasta SSE",
        image_path=diag_dir / "04-secuencia-notificaciones-sse.png",
        nota="Si ms-notificaciones no responde, el despachador Outbox aplica pausas progresivas sin afectar el cobro.",
    )
