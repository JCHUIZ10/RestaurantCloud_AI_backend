"""Configuración de estilos APA 7.ª edición y helpers reutilizables para el borrador .docx."""

from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Inches, Pt, RGBColor


FONT_NAME = "Times New Roman"
COLOR_TEXTO = RGBColor(0x11, 0x18, 0x27)
COLOR_MEJORA_TITULO = RGBColor(0x1E, 0x3A, 0x8A)
COLOR_NOTA_TITULO = RGBColor(0x92, 0x40, 0x0E)
COLOR_GCP_TITULO = RGBColor(0x37, 0x41, 0x51)


def crear_documento_apa() -> Document:
    """Crea un documento Word nuevo con márgenes, tipografía y encabezados APA 7."""
    doc = Document()

    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11.0)
    section.top_margin = Cm(2.54)
    section.bottom_margin = Cm(2.54)
    section.left_margin = Cm(2.54)
    section.right_margin = Cm(2.54)
    section.different_first_page_header_footer = True

    _configurar_numeracion_pagina(section)
    _configurar_estilos(doc)
    return doc


def _configurar_numeracion_pagina(section) -> None:
    """Agrega el número de página en la esquina superior derecha desde la página 2."""
    header = section.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p.paragraph_format.space_after = Pt(0)

    run_fld_begin = p.add_run()
    _aplicar_fuente(run_fld_begin, size=12)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    run_fld_begin._r.append(fld_begin)

    run_instr = p.add_run()
    _aplicar_fuente(run_instr, size=12)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    run_instr._r.append(instr)

    run_fld_sep = p.add_run()
    _aplicar_fuente(run_fld_sep, size=12)
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    run_fld_sep._r.append(fld_sep)

    run_num = p.add_run("2")
    _aplicar_fuente(run_num, size=12)

    run_fld_end = p.add_run()
    _aplicar_fuente(run_fld_end, size=12)
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run_fld_end._r.append(fld_end)


def _aplicar_fuente(run, size=12, bold=False, italic=False, color=COLOR_TEXTO, name=FONT_NAME) -> None:
    run.font.name = name
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), name)
    rFonts.set(qn("w:hAnsi"), name)
    rFonts.set(qn("w:cs"), name)


def _configurar_estilos(doc: Document) -> None:
    normal = doc.styles["Normal"]
    normal.font.name = FONT_NAME
    normal.font.size = Pt(12)
    normal.font.color.rgb = COLOR_TEXTO
    normal.paragraph_format.line_spacing = 1.5
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT

    rPr = normal.element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), FONT_NAME)
    rFonts.set(qn("w:hAnsi"), FONT_NAME)
    rFonts.set(qn("w:cs"), FONT_NAME)

    h1 = doc.styles["Heading 1"]
    h1.font.name = FONT_NAME
    h1.font.size = Pt(12)
    h1.font.bold = True
    h1.font.color.rgb = COLOR_TEXTO
    h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1.paragraph_format.space_before = Pt(12)
    h1.paragraph_format.space_after = Pt(6)
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    h2.font.name = FONT_NAME
    h2.font.size = Pt(12)
    h2.font.bold = True
    h2.font.color.rgb = COLOR_TEXTO
    h2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    h2.paragraph_format.space_before = Pt(10)
    h2.paragraph_format.space_after = Pt(4)
    h2.paragraph_format.keep_with_next = True

    h3 = doc.styles["Heading 3"]
    h3.font.name = FONT_NAME
    h3.font.size = Pt(12)
    h3.font.bold = True
    h3.font.italic = True
    h3.font.color.rgb = COLOR_TEXTO
    h3.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    h3.paragraph_format.space_before = Pt(8)
    h3.paragraph_format.space_after = Pt(4)
    h3.paragraph_format.keep_with_next = True


def add_titulo_nivel_1(doc: Document, texto: str):
    p = doc.add_paragraph(style="Heading 1")
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12, bold=True)
    return p


def add_titulo_nivel_2(doc: Document, texto: str):
    p = doc.add_paragraph(style="Heading 2")
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12, bold=True)
    return p


def add_titulo_nivel_3(doc: Document, texto: str):
    p = doc.add_paragraph(style="Heading 3")
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12, bold=True, italic=True)
    return p


def add_parrafo(doc: Document, texto: str, bold_prefix: str | None = None, space_after: int = 6):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        _aplicar_fuente(rb, size=12, bold=True)
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12)
    return p


