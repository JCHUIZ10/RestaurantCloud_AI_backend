<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Operaciones que antes eran funciones y triggers de PostgreSQL (fn_*). Con MySQL viven en la
 * aplicación: cada una corre en una transacción y bloquea sus filas con FOR UPDATE.
 */
final class FuncionesBd
{
    /** Siguiente correlativo de una serie, nunca menor que el máximo ya emitido en la sede. */
    public static function siguienteCorrelativo(string $localId, string $tipo, string $serie): int
    {
        return DB::transaction(function () use ($localId, $tipo, $serie): int {
            $consulta = fn () => DB::table('comprobante_serie')
                ->where('local_id', $localId)->where('tipo_comprobante', $tipo)->where('serie', $serie);

            $fila = $consulta()->where('activo', true)->lockForUpdate()->first();
            if (! $fila) {
                throw new RuntimeException("ERR_SERIE_NO_ENCONTRADA: Serie {$serie} de tipo {$tipo} no activa para sede {$localId}");
            }

            $emitido = (int) DB::table('comprobante')->where('local_id', $localId)->where('serie', $serie)->max('correlativo');
            $siguiente = max((int) $fila->correlativo_actual, $emitido) + 1;
            $consulta()->update(['correlativo_actual' => $siguiente, 'updated_at' => now()]);

            return $siguiente;
        });
    }

    /** Número de recibo de la suscripción (RS-00000001) según el correlativo del pago. */
    public static function numerarRecibo(string $pagoId): void
    {
        $correlativo = (string) DB::table('pago')->where('id', $pagoId)->value('correlativo');
        DB::table('pago')->where('id', $pagoId)
            ->update(['numero_recibo' => 'RS-'.str_pad($correlativo, 8, '0', STR_PAD_LEFT)]);
    }

    /** PROMO-AAAA-NNN, correlativo por sede y año. */
    public static function codigoPromocion(string $localId): string
    {
        // Serializa dos altas simultáneas de la misma sede.
        DB::table('local')->where('id', $localId)->lockForUpdate()->first(['id']);

        $prefijo = 'PROMO-'.now()->format('Y').'-';
        $mayor = DB::table('promocion')->where('local_id', $localId)->where('codigo', 'like', $prefijo.'%')
            ->pluck('codigo')
            ->map(fn (string $codigo): int => (int) substr($codigo, strlen($prefijo)))
            ->max();

        return $prefijo.str_pad((string) (((int) $mayor) + 1), 3, '0', STR_PAD_LEFT);
    }

