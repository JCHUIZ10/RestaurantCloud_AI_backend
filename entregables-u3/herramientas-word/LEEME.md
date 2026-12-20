# Herramientas para editar el informe Word

Sirven para no gastar contexto leyendo el documento completo. Rutas relativas a esta carpeta.

- `lib.py`: lector del `word/document.xml` (`load`, `children`, `txt`, `sty`, `rows`, `cells`).
- `ejemplo-insertar-tabla.py`: plantilla real usada para insertar la matriz 3.3 (clonar pie de tabla, tabla con cabecera repetida, párrafos con campos REF). Hay que ajustar las rutas `s5/...` y `SRC`.
- `actualizar-campos.ps1 <origen> <destino> <pdf>`: abre en Word, actualiza campos, índices de tablas y figuras y TOC, guarda y exporta a PDF. Usar nombres de salida nuevos si el PDF anterior está abierto.
- `docx2txt.py <docx> <txt>`: vuelca el documento a texto con estilos y tablas, para buscar con grep.

Notas: editar siempre una copia; usar nombres de marcadores `_Ref` que no existan ya (hay `_Ref700000001` a `_Ref700000099` y `_Ref8000002NN`); no usar `zipfile.writestr(ZipInfo)` reutilizando el mismo `ZipFile` de lectura.
