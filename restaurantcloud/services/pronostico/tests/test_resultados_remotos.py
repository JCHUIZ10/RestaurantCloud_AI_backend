"""El adaptador de la API privada del núcleo contra un servidor simulado: firma, traducción y fallos."""

import json
from datetime import date, datetime, timezone

import httpx
import pytest
from pydantic import ValidationError

from app.adaptadores.remoto.resultados import (
    ClienteResultados,
    RegistroEjecucionesRemoto,
    RegistroModelosRemoto,
    SondaBdRemota,
)
from app.aplicacion.puertos import SolicitudYaCompletada
from app.aplicacion.tipos import FilaPrediccion, NuevaEjecucion
from app.config import Settings
from app.soporte.firma import calcular_firma
from app.soporte.respuestas import ErrorApi

SECRETO = "secreto-de-resultados"
ID = "00000000-0000-4000-8000-000000000001"


def _cliente(manejador) -> ClienteResultados:
    return ClienteResultados("http://nucleo/api/v1/interno/pronostico", SECRETO, 5, transport=httpx.MockTransport(manejador))


def _responde(estado: int, datos=None):
    return lambda s: httpx.Response(estado, json={"exito": estado == 200, "datos": datos})


def _ejecucion() -> NuevaEjecucion:
    return NuevaEjecucion(
        id=ID, solicitud_id=ID, empresa_id=ID, local_id=ID, solicitada_por=ID, modelo_version_id=None,
        version_rc_pronostico="0.1.0", jornada_actual=date(2026, 11, 20), fecha_inicio=date(2026, 11, 21), horizonte_dias=1,
        datos_desde=None, datos_hasta=None, huella_datos=None, calendario={}, datos_actualizados_hasta=datetime(2026, 11, 20, tzinfo=timezone.utc),
        estado="completada", error=None, duracion_ms=5,
        predicciones=[FilaPrediccion(ID, "Ají de gallina", date(2026, 11, 21), 1.5, 2.0, "modelo", None)],
    )


def test_firma_el_cuerpo_exacto_y_manda_fechas_y_calendario_como_texto():
    visto = {}

    def manejador(solicitud):
        visto["cuerpo"], visto["cabeceras"] = solicitud.content, solicitud.headers
        return httpx.Response(200, json={"exito": True, "datos": None})

    RegistroEjecucionesRemoto(_cliente(manejador)).guardar(_ejecucion())

    assert visto["cabeceras"]["x-firma"] == calcular_firma(visto["cabeceras"]["x-timestamp"], visto["cuerpo"], SECRETO)
    enviado = json.loads(visto["cuerpo"])
    assert enviado["operacion"] == "guardar_ejecucion"
    assert enviado["datos"]["calendario"] == "{}"
    assert enviado["datos"]["datos_actualizados_hasta"] == "2026-11-20T00:00:00+00:00"
    assert enviado["datos"]["predicciones"] == [
        {"producto_id": ID, "nombre": "Ají de gallina", "fecha": "2026-11-21", "p50": 1.5, "p90": 2.0, "metodo": "modelo", "motivo": None}
    ]


def test_un_409_al_guardar_es_solicitud_ya_completada():
    with pytest.raises(SolicitudYaCompletada):
        RegistroEjecucionesRemoto(_cliente(_responde(409))).guardar(_ejecucion())


def test_lo_que_no_existe_es_none():
    assert RegistroEjecucionesRemoto(_cliente(_responde(200))).buscar_completada(ID) is None
    assert RegistroModelosRemoto(_cliente(_responde(200))).vigente(ID) is None


@pytest.mark.parametrize("estado", [401, 404, 422, 500, 503])
def test_cualquier_otro_estado_equivale_a_no_tener_base(estado):
    with pytest.raises(ErrorApi) as error:
        RegistroEjecucionesRemoto(_cliente(_responde(estado))).buscar_completada(ID)
    assert (error.value.status, error.value.codigo) == (503, "ERR_BD_NO_DISPONIBLE")


def test_un_fallo_de_red_o_una_pagina_html_equivalen_a_no_tener_base():
    def sin_red(_):
        raise httpx.ConnectError("sin ruta")

    for manejador in (sin_red, lambda s: httpx.Response(200, content=b"<html>")):
        cliente = _cliente(manejador)
        assert SondaBdRemota(cliente).responde() is False
        with pytest.raises(ErrorApi):
            RegistroModelosRemoto(cliente).vigente(ID)


def test_la_sonda_responde_si_la_base_esta_bien():
    assert SondaBdRemota(_cliente(_responde(200, {"bd": "ok"}))).responde() is True


@pytest.mark.parametrize(
    "bases",
    [
        {"database_url": None},
        {"database_url": "mysql+pymysql://x", "resultados_url": "http://x", "resultados_secreto": "s"},
        {"database_url": None, "resultados_url": "http://x"},
    ],
)
def test_la_configuracion_exige_una_sola_base(bases):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, secreto_interno="s", modelos_repositorio="file:///x", analitica_url="http://x", analitica_secreto="s", **bases)