    /** @return array<string, mixed> */
    public static function ajustarStock(string $insumoId, string $localId, string $usuarioId, float $stockNuevo, string $motivo, ?string $notas): array
    {
        return DB::transaction(function () use ($insumoId, $localId, $usuarioId, $stockNuevo, $motivo, $notas): array {
            $insumo = DB::table('insumo')->where('id', $insumoId)->where('local_id', $localId)->lockForUpdate()->first();
            if (! $insumo) {
                throw new RuntimeException("ERR_INSUMO_NO_ENCONTRADO: Insumo {$insumoId} no existe en sede {$localId}");
            }
            if ($stockNuevo < 0) {
                throw new RuntimeException('ERR_STOCK_NEGATIVO: El stock físico no puede ser menor a 0');
            }

            $stockNuevo = round($stockNuevo, 3);
            $anterior = (float) $insumo->stock_actual;
            $diferencia = round($stockNuevo - $anterior, 3);
            $estado = match (true) {
                $stockNuevo == 0.0 => 'agotado',
                $insumo->estado === 'agotado' && $stockNuevo > 0 => 'activo',
                default => $insumo->estado,
            };

            $auditoriaId = self::auditar($localId, $insumoId, $usuarioId, $anterior, $stockNuevo, $diferencia, $motivo, $notas);
            DB::table('insumo')->where('id', $insumoId)->update(['stock_actual' => $stockNuevo, 'estado' => $estado, 'updated_at' => now()]);

            $platos = [];
            $pedidos = [];
            if ($stockNuevo == 0.0) {
                $platos = self::agotarPlatos($insumoId, null);

                $items = DB::table('pedido_item as pit')
                    ->join('producto_insumo as pi', 'pi.producto_id', '=', 'pit.producto_id')
                    ->join('pedido as ped', 'ped.id', '=', 'pit.pedido_id')
                    ->join('mesa as m', 'm.id', '=', 'ped.mesa_id')
                    ->join('producto as p', 'p.id', '=', 'pit.producto_id')
                    ->where('pi.insumo_id', $insumoId)
                    ->where('pit.estado', 'en_cola')
                    ->where('ped.local_id', $localId)
                    ->lockForUpdate()
                    ->get(['pit.id', 'ped.id as pedido_id', 'm.numero as mesa', 'p.nombre as producto', 'ped.mozo_id']);

                if ($items->isNotEmpty()) {
                    DB::table('pedido_item')->whereIn('id', $items->pluck('id')->all())
                        ->update(['estado' => 'no_disponible', 'updated_at' => now()]);
                }

                $pedidos = $items->map(fn (object $i): array => [
                    'pedido_id' => $i->pedido_id,
                    'mesa' => $i->mesa,
                    'producto' => $i->producto,
                    'mozo_id' => $i->mozo_id,
                    'alerta_emitida' => true,
                ])->all();
            }

            return [
                'insumo_id' => $insumoId,
                'nombre' => $insumo->nombre,
                'stock_anterior' => $anterior,
                'stock_nuevo' => $stockNuevo,
                'diferencia' => $diferencia,
                'estado_resultante' => $estado,
                'auditoria_id' => $auditoriaId,
                'platos_bloqueados_en_carta' => $platos,
                'pedidos_en_cola_observados' => $pedidos,
                'mensaje' => sprintf('Stock de "%s" ajustado de %.3f a %.3f (Dif: %.3f).', $insumo->nombre, $anterior, $stockNuevo, $diferencia),
            ];
        });
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    public static function guardarReceta(string $productoId, string $localId, array $items): array
    {
        return DB::transaction(function () use ($productoId, $localId, $items): array {
            $producto = DB::table('producto')->where('id', $productoId)->where('local_id', $localId)->lockForUpdate()->first();
            if (! $producto) {
                throw new RuntimeException("ERR_PRODUCTO_NO_ENCONTRADO: El producto {$productoId} no existe en la sede {$localId}");
            }

            DB::table('producto_insumo')->where('producto_id', $productoId)->delete();

            foreach ($items as $item) {
                $insumoId = (string) $item['insumo_id'];
                $valido = DB::table('insumo')->where('id', $insumoId)->where('local_id', $localId)->where('estado', '!=', 'inactivo')->exists();
                if (! $valido) {
                    throw new RuntimeException("ERR_INSUMO_INVALIDO: El insumo {$insumoId} no pertenece a la sede o está inactivo");
                }
                if ((float) $item['cantidad_descuenta'] <= 0) {
                    throw new RuntimeException("ERR_DOSIS_INVALIDA: La dosis a descontar debe ser mayor a 0 para el insumo {$insumoId}");
                }

                DB::table('producto_insumo')->insert([
                    'producto_id' => $productoId,
                    'insumo_id' => $insumoId,
                    'modo_calculo' => $item['modo_calculo'] ?? 'exacto',
                    'rendimiento_platos' => ($item['rendimiento_platos'] ?? '') === '' ? null : $item['rendimiento_platos'],
                    'cantidad_descuenta' => $item['cantidad_descuenta'],
                ]);
            }

            $receta = DB::table('producto_insumo as pi')->join('insumo as i', 'i.id', '=', 'pi.insumo_id')
                ->where('pi.producto_id', $productoId)
                ->get(['pi.cantidad_descuenta', 'i.costo_unitario', 'i.stock_actual', 'i.estado']);

            $costo = round($receta->sum(fn (object $r): float => (float) $r->cantidad_descuenta * (float) $r->costo_unitario), 2);
            $precio = (float) $producto->precio;
            $margen = $precio > 0 ? round((($precio - $costo) / $precio) * 100, 1) : 0.0;

            $disponibilidad = $producto->disponibilidad;
            $motivo = $producto->motivo_agotado;
            if ($receta->contains(fn (object $r): bool => (float) $r->stock_actual <= 0 || $r->estado === 'agotado')) {
                $disponibilidad = 'agotado';
                $motivo = 'quiebre_stock_receta';
            } elseif ($disponibilidad === 'agotado' && $motivo === 'quiebre_stock_receta') {
                $disponibilidad = 'disponible';
                $motivo = null;
            }

            DB::table('producto')->where('id', $productoId)->update([
                'costo_estandar' => $costo,
                'disponibilidad' => $disponibilidad,
                'motivo_agotado' => $motivo,
                'updated_at' => now(),
            ]);

            return [
                'producto_id' => $productoId,
                'nombre' => $producto->nombre,
                'costo_teorico' => $costo,
                'margen_bruto_pct' => $margen,
                'disponibilidad' => $disponibilidad,
                'motivo_agotado' => $motivo,
                'total_ingredientes' => count($items),
                'mensaje' => sprintf('Receta de "%s" guardada exitosamente (%d ingredientes).', $producto->nombre, count($items)),
            ];
        });
    }

    /** @return array<string, mixed> */
    public static function capacidadReceta(string $productoId, string $localId): array
    {
        if (! DB::table('producto')->where('id', $productoId)->where('local_id', $localId)->exists()) {
            throw new RuntimeException("ERR_PRODUCTO_NO_ENCONTRADO: El producto {$productoId} no existe en la sede {$localId}");
        }

        $detalles = DB::table('producto_insumo as pi')->join('insumo as i', 'i.id', '=', 'pi.insumo_id')
            ->where('pi.producto_id', $productoId)
            ->get(['pi.insumo_id', 'i.nombre', 'i.stock_actual', 'i.unidad_medida', 'pi.cantidad_descuenta'])
            ->map(function (object $r): array {
                $dosis = (float) $r->cantidad_descuenta;

                return [
                    'insumo_id' => $r->insumo_id,
                    'insumo_nombre' => $r->nombre,
                    'stock_actual' => (float) $r->stock_actual,
                    'unidad_medida' => $r->unidad_medida,
                    'cantidad_descuenta' => $dosis,
                    'platos_posibles' => $dosis > 0 ? (int) floor(round((float) $r->stock_actual / $dosis, 6)) : 0,
                    'es_cuello_botella' => false,
                ];
            })
            ->sortBy('platos_posibles')->values()->all();

        if ($detalles === []) {
            return [
                'capacidad_maxima_platos' => 0,
                'insumo_cuello_botella_id' => null,
                'insumo_cuello_botella_nombre' => 'Sin receta asignada',
                'detalles' => [],
            ];
        }

        $detalles[0]['es_cuello_botella'] = true;

        return [
            'capacidad_maxima_platos' => $detalles[0]['platos_posibles'],
            'insumo_cuello_botella_id' => $detalles[0]['insumo_id'],
            'insumo_cuello_botella_nombre' => $detalles[0]['insumo_nombre'],
            'detalles' => $detalles,
        ];
    }

    /** @return array<string, mixed> */
    public static function descontarReceta(string $pedidoItemId, ?string $usuarioId): array
    {
        return DB::transaction(function () use ($pedidoItemId, $usuarioId): array {
            $item = self::bloquearItem($pedidoItemId);
            if ($item->stock_descontado) {
                return [
                    'pedido_item_id' => $pedidoItemId,
                    'descontado' => false,
                    'ya_descontado' => true,
                    'mensaje' => 'El stock de este ítem ya fue descontado previamente.',
                    'insumos_descontados' => [],
                    'quiebres_generados' => [],
                ];
            }

            $pedido = DB::table('pedido')->where('id', $item->pedido_id)->first(['local_id', 'numero_comanda']);
            $producto = (string) DB::table('producto')->where('id', $item->producto_id)->value('nombre');

            $descontados = [];
            $platos = [];
            $inconsistencias = 0;

            foreach (self::recetaDe($item->producto_id) as $ingrediente) {
                $insumo = self::bloquearInsumo($ingrediente->insumo_id, $pedido->local_id);
                if (! $insumo) {
                    continue;
                }

                [$dosis, $consumo] = self::consumo($ingrediente, $item->cantidad);
                $anterior = (float) $insumo->stock_actual;
                $falta = $anterior < $consumo;

                // No bloquea la cocina: si no alcanza, el stock queda en 0 y se deja constancia.
                if ($falta) {
                    $inconsistencias++;
                    $nuevo = 0.0;
                    self::auditar($pedido->local_id, $insumo->id, $usuarioId, $anterior, 0.0, -$anterior, 'inconsistencia_cocina', sprintf(
                        'Inconsistencia en cocina: Plato "%s" (Comanda #%s) requería %.3f %s pero solo había %.3f',
                        $producto, $pedido->numero_comanda, $consumo, $insumo->unidad_medida, $anterior,
                    ));
                } else {
                    $nuevo = round($anterior - $consumo, 3);
                }

                DB::table('insumo')->where('id', $insumo->id)->update([
                    'stock_actual' => $nuevo,
                    'estado' => $nuevo <= 0 ? 'agotado' : $insumo->estado,
                    'updated_at' => now(),
                ]);

                if ($nuevo <= 0) {
                    foreach (self::agotarPlatos($insumo->id, $pedido->local_id) as $plato) {
                        $platos[] = $plato + ['insumo_agotado' => $insumo->nombre];
                    }
                }

                $descontados[] = [
                    'insumo_id' => $insumo->id,
                    'insumo_nombre' => $insumo->nombre,
                    'unidad_medida' => $insumo->unidad_medida,
                    'dosis' => $dosis,
                    'cantidad_item' => (int) $item->cantidad,
                    'consumo_total' => $consumo,
                    'stock_anterior' => $anterior,
                    'stock_nuevo' => $nuevo,
                    'hubo_inconsistencia' => $falta,
                ];
            }

            DB::table('pedido_item')->where('id', $pedidoItemId)->update(['stock_descontado' => true, 'updated_at' => now()]);

            return [
                'pedido_item_id' => $pedidoItemId,
                'descontado' => true,
                'ya_descontado' => false,
                'producto_nombre' => $producto,
                'cantidad' => (int) $item->cantidad,
                'insumos_descontados' => $descontados,
                'inconsistencias' => $inconsistencias,
                'quiebres_generados' => $platos,
                'mensaje' => sprintf('Receta de "%s" descontada exitosamente (%d insumos procesados).', $producto, count($descontados)),
            ];
        });
    }

    /** @return array<string, mixed> */
    public static function revertirReceta(string $pedidoItemId, ?string $usuarioId): array
    {
        return DB::transaction(function () use ($pedidoItemId): array {
            $item = self::bloquearItem($pedidoItemId);
            if (! $item->stock_descontado) {
                return [
                    'pedido_item_id' => $pedidoItemId,
                    'revertido' => false,
                    'no_descontado' => true,
                    'mensaje' => 'El stock de este ítem no estaba descontado.',
                    'insumos_restituidos' => [],
                    'platos_reactivados' => [],
                ];
            }

            [$producto, $restituidos, $platos] = self::restituir($item, null);
            DB::table('pedido_item')->where('id', $pedidoItemId)->update(['stock_descontado' => false, 'updated_at' => now()]);

            return [
                'pedido_item_id' => $pedidoItemId,
                'revertido' => true,
                'producto_nombre' => $producto,
                'insumos_restituidos' => $restituidos,
                'platos_reactivados' => $platos,
                'mensaje' => sprintf('Receta de "%s" restituida exitosamente (%d insumos devueltos a bodega).', $producto, count($restituidos)),
            ];
        });
    }

    /** @return array<string, mixed> */
    public static function reingresarItemSellado(string $pedidoItemId, string $usuarioId, ?string $motivo): array
    {
        return DB::transaction(function () use ($pedidoItemId, $usuarioId, $motivo): array {
            $item = self::bloquearItem($pedidoItemId);
            if (! $item->stock_descontado) {
                return [
                    'pedido_item_id' => $pedidoItemId,
                    'reingresado' => false,
                    'no_descontado' => true,
                    'mensaje' => 'El stock de este ítem no estaba descontado previamente.',
                    'insumos_restituidos' => [],
                    'platos_reactivados' => [],
                ];
            }

            [$producto, $restituidos, $platos] = self::restituir($item, [$usuarioId, $motivo ?? 'Restitución asistida de ítem sellado']);
            DB::table('pedido_item')->where('id', $pedidoItemId)
                ->update(['stock_descontado' => false, 'es_merma' => false, 'updated_at' => now()]);

            return [
                'pedido_item_id' => $pedidoItemId,
                'reingresado' => true,
                'producto_nombre' => $producto,
                'cantidad' => (int) $item->cantidad,
                'insumos_restituidos' => $restituidos,
                'platos_reactivados' => $platos,
                'mensaje' => sprintf('Ítem sellado "%s" reingresado a bodega exitosamente (%d insumos devueltos).', $producto, count($restituidos)),
            ];
        });
    }

    /** @return array<string, mixed> */
    public static function anularCompra(string $fichaId, string $usuarioId, ?string $motivo): array
    {
        if ($motivo === null || mb_strlen(trim($motivo)) < 5) {
            throw new RuntimeException('ERR_VALIDACION: Debe ingresar un motivo de anulación válido (mínimo 5 caracteres).');
        }

        return DB::transaction(function () use ($fichaId, $usuarioId, $motivo): array {
            $ficha = DB::table('ficha_compra')->where('id', $fichaId)->lockForUpdate()->first();
            if (! $ficha) {
                throw new RuntimeException("ERR_FICHA_NO_ENCONTRADA: Ficha de compra {$fichaId} no existe.");
            }
            if ($ficha->estado === 'anulada') {
                throw new RuntimeException('ERR_FICHA_YA_ANULADA: La ficha de compra ya se encuentra anulada.');
            }

            $insumos = [];
            $platos = [];
            $deficitTotal = 0.0;

            $detalle = DB::table('ficha_compra_detalle')->where('ficha_compra_id', $fichaId)->orderBy('id')->get(['insumo_id', 'cantidad']);
            foreach ($detalle as $linea) {
                $insumo = DB::table('insumo')->where('id', $linea->insumo_id)->lockForUpdate()->first();
                $cantidad = (float) $linea->cantidad;
                $anterior = (float) $insumo->stock_actual;
                $nuevo = round(max(0.0, $anterior - $cantidad), 3);
                $deficit = round(max(0.0, $cantidad - $anterior), 3);
                $deficitTotal += $deficit;

                DB::table('insumo')->where('id', $insumo->id)->update([
                    'stock_actual' => $nuevo,
                    'estado' => $nuevo <= 0 ? 'agotado' : $insumo->estado,
                    'updated_at' => now(),
                ]);

                self::auditar($ficha->local_id, $insumo->id, $usuarioId, $anterior, $nuevo, round($nuevo - $anterior, 3), 'conteo_fisico_inventario', sprintf(
                    'Anulación Compra #%s. Deducción física con piso 0. Cantidad compra: %.3f %s. Stock anterior: %.3f. Déficit cocina absorbido: %.3f %s. Motivo: %s',
                    $ficha->numero_comprobante, $cantidad, $insumo->unidad_medida, $anterior, $deficit, $insumo->unidad_medida, $motivo,
                ));

                $enQuiebre = $nuevo <= (float) $insumo->stock_minimo;
                if ($enQuiebre) {
                    $afectados = DB::table('producto_insumo as pi')->join('producto as p', 'p.id', '=', 'pi.producto_id')
                        ->where('pi.insumo_id', $insumo->id)
                        ->where('p.disponibilidad', 'disponible')
                        ->where('pi.cantidad_descuenta', '>', $nuevo)
                        ->distinct()->get(['p.id', 'p.nombre']);

                    foreach ($afectados as $plato) {
                        DB::table('producto')->where('id', $plato->id)->update(['disponibilidad' => 'agotado', 'updated_at' => now()]);
                        $platos[] = ['producto_id' => $plato->id, 'producto_nombre' => $plato->nombre, 'insumo_critico' => $insumo->nombre];
                    }
                }

                $insumos[] = [
                    'insumo_id' => $insumo->id,
                    'insumo_nombre' => $insumo->nombre,
                    'unidad_medida' => $insumo->unidad_medida,
                    'stock_anterior' => $anterior,
                    'stock_nuevo' => $nuevo,
                    'cantidad_a_restar' => $cantidad,
                    'deficit_consumido' => $deficit,
                    'quedara_en_quiebre' => $enQuiebre,
                ];
            }

            DB::table('ficha_compra')->where('id', $fichaId)->update([
                'estado' => 'anulada',
                'motivo_anulacion' => $motivo,
                'anulado_por' => $usuarioId,
                'anulado_at' => now(),
            ]);

            return [
                'ok' => true,
                'ficha_id' => $fichaId,
                'numero_comprobante' => $ficha->numero_comprobante,
                'estado' => 'anulada',
                'motivo_anulacion' => $motivo,
                'total_deficit_consumido' => round($deficitTotal, 3),
                'insumos_afectados' => $insumos,
                'platos_agotados' => $platos,
            ];
        });
    }

    private static function auditar(string $localId, string $insumoId, ?string $usuarioId, float $anterior, float $nuevo, float $diferencia, string $motivo, ?string $notas): string
    {
        $id = Identificador::ordenado();
        DB::table('auditoria_stock_ajuste')->insert([
            'id' => $id,
            'local_id' => $localId,
            'insumo_id' => $insumoId,
            'usuario_id' => $usuarioId,
            'stock_anterior' => $anterior,
            'stock_nuevo' => $nuevo,
            'diferencia' => $diferencia,
            'motivo' => $motivo,
            'notas' => $notas,
            'created_at' => now(),
        ]);

        return $id;
    }

    /**
     * Apaga en la carta los platos disponibles que usan el insumo.
     *
     * @return list<array{id: string, nombre: string}>
     */
    private static function agotarPlatos(string $insumoId, ?string $localId): array
    {
        $platos = DB::table('producto as p')->join('producto_insumo as pi', 'pi.producto_id', '=', 'p.id')
            ->where('pi.insumo_id', $insumoId)
            ->where('p.disponibilidad', 'disponible')
            ->when($localId, fn ($q) => $q->where('p.local_id', $localId))
            ->lockForUpdate()
            ->get(['p.id', 'p.nombre']);

        if ($platos->isNotEmpty()) {
            DB::table('producto')->whereIn('id', $platos->pluck('id')->all())->update([
                'disponibilidad' => 'agotado',
                'motivo_agotado' => 'quiebre_stock_receta',
                'updated_at' => now(),
            ]);
        }

        return $platos->map(fn (object $p): array => ['id' => $p->id, 'nombre' => $p->nombre])->all();
    }

    private static function bloquearItem(string $pedidoItemId): object
    {
        return DB::table('pedido_item')->where('id', $pedidoItemId)->lockForUpdate()->first()
            ?? throw new RuntimeException("ERR_PEDIDO_ITEM_NO_ENCONTRADO: Ítem de pedido {$pedidoItemId} no existe");
    }

    private static function bloquearInsumo(string $insumoId, string $localId): ?object
    {
        return DB::table('insumo')->where('id', $insumoId)->where('local_id', $localId)->lockForUpdate()->first();
    }

    /** @return iterable<object> */
    private static function recetaDe(string $productoId): iterable
    {
        return DB::table('producto_insumo')->where('producto_id', $productoId)->orderBy('insumo_id')
            ->get(['insumo_id', 'modo_calculo', 'rendimiento_platos', 'cantidad_descuenta']);
    }

    /** @return array{float, float} dosis por plato y consumo total del ítem */
    private static function consumo(object $ingrediente, int|string $cantidad): array
    {
        $dosis = $ingrediente->modo_calculo === 'rendimiento' && (float) $ingrediente->rendimiento_platos > 0
            ? round(1 / (float) $ingrediente->rendimiento_platos, 5)
            : (float) $ingrediente->cantidad_descuenta;

        return [$dosis, round($dosis * (int) $cantidad, 3)];
    }

    /**
     * Devuelve a bodega lo consumido por un ítem y reactiva los platos que vuelven a tener stock.
     *
     * @param  array{string, string}|null  $asiento  usuario y motivo, si el reingreso deja auditoría
     * @return array{string, list<array<string, mixed>>, list<array{id: string, nombre: string}>}
     */
    private static function restituir(object $item, ?array $asiento): array
    {
        $pedido = DB::table('pedido')->where('id', $item->pedido_id)->first(['local_id', 'numero_comanda']);
        $producto = (string) DB::table('producto')->where('id', $item->producto_id)->value('nombre');

        $restituidos = [];
        $platos = [];

        foreach (self::recetaDe($item->producto_id) as $ingrediente) {
            $insumo = self::bloquearInsumo($ingrediente->insumo_id, $pedido->local_id);
            if (! $insumo) {
                continue;
            }

            [, $consumo] = self::consumo($ingrediente, $item->cantidad);
            $anterior = (float) $insumo->stock_actual;
            $nuevo = round($anterior + $consumo, 3);
            $vuelve = $insumo->estado === 'agotado' && $nuevo > 0;

            DB::table('insumo')->where('id', $insumo->id)->update([
                'stock_actual' => $nuevo,
                'estado' => $vuelve ? 'activo' : $insumo->estado,
                'updated_at' => now(),
            ]);

            $auditoria = [];
            if ($asiento !== null) {
                [$usuarioId, $motivo] = $asiento;
                $auditoria = ['auditoria_id' => self::auditar($pedido->local_id, $insumo->id, $usuarioId, $anterior, $nuevo, $consumo, 'ingreso_manual', sprintf(
                    'Reingreso de ítem sellado: %d x "%s" (Comanda #%s). Motivo: %s',
                    $item->cantidad, $producto, $pedido->numero_comanda, $motivo,
                ))];
            }

            if ($vuelve) {
                $reactivables = DB::table('producto as p')
                    ->where('p.local_id', $pedido->local_id)
                    ->where('p.disponibilidad', 'agotado')
                    ->where('p.motivo_agotado', 'quiebre_stock_receta')
                    ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('producto_insumo as pi2')
                        ->join('insumo as i2', 'i2.id', '=', 'pi2.insumo_id')
                        ->whereColumn('pi2.producto_id', 'p.id')
                        ->where(fn ($w) => $w->where('i2.stock_actual', '<=', 0)->orWhere('i2.estado', 'agotado')))
                    ->get(['p.id', 'p.nombre']);

                if ($reactivables->isNotEmpty()) {
                    DB::table('producto')->whereIn('id', $reactivables->pluck('id')->all())
                        ->update(['disponibilidad' => 'disponible', 'motivo_agotado' => null, 'updated_at' => now()]);
                    foreach ($reactivables as $p) {
                        $platos[] = ['id' => $p->id, 'nombre' => $p->nombre];
                    }
                }
            }

            $restituidos[] = [
                'insumo_id' => $insumo->id,
                'insumo_nombre' => $insumo->nombre,
                'unidad_medida' => $insumo->unidad_medida,
                'consumo_revertido' => $consumo,
                'stock_anterior' => $anterior,
                'stock_nuevo' => $nuevo,
            ] + $auditoria;
        }

        return [$producto, $restituidos, $platos];
    }
}
