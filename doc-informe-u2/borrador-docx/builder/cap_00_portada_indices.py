"""Portada e índices automáticos del borrador preliminar (APA 7)."""

from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt
from estilos_apa import (
    _aplicar_fuente,
    add_callout_mejora,
    add_toc_field,
)


def _add_linea_portada(doc, texto: str, bold: bool = False, size: int = 12, space_after: int = 6):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.35
    r = p.add_run(texto)
    _aplicar_fuente(r, size=size, bold=bold)
    return p


def construir_portada_e_indices(doc) -> None:
    """Construye la portada de Semana 11 y los tres índices automáticos de Word."""
    _add_linea_portada(doc, "FACULTAD DE INGENIERÍA", bold=True, size=14, space_after=4)
    _add_linea_portada(
        doc,
        "ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS E INFORMÁTICA",
        bold=True,
        size=13,
        space_after=24,
    )

    _add_linea_portada(doc, "SEGUNDO AVANCE – SEMANA 11", bold=True, size=14, space_after=18)

    _add_linea_portada(doc, "NOMBRE DEL PROYECTO:", bold=True, size=12, space_after=2)
    _add_linea_portada(
        doc,
        "RESTAURANTCLOUD AI – SAAS INTELIGENTE PARA GESTIÓN INTEGRAL DE RESTAURANTES",
        bold=True,
        size=12,
        space_after=14,
    )

    _add_linea_portada(doc, "NOMBRE DE LA APLICACIÓN:", bold=True, size=12, space_after=2)
    _add_linea_portada(doc, "AÚREA", bold=True, size=13, space_after=18)

    _add_linea_portada(doc, "INTEGRANTES:", bold=True, size=12, space_after=4)
    for integrante in (
        "CABANILLAS POLO Diarly Tatiana",
        "CIER PAREDES Steeve Campbell",
        "CHUIZ OSORIO Juan David",
        "JARA ESPINOZA Jean Pierre Alfredo",
        "BRICEÑO CABRERA Diego Max",
    ):
        _add_linea_portada(doc, integrante, size=12, space_after=2)

    _add_linea_portada(doc, "", size=12, space_after=8)
    _add_linea_portada(doc, "DOCENTE:", bold=True, size=12, space_after=2)
    _add_linea_portada(doc, "Dr. Manrique Ronceros Mirko Martin", size=12, space_after=12)

    _add_linea_portada(doc, "CURSO:", bold=True, size=12, space_after=2)
    _add_linea_portada(doc, "APLICACIONES EN LA NUBE", size=12, space_after=10)

    _add_linea_portada(doc, "CICLO:", bold=True, size=12, space_after=2)
    _add_linea_portada(doc, "IX", size=12, space_after=16)

    _add_linea_portada(doc, "ENLACES DEL PRODUCTO:", bold=True, size=12, space_after=4)
    _add_linea_portada(
        doc,
        "Repositorio GitHub (rama betta): https://github.com/JCHUIZ10/RestaurantCloud_AI_backend.git",
        size=11,
        space_after=2,
    )
    _add_linea_portada(
        doc,
        "Entorno de demostración: http://localhost (QA local) / <URL_DEMO_GCP_PENDIENTE>",
        size=11,
        space_after=2,
    )
    _add_linea_portada(
        doc,
        "Contratos API (OpenAPI y Postman): carpeta doc-informe-u2/04-apis-y-contratos/",
        size=11,
        space_after=18,
    )

    _add_linea_portada(doc, "29 de noviembre de 2026", bold=True, size=12, space_after=6)

    doc.add_page_break()

    add_callout_mejora(
        doc,
        "Se actualizó la portada al Segundo Avance (Semana 11) y se reemplazó el marcador genérico "
        "«Repositorio y Enlace» por los enlaces reales del repositorio, del entorno de demostración "
        "y de los contratos OpenAPI y Postman. Además, recuerda actualizar automáticamente los tres "
        "índices siguientes en Microsoft Word seleccionando cada campo y presionando F9 antes de "
        "exportar a PDF.",
    )

    add_toc_field(
        doc,
        "Índice General",
        'TOC \\o "1-3" \\h \\z \\u',
        "[En Microsoft Word: clic derecho sobre esta línea -> Actualizar campos (F9) para generar el Índice General.]",
    )
    doc.add_page_break()

    add_toc_field(
        doc,
        "Índice de Tablas",
        'TOC \\h \\z \\c "Tabla"',
        "[En Microsoft Word: actualizar campos (F9) tras validar la numeración correlativa, verificando Tabla: Ficha_Compra en lugar de Fica_Compra.]",
    )
    doc.add_page_break()

    add_toc_field(
        doc,
        "Índice de Figuras",
        'TOC \\h \\z \\c "Figura"',
        "[En Microsoft Word: actualizar campos (F9) para listar todas las figuras numeradas, verificando «Ejemplo del uso de RLS» y la nueva numeración tras retirar la Figura 9 duplicada.]",
    )
    doc.add_page_break()