def add_lista_item(doc: Document, texto: str, bold_prefix: str | None = None):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(1.27)
    p.paragraph_format.first_line_indent = Cm(-0.45)
    p.paragraph_format.space_after = Pt(4)
    rb_bullet = p.add_run("• ")
    _aplicar_fuente(rb_bullet, size=12, bold=True)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        _aplicar_fuente(rb, size=12, bold=True)
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12)
    return p


def add_apa_referencia(doc: Document, texto: str):
    """Agrega una referencia bibliográfica con sangría francesa APA 7 de 1,27 cm."""
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(1.27)
    p.paragraph_format.first_line_indent = Cm(-1.27)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(texto)
    _aplicar_fuente(r, size=12)
    return p


def add_callout_mejora(doc: Document, detalle: str):
    """Inserta un recuadro destacado que inicia con 'Esta es una propuesta de mejora:'."""
    return _add_callout_box(
        doc=doc,
        titulo="Esta es una propuesta de mejora: ",
        cuerpo=detalle,
        fill_hex="EEF4FB",
        border_hex="1D4ED8",
        title_color=COLOR_MEJORA_TITULO,
    )


def add_callout_guia(doc: Document, titulo: str, detalle: str):
    """Inserta una nota guía para el equipo de documentación."""
    return _add_callout_box(
        doc=doc,
        titulo=titulo,
        cuerpo=detalle,
        fill_hex="FFFBEB",
        border_hex="D97706",
        title_color=COLOR_NOTA_TITULO,
    )


def _add_callout_box(doc: Document, titulo: str, cuerpo: str, fill_hex: str, border_hex: str, title_color: RGBColor):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Cm(16.5)

    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:left w:val="single" w:sz="24" w:space="0" w:color="{border_hex}"/>'
        f'<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)
    margins = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="100" w:type="dxa"/>'
        f'<w:bottom w:w="100" w:type="dxa"/>'
        f'<w:left w:w="160" w:type="dxa"/>'
        f'<w:right w:w="140" w:type="dxa"/>'
        f'</w:tcMar>'
    )
    tcPr.append(margins)

    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.25
    rt = p.add_run(titulo)
    _aplicar_fuente(rt, size=11, bold=True, color=title_color)
    rc = p.add_run(cuerpo)
    _aplicar_fuente(rc, size=11, color=COLOR_TEXTO)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(4)
    return tbl


def add_gcp_pendiente_block(doc: Document, titulo_seccion: str, descripcion_pendiente: str, checklist: list[str]):
    """Reserva un espacio visual en blanco para evidencias de GCP conservando el título oficial."""
    add_titulo_nivel_2(doc, titulo_seccion)
    add_parrafo(doc, descripcion_pendiente)

    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Cm(16.5)
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="F9FAFB"/>'))
    tcPr.append(
        parse_xml(
            f'<w:tcBorders {nsdecls("w")}>'
            f'<w:top w:val="dashed" w:sz="8" w:space="0" w:color="9CA3AF"/>'
            f'<w:left w:val="dashed" w:sz="8" w:space="0" w:color="9CA3AF"/>'
            f'<w:bottom w:val="dashed" w:sz="8" w:space="0" w:color="9CA3AF"/>'
            f'<w:right w:val="dashed" w:sz="8" w:space="0" w:color="9CA3AF"/>'
            f'</w:tcBorders>'
        )
    )
    p = cell.paragraphs[0]
    p.paragraph_format.line_spacing = 1.25
    rt = p.add_run("[ESPACIO RESERVADO PARA EVIDENCIA DE GCP – PENDIENTE DE EJECUCIÓN]\n\n")
    _aplicar_fuente(rt, size=11, bold=True, color=COLOR_GCP_TITULO)
    for item in checklist:
        ri = p.add_run(f"• {item}\n")
        _aplicar_fuente(ri, size=10.5, color=COLOR_GCP_TITULO)
    p.add_run("\n\n\n")

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(6)


