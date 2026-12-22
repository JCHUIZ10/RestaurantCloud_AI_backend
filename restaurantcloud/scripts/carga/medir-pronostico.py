"""T2 del plan P6: POST /admin/pronosticos en frío y en caliente. ESCRIBE: cada muestra crea un pronóstico.
Uso: CORREO=... CLAVE=... python -u medir-pronostico.py <carpeta-de-evidencias>
El «frío» se confirma después con los registros de Cloud Run (instancia nueva)."""
import csv, json, os, sys, time, urllib.error, urllib.request
from datetime import datetime, timezone

API = "https://api.aurea.it.com/api/v1"
FRIAS, ESPERA, CALIENTES = 5, 21 * 60, 20

if sys.platform == "win32":  # que el equipo no se suspenda mientras dure este proceso
    import ctypes
    ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)


def pedir(ruta, cuerpo, token=None):
    cabeceras = {"Accept": "application/json", "Content-Type": "application/json", "User-Agent": "medicion-t2"}
    if token:
        cabeceras["Authorization"] = f"Bearer {token}"
    q = urllib.request.Request(API + ruta, data=json.dumps(cuerpo).encode(), headers=cabeceras, method="POST")
    inicio = time.perf_counter()
    try:
        with urllib.request.urlopen(q, timeout=150) as r:
            codigo, datos = r.status, r.read()
    except urllib.error.HTTPError as e:
        codigo, datos = e.code, e.read()
    except OSError:
        codigo, datos = 0, b""
    ms = (time.perf_counter() - inicio) * 1000
    try:
        return codigo, json.loads(datos), ms
    except ValueError:
        return codigo, {}, ms


codigo, sesion, _ = pedir("/auth/login", {"correo": os.environ["CORREO"], "password": os.environ["CLAVE"]})
if codigo != 200:
    sys.exit(f"login: {codigo}")
token = sesion["datos"]["token"]
salida = open(os.path.join(sys.argv[1], "t2-pronostico.csv"), "w", newline="")
w = csv.writer(salida)
w.writerow("tipo n inicio_utc codigo ms error".split())


def muestra(tipo, n):
    hora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    codigo, j, ms = pedir("/admin/pronosticos", {"cobertura_dias": 7}, token)
    error = "" if codigo == 201 else ((j.get("errores") or [{}])[0].get("codigo", ""))
    w.writerow([tipo, n, hora, codigo, round(ms), error])
    salida.flush()
    print(f"{hora} {tipo} {n}: {codigo} {ms:.0f} ms {error}", flush=True)


for n in range(1, FRIAS + 1):
    if n > 1:
        time.sleep(ESPERA)
    muestra("frio", n)
for n in range(1, CALIENTES + 1):
    time.sleep(3)
    muestra("caliente", n)
pedir("/auth/logout", {}, token)
print("fin")
