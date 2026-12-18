<?php

namespace Tests\Unit;

use App\Domains\Pronostico\Services\ReposicionExportacionService;
use PHPUnit\Framework\TestCase;

class ReposicionExportacionSeleccionTest extends TestCase
{
    /**
     * @param  array<string, mixed>  $cambios
     * @return array<string, mixed>
     */
    private function linea(string $id, string $estado, array $cambios = []): array
    {
        return [
            'id' => $id,
            'insumo' => "Insumo {$id}",
            'unidad_medida' => 'kg',
            'stock_al_calcular' => 5.0,
            'cantidad_sugerida' => 40.0,
            'cantidad_final' => null,
            'estado' => $estado,
            'costo_estimado' => 1120.0,
            'proveedor' => ['nombre' => 'Mercado', 'precio' => 28.0],
            ...$cambios,
        ];
    }

    public function test_deja_solo_lo_elegido_y_recalcula_el_costo_con_la_cantidad_escrita(): void
    {
        $servicio = new ReposicionExportacionService;
        $reposicion = [$this->linea('a', 'pendiente'), $this->linea('b', 'pendiente'), $this->linea('c', 'pendiente')];

        $elegidas = $servicio->seleccionar($reposicion, ['a' => 30.0, 'c' => 12.5]);

        $this->assertSame(['a', 'c'], array_column($elegidas, 'id'));
        $this->assertSame([30.0, 12.5], array_column($elegidas, 'cantidad_final'));
        // 30 × 28 y 12,5 × 28
        $this->assertSame([840.0, 350.0], array_column($elegidas, 'costo_estimado'));
        $this->assertSame(['Mercado' => 2], array_map('count', $servicio->agrupar($elegidas)));
    }

    public function test_una_linea_ya_decidida_conserva_lo_guardado_aunque_se_envie_otra_cantidad(): void
    {
        $servicio = new ReposicionExportacionService;
        $decidida = $this->linea('a', 'ajustada', ['cantidad_final' => 25.0, 'costo_estimado' => 700.0]);

        $elegidas = $servicio->seleccionar([$decidida], ['a' => 99.0]);

        $this->assertSame(25.0, $elegidas[0]['cantidad_final']);
        $this->assertSame(700.0, $elegidas[0]['costo_estimado']);
    }

    public function test_sin_proveedor_no_hay_costo_y_con_cantidad_cero_o_descartada_no_entra_al_archivo(): void
    {
        $servicio = new ReposicionExportacionService;
        $reposicion = [
            $this->linea('a', 'pendiente', ['proveedor' => null]),
            $this->linea('b', 'pendiente'),
            $this->linea('c', 'descartada'),
        ];

        $elegidas = $servicio->seleccionar($reposicion, ['a' => 4.0, 'b' => 0.0, 'c' => 10.0]);

        $this->assertSame(0.0, $elegidas[0]['costo_estimado']);
        $this->assertSame(['Sin proveedor registrado' => 1], array_map('count', $servicio->agrupar($elegidas)));
    }

    public function test_el_alcance_dice_cuantos_insumos_trae_el_archivo_de_los_que_tiene_la_prediccion(): void
    {
        $servicio = new ReposicionExportacionService;
        $elegidas = $servicio->seleccionar([$this->linea('a', 'pendiente'), $this->linea('b', 'pendiente')], ['a' => 3.0, 'b' => 0.0]);

        $this->assertSame('Lista elegida · 1 de 16 insumos', $servicio->alcance($elegidas, 16));
    }
}
