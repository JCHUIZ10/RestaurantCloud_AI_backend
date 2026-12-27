<?php

namespace Tests\Unit;

use App\Support\AlmacenClaves;
use PHPUnit\Framework\TestCase;

class AlmacenClavesTest extends TestCase
{
    private string $ruta;

    private AlmacenClaves $almacen;

    protected function setUp(): void
    {
        $this->ruta = tempnam(sys_get_temp_dir(), 'claves');
        $this->almacen = new AlmacenClaves($this->ruta);
    }

    protected function tearDown(): void
    {
        unset($this->almacen);
        array_map('unlink', glob($this->ruta.'*') ?: []);
    }

    public function test_guarda_lee_y_borra(): void
    {
        $this->assertNull($this->almacen->get('a'));
        $this->almacen->setex('a', 60, '{"x":1}');
        $this->assertSame('{"x":1}', $this->almacen->get('a'));
        $this->almacen->set('b', 'dos');
        $this->assertSame(2, $this->almacen->del(['a', 'b', 'c']));
        $this->assertNull($this->almacen->get('a'));
    }

    public function test_lo_vencido_no_existe(): void
    {
        $this->almacen->setex('a', -1, 'x');
        $this->assertNull($this->almacen->get('a'));
        $this->assertSame(-2, $this->almacen->ttl('a'));
        $this->assertFalse($this->almacen->expire('a', 60));
        $this->assertNull($this->almacen->getdel('a'));
    }

    public function test_set_nx_solo_escribe_si_no_existe_o_vencio(): void
    {
        $this->assertTrue($this->almacen->set('k', '1', 'EX', 60, 'NX'));
        $this->assertFalse($this->almacen->set('k', '2', 'EX', 60, 'NX'));
        $this->assertSame('1', $this->almacen->get('k'));
        $this->almacen->setex('k', -1, '1');
        $this->assertTrue($this->almacen->set('k', '3', 'EX', 60, 'NX'));
        $this->assertSame('3', $this->almacen->get('k'));
    }

    public function test_incr_conserva_el_vencimiento_y_reinicia_lo_vencido(): void
    {
        $this->assertSame(1, $this->almacen->incr('n'));
        $this->assertSame(-1, $this->almacen->ttl('n'));
        $this->almacen->expire('n', 50);
        $this->assertSame(2, $this->almacen->incr('n'));
        $this->assertEqualsWithDelta(50, $this->almacen->ttl('n'), 2);
        $this->almacen->setex('n', -1, '9');
        $this->assertSame(1, $this->almacen->incr('n'));
    }

    public function test_getdel_entrega_una_sola_vez(): void
    {
        $this->almacen->setex('t', 60, 'correo');
        $this->assertSame('correo', $this->almacen->getdel('t'));
        $this->assertNull($this->almacen->getdel('t'));
    }

    public function test_conjuntos(): void
    {
        $this->almacen->zadd('z', 1, 'p');
        $this->almacen->zadd('z', 2, 'p');
        $this->assertSame(1, $this->almacen->zrem('z', 'p'));
        $this->assertSame(0, $this->almacen->zrem('z', 'p'));
    }
}
