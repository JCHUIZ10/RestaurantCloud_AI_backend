"""Base propia a través de la API privada del núcleo, para cuando la base no admite conexiones externas.

En el hosting, MySQL solo acepta conexiones locales: las tablas siguen siendo de este servicio, pero cada lectura
o escritura viaja firmada a `POST /api/v1/interno/pronostico`. La operación va dentro del cuerpo firmado, así una
firma no sirve para otra operación.
"""

import json
import logging
import time
from dataclasses import asdict
from datetime import date, datetime
from typing import Any

import httpx

from app.aplicacion.puertos import SolicitudYaCompletada
from app.aplicacion.tipos import EjecucionGuardada, FilaPrediccion, ModeloInfo, ModeloRegistrado, NuevaEjecucion
from app.soporte.firma import calcular_firma
from app.soporte.request_id import request_id_actual
from app.soporte.respuestas import ErrorApi

logger = logging.getLogger(__name__)


class ClienteResultados:
    def __init__(self, url: str, secreto: str, timeout_segundos: float, transport: httpx.BaseTransport | None = None):
        self._url = url
        self._secreto = secreto
        self._cliente = httpx.Client(timeout=timeout_segundos, transport=transport)

    def pedir(self, operacion: str, datos: dict[str, Any] | None = None) -> httpx.Response:
        """Respuesta 200 o 409; cualquier otra cosa equivale a no tener base."""
        cuerpo = json.dumps(
            {"operacion": operacion, "datos": datos or {}}, default=_texto, ensure_ascii=False, allow_nan=False
        ).encode()
        marca = str(int(time.time()))
        cabeceras = {
            "Content-Type": "application/json", "Accept": "application/json",
            "X-Timestamp": marca, "X-Firma": calcular_firma(marca, cuerpo, self._secreto),
        }
        if (rid := request_id_actual.get()) is not None:
            cabeceras["X-Request-Id"] = rid
        try:
            respuesta = self._cliente.post(self._url, content=cuerpo, headers=cabeceras)
        except httpx.HTTPError as error:
            raise _no_disponible(operacion, type(error).__name__) from None
        if respuesta.status_code not in (200, 409):
            raise _no_disponible(operacion, f"HTTP {respuesta.status_code}")
        return respuesta

    def datos(self, operacion: str, datos: dict[str, Any] | None = None) -> dict[str, Any] | None:
        respuesta = self.pedir(operacion, datos)
        try:
            if respuesta.status_code != 200:
                raise ValueError(f"HTTP {respuesta.status_code}")
            return respuesta.json()["datos"]
        except (ValueError, KeyError, TypeError) as error:
            raise _no_disponible(operacion, f"respuesta inesperada ({error})") from None


class SondaBdRemota:
    def __init__(self, cliente: ClienteResultados):
        self._cliente = cliente

    def responde(self) -> bool:
        try:
            return self._cliente.datos("salud") == {"bd": "ok"}
        except Exception:  # noqa: BLE001 - cualquier fallo significa "no responde"
            return False


class RegistroEjecucionesRemoto:
    def __init__(self, cliente: ClienteResultados):
        self._cliente = cliente

    def guardar(self, e: NuevaEjecucion) -> None:
        # El calendario viaja como texto: PHP no distingue un objeto JSON vacío de una lista vacía.
        respuesta = self._cliente.pedir("guardar_ejecucion", {**asdict(e), "calendario": json.dumps(e.calendario)})
        if respuesta.status_code == 409:
            raise SolicitudYaCompletada(e.solicitud_id)

    def buscar_completada(self, solicitud_id: str) -> EjecucionGuardada | None:
        return _ejecucion(self._cliente.datos("buscar_completada", {"solicitud_id": solicitud_id}))

    def obtener(self, ejecucion_id: str, empresa_id: str, local_id: str) -> EjecucionGuardada | None:
        return _ejecucion(
            self._cliente.datos("obtener_ejecucion", {"id": ejecucion_id, "empresa_id": empresa_id, "local_id": local_id})
        )


class RegistroModelosRemoto:
    def __init__(self, cliente: ClienteResultados):
        self._cliente = cliente

    def marcar_vigente(self, m: ModeloRegistrado) -> None:
        self._cliente.datos(
            "marcar_vigente", {**asdict(m), "metricas": json.dumps(m.metricas), "ficha": json.dumps(m.ficha)}
        )

    def vigente(self, local_id: str) -> ModeloRegistrado | None:
        f = self._cliente.datos("modelo_vigente", {"local_id": local_id})
        if f is None:
            return None
        return ModeloRegistrado(
            id=f["id"], empresa_id=f["empresa_id"], local_id=f["local_id"], algoritmo=f["algoritmo"],
            version_variables=f["version_variables"], datos_desde=_fecha(f["datos_desde"]),
            datos_hasta=_fecha(f["datos_hasta"]), metricas=json.loads(f["metricas"]), ficha=json.loads(f["ficha"]),
            artefacto_uri=f["artefacto_uri"], artefacto_sha256=f["artefacto_sha256"],
            publicado_en=_instante(f["publicado_en"]),
        )


def _ejecucion(f: dict[str, Any] | None) -> EjecucionGuardada | None:
    if f is None:
        return None
    m = f["modelo"]
    return EjecucionGuardada(
        id=f["id"], solicitud_id=f["solicitud_id"], empresa_id=f["empresa_id"], local_id=f["local_id"],
        solicitada_por=f["solicitada_por"], fecha_inicio=_fecha(f["fecha_inicio"]), horizonte_dias=f["horizonte_dias"],
        datos_desde=_fecha(f["datos_desde"]), datos_hasta=_fecha(f["datos_hasta"]), huella_datos=f["huella_datos"],
        calendario=json.loads(f["calendario"]), datos_actualizados_hasta=_instante(f["datos_actualizados_hasta"]),
        estado=f["estado"], error=f["error"], duracion_ms=f["duracion_ms"], dias_con_ventas=f["dias_con_ventas"],
        creada_en=_instante(f["creada_en"]),
        modelo=ModeloInfo(m["id"], m["algoritmo"], _fecha(m["datos_hasta"]), _instante(m["publicado_en"])) if m else None,
        predicciones=[
            FilaPrediccion(
                p["producto_id"], p["nombre"], _fecha(p["fecha"]), float(p["p50"]), float(p["p90"]), p["metodo"], p["motivo"]
            )
            for p in f["predicciones"]
        ],
    )


def _no_disponible(operacion: str, motivo: str) -> ErrorApi:
    logger.error("La API de resultados falló en %s: %s", operacion, motivo)
    return ErrorApi(503, "ERR_BD_NO_DISPONIBLE", "La base de datos no está disponible.")


def _texto(valor: Any) -> str:
    if isinstance(valor, (date, datetime)):
        return valor.isoformat()
    return str(valor)  # UUID


def _fecha(valor: str | None) -> date | None:
    return date.fromisoformat(valor) if valor else None


def _instante(valor: str | None) -> datetime | None:
    return datetime.fromisoformat(valor) if valor else None
