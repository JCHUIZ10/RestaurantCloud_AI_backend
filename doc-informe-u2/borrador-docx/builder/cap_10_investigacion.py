"""Capítulo X: Investigación Experimental y Métricas del Componente de IA."""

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


def construir_cap_10(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar del Capítulo X."""
    add_titulo_nivel_1(doc, "CAPÍTULO X: INVESTIGACIÓN EN DESARROLLO")

    add_callout_mejora(
        doc,
        "En la Unidad I la investigación era una propuesta preliminar en la sección 6.5. Por esto, "
        "en la Unidad II se consolida un protocolo experimental completo sin fuga temporal, con "
        "resultados medidos en dos conjuntos de datos y métricas separadas para el modelo y la nube.",
    )

    add_titulo_nivel_2(doc, "10.1. Pregunta y Objetivo de Investigación Refinados")
    add_parrafo(
        doc,
        "La pregunta central que guía el estudio busca determinar en qué medida un modelo tabular "
        "de gradient boosting cuantil (HistGradientBoostingRegressor para P50 y P90), entrenado con "
        "rezagos, medias móviles y calendario, supera al pronóstico ingenuo estacional y a la media "
        "móvil de cuatro semanas al predecir la demanda diaria por plato en horizontes de 2 a 8 días. "
        "En consecuencia, el objetivo consiste en implementar, evaluar sin fuga de datos y desplegar "
        "un servicio auditable que alimente la reposición de insumos bajo supervisión humana.",
    )

    add_titulo_nivel_2(doc, "10.2. Conjuntos de Datos Empleados")
    add_parrafo(
        doc,
        "El experimento combina una fuente pública real para validez externa y un conjunto sintético "
        "reproducible que cubre el catálogo completo de ÁUREA. Además, en ambos casos se protegen "
        "los días de cierre tratándolos como dato faltante en lugar de cero para evitar distorsionar "
        "el aprendizaje de la demanda. La Tabla 16 resume sus características.",
    )

    add_apa_table(
        doc,
        numero=16,
        titulo="Conjuntos de datos utilizados en la evaluación experimental",
        encabezados=["Conjunto de datos", "Tipo", "Tamaño y periodo", "Tratamiento especial"],
        filas=[
            [
                "Stuttgart",
                "Real público",
                "765 días y 7 platos con 5 cierres y 22 feriados",
                "Verificación SHA-256 y días cerrados marcados como faltantes.",
            ],
            [
                "ÁUREA (aurea_v1)",
                "Sintético reproducible",
                "730 días y 20 platos (39 036 ventas iniciales)",
                "Generado con semilla 2026 sin datos personales de comensales.",
            ],
        ],
        nota="El detalle técnico y licencias de Stuttgart se documentan en model-ia/dataset/stuttgart/FICHA.md.",
        col_widths_cm=[3.2, 3.2, 5.0, 5.1],
    )

    add_titulo_nivel_2(doc, "10.3. Protocolo Experimental sin Fuga Temporal")
    add_parrafo(
        doc,
        "Para reproducir las condiciones reales de un restaurante, la plataforma pronostica desde "
        "mañana utilizando historial cerrado hasta ayer. Por esto, en cada corte temporal solo "
        "ingresan al entrenamiento las filas cuya fecha más el horizonte no superan el corte, "
        "descartando cualquier dato futuro antes de calcular rezagos y medias móviles. Después, "
        "el modelo se evalúa mediante origen móvil sobre 52 cortes semanales por fuente con la "
        "configuración congelada. Finalmente, la puerta de calidad D-17 impide publicar un modelo "
        "nuevo si su MAE no supera al predictor ingenuo estacional en las últimas ocho semanas.",
    )

    add_titulo_nivel_2(doc, "10.4. Resultados Verificados del Modelo de Inteligencia Artificial")
    add_parrafo(
        doc,
        "Los resultados obtenidos en el horizonte operativo de 2 a 8 días muestran mejoras "
        "consistentes frente a los métodos de referencia. En Stuttgart el modelo redujo el MAE en "
        "22,3 % frente al ingenuo estacional, con ventaja significativa en los siete platos. "
        "Asimismo, en ÁUREA la reducción alcanzó el 27,0 % frente al ingenuo estacional. La Tabla 17 "
        "presenta las métricas completas y las Figuras 12 y 13 ilustran el error por horizonte.",
    )

    add_apa_table(
        doc,
        numero=17,
        titulo="Desempeño comparativo en horizonte operativo de 2 a 8 días",
        encabezados=["Fuente", "Predictor", "MAE", "RMSE", "MASE", "WAPE", "Cobertura P90"],
        filas=[
            ["Stuttgart (real)", "Modelo (HistGradientBoosting)", "4,850", "7,159", "0,794", "0,268", "86,1 %"],
            ["Stuttgart (real)", "Ingenuo estacional", "6,241", "9,152", "1,028", "0,345", "82,8 %"],
            ["Stuttgart (real)", "Media mismo día (4 sem.)", "5,095", "7,399", "0,836", "0,282", "82,8 %"],
            ["ÁUREA (sintético)", "Modelo (HistGradientBoosting)", "5,450", "7,559", "0,758", "0,260", "86,3 %"],
            ["ÁUREA (sintético)", "Ingenuo estacional", "7,470", "10,292", "1,038", "0,356", "83,4 %"],
            ["ÁUREA (sintético)", "Media mismo día (4 sem.)", "5,926", "8,161", "0,824", "0,282", "83,4 %"],
        ],
        nota="Evaluación ejecutada sobre 2 520 observaciones en Stuttgart y 7 240 en ÁUREA.",
        col_widths_cm=[3.0, 4.6, 1.6, 1.7, 1.7, 1.7, 2.2],
    )

    fig_ia_dir = root_dir / "model-ia" / "resultados" / "figuras"
    add_apa_figure(
        doc,
        numero=12,
        titulo="Comparación de MAE por horizonte de pronóstico en el conjunto real Stuttgart",
        image_path=fig_ia_dir / "stuttgart_mae_por_h.png",
        nota="El modelo mantiene menor error absoluto medio en todos los horizontes operativos evaluados.",
    )
    add_apa_figure(
        doc,
        numero=13,
        titulo="Comparación de MAE por horizonte de pronóstico en el conjunto ÁUREA v1",
        image_path=fig_ia_dir / "aurea_mae_por_h.png",
        nota="Resultados reproducibles sobre 20 platos con estacionalidad semanal y feriados.",
    )

    add_titulo_nivel_2(doc, "10.5. Métricas de Operación en la Nube y Limitaciones")
    add_parrafo(
        doc,
        "De acuerdo con la rúbrica, las métricas operativas en la nube se separan de las métricas "
        "del modelo. La Tabla 18 registra las latencias ya verificadas en el entorno contenedorizado "
        "local y deja demarcados los valores de Cloud Run que se completarán tras la Etapa 8.2.",
    )

    add_apa_table(
        doc,
        numero=18,
        titulo="Métricas de operación en entorno local y casilleros pendientes en GCP",
        encabezados=["Indicador operativo", "Valor medido en QA local", "Estado en Cloud Run (GCP)"],
        filas=[
            ["Latencia de reportes CU-ADMIN-13", "Menor a 0,1 s", "No aplica (ejecuta en VM)"],
            ["Latencia de pronóstico completo", "~1,6 s (140 filas en ÁUREA)", "Pendiente de medición tras Etapa 8.2"],
            ["Entrega de aviso SSE en navegador", "Entre 0,6 s y 3,0 s", "No aplica (ejecuta en VM)"],
            ["Arranque en frío y disponibilidad", "No aplica en contenedor fijo", "Pendiente de medición en Cloud Run (Semana 12–14)"],
        ],
        nota="Las mediciones de Cloud Run se incorporarán en el informe final de Semana 16.",
        col_widths_cm=[5.2, 5.3, 6.0],
    )

    add_parrafo(
        doc,
        "Finalmente, se reconocen tres limitaciones científicas transparentes para guiar el "
        "trabajo futuro hacia la Semana 16:",
    )
    add_lista_item(
        doc,
        "Los días en que un plato se agota antes del cierre subestiman la demanda real observada.",
        bold_prefix="Demanda censurada: ",
    )
    add_lista_item(
        doc,
        "La cobertura empírica del cuantil P90 se ubica cerca de 86,1 % frente al 90 % teórico, "
        "por lo que el cálculo de reposición aplica una reserva mínima del 35 % en días base.",
        bold_prefix="Ligera subcobertura en P90: ",
    )
    add_lista_item(
        doc,
        "La primera versión del modelo no incorpora promociones futuras como variable de entrada.",
        bold_prefix="Promociones futuras: ",
    )
