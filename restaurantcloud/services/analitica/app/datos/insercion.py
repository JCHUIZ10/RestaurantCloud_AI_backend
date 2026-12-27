"""Inserción idempotente en MySQL."""

from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

CLAVE_DUPLICADA = 1062


def insertar_si_no_existe(conexion: Connection, sentencia: str, parametros: dict) -> bool:
    """Inserta la fila. Devuelve False si su clave ya existía; cualquier otro error se propaga.

    En MySQL una clave duplicada solo deshace la sentencia, no la transacción. No se usa INSERT IGNORE
    porque también silencia datos inválidos.
    """
    try:
        conexion.execute(text(sentencia), parametros)
    except IntegrityError as error:
        if error.orig.args[0] != CLAVE_DUPLICADA:
            raise
        return False
    return True
