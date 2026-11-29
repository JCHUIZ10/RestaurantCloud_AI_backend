"""Capítulo VI: Integración de Inteligencia Artificial en el Flujo del Negocio."""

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


def construir_cap_06(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar completo del Capítulo VI."""
    add_titulo_nivel_1(doc, "CAPÍTULO VI: INTEGRACIÓN DE INTELIGENCIA ARTIFICIAL")

    add_callout_mejora(
        doc,
        "En la Unidad I el componente de inteligencia artificial figuraba únicamente como propuesta "
        "futura. Por esto, en la Unidad II se documenta su integración funcional real dentro del "
        "sistema de compras y planificación, manteniendo la validación humana obligatoria.",
    )

    add_titulo_nivel_2(doc, "6.1. Objetivo Funcional y Caso de Uso Integrado")
    add_parrafo(
        doc,
        "El componente inteligente tiene como objetivo pronosticar la demanda diaria de cada plato "
        "para los próximos 7 días y sugerir la reposición de insumos para horizontes de 3, 5 o 7 días. "
        "De este modo, el administrador del restaurante y el propietario con múltiples sedes "
        "cuentan con cantidades recomendadas basadas en el consumo histórico, las recetas activas "
        "y el inventario disponible antes de emitir una ficha de compra.",
    )

    add_titulo_nivel_2(doc, "6.2. Modelo Elegido, Entradas y Salidas")
    add_parrafo(
        doc,
        "Para realizar las predicciones se emplea el algoritmo HistGradientBoostingRegressor de "
        "scikit-learn 1.7.2 bajo un enfoque de regresión cuantílica que estima dos valores por plato "
        "y día. Por un lado, el cuantil P50 representa la demanda esperada en condiciones normales. "
        "Por otro lado, el cuantil P90 permite calcular una reserva de seguridad ante picos de "
        "consumo mediante la diferencia P90 menos P50. Además, el modelo se empaqueta en el módulo "
        "compartido rc_pronostico y se serializa con skops 0.13.0 para asegurar que las variables "
        "calculadas durante el entrenamiento coincidan exactamente con las de producción.",
    )
    add_lista_item(
        doc,
        "Fecha de jornada actual, lista de platos activos, cierres programados del local y serie "
        "continua de 365 días obtenida desde ms-analitica, junto con variables de rezago, medias "
        "móviles, día de semana y calendario de feriados.",
        bold_prefix="Entradas del contrato (CONTRATO.md v0.3): ",
    )
    add_lista_item(
        doc,
        "Valores P50 y P90 por plato y fecha, método utilizado (modelo, baseline o sin_historial), "
        "nivel de madurez del local entre 0 y 3 y cantidad de días con ventas registradas.",
        bold_prefix="Salidas del servicio: ",
    )

    add_titulo_nivel_2(doc, "6.3. Fuentes de Datos Reales y Sintéticas")
    add_parrafo(
        doc,
        "La validación del componente combina dos conjuntos de datos complementarios para asegurar "
        "tanto realismo externo como cobertura completa de los platos del restaurante. En primer "
        "lugar, se utiliza el conjunto público real Stuttgart integrado por 765 días y 7 platos con "
        "verificación de integridad SHA-256. En segundo lugar, se genera el conjunto sintético "
        "reproducible ÁUREA v1 de 730 días y 20 platos mediante el comando generador de ms-analitica "
        "con semilla fija 2026, simulando estacionalidad semanal, feriados y días de cierre.",
    )

    add_titulo_nivel_2(doc, "6.4. Persistencia, Manejo de Errores y Niveles de Madurez")
    add_parrafo(
        doc,
        "Cada ejecución queda registrada para fines de auditoría y comparación experimental. En "
        "ms-pronostico se almacenan la versión vigente del modelo en modelo_version, cada corrida en "
        "ejecucion y los valores diarios en prediccion mediante permisos de solo lectura e inserción. "
        "Después, el núcleo Laravel guarda la solicitud en solicitud_pronostico y cada sugerencia "
        "de insumo en recomendacion_reposicion, conservando el stock del momento, el margen de "
        "seguridad y la trazabilidad de quién aprobó o ajustó la compra.",
    )
    add_parrafo(
        doc,
        "Adicionalmente, la plataforma contempla cuatro niveles de madurez para acompañar a "
        "restaurantes recién registrados y garantiza respaldo automático al modelo base si el "
        "artefacto serializado falla su verificación o si algún microservicio responde con error "
        "503 o 504 controlado. La Tabla 10 detalla el comportamiento por nivel.",
    )

    add_apa_table(
        doc,
        numero=10,
        titulo="Niveles de madurez para predicción en locales nuevos y respaldo operacional",
        encabezados=["Nivel", "Condición del historial", "Método aplicado", "Comportamiento en reposición"],
        filas=[
            ["Nivel 0", "Sin ventas registradas", "sin_historial", "Muestra guía inicial y permite planificación manual."],
            ["Nivel 1", "Entre 1 y 27 días con ventas", "baseline", "Estima promedio histórico con reserva mínima del 35 %."],
            ["Nivel 2", "28 días o más sin modelo propio", "baseline", "Aplica patrón semanal ingenuo con reserva mínima del 35 %."],
            ["Nivel 3", "Historial suficiente y modelo vigente", "modelo", "Usa cuantiles P50 y P90 de HistGradientBoostingRegressor."],
        ],
        nota="Si el artefacto del modelo no supera la validación SHA-256, el servicio desciende automáticamente a baseline.",
        col_widths_cm=[1.8, 4.3, 3.0, 7.4],
    )

    add_titulo_nivel_2(doc, "6.5. Privacidad de Datos y Revisión Humana en Interfaz")
    add_parrafo(
        doc,
        "Ninguna tabla ni evento enviado hacia analítica o inteligencia artificial incluye nombres de "
        "comensales, documentos de identidad, RUC ni datos de tarjetas. Asimismo, la inteligencia "
        "artificial nunca emite órdenes de compra por cuenta propia. Por el contrario, el "
        "administrador revisa cada recomendación, decide si la acepta, ajusta o descarta y luego "
        "genera el borrador en el módulo de compras. Las Figuras 6, 7 y 8 muestran estas pantallas "
        "operando con datos reales en el entorno QA.",
    )

    ui_dir = root_dir / "doc-informe-u2" / "07-pruebas-y-evidencias" / "capturas-ui"
    add_apa_figure(
        doc,
        numero=6,
        titulo="Pantalla de planificación semanal con resumen de reposición sugerida (CU-ADMIN-07)",
        image_path=ui_dir / "01-ia-planificar-semana_desktop_1280.png",
        nota="Captura verificada en navegador a 1280 px sin errores de consola.",
    )
    add_apa_figure(
        doc,
        numero=7,
        titulo="Vista de preparación de compra con selección humana de insumos sugeridos",
        image_path=ui_dir / "03-ia-preparar-compra_desktop_1280.png",
        nota="El administrador conserva el control total para aprobar, modificar cantidades o descartar filas.",
    )
    add_apa_figure(
        doc,
        numero=8,
        titulo="Consola multi-sede de predicción para el rol propietario (CU-PROP-08)",
        image_path=ui_dir / "07-propietario-prediccion_desktop_1280.png",
        nota="Permite supervisar el estado del pronóstico y las sugerencias de compra por establecimiento.",
    )
