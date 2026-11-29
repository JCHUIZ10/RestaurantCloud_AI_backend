"""Capítulo II: Guía de correcciones y ampliaciones del Marco Teórico."""

from estilos_apa import (
    add_apa_table,
    add_callout_guia,
    add_callout_mejora,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
    add_titulo_nivel_3,
)


def construir_cap_02(doc) -> None:
    """Genera el Capítulo II señalando correcciones en antecedentes y temas nuevos de Marco Conceptual."""
    add_titulo_nivel_1(doc, "CAPÍTULO II: MARCO TEÓRICO")

    add_callout_guia(
        doc,
        "Guía para el equipo en el Capítulo II: ",
        "El marco teórico de la Unidad I es válido como base conceptual general. Por esta razón, "
        "en este borrador se indica únicamente la corrección puntual de los antecedentes y los "
        "cuatro temas teóricos nuevos que el equipo debe redactar y citar en APA 7 para respaldar "
        "la arquitectura de la Unidad II.",
    )

    add_titulo_nivel_2(doc, "2.1. Antecedentes (Corrección Puntual)")
    add_callout_mejora(
        doc,
        "En la sección 2.1 de la Unidad I quedó texto residual de edición sin borrar junto a una cita. "
        "Por esto, antes de entregar el documento se debe limpiar esa línea y verificar todas las "
        "citas parentéticas.",
    )
    add_parrafo(
        doc,
        "Mantener los antecedentes internacionales, nacionales y locales presentados en la Unidad I. "
        "Además, en la cita correspondiente a Chiroque Huamanchumo (2025), eliminar la frase residual "
        "«– luego editar» que permaneció en el borrador anterior.",
    )

    add_titulo_nivel_2(doc, "2.2. Marco Conceptual")
    add_parrafo(
        doc,
        "Las subsecciones 2.2.1 a 2.2.4 sobre Cloud Computing, desarrollo web, bases de datos "
        "relacionales y preparación para la nube se conservan sin cambios desde la Unidad I. Después, "
        "el equipo debe incorporar las cuatro subsecciones nuevas resumidas en la Tabla 3 para "
        "fundamentar los componentes incorporados en la Semana 11.",
    )

    add_apa_table(
        doc,
        numero=3,
        titulo="Nuevos temas requeridos en el Marco Conceptual para la Unidad II",
        encabezados=["Subsección", "Tema principal", "Puntos clave que debe desarrollar el equipo"],
        filas=[
            [
                "2.2.5",
                "Microservicios, CQRS, Outbox y API Gateway",
                "Separación por capacidades de negocio con bases de datos independientes, patrón Outbox transaccional, modelo de lectura CQRS, API Gateway Kong y Server-Sent Events (SSE).",
            ],
            [
                "2.2.6",
                "Contenedores y orquestación",
                "Imágenes Docker multietapa e inmutables, etiquetado por versión y commit, registro privado en Artifact Registry y conceptos base de Kubernetes (Pod, Deployment y Service).",
            ],
            [
                "2.2.7",
                "PaaS y Serverless (Cloud Run)",
                "Diferencias prácticas entre IaaS, PaaS y Serverless basado en contenedores, justificando Cloud Run para inferencia sin estado y escala a cero en ms-pronostico.",
            ],
            [
                "2.2.8",
                "Pronóstico de demanda con aprendizaje automático",
                "Comportamiento de series de tiempo en restaurantes, regresión cuantílica con HistGradientBoostingRegressor (P50 y P90), baseline ingenuo estacional y métricas MAE, RMSE, MASE, WAPE y cobertura P90.",
            ],
        ],
        nota="Cada subsección nueva debe incluir al menos una referencia bibliográfica reciente en formato APA 7.",
        col_widths_cm=[2.2, 4.8, 9.5],
    )

    add_titulo_nivel_3(doc, "2.2.5. Arquitectura de Microservicios, CQRS, Outbox y API Gateway")
    add_parrafo(
        doc,
        "[Guía de redacción: explicar de forma clara por qué un microservicio gestiona su propia base "
        "de datos sin cruces directos entre esquemas. Además, describir cómo el patrón Outbox asegura "
        "que los eventos de venta se registren en la misma transacción y cómo Kong centraliza el "
        "acceso, mientras SSE envía avisos en tiempo real al navegador.]",
    )

    add_titulo_nivel_3(doc, "2.2.6. Contenedores y Orquestación (Docker, Artifact Registry y GKE)")
    add_parrafo(
        doc,
        "[Guía de redacción: definir qué resuelve Docker frente a instalaciones manuales en servidor. "
        "Después, explicar el papel de Artifact Registry como almacén versionado de imágenes y los "
        "elementos básicos de Kubernetes (Pod, Deployment y Service) usados en el laboratorio.]",
    )

    add_titulo_nivel_3(doc, "2.2.7. PaaS y Serverless Basado en Contenedores (Cloud Run)")
    add_parrafo(
        doc,
        "[Guía de redacción: contrastar brevemente IaaS, PaaS y Serverless. Por esto, justificar la "
        "elección de Cloud Run para el servicio de pronóstico al no requerir estado local y permitir "
        "escalado automático a cero cuando no hay solicitudes.]",
    )

    add_titulo_nivel_3(doc, "2.2.8. Pronóstico de Demanda con Aprendizaje Automático")
    add_parrafo(
        doc,
        "[Guía de redacción: presentar las particularidades de la demanda gastronómica (estacionalidad "
        "semanal, feriados y días cerrados). Asimismo, explicar el uso de cuantiles P50 y P90 con "
        "HistGradientBoostingRegressor frente a métodos base y definir brevemente MAE, RMSE, MASE y WAPE.]",
    )