def add_apa_table(
    doc: Document,
    numero: int,
    titulo: str,
    encabezados: list[str],
    filas: list[list[str]],
    nota: str | None = None,
    col_widths_cm: list[float] | None = None,
):
    """Crea una tabla con formato APA 7 (solo líneas horizontales, Tabla N + título en cursiva)."""
    p_num = doc.add_paragraph()
    p_num.paragraph_format.space_before = Pt(6)
    p_num.paragraph_format.space_after = Pt(2)
    p_num.paragraph_format.keep_with_next = True
    r_num = p_num.add_run(f"Tabla {numero}")
    _aplicar_fuente(r_num, size=12, bold=True)

    p_tit = doc.add_paragraph()
    p_tit.paragraph_format.space_before = Pt(0)
    p_tit.paragraph_format.space_after = Pt(4)
    p_tit.paragraph_format.keep_with_next = True
    r_tit = p_tit.add_run(titulo)
    _aplicar_fuente(r_tit, size=12, italic=True)

    tbl = doc.add_table(rows=len(filas) + 1, cols=len(encabezados))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

    tblPr = tbl._tbl.tblPr
    tblBorders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="8" w:space="0" w:color="111827"/>'
        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="111827"/>'
        f'<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(tblBorders)

    for c_idx, head in enumerate(encabezados):
        cell = tbl.cell(0, c_idx)
        if col_widths_cm:
            cell.width = Cm(col_widths_cm[c_idx])
        tcPr = cell._tc.get_or_add_tcPr()
        tcPr.append(
            parse_xml(
                f'<w:tcBorders {nsdecls("w")}>'
                f'<w:top w:val="single" w:sz="8" w:space="0" w:color="111827"/>'
                f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="111827"/>'
                f'</w:tcBorders>'
            )
        )
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(head)
        _aplicar_fuente(r, size=10.5, bold=True)

    for r_idx, fila in enumerate(filas, start=1):
        is_last = r_idx == len(filas)
        for c_idx, val in enumerate(fila):
            cell = tbl.cell(r_idx, c_idx)
            if col_widths_cm:
                cell.width = Cm(col_widths_cm[c_idx])
            if is_last:
                tcPr = cell._tc.get_or_add_tcPr()
                tcPr.append(
                    parse_xml(
                        f'<w:tcBorders {nsdecls("w")}>'
                        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="111827"/>'
                        f'</w:tcBorders>'
                    )
                )
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(3)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            r = p.add_run(val)
            _aplicar_fuente(r, size=10)

    if nota:
        p_nota = doc.add_paragraph()
        p_nota.paragraph_format.space_before = Pt(3)
        p_nota.paragraph_format.space_after = Pt(8)
        p_nota.paragraph_format.line_spacing = 1.15
        r_np = p_nota.add_run("Nota. ")
        _aplicar_fuente(r_np, size=10, italic=True)
        r_nt = p_nota.add_run(nota)
        _aplicar_fuente(r_nt, size=10)
    else:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(6)
    return tbl


def add_apa_figure(doc: Document, numero: int, titulo: str, image_path: Path, nota: str | None = None, width_cm: float = 15.8):
    """Inserta una figura numerada en formato APA 7."""
    p_num = doc.add_paragraph()
    p_num.paragraph_format.space_before = Pt(6)
    p_num.paragraph_format.space_after = Pt(2)
    p_num.paragraph_format.keep_with_next = True
    r_num = p_num.add_run(f"Figura {numero}")
    _aplicar_fuente(r_num, size=12, bold=True)

    p_tit = doc.add_paragraph()
    p_tit.paragraph_format.space_before = Pt(0)
    p_tit.paragraph_format.space_after = Pt(4)
    p_tit.paragraph_format.keep_with_next = True
    r_tit = p_tit.add_run(titulo)
    _aplicar_fuente(r_tit, size=12, italic=True)

    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_after = Pt(4)
    p_img.add_run().add_picture(str(image_path), width=Cm(width_cm))

    if nota:
        p_nota = doc.add_paragraph()
        p_nota.paragraph_format.space_after = Pt(8)
        p_nota.paragraph_format.line_spacing = 1.15
        r_np = p_nota.add_run("Nota. ")
        _aplicar_fuente(r_np, size=10, italic=True)
        r_nt = p_nota.add_run(nota)
        _aplicar_fuente(r_nt, size=10)


def add_toc_field(doc: Document, titulo: str, field_instr: str, instruccion_word: str):
    """Agrega un título de índice y un campo automático de Word para actualizar con F9."""
    add_titulo_nivel_1(doc, titulo)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(6)

    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    p.add_run()._r.append(fld_begin)

    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {field_instr} "
    p.add_run()._r.append(instr)

    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    p.add_run()._r.append(fld_sep)

    r_ph = p.add_run(instruccion_word)
    _aplicar_fuente(r_ph, size=11, italic=True, color=COLOR_GCP_TITULO)

    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    p.add_run()._r.append(fld_end)
