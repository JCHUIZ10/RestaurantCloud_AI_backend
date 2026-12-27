"""Consultas de la serie de ventas diarias por producto."""

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Connection, bindparam, text


@dataclass
class PuntoDeSerie:
    fecha: date
    unidades: int
    ingreso: Decimal


@dataclass
class SerieDeProducto:
    producto_id: UUID
    nombre: str
    categoria_nombre: str | None
    primera_venta: date
    serie: list[PuntoDeSerie] = field(default_factory=list)


def ventas_diarias(
    conexion: Connection,
    empresa_id: UUID,
    local_id: UUID,
    desde: date,
    hasta: date,
    producto_ids: list[UUID] | None,
) -> list[SerieDeProducto]:
    """Serie continua por producto: cada jornada entre su primera venta (o `desde`) y `hasta`.

    Las jornadas sin ventas salen con 0, de modo que el modelo no tiene que rellenar huecos.
    Las ventas anuladas ya están descontadas del agregado.
    """
    filtro_productos = "AND producto_id IN :producto_ids" if producto_ids else ""
    consulta = text(
        f"""
        SELECT producto_id, nombre, categoria_nombre, primera_venta
        FROM producto_visto
        WHERE empresa_id = :empresa_id AND local_id = :local_id
          AND primera_venta <= :hasta
          {filtro_productos}
        ORDER BY nombre, producto_id
        """
    )
    parametros = {"empresa_id": empresa_id, "local_id": local_id, "hasta": hasta}
    if producto_ids:
        consulta = consulta.bindparams(bindparam("producto_ids", expanding=True))
        parametros["producto_ids"] = producto_ids
    productos = conexion.execute(consulta, parametros).all()

    vendidas = {
        (fila.producto_id, fila.fecha_operativa): (fila.unidades, fila.ingreso)
        for fila in conexion.execute(
            text(
                """
                SELECT producto_id, fecha_operativa, unidades, ingreso
                FROM venta_diaria_producto
                WHERE local_id = :local_id AND empresa_id = :empresa_id
                  AND fecha_operativa BETWEEN :desde AND :hasta
                """
            ),
            {"empresa_id": empresa_id, "local_id": local_id, "desde": desde, "hasta": hasta},
        )
    }

    series: list[SerieDeProducto] = []
    for fila in productos:
        serie = SerieDeProducto(fila.producto_id, fila.nombre, fila.categoria_nombre, fila.primera_venta)
        dia = max(fila.primera_venta, desde)
        while dia <= hasta:
            unidades, ingreso = vendidas.get((fila.producto_id, dia), (0, Decimal(0)))
            serie.serie.append(PuntoDeSerie(dia, unidades, ingreso))
            dia += timedelta(days=1)
        if serie.serie:
            series.append(serie)
    return series


def ultimo_evento_en(conexion: Connection, empresa_id: UUID, local_id: UUID) -> datetime | None:
    """Cuándo llegó la última venta del local: indica qué tan al día están los datos."""
    return conexion.execute(
        text("SELECT max(recibido_en) FROM venta WHERE empresa_id = :empresa_id AND local_id = :local_id"),
        {"empresa_id": empresa_id, "local_id": local_id},
    ).scalar_one()
