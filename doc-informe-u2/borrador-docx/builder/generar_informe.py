"""Orquestador modular para generar el borrador preliminar .docx por iteraciones."""

import argparse
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

BUILDER_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BUILDER_DIR))

from estilos_apa import crear_documento_apa
from cap_00_portada_indices import construir_portada_e_indices
from cap_01_generalidades import construir_cap_01
from cap_02_marco_teorico import construir_cap_02
from cap_03_requisitos import construir_cap_03
from cap_04_modelado_datos import construir_cap_04
from cap_05_arquitectura import construir_cap_05
from cap_06_integracion_ia import construir_cap_06
from cap_07_contenedores_nube import construir_cap_07
from cap_08_implementacion_pruebas import construir_cap_08
from cap_09_seguridad import construir_cap_09
from cap_10_investigacion import construir_cap_10
from cap_11_plan_conclusiones_anexos import construir_cap_11_cierre

ROOT_DIR = BUILDER_DIR.parents[2]
SALIDA_DEFAULT = BUILDER_DIR.parent / "INFORME_UNIDAD_II_AUREA_PRELIMINAR.docx"


def construir_hasta_iteracion(iteracion: int, salida: Path) -> None:
    doc = crear_documento_apa()

    if iteracion >= 1:
        construir_portada_e_indices(doc)
        construir_cap_01(doc)
        doc.add_page_break()
        construir_cap_02(doc)

    if iteracion >= 2:
        doc.add_page_break()
        construir_cap_03(doc)
        doc.add_page_break()
        construir_cap_04(doc, ROOT_DIR)

    if iteracion >= 3:
        doc.add_page_break()
        construir_cap_05(doc, ROOT_DIR)
        doc.add_page_break()
        construir_cap_06(doc, ROOT_DIR)

    if iteracion >= 4:
        doc.add_page_break()
        construir_cap_07(doc, ROOT_DIR)
        doc.add_page_break()
        construir_cap_08(doc, ROOT_DIR)
        doc.add_page_break()
        construir_cap_09(doc)

    if iteracion >= 5:
        doc.add_page_break()
        construir_cap_10(doc, ROOT_DIR)
        doc.add_page_break()
        construir_cap_11_cierre(doc)

    salida.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(salida))


def verificar_docx(salida: Path) -> None:
    with zipfile.ZipFile(salida, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Archivo corrupto dentro del .docx: {bad}")
        doc_xml = ET.fromstring(zf.read("word/document.xml"))
        ET.fromstring(zf.read("word/styles.xml"))

    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    textos = []
    for p in doc_xml.findall(".//w:p", ns):
        t = "".join(n.text or "" for n in p.findall(".//w:t", ns))
        if t.strip():
            textos.append(t)

    punto_y_coma = sum(t.count(";") for t in textos)
    mejoras = sum(1 for t in textos if "Esta es una propuesta de mejora:" in t)
    tablas = len(doc_xml.findall(".//w:tbl", ns))

    print(f"DOCX generado: {salida}")
    print(f"Zip y XML válidos | Párrafos con texto: {len(textos)} | Tablas totales: {tablas}")
    print(f"Avisos 'Esta es una propuesta de mejora': {mejoras} | Conteo de ';': {punto_y_coma}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Genera el borrador preliminar del Informe U2 en .docx")
    parser.add_argument("--iteracion", type=int, default=1, help="Número de iteración acumulada (1 a 5)")
    parser.add_argument("--salida", type=Path, default=SALIDA_DEFAULT, help="Ruta del archivo .docx de salida")
    args = parser.parse_args()

    construir_hasta_iteracion(args.iteracion, args.salida)
    verificar_docx(args.salida)


if __name__ == "__main__":
    main()
