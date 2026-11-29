"""Capítulo VIII: Implementación, Regresión y Pruebas de Integración."""

from pathlib import Path
from estilos_apa import (
    add_apa_figure,
    add_apa_table,
    add_callout_mejora,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
)


def construir_cap_08(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar del Capítulo VIII."""
    add_titulo_nivel_1(doc, "CAPÍTULO VIII: IMPLEMENTACIÓN Y PRUEBAS")

    add_callout_mejora(
        doc,
        "Se corrige el título heredado «CAPTIULO V» a «CAPÍTULO VIII», se unifica la versión real "
        "del núcleo según composer.json (PHP 8.3, Laravel 13.17 y Octane 2.21), se corrige el pie "
        "de figura «Ejemplo del uso de RLS» y se actualizan las pruebas con resultados medidos y "
        "columnas separadas de datos de entrada y resultado obtenido.",
    )

    add_titulo_nivel_2(doc, "8.1. Implementación y Tecnologías Utilizadas")
    add_parrafo(
        doc,
        "La implementación de la Unidad II conserva intacto el núcleo transaccional desarrollado en "
        "PHP 8.3 con Laravel 13.17 y Octane 2.21 sobre FrankenPHP. Además, incorpora nuevas pilas "
        "tecnológicas especializadas para analítica, aprendizaje automático, tiempo real y "
        "verificación automatizada, las cuales se resumen en la Tabla 12.",
    )

    add_apa_table(
        doc,
        numero=12,
        titulo="Resumen del stack tecnológico consolidado en la Unidad II",
        encabezados=["Capa o componente", "Tecnologías y versiones verificadas", "Uso en el sistema"],
        filas=[
            ["Núcleo Backend", "PHP 8.3, Laravel 13.17, Octane 2.21 y PHPUnit", "Lógica transaccional, RBAC, JWT RS256 y Outbox."],
            ["Frontend Web", "React 18, TypeScript, Tailwind, Recharts 2.15.4 y Vitest", "Interfaz SPA responsiva, gráficos de reportes y pruebas UI."],
            ["Servicios Python", "Python 3.12, FastAPI, SQLAlchemy Core, Alembic y pytest", "ms-analitica y ms-pronostico con migraciones versionadas."],
            ["Motor de IA", "scikit-learn 1.7.2, skops 0.13.0 y holidays 0.109", "Entrenamiento e inferencia cuantílica compartida en rc_pronostico."],
            ["Notificaciones", "Node 22, TypeScript 5.9, Fastify 5.12, MongoDB 7.8 y jose", "Bandeja por usuario y canal SSE en tiempo real."],
            ["Borde y QA", "Kong 3.9.1, Caddy 2.8.4 y Playwright", "API Gateway, TLS, proxy inverso y verificación visual."],
        ],
        nota="Versiones contrastadas directamente con los archivos composer.json, pyproject.toml y package.json del repositorio.",
        col_widths_cm=[3.5, 6.5, 6.5],
    )

    add_titulo_nivel_2(doc, "8.2. Pruebas Funcionales y de Regresión")
    add_parrafo(
        doc,
        "Cada componente cuenta con su propia batería automatizada ejecutada sobre bases de datos "
        "reales y aisladas para garantizar que las nuevas funciones no rompan los flujos previos de "
        "la Unidad I. La Tabla 13 reúne los resultados consolidados por suite.",
    )

    add_apa_table(
        doc,
        numero=13,
        titulo="Resultados de suites automatizadas de regresión y unidad",
        encabezados=["Componente", "Herramienta", "Cobertura principal", "Resultado observado"],
        filas=[
            ["Núcleo Laravel", "PHPUnit", "Flujos U1, JWT RS256, Outbox y reposición IA", "639+ base + 98 pruebas nuevas aprobadas"],
            ["Frontend React", "Vitest", "Cliente JWT, reportes, predicción y campana SSE", "234 pruebas aprobadas y build sin errores"],
            ["ms-analitica", "pytest", "Ingesta idempotente, series, sintéticos y 4 reportes", "180 pruebas aprobadas en PostgreSQL real"],
            ["Paquete rc_pronostico", "pytest", "Feriados, variables sin fuga, baselines y skops", "65 pruebas aprobadas"],
            ["ms-pronostico", "pytest", "Permisos mínimos, SHA-256 e inferencia", "201 pruebas aprobadas en PostgreSQL real"],
            ["ms-notificaciones", "Vitest", "Esquema MongoDB, HMAC, deduplicación y SSE", "226 pruebas aprobadas en MongoDB real"],
        ],
        nota="En PHPUnit se excluyen de fallos estructurales 3 pruebas sensibles al horario nocturno de cierre en AdminFlujoCajaTest.",
        col_widths_cm=[3.3, 2.3, 6.0, 4.9],
    )

    add_titulo_nivel_2(doc, "8.3. Pruebas de Integración de Punta a Punta y Capturas UI")
    add_parrafo(
        doc,
        "Sobre el despliegue unificado en contenedores se ejecutaron cuatro scripts de humo y un "
        "verificador integral de seguridad y red. En conjunto, smoke-analitica.sh superó 38 "
        "comprobaciones, smoke-pronostico.sh superó 108, smoke-gateway.sh alcanzó 138 y "
        "smoke-notificaciones.sh completó 129. Asimismo, verificar-despliegue.sh validó 413 "
        "comprobaciones totales, confirmando el cierre de 11 puertos internos en el host y la "
        "sobrescritura de X-Forwarded-For en Caddy. La Tabla 14 presenta los escenarios principales.",
    )

    add_apa_table(
        doc,
        numero=14,
        titulo="Casos de prueba de integración con datos de entrada y resultado obtenido",
        encabezados=["Caso", "Escenario", "Datos de entrada", "Resultado obtenido", "Estado"],
        filas=[
            ["CP-01", "Emisión de JWT RS256", "admin@aurea.local con clave válida", "HTTP 200 y JWT RS256 válido por 10 min", "Aprobado"],
            ["CP-02", "Bloqueo sin token en Kong", "GET /analitica/ventas/resumen sin token", "HTTP 401 rechazado antes del servicio", "Aprobado"],
            ["CP-03", "Ocultamiento de rutas internas", "GET /interno/eventos vía Kong", "HTTP 404 desde Kong", "Aprobado"],
            ["CP-04", "Cobro POS y propagación Outbox", "POST /caja/cobrar con comanda válida", "Comprobante 201 y serie actualizada en ~15 s", "Aprobado"],
            ["CP-05", "Resiliencia ante caída analítica", "ms-analitica detenido durante cobro POS", "Cobro 201 exitoso y entrega posterior al reiniciar", "Aprobado"],
            ["CP-06", "Reportes gerenciales CU-ADMIN-13", "Consulta de 4 reportes del 01 al 20/11", "HTTP 200 en menos de 0,1 s con totales cuadrados", "Aprobado"],
            ["CP-07", "Pronóstico nivel 3 y reposición", "POST /admin/pronosticos a 3 días", "HTTP 201 en ~1,6 s con 140 filas modelo", "Aprobado"],
            ["CP-08", "Notificación SSE en tiempo real", "Marcar producto agotado en cocina", "Aviso recibido en navegador en ~0,6 s", "Aprobado"],
        ],
        nota="La matriz completa de 12 casos (CP-01 a CP-12) se conserva en doc-informe-u2/07-pruebas-y-evidencias/casos-prueba-ampliados.csv.",
        col_widths_cm=[1.5, 3.4, 4.3, 5.3, 2.0],
    )

    add_parrafo(
        doc,
        "Adicionalmente, se verificaron todas las pantallas nuevas en navegador a resoluciones de "
        "1280, 768 y 360 píxeles mediante Playwright sin errores de consola ni desbordamientos "
        "horizontales. Las Figuras 10 y 11 muestran los módulos de reportes analíticos y de "
        "notificaciones en tiempo real operando en QA.",
    )

    ui_dir = root_dir / "doc-informe-u2" / "07-pruebas-y-evidencias" / "capturas-ui"
    add_apa_figure(
        doc,
        numero=10,
        titulo="Módulo de reportes analíticos gerenciales en el entorno QA (CU-ADMIN-13)",
        image_path=ui_dir / "04-reportes-ventas_desktop_1280.png",
        nota="Verificado en 1280, 768 y 360 px sin errores de consola ni desbordamiento.",
    )
    add_apa_figure(
        doc,
        numero=11,
        titulo="Campana de notificaciones en tiempo real alimentada por SSE (CU-TRANS-01)",
        image_path=ui_dir / "06-campana-notificaciones_desktop_1280.png",
        nota="Muestra el contador de avisos y la bandeja operativa entregada desde ms-notificaciones.",
    )
