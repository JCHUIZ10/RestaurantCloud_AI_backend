"""Capítulo XI: Plan Actualizado Semana 16, Conclusiones, Referencias APA 7 y Anexos."""

from estilos_apa import (
    add_apa_referencia,
    add_apa_table,
    add_callout_mejora,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
)


def construir_cap_11_cierre(doc) -> None:
    """Construye el Capítulo XI, Conclusiones, Referencias APA 7 y Anexos."""
    add_titulo_nivel_1(doc, "CAPÍTULO XI: PLAN ACTUALIZADO PARA LA SEMANA 16")

    add_titulo_nivel_2(doc, "11.1. Avance frente al Cronograma de la Unidad I")
    add_parrafo(
        doc,
        "Respecto al cronograma planteado en la primera entrega, se completaron el núcleo Laravel "
        "con flujo de caja, el patrón Outbox, los tres microservicios, el API Gateway Kong, el "
        "entrenamiento e integración del motor de inteligencia artificial y el empaquetado Docker. "
        "Además, el equipo adoptó prácticas de trazabilidad basadas en matriz de requerimientos, "
        "bitácora de cambios, registros de decisiones de arquitectura y diagramas versionados. "
        "La Tabla 19 resume el estado real al cierre de este borrador.",
    )

    add_apa_table(
        doc,
        numero=19,
        titulo="Estado de avance de los hitos técnicos hacia la Semana 16",
        encabezados=["Componente o etapa", "Estado actual", "Observación principal"],
        filas=[
            ["Núcleo Laravel, Outbox, Kong y 3 microservicios", "Cerrado", "Integración completa probada con scripts smoke y suites unitarias."],
            ["Contenedorización y QA en un comando", "Cerrado", "15 contenedores operativos en ~1,01 GiB de RAM."],
            ["Despliegue en GCP (Etapa 8.2)", "En curso", "Manuales y AlmacenGcs listos, pendiente ejecución en GCP."],
            ["Seguridad avanzada RLS en núcleo (Etapa 9)", "Diferido a Unidad III", "Microservicios ya usan roles mínimos sin DDL."],
        ],
        nota="Actualizado al 29 de noviembre de 2026.",
        col_widths_cm=[5.6, 3.2, 7.7],
    )

    add_titulo_nivel_2(doc, "11.2. Tareas Pendientes hasta la Semana 16")
    add_parrafo(
        doc,
        "Para alcanzar el producto Cloud Native completo en la tercera entrega, la Tabla 20 "
        "organiza las ocho actividades restantes con sus responsables y semanas objetivo.",
    )

    add_apa_table(
        doc,
        numero=20,
        titulo="Cronograma actualizado de cierre para la Unidad III (Semanas 11 a 16)",
        encabezados=["Actividad", "Responsable", "Semana objetivo"],
        filas=[
            ["Ejecutar Etapa 8.2 en GCP (Artifact Registry, VM, Cloud Run y GKE)", "Equipo Infra / Cloud", "Semanas 11–12"],
            ["Ejecutar Etapa 9: rol rc_app sin BYPASSRLS y pruebas RLS en núcleo", "Backend Laravel", "Semanas 12–13"],
            ["Desplegar segunda plataforma Cloud y diagrama multicloud", "Equipo Infra / Web", "Semana 13"],
            ["Implementar observabilidad con Cloud Logging y Monitoring", "Equipo Infra / Backend", "Semana 14"],
            ["Ejecutar pruebas de carga y medir latencias Cloud en Cap. X", "QA / Backend", "Semana 14"],
            ["Evaluar exportación de reportes y escalado SSE si aplica", "Backend / Node", "Semana 15"],
            ["Probar respaldos, restauración, reversión y registro real de costos", "Equipo completo", "Semana 15"],
            ["Redactar artículo científico completo e informe final de Semana 16", "Equipo completo", "Semana 16"],
        ],
        nota="Adaptado del plan de seguimiento en doc-informe-u2/08-plan-semana-16.",
        col_widths_cm=[8.8, 4.2, 3.5],
    )

    add_titulo_nivel_2(doc, "11.3. Riesgos Actualizados y Medidas de Mitigación")
    add_apa_table(
        doc,
        numero=21,
        titulo="Matriz de riesgos actualizada para el cierre del proyecto",
        encabezados=["Riesgo identificado", "Impacto", "Medida de mitigación"],
        filas=[
            ["Arranque en frío de ms-pronostico en Cloud Run", "Latencia inicial alta", "Configurar min-instances en demostraciones y medir arranque."],
            ["Conexión Laravel con BYPASSRLS hasta Etapa 9", "Aislamiento solo por app", "Priorizar Etapa 9 al iniciar las semanas 12 y 13."],
            ["Consumo de créditos GCP con GKE y VM activos", "Agotamiento de saldo", "Apagar el clúster GKE tras capturar evidencias de laboratorio."],
            ["Datos residuales de pruebas smoke en entorno QA", "Contaminación de demo", "Reiniciar volumen limpio con qa-reiniciar.ps1 antes de exponer."],
        ],
        nota="Los riesgos críticos cuentan con procedimiento de reversión documentado en el Plan de Migración.",
        col_widths_cm=[5.6, 3.3, 7.6],
    )

    doc.add_page_break()
    add_titulo_nivel_1(doc, "CONCLUSIONES Y LIMITACIONES")
    add_callout_mejora(
        doc,
        "Se reemplazan las conclusiones de la Unidad I para reflejar los logros comprobados de la "
        "arquitectura distribuida, el aporte real del modelo de IA y las limitaciones reales del "
        "estado actual sin exagerar controles pendientes.",
    )
    add_lista_item(
        doc,
        "RestaurantCloud AI evolucionó hacia una arquitectura distribuida estable detrás de Kong "
        "3.9.1 y Caddy 2.8.4, separando reportes analíticos, pronóstico con IA y notificaciones SSE "
        "sin afectar la operación transaccional del punto de venta.",
        bold_prefix="Arquitectura distribuida funcional: ",
    )
    add_lista_item(
        doc,
        "La integración de HistGradientBoostingRegressor con cuantiles P50 y P90 logró reducir el "
        "error absoluto medio en 22,3 % sobre el conjunto real Stuttgart y en 27,0 % sobre el "
        "conjunto ÁUREA v1, manteniendo la aprobación humana como paso obligatorio antes de comprar.",
        bold_prefix="Inteligencia artificial integrada con respaldo humano: ",
    )
    add_lista_item(
        doc,
        "El entorno completo de 15 contenedores se ejecuta localmente con un consumo de ~1,01 GiB "
        "de RAM y supera 413 verificaciones de despliegue, mientras la publicación en GCP queda "
        "delimitada para la Etapa 8.2 y el rol rc_app del núcleo para la Etapa 9 en Semana 16.",
        bold_prefix="Limitaciones y transparencia técnica: ",
    )

    doc.add_page_break()
    add_titulo_nivel_1(doc, "REFERENCIAS")
    add_apa_referencia(
        doc,
        "Caddy Web Server. (2025). Caddy documentation: Automatic HTTPS and reverse proxy. "
        "https://caddyserver.com/docs/",
    )
    add_apa_referencia(
        doc,
        "Google Cloud. (2025). Cloud Run and Artifact Registry documentation. Google LLC. "
        "https://cloud.google.com/docs",
    )
    add_apa_referencia(
        doc,
        "Kong Inc. (2025). Kong Gateway documentation (DB-less and declarative configuration). "
        "https://docs.konghq.com/",
    )
    add_apa_referencia(
        doc,
        "Laravel. (2025). Laravel 13 documentation: Octane, Eloquent and testing. "
        "https://laravel.com/docs",
    )
    add_apa_referencia(
        doc,
        "Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., "
        "Blondel, M., Prettenhofer, P., Weiss, R., Dubourg, V., Vanderplas, J., Passos, A., "
        "Cournapeau, D., Brucher, M., Perrot, M., y Duchesnay, E. (2011). Scikit-learn: Machine "
        "learning in Python. Journal of Machine Learning Research, 12, 2825-2830.",
    )
    add_apa_referencia(
        doc,
        "Ramírez, S. (2025). FastAPI framework documentation. https://fastapi.tiangolo.com/",
    )
    add_apa_referencia(
        doc,
        "Universidad / Repositorio de datos Stuttgart. (2024). Restaurant daily demand dataset "
        "(Ficha de trazabilidad y DOI en model-ia/dataset/stuttgart/FICHA.md).",
    )

    doc.add_page_break()
    add_titulo_nivel_1(doc, "ANEXOS")

    add_titulo_nivel_2(doc, "Anexo A. Repositorio, Contratos OpenAPI y Guías Operativas")
    add_parrafo(
        doc,
        "Todos los artefactos técnicos generados para respaldar este informe se encuentran "
        "organizados dentro de la carpeta doc-informe-u2 del repositorio:",
    )
    add_lista_item(doc, "Especificaciones OpenAPI 3.1 de los 4 servicios y colección Postman v2.1 en 04-apis-y-contratos/.")
    add_lista_item(doc, "Fuentes Mermaid y exportaciones PNG/SVG de los 6 diagramas en 03-diagramas/.")
    add_lista_item(doc, "Capturas UI verificadas a 1280, 768 y 360 px en 07-pruebas-y-evidencias/capturas-ui/.")
    add_lista_item(doc, "Guía de despliegue local QA y manual de Artifact Registry en restaurantcloud/docs/guia/.")

    add_titulo_nivel_2(doc, "Anexo B. Evidencias de Despliegue en GCP (Pendiente Etapa 8.2)")
    add_parrafo(
        doc,
        "[Espacio reservado para adjuntar los manifiestos de infra/k8s, las capturas de consola "
        "de Artifact Registry, la URL activa de Cloud Run y las salidas de kubectl una vez "
        "ejecutada la Etapa 8.2 en Google Cloud Platform.]",
    )

    add_titulo_nivel_2(doc, "Anexo C. Declaración de Autenticidad")
    add_parrafo(
        doc,
        "El equipo declara que el código fuente, las configuraciones, las capturas de pantalla, "
        "los registros de pruebas automatizadas y los resultados experimentales presentados en este "
        "informe corresponden fielmente al estado verificable del repositorio. Asimismo, se "
        "diferencia de manera explícita el conjunto de datos público real Stuttgart del conjunto "
        "sintético reproducible ÁUREA v1, y se dejan claramente demarcadas las actividades de GCP "
        "y la Etapa 9 pendientes de ejecución.",
    )
