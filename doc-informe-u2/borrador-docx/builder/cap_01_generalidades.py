"""Capítulo I: Guía de evolución, correcciones y ajustes sobre la base de Unidad I."""

from estilos_apa import (
    add_apa_table,
    add_callout_guia,
    add_callout_mejora,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
)


def construir_cap_01(doc) -> None:
    """Genera el Capítulo I anotando exactamente qué se corrige, conserva y agrega frente a Unidad I."""
    add_titulo_nivel_1(doc, "CAPÍTULO I: GENERALIDADES Y EVOLUCIÓN DEL PRODUCTO")

    add_callout_guia(
        doc,
        "Guía para el equipo en el Capítulo I: ",
        "Por indicación editorial, este capítulo conserva el contenido base de la Unidad I y anota "
        "con exactitud qué párrafos deben ajustarse, qué errores de forma deben corregirse y qué "
        "tabla nueva debe incorporarse al inicio para cumplir con la rúbrica de la Semana 11.",
    )

    add_titulo_nivel_2(doc, "1.1. Resumen de Evolución del Producto")
    add_callout_mejora(
        doc,
        "La guía de Semana 11 exige explicar al comienzo qué se conservó, qué se corrigió y qué "
        "funcionalidades nuevas se incorporaron desde la Unidad I. Por esto, se añade esta sección "
        "inicial con su tabla comparativa antes del resumen ejecutivo.",
    )
    add_parrafo(
        doc,
        "Durante la segunda unidad, el equipo mantuvo estable el núcleo transaccional desarrollado "
        "en Laravel para no interrumpir los procesos operativos del restaurante. Además, se separaron "
        "las capacidades analíticas, predictivas y de tiempo real en tres microservicios independientes "
        "desplegados detrás de un API Gateway. Debido a esto, la Tabla 1 resume la evolución completa "
        "del sistema entre el primer y el segundo avance.",
    )

    add_apa_table(
        doc,
        numero=1,
        titulo="Resumen de evolución de RestaurantCloud AI entre la Unidad I y la Unidad II",
        encabezados=["Conservado (Unidad I)", "Corregido desde Unidad I", "Nuevo en Unidad II"],
        filas=[
            [
                "Núcleo transaccional en Laravel 13 y PHP 8.3 para salón, pedidos, KDS, caja SUNAT, inventario, recetas, compras, reservas y carta QR.",
                "Base de datos consolidada en 9 scripts SQL reproducibles con 48 tablas, 2 migraciones adicionales y verificación automática de esquema.",
                "Patrón Outbox transaccional en el núcleo con firmas HMAC-SHA256 y pausa automática ante caídas temporales.",
            ],
            [
                "Frontend SPA en React 18 y TypeScript para cinco roles operativos y cliente público.",
                "Pruebas aisladas en base dedicada con rollback por caso y nueva suite de pruebas unitarias en el frontend.",
                "Microservicio ms-analitica en Python y FastAPI para consolidación de series continuas y generación sintética aurea_v1 de 24 meses.",
            ],
            [
                "PostgreSQL 16, Redis 7 para sesiones y colas, y MinIO para comprobantes PDF y archivos.",
                "Retiro de secretos del repositorio mediante plantillas de variables de entorno y limpieza de configuración de pruebas.",
                "Motor de inteligencia artificial con HistGradientBoostingRegressor (P50 y P90), ms-pronostico y módulo de reposición sugerida.",
            ],
            [
                "Suscripciones SaaS con Stripe Billing, flujo de caja del administrador y auditoría de anulaciones.",
                "Aclaración del alcance de Stripe Billing, unificación de versión de Laravel y retiro de diagramas y tablas sin uso.",
                "API Gateway Kong 3.9.1 con JWT RS256, 4 reportes gerenciales, ms-notificaciones con canal SSE en vivo y 5 Dockerfiles para QA local.",
            ],
        ],
        nota="Elaboración propia a partir de la bitácora técnica de evolución entre las ramas monolito y betta.",
        col_widths_cm=[5.2, 5.4, 5.9],
    )

    add_titulo_nivel_2(doc, "1.2. a 1.7. Secciones Heredadas de la Unidad I (Ajustes Menores)")
    add_parrafo(
        doc,
        "Las secciones 1.2 a 1.7 del documento de la Unidad I se mantienen casi íntegras porque el "
        "problema del negocio, los usuarios objetivo y el modelo comercial no han cambiado. Sin embargo, "
        "el equipo debe aplicar dos ajustes puntuales al trasladar esos textos:",
    )
    add_lista_item(
        doc,
        "Agregar una o dos oraciones al final explicando que ahora la plataforma opera con arquitectura "
        "distribuida detrás de Kong y cuenta con tres microservicios y pronóstico de demanda integrado.",
        bold_prefix="En 1.2 Resumen ejecutivo: ",
    )
    add_lista_item(
        doc,
        "Conservar el texto completo de la Unidad I verificando únicamente que la redacción mantenga "
        "conectores fluidos y no repita cifras desactualizadas de la entrega anterior.",
        bold_prefix="En 1.3 a 1.7: ",
    )

    add_titulo_nivel_2(doc, "1.8. Justificación (Correcciones de Forma)")
    add_callout_mejora(
        doc,
        "En la Unidad I los subtítulos 1.8.2, 1.8.3 y 1.8.4 tenían discordancia de género gramatical. "
        "Por esto, al pasar esta sección al informe final se deben corregir los tres encabezados.",
    )
    add_lista_item(doc, "Conservar el contenido y cambiar el título a «1.8.2. Justificación Tecnológica».")
    add_lista_item(doc, "Conservar el contenido y cambiar el título a «1.8.3. Justificación Operativa».")
    add_lista_item(doc, "Conservar el contenido y cambiar el título a «1.8.4. Justificación Económica».")

    add_titulo_nivel_2(doc, "1.9. Objetivos y Alcance (Correcciones de Redacción y Coherencia)")
    add_callout_mejora(
        doc,
        "En la Unidad I existían un error de tipeo en el segundo objetivo y dos contradicciones en el "
        "alcance respecto a Stripe y al motor de inteligencia artificial. Debido a esto, la Tabla 2 "
        "detalla los cambios obligatorios que el equipo debe aplicar en esta sección.",
    )

    add_apa_table(
        doc,
        numero=2,
        titulo="Correcciones obligatorias para la sección 1.9 Objetivos y alcance",
        encabezados=["Subsección", "Situación detectada en Unidad I", "Corrección esperada en Unidad II"],
        filas=[
            [
                "1.9.2 Segundo objetivo",
                "Decía «agilizar la toma de y preparación de pedidos».",
                "Corregir a «agilizar la toma y la preparación de pedidos», además de mencionar la comunicación con microservicios vía API REST.",
            ],
            [
                "1.9.3 Funcionalidades incluidas",
                "Mezclaba el avance inicial con funcionalidades futuras sin separar entregas.",
                "Renombrar a «Funcionalidades por unidad (I, II y III)», separando lo entregado en Semana 6 de lo agregado en Semana 11.",
            ],
            [
                "1.9.4 Exclusiones explícitas",
                "Excluía el motor de predicción con IA y negaba el uso de Stripe pese a mostrarlo en figuras.",
                "Retirar la exclusión del motor de IA porque ya opera en Unidad II. Asimismo, aclarar que Stripe Billing cubre la suscripción SaaS y que lo excluido es el cobro en línea a comensales.",
            ],
        ],
        nota="Basado en la revisión técnica de coherencia del documento de Unidad I.",
        col_widths_cm=[3.8, 5.8, 6.9],
    )
