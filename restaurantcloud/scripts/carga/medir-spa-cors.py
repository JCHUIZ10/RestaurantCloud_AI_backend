"""T3 (SPA: CloudFront frente a la VM) y T4 (preflight CORS) del plan P6. Solo lectura.
Uso: python medir-spa-cors.py <carpeta-de-evidencias>"""
import csv, re, statistics, subprocess, sys

SPA, API, IP_VM, N = "app.aurea.it.com", "https://api.aurea.it.com/api/v1/public/planes", "34.176.79.211", 30
NUL = "NUL" if sys.platform == "win32" else "/dev/null"
F = "%{url_effective}\t%{http_code}\t%{time_starttransfer}\t%{time_total}\t%{time_appconnect}\t%{size_download}\t%header{x-cache}\t%header{content-encoding}\n"


def curl(*args):
    return subprocess.run(["curl", "-s", "-m", "30", *args], capture_output=True, encoding="utf-8", errors="replace", check=True).stdout


def p(v, q):
    return statistics.quantiles(v, n=100, method="inclusive")[q - 1]


evid = sys.argv[1]
origen = {"cloudfront": [], "vm": ["--resolve", f"{SPA}:443:{IP_VM}"]}
rutas = {}
for nombre, extra in origen.items():
    html = curl(*extra, f"https://{SPA}/")
    rutas[nombre] = ["/"] + [r for r in re.findall(r'(?:src|href)="(/[^"]+)"', html)]

filas = []
for i in range(N):
    for nombre, extra in origen.items():  # alternadas; cada carga abre su conexión
        args = [*extra, "-H", "Accept-Encoding: gzip", "-w", F]
        for r in rutas[nombre]:
            args += ["-o", NUL, f"https://{SPA}{r}"]
        for linea in curl(*args).splitlines():
            u, code, ttfb, total, tls, size, xc, enc = linea.split("\t")
            filas.append([i + 1, nombre, u.split(SPA)[1], int(code), float(ttfb) * 1000, float(total) * 1000, float(tls) * 1000, int(size), xc, enc])

with open(f"{evid}/t3-spa.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow("carga origen recurso codigo ttfb_ms total_ms tls_ms bytes x_cache compresion".split())
    w.writerows(filas)

print(f"T3: {N} cargas por origen; errores: {sum(f[3] != 200 for f in filas)}")
for nombre in origen:
    fs = [f for f in filas if f[1] == nombre]
    html = [f for f in fs if f[2] == "/"]
    cargas = [sum(f[5] for f in fs if f[0] == i + 1) for i in range(N)]  # descarga secuencial
    primera = [f for f in fs if f[0] == 1]
    print(f"  {nombre:10} HTML ttfb p50={p([f[4] for f in html],50):.0f} p95={p([f[4] for f in html],95):.0f} ms | "
          f"carga completa p50={p(cargas,50):.0f} p95={p(cargas,95):.0f} ms | {len(rutas[nombre])} recursos, {sum(f[7] for f in primera)} bytes | "
          f"gzip en {sum(bool(f[9]) for f in primera)} | Hit {sum(f[8].startswith('Hit') for f in fs)}/{len(fs)}")

cab = ["-H", "Origin: https://app.aurea.it.com"]
pares = []
for i in range(N):
    salida = curl("-o", NUL, "-w", "%{time_total}\t%{time_pretransfer}\t%{http_code}\n", "-X", "OPTIONS", *cab,
                  "-H", "Access-Control-Request-Method: GET", "-H", "Access-Control-Request-Headers: authorization", API,
                  "--next", "-s", "-o", NUL, "-w", "%{time_total}\t%{time_pretransfer}\t%{http_code}\n", *cab, API,
                  "--next", "-s", "-o", NUL, "-w", "%{time_total}\t%{time_pretransfer}\t%{http_code}\n", "-X", "OPTIONS", *cab,
                  "-H", "Access-Control-Request-Method: GET", "-H", "Access-Control-Request-Headers: authorization", API)
    _, get, opt = [l.split("\t") for l in salida.splitlines()]  # el 1.er OPTIONS solo abre la conexión
    pares.append([i + 1, (float(opt[0]) - float(opt[1])) * 1000, (float(get[0]) - float(get[1])) * 1000, int(opt[2]), int(get[2])])

with open(f"{evid}/t4-cors.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow("par options_ms get_ms codigo_options codigo_get".split())
    w.writerows(pares)
o, g = [x[1] for x in pares], [x[2] for x in pares]
print(f"T4: {N} pares; OPTIONS p50={p(o,50):.0f} p95={p(o,95):.0f} ms | GET p50={p(g,50):.0f} p95={p(g,95):.0f} ms | "
      f"códigos {sorted({x[3] for x in pares})} {sorted({x[4] for x in pares})}")
