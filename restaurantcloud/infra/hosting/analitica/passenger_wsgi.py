"""Arranque de ms-analítica en el hosting: une WSGI (LiteSpeed) con ASGI (FastAPI), sin hilos.

LiteSpeed duplica el proceso después de importar este archivo sin avisar a Python, y los hilos se quedan
bloqueados en la copia (por eso no sirven `a2wsgi` ni el grupo de hilos de Starlette). Como cada proceso atiende
una sola petición a la vez, los endpoints síncronos se ejecutan directamente en el hilo principal.
"""

import asyncio
import os
import sys
from http import HTTPStatus
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
os.chdir(RAIZ)  # `app.config` lee el .env de la carpeta actual
sys.path.insert(0, str(RAIZ))
sys.path.insert(1, str(RAIZ / "venv" / "lib" / "python3.12" / "site-packages"))

import anyio.to_thread  # noqa: E402


async def _sin_hilo(funcion, *args, **_opciones):
    return funcion(*args)


anyio.to_thread.run_sync = _sin_hilo

from app.main import app  # noqa: E402

_bucle: asyncio.AbstractEventLoop | None = None
_pid: int | None = None


def _bucle_del_proceso() -> asyncio.AbstractEventLoop:
    global _bucle, _pid
    if _bucle is None or _pid != os.getpid():
        _bucle, _pid = asyncio.new_event_loop(), os.getpid()
    return _bucle


def application(environ, start_response):
    cabeceras = [
        (clave[5:].replace("_", "-").lower().encode("latin-1"), valor.encode("latin-1"))
        for clave, valor in environ.items()
        if clave.startswith("HTTP_")
    ]
    for clave, nombre in (("CONTENT_TYPE", b"content-type"), ("CONTENT_LENGTH", b"content-length")):
        if environ.get(clave):
            cabeceras.append((nombre, environ[clave].encode("latin-1")))

    ruta = environ.get("PATH_INFO") or "/"
    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": environ["REQUEST_METHOD"],
        "scheme": environ.get("wsgi.url_scheme", "https"),
        "path": ruta.encode("latin-1").decode("utf-8", "replace"),
        "raw_path": ruta.encode("latin-1"),
        "query_string": environ.get("QUERY_STRING", "").encode("latin-1"),
        "root_path": "",
        "headers": cabeceras,
        "client": (environ.get("REMOTE_ADDR", ""), 0),
        "server": (environ.get("SERVER_NAME", ""), int(environ.get("SERVER_PORT") or 443)),
    }
    largo = int(environ.get("CONTENT_LENGTH") or 0)
    cuerpo = environ["wsgi.input"].read(largo) if largo else b""
    respuesta = {"status": 500, "headers": [], "body": b""}
    entregado = False

    async def receive():
        nonlocal entregado
        if entregado:
            await asyncio.Event().wait()  # sin aviso de desconexión: la petición siempre se completa
        entregado = True
        return {"type": "http.request", "body": cuerpo, "more_body": False}

    async def send(mensaje):
        if mensaje["type"] == "http.response.start":
            respuesta["status"], respuesta["headers"] = mensaje["status"], mensaje.get("headers", [])
        elif mensaje["type"] == "http.response.body":
            respuesta["body"] += mensaje.get("body", b"")

    _bucle_del_proceso().run_until_complete(app(scope, receive, send))

    estado = respuesta["status"]
    start_response(
        f"{estado} {HTTPStatus(estado).phrase}",
        [(k.decode("latin-1"), v.decode("latin-1")) for k, v in respuesta["headers"]],
    )
    return [respuesta["body"]]
