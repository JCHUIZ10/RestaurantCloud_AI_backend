"""Conexión a la base propia del servicio."""

from datetime import UTC, datetime
from functools import lru_cache
from uuid import UUID

from pymysql import converters
from pymysql.constants import FIELD_TYPE

from sqlalchemy import Engine, create_engine, text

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


class SondaBdSql:
    """SondaBd: un `SELECT 1` con la conexión del servicio."""

    def __init__(self, engine: Engine):
        self._engine = engine

    def responde(self) -> bool:
        try:
            with self._engine.connect() as conexion:
                conexion.execute(text("SELECT 1"))
            return True
        except Exception:  # noqa: BLE001 - cualquier fallo de conexión significa "no responde"
            return False
