"""Registro de los eventos ya aplicados (idempotencia de la recepción)."""

from uuid import UUID

from sqlalchemy import Connection

from app.datos.insercion import insertar_si_no_existe


def registrar_evento_procesado(conexion: Connection, evento_id: UUID, tipo: str) -> bool:
    """Marca el evento como aplicado. Devuelve False si ya estaba registrado (duplicado).

    Debe ejecutarse en la misma transacción que aplica el evento: o se guardan ambas cosas o ninguna.
    """
    return insertar_si_no_existe(
        conexion,
        "INSERT INTO evento_procesado (evento_id, tipo) VALUES (:id, :tipo)",
        {"id": evento_id, "tipo": tipo},
    )
