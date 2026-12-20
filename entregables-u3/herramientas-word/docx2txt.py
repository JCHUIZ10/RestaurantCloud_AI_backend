import sys, zipfile, re
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

def text_of(el):
    out = []
    for t in el.iter():
        if t.tag == W + 't' and t.text:
            out.append(t.text)
        elif t.tag == W + 'tab':
            out.append('\t')
    return ''.join(out)

def main(src, dst):
    z = zipfile.ZipFile(src)
    root = ET.fromstring(z.read('word/document.xml'))
    body = root.find(W + 'body')
    lines = []
    for el in body:
        if el.tag == W + 'p':
            style = el.find(f'{W}pPr/{W}pStyle')
            s = style.get(W + 'val') if style is not None else ''
            txt = text_of(el)
            if el.find(f'.//{W}drawing') is not None:
                txt += ' [IMAGEN]'
            if txt.strip():
                prefix = f'[{s}] ' if s and ('eading' in s or 'tulo' in s or s.startswith('T') or 'Caption' in s or 'Descrip' in s) else ''
                lines.append(prefix + txt)
        elif el.tag == W + 'tbl':
            lines.append('<TABLA>')
            for tr in el.iter(W + 'tr'):
                cells = [text_of(tc).strip().replace('\n', ' ') for tc in tr.findall(W + 'tc')]
                lines.append(' | '.join(cells))
            lines.append('</TABLA>')
    open(dst, 'w', encoding='utf-8').write('\n'.join(lines))
    print(len(lines))

main(sys.argv[1], sys.argv[2])
