import re,zipfile,sys
sys.stdout.reconfigure(encoding='utf8')
TAG=re.compile(r'<(/?)([A-Za-z0-9_]+:[A-Za-z0-9_]+)((?:[^>"]|"[^"]*")*?)(/?)>')
def load(path):
    z=zipfile.ZipFile(path); return z, z.read('word/document.xml').decode('utf8')
def children(x):
    b0=x.index('<w:body>')+len('<w:body>'); b1=x.rindex('</w:body>')
    out=[];depth=0;start=None;name=None
    for m in TAG.finditer(x,b0,b1):
        close,tag,_,selfc=m.group(1),m.group(2),m.group(3),m.group(4)
        if close:
            depth-=1
            if depth==0: out.append((start,m.end(),name))
        else:
            if depth==0: start=m.start(); name=tag
            if selfc:
                if depth==0: out.append((start,m.end(),name))
            else: depth+=1
    return out
def txt(s): return ''.join(re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>',s))
def sty(s):
    m=re.search(r'<w:pStyle w:val="([^"]+)"',s);return m.group(1) if m else '-'
ROW=re.compile(r'<w:tr[ >].*?</w:tr>',re.S)
CELL=re.compile(r'<w:tc>.*?</w:tc>',re.S)
def rows(tbl): return [(m.start(),m.end()) for m in ROW.finditer(tbl)]
def cells(row): return [(m.start(),m.end()) for m in CELL.finditer(row)]
def dump(tbl,w=60):
    for ri,(a,b) in enumerate(rows(tbl)):
        r=tbl[a:b]; print(' r%d'%ri,[txt(r[c:d])[:w] for c,d in cells(r)])
