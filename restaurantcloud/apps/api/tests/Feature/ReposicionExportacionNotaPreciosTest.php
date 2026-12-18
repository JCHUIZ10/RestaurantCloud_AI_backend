<?php

namespace Tests\Feature;

use App\Domains\Pronostico\Services\ReposicionExportacionService;
use ReflectionMethod;
use Tests\TestCase;
use ZipArchive;

class ReposicionExportacionNotaPreciosTest extends TestCase
{
    private const NOTA = 'Los precios son estimados';

    /**
     * @return list<array<string, mixed>>
     */
    private function reposicion(): array
    {
        return [[
            'id' => 'a',
            'insumo' => 'Limón',
            'unidad_medida' => 'kg',
            'stock_al_calcular' => 5.0,
            'cantidad_sugerida' => 40.0,
            'cantidad_final' => null,
            'estado' => 'pendiente',
            'costo_estimado' => 1120.0,
            'proveedor' => ['nombre' => 'Mercado', 'precio' => 28.0],
        ]];
    }

    public function test_el_excel_aclara_que_los_precios_son_estimados(): void
    {
        $archivo = (new ReposicionExportacionService)->xlsx($this->reposicion(), 'Aurea', 5, 'Admin');

        $zip = new ZipArchive;
        $this->assertTrue($zip->open($archivo['ruta']));
        $contenido = $zip->getFromName('xl/worksheets/sheet1.xml').($zip->getFromName('xl/sharedStrings.xml') ?: '');
        $zip->close();
        @unlink($archivo['ruta']);

        $this->assertStringContainsString(self::NOTA, $contenido);
    }

    public function test_el_pdf_aclara_que_los_precios_son_estimados(): void
    {
        $servicio = new ReposicionExportacionService;
        $html = (new ReflectionMethod($servicio, 'html'))->invoke($servicio, $servicio->agrupar($this->reposicion()), 'Aurea', 5, 'Admin', null);

        $this->assertStringContainsString(self::NOTA, $html);
        $this->assertNotSame('', $servicio->pdf($this->reposicion(), 'Aurea', 5, 'Admin')['contenido']);
    }
}
