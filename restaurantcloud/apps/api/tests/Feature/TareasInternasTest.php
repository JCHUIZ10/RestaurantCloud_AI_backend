<?php

namespace Tests\Feature;

use Tests\TestCase;

class TareasInternasTest extends TestCase
{
    public function test_sin_token_configurado_la_ruta_no_existe(): void
    {
        config(['app.tareas_token' => null]);
        $this->postJson('/api/v1/interno/tareas', [], ['X-Tareas-Token' => ''])->assertNotFound();
    }

    public function test_exige_el_token_correcto(): void
    {
        config(['app.tareas_token' => 'secreto']);
        $this->postJson('/api/v1/interno/tareas')->assertNotFound();
        $this->postJson('/api/v1/interno/tareas', [], ['X-Tareas-Token' => 'otro'])->assertNotFound();
        $this->postJson('/api/v1/interno/tareas', [], ['X-Tareas-Token' => 'secreto'])->assertOk()->assertJsonPath('datos.ejecutado', true);
    }
}
