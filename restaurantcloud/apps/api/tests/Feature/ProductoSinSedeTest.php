<?php

namespace Tests\Feature;

use App\Domains\Auth\Services\SesionService;
use App\Models\Usuario;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Un propietario sin sede elegida recibe un aviso claro al abrir la carta, no un error del servidor.
 */
class ProductoSinSedeTest extends TestCase
{
    private const LOCAL = '00000000-0000-4000-8000-000000000010';

    public function test_sin_sede_responde_que_falta_elegirla(): void
    {
        $this->withToken($this->tokenPropietario());
        $id = (string) Str::uuid();

        foreach ([
            ['GET', '/api/v1/admin/productos', []],
            ['GET', "/api/v1/admin/productos/{$id}", []],
            ['POST', '/api/v1/admin/productos', []],
            ['PATCH', "/api/v1/admin/productos/{$id}", []],
            ['PATCH', "/api/v1/admin/productos/{$id}/disponibilidad", ['disponibilidad' => 'agotado']],
            ['DELETE', "/api/v1/admin/productos/{$id}", []],
        ] as [$metodo, $ruta, $datos]) {
            $this->json($metodo, $ruta, $datos)
                ->assertStatus(422)
                ->assertJsonPath('errores.0.codigo', 'ERR_LOCAL_REQUERIDO');
        }
    }

    public function test_con_la_sede_en_la_cabecera_lista_los_productos(): void
    {
        $this->withToken($this->tokenPropietario())
            ->getJson('/api/v1/admin/productos', ['X-Local-Id' => self::LOCAL])
            ->assertOk();
    }

    private function tokenPropietario(): string
    {
        $propietario = Usuario::where('correo', 'propietario@aurea.local')->firstOrFail();

        return app(SesionService::class)->emitir($propietario, null)['token'];
    }
}
