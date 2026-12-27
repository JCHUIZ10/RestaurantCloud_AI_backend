"""Conexión a la base propia del servicio."""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from uuid import UUID

from pymysql import converters
from pymysql.constants import FIELD_TYPE

from sqlalchemy import Connection, Engine, create_engine, text

from app.config import get_settings


@lru_cache
def get_engine() -> Engine:
    return crear_motor(get_settings().database_url)


def crear_motor(url: str) -> Engine:
    """Motor de MySQL: UUID como texto y fechas con zona, guardadas en UTC (como `timestamptz`)."""
    conversiones = dict(converters.conversions)
    conversiones[UUID] = lambda valor, mapping=None: converters.escape_str(str(valor))
    conversiones[datetime] = lambda valor, mapping=None: converters.escape_datetime(
        valor.astimezone(UTC).replace(tzinfo=None) if valor.tzinfo else valor
    )
    for tipo in (FIELD_TYPE.TIMESTAMP, FIELD_TYPE.DATETIME):
        conversiones[tipo] = _fecha_utc
    return create_engine(
        url,
        pool_pre_ping=True,
        isolation_level="READ COMMITTED",
        connect_args={"conv": conversiones, "init_command": "SET time_zone = '+00:00'"},
    )


def _fecha_utc(texto: str) -> datetime | None:
    valor = converters.convert_datetime(texto)
    return valor.replace(tzinfo=UTC) if isinstance(valor, datetime) else None


@contextmanager
def transaccion() -> Iterator[Connection]:
    """Una conexión con una sola transacción: confirma al salir sin error y deshace si hay una excepción.

    Se usa dentro del endpoint y no como dependencia con `yield`: así el commit ocurre antes de
    que se envíe la respuesta, y el emisor nunca recibe un 202 de un evento que no se guardó.
    """
    with get_engine().connect() as conexion:
        bloqueos: list[str] = conexion.info.setdefault("bloqueos", [])
        try:
            with conexion.begin():
                yield conexion
        finally:
            # Los bloqueos con nombre de MySQL son de la sesión: se sueltan ya confirmada la transacción.
            while bloqueos:
                conexion.execute(text("SELECT RELEASE_LOCK(:clave)"), {"clave": bloqueos.pop()})
            conexion.commit()
