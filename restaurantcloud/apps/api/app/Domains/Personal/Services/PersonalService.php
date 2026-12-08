<?php

namespace App\Domains\Personal\Services;

use App\Domains\Auth\Services\RevocacionSesiones;
use App\Domains\Personal\Exceptions\DesactivacionPersonalException;
use App\Support\Identificador;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class PersonalService
{
    private const ROLES_OPERATIVOS = ['mozo', 'cocina', 'cajero'];

    /** Pedidos que todavía tienen a alguien atendiendo la mesa. */
    private const ESTADOS_PEDIDO_ABIERTO = ['borrador', 'enviado', 'cuenta_pedida'];

    public function __construct(private RevocacionSesiones $revocacion) {}

    public function listado(string $empresaId, string $localId, array $filtros): array
    {
        $pagina = max(1, (int) ($filtros['pagina'] ?? 1));
        $limite = min(50, max(1, (int) ($filtros['limite'] ?? 10)));
        $consulta = DB::table('usuario')
            ->where('empresa_id', $empresaId)
            ->where('local_id', $localId)
            ->whereIn('rol', self::ROLES_OPERATIVOS);

        if (($filtros['rol'] ?? 'todos') !== 'todos') {
            $consulta->where('rol', $filtros['rol']);
        }
        if (($filtros['estado'] ?? 'todos') !== 'todos') {
            $consulta->where('estado', $filtros['estado']);
        }
        if ($busqueda = trim((string) ($filtros['busqueda'] ?? ''))) {
            $consulta->where(function ($query) use ($busqueda): void {
                $query->whereRaw('LOWER(nombre) LIKE LOWER(?)', ["%{$busqueda}%"])
                    ->orWhereRaw('LOWER(correo) LIKE LOWER(?)', ["%{$busqueda}%"])
                    ->orWhere('telefono', 'like', "%{$busqueda}%");
            });
        }

        $total = $consulta->count();
        $totalPaginas = max(1, (int) ceil($total / $limite));
        $pagina = min($pagina, $totalPaginas);
        $filas = $consulta
            ->orderBy('nombre')
            ->forPage($pagina, $limite)
            ->get();
        $ids = $filas->pluck('id')->all();
        $mesasPorMozo = DB::table('pedido')
            ->where('local_id', $localId)
            ->whereIn('mozo_id', $ids)
            ->whereIn('estado', self::ESTADOS_PEDIDO_ABIERTO)
            ->groupBy('mozo_id')
            ->selectRaw('mozo_id, COUNT(DISTINCT mesa_id)::int AS total')
            ->pluck('total', 'mozo_id');
        $cajerosConCaja = DB::table('caja')
            ->where('local_id', $localId)
            ->where('estado', 'abierta')
            ->whereIn('cajero_id', $ids)
            ->pluck('cajero_id')
            ->flip();
        $empleados = $filas
            ->map(fn ($usuario) => $this->mapear(
                $usuario,
                (int) ($mesasPorMozo[$usuario->id] ?? 0),
                $cajerosConCaja->has($usuario->id),
            ))
            ->all();

        return [
            'empleados' => $empleados,
            'metricas' => $this->metricas($empresaId, $localId),
            'paginacion' => [
                'total' => $total,
                'pagina' => $pagina,
                'limite' => $limite,
                'total_paginas' => $totalPaginas,
            ],
        ];
    }

    public function crear(string $empresaId, string $localId, array $data): array
    {
        return DB::transaction(function () use ($empresaId, $localId, $data): array {
            $this->asegurarCupo($localId);
            $correo = strtolower(trim($data['correo']));
            if (DB::table('usuario')
                ->where('empresa_id', $empresaId)
                ->whereRaw('LOWER(correo) = LOWER(?)', [$correo])
                ->exists()
            ) {
                throw new \DomainException("El correo \"{$correo}\" ya está registrado en la empresa.");
            }

            $passwordTemporal = 'Rc@'.Str::upper(Str::random(10));
            $id = Identificador::ordenado();
            DB::table('usuario')->insert([
                'id' => $id,
                'empresa_id' => $empresaId,
                'local_id' => $localId,
                'nombre' => trim($data['nombre']),
                'correo' => $correo,
                'password_hash' => Hash::make($passwordTemporal),
                'telefono' => trim($data['telefono']),
                'rol' => $data['rol'],
                'estado' => 'activo',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $this->detalle($id, $localId, $passwordTemporal);
        });
    }

    public function actualizar(string $id, string $localId, array $data): ?array
    {
        $actualizado = DB::table('usuario')
            ->where('id', $id)
            ->where('local_id', $localId)
            ->whereIn('rol', self::ROLES_OPERATIVOS)
            ->update([
                'nombre' => trim($data['nombre']),
                'telefono' => trim($data['telefono']),
                'rol' => $data['rol'],
                'updated_at' => now(),
            ]);

        return $actualizado ? $this->detalle($id, $localId) : null;
    }

    public function reactivar(string $id, string $empresaId, string $localId): ?array
    {
        return DB::transaction(function () use ($id, $localId): ?array {
            $usuario = DB::table('usuario')
                ->where('id', $id)
                ->where('local_id', $localId)
                ->whereIn('rol', self::ROLES_OPERATIVOS)
                ->lockForUpdate()
                ->first();

            if (! $usuario) {
                return null;
            }

            if ($usuario->estado !== 'activo') {
                $this->asegurarCupo($localId);
                DB::table('usuario')->where('id', $id)->update([
                    'estado' => 'activo',
                    'updated_at' => now(),
                ]);
            }

            return $this->detalle($id, $localId);
        });
    }

    /**
     * Qué impide o condiciona desactivar al colaborador: una caja abierta bloquea; mesas abiertas exigen un sustituto.
     *
     * @return array<string, mixed>|null
     */
    public function precheckDesactivacion(string $id, string $localId): ?array
    {
        $usuario = $this->operativo($id, $localId)->first();

        if (! $usuario) {
            return null;
        }

        $caja = $this->cajaAbierta($id, $localId);
        $mesas = $this->mesasAbiertas($id, $localId);

        return [
            'usuario_id' => $usuario->id,
            'nombre' => $usuario->nombre,
            'rol' => $usuario->rol,
            'mesas_activas_pendientes' => $caja ? [] : $mesas,
            'caja_abierta_pendiente' => $caja ? [
                'caja_id' => $caja->id,
                'nombre_caja' => "Turno #{$caja->correlativo}",
                'apertura_fecha' => Carbon::parse($caja->fecha_apertura)->setTimezone(config('app.timezone'))->format('d/m H:i'),
                'monto_apertura' => (float) $caja->monto_apertura,
            ] : null,
            'puede_desactivar_directo' => ! $caja && $mesas === [],
            'requiere_reasignacion' => ! $caja && $mesas !== [],
            'mozos_sustitutos' => $mesas === [] ? [] : $this->mozosSustitutos($id, $localId),
            'mensaje_advertencia' => match (true) {
                (bool) $caja => 'Tiene una caja abierta con dinero a su cargo. Debe cerrarse antes de desactivarlo.',
                $mesas !== [] => 'Tiene mesas abiertas. Pásalas a otro mozo antes de desactivarlo.',
                default => null,
            },
        ];
    }

    /**
     * Desactiva al colaborador en una sola transacción: pasa sus pedidos abiertos al sustituto, lo marca
     * inactivo, deja constancia en la auditoría y revoca sus sesiones. Si la revocación falla, no se desactiva.
     *
     * @param  array{motivo: string, mozo_sustituto_id?: string|null}  $data
     * @return array{exito: bool, mensaje: string, mesas_reasignadas: int}|null
     *
     * @throws DesactivacionPersonalException
     */
    public function desactivar(string $id, string $empresaId, string $localId, string $administradorId, array $data): ?array
    {
        return DB::transaction(function () use ($id, $empresaId, $localId, $administradorId, $data): ?array {
            $usuario = $this->operativo($id, $localId)->lockForUpdate()->first();

            if (! $usuario) {
                return null;
            }

            if ($usuario->estado === 'inactivo') {
                throw new DesactivacionPersonalException('ERR_EMPLEADO_YA_INACTIVO', "{$usuario->nombre} ya está desactivado.");
            }

            if ($this->cajaAbierta($id, $localId)) {
                throw new DesactivacionPersonalException(
                    'ERR_CAJA_ABIERTA_BLOQUEO',
                    'Tiene una caja abierta con dinero a su cargo. Ciérrala desde Caja antes de desactivarlo.',
                );
            }

            $pedidos = DB::table('pedido')
                ->where('local_id', $localId)
                ->where('mozo_id', $id)
                ->whereIn('estado', self::ESTADOS_PEDIDO_ABIERTO)
                ->lockForUpdate()
                ->get(['id', 'mesa_id']);

            $sustituto = null;
            if ($pedidos->isNotEmpty()) {
                $sustituto = $this->sustitutoValido($data['mozo_sustituto_id'] ?? null, $id, $localId);

                DB::table('pedido')->whereIn('id', $pedidos->pluck('id'))->update([
                    'mozo_id' => $sustituto->id,
                    'updated_at' => now(),
                ]);
            }

            DB::table('usuario')->where('id', $id)->update([
                'estado' => 'inactivo',
                'updated_at' => now(),
            ]);

            $mesasReasignadas = $pedidos->pluck('mesa_id')->unique()->count();

            DB::table('log_auditoria')->insert([
                'id' => Identificador::ordenado(),
                'empresa_id' => $empresaId,
                'local_id' => $localId,
                'usuario_id' => $administradorId,
                'accion' => 'personal.desactivado',
                'entidad_tipo' => 'usuario',
                'entidad_id' => $id,
                'detalle' => json_encode([
                    'nombre' => $usuario->nombre,
                    'rol' => $usuario->rol,
                    'estado_anterior' => $usuario->estado,
                    'motivo' => $data['motivo'],
                    'mozo_sustituto_id' => $sustituto?->id,
                    'mozo_sustituto_nombre' => $sustituto?->nombre,
                    'pedidos_reasignados' => $pedidos->pluck('id')->all(),
                    'mesas_reasignadas' => $mesasReasignadas,
                ], JSON_UNESCAPED_UNICODE),
                'fecha' => now(),
            ]);

            $this->revocacion->revocar($id);

            return [
                'exito' => true,
                'mensaje' => $sustituto
                    ? "{$usuario->nombre} ya no tiene acceso. Sus mesas pasaron a {$sustituto->nombre}."
                    : "{$usuario->nombre} ya no tiene acceso.",
                'mesas_reasignadas' => $mesasReasignadas,
            ];
        });
    }

    public function resetPassword(string $id, string $localId): ?array
    {
        $usuario = DB::table('usuario')
            ->where('id', $id)
            ->where('local_id', $localId)
            ->whereIn('rol', self::ROLES_OPERATIVOS)
            ->first();

        if (! $usuario) {
            return null;
        }

        $passwordTemporal = 'Rc@'.Str::upper(Str::random(10));
        DB::table('usuario')->where('id', $id)->update([
            'password_hash' => Hash::make($passwordTemporal),
            'updated_at' => now(),
        ]);

        return [
            'usuario_id' => $usuario->id,
            'nombre' => $usuario->nombre,
            'correo' => $usuario->correo,
            'password_temporal' => $passwordTemporal,
            'enlace_whatsapp_link' => $this->whatsApp(
                $usuario->telefono,
                $usuario->nombre,
                $usuario->correo,
                $passwordTemporal,
            ),
        ];
    }

    private function operativo(string $id, string $localId): Builder
    {
        return DB::table('usuario')
            ->where('id', $id)
            ->where('local_id', $localId)
            ->whereIn('rol', self::ROLES_OPERATIVOS);
    }

    private function cajaAbierta(string $usuarioId, string $localId): ?object
    {
        return DB::table('caja')
            ->where('local_id', $localId)
            ->where('cajero_id', $usuarioId)
            ->where('estado', 'abierta')
            ->first(['id', 'correlativo', 'fecha_apertura', 'monto_apertura']);
    }

    /**
     * Mesas con pedidos abiertos del mozo, con lo consumido hasta ahora.
     *
     * @return array<int, array{mesa_id: string, mesa_codigo: string, piso_nombre: string, comanda_codigo: string, monto_actual: float, minutos_activa: int}>
     */
    private function mesasAbiertas(string $mozoId, string $localId): array
    {
        $pedidos = DB::table('pedido as p')
            ->join('mesa as m', 'm.id', '=', 'p.mesa_id')
            ->join('piso as pi', 'pi.id', '=', 'm.piso_id')
            ->leftJoin('pedido_item as i', function ($join): void {
                $join->on('i.pedido_id', '=', 'p.id')->whereNotIn('i.estado', ['anulado', 'no_disponible']);
            })
            ->where('p.local_id', $localId)
            ->where('p.mozo_id', $mozoId)
            ->whereIn('p.estado', self::ESTADOS_PEDIDO_ABIERTO)
            ->groupBy('p.id', 'p.numero_comanda', 'p.created_at', 'm.id', 'm.numero', 'pi.nombre')
            ->orderBy('p.created_at')
            ->selectRaw('p.numero_comanda, p.created_at, m.id AS mesa_id, m.numero AS mesa_numero, pi.nombre AS piso_nombre, COALESCE(SUM(i.cantidad * i.precio_unitario), 0) AS monto')
            ->get();

        return $pedidos
            ->groupBy('mesa_id')
            ->map(function (Collection $deLaMesa): array {
                $primero = $deLaMesa->first();

                return [
                    'mesa_id' => $primero->mesa_id,
                    'mesa_codigo' => "Mesa {$primero->mesa_numero}",
                    'piso_nombre' => $primero->piso_nombre,
                    'comanda_codigo' => $deLaMesa->map(fn (object $pedido): string => "#{$pedido->numero_comanda}")->implode(', '),
                    'monto_actual' => round((float) $deLaMesa->sum('monto'), 2),
                    'minutos_activa' => (int) Carbon::parse($primero->created_at)->diffInMinutes(now(), true),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Mozos activos de la sede que pueden recibir las mesas, con cuántas atienden ya.
     *
     * @return array<int, array{id: string, nombre: string, mesas_activas_count: int}>
     */
    private function mozosSustitutos(string $excluirId, string $localId): array
    {
        return DB::table('usuario as u')
            ->leftJoin('pedido as p', function ($join): void {
                $join->on('p.mozo_id', '=', 'u.id')->whereIn('p.estado', self::ESTADOS_PEDIDO_ABIERTO);
            })
            ->where('u.local_id', $localId)
            ->where('u.rol', 'mozo')
            ->where('u.estado', 'activo')
            ->where('u.id', '!=', $excluirId)
            ->groupBy('u.id', 'u.nombre')
            ->orderBy('u.nombre')
            ->selectRaw('u.id, u.nombre, COUNT(DISTINCT p.mesa_id)::int AS mesas_activas_count')
            ->get()
            ->map(fn (object $mozo): array => [
                'id' => $mozo->id,
                'nombre' => $mozo->nombre,
                'mesas_activas_count' => (int) $mozo->mesas_activas_count,
            ])
            ->all();
    }

    /** El sustituto se bloquea para que no lo desactiven mientras recibe las mesas. */
    private function sustitutoValido(?string $sustitutoId, string $desactivadoId, string $localId): object
    {
        if (! $sustitutoId) {
            throw new DesactivacionPersonalException(
                'ERR_MOZO_SUSTITUTO_REQUERIDO',
                'Tiene mesas abiertas: elige a qué mozo pasárselas.',
                422,
            );
        }

        $sustituto = DB::table('usuario')
            ->where('id', $sustitutoId)
            ->where('id', '!=', $desactivadoId)
            ->where('local_id', $localId)
            ->where('rol', 'mozo')
            ->where('estado', 'activo')
            ->lockForUpdate()
            ->first(['id', 'nombre']);

        if (! $sustituto) {
            throw new DesactivacionPersonalException(
                'ERR_SUSTITUTO_INVALIDO',
                'El mozo elegido no está activo en esta sede. Elige otro.',
                422,
            );
        }

        return $sustituto;
    }

    private function detalle(string $id, string $localId, ?string $passwordTemporal = null): array
    {
        $usuario = DB::table('usuario')
            ->where('id', $id)
            ->where('local_id', $localId)
            ->first();
        $detalle = $this->mapear($usuario);

        if ($passwordTemporal) {
            $detalle['password_temporal'] = $passwordTemporal;
            $detalle['enlace_whatsapp_link'] = $this->whatsApp(
                $usuario->telefono,
                $usuario->nombre,
                $usuario->correo,
                $passwordTemporal,
            );
        }

        return $detalle;
    }

    private function metricas(string $empresaId, string $localId): array
    {
        $plan = DB::table('empresa as e')
            ->join('plan as p', 'p.id', '=', 'e.plan_id')
            ->where('e.id', $empresaId)
            ->select('p.nombre', 'p.max_usuarios')
            ->first();

        $usuariosActivosLocal = DB::table('usuario')
            ->where('local_id', $localId)
            ->where('estado', 'activo')
            ->where('rol', '!=', 'propietario')
            ->count();

        $porRol = DB::table('usuario')
            ->where('empresa_id', $empresaId)
            ->where('local_id', $localId)
            ->where('estado', 'activo')
            ->whereIn('rol', self::ROLES_OPERATIVOS)
            ->selectRaw(<<<'SQL'
                COUNT(*)::int as total,
                COUNT(*) FILTER (WHERE rol = 'mozo')::int as mozos,
                COUNT(*) FILTER (WHERE rol = 'cocina')::int as cocina,
                COUNT(*) FILTER (WHERE rol = 'cajero')::int as cajeros
                SQL)
            ->first();

        $maximo = (int) $plan->max_usuarios;

        return [
            'total_empleados' => (int) $porRol->total,
            'max_usuarios_plan' => $maximo,
            'cupos_disponibles' => max(0, $maximo - $usuariosActivosLocal),
            'mozos_activos' => (int) $porRol->mozos,
            'cocina_activos' => (int) $porRol->cocina,
            'cajeros_activos' => (int) $porRol->cajeros,
            'plan_nombre' => $plan->nombre,
            'porcentaje_ocupacion' => $maximo
                ? (int) round(($usuariosActivosLocal / $maximo) * 100)
                : 0,
        ];
    }

    /** El cupo de personal es por sede: se bloquea la fila del local para serializar las altas. */
    private function asegurarCupo(string $localId): void
    {
        $plan = DB::table('local as l')
            ->join('empresa as e', 'e.id', '=', 'l.empresa_id')
            ->join('plan as p', 'p.id', '=', 'e.plan_id')
            ->where('l.id', $localId)
            ->select('p.max_usuarios')
            ->lockForUpdate()
            ->first();
        $activos = DB::table('usuario')
            ->where('local_id', $localId)
            ->where('estado', 'activo')
            ->where('rol', '!=', 'propietario')
            ->count();

        if ($activos >= $plan->max_usuarios) {
            throw new \OverflowException("Se alcanzó el límite de {$plan->max_usuarios} personas activas por sede del plan.");
        }
    }

    private function mapear(object $usuario, int $mesasActivas = 0, bool $tieneCajaAbierta = false): array
    {
        return [
            'id' => $usuario->id,
            'local_id' => $usuario->local_id,
            'nombre' => $usuario->nombre,
            'correo' => $usuario->correo,
            'telefono' => $usuario->telefono ?? '',
            'rol' => $usuario->rol,
            'estado' => $usuario->estado,
            'ultimo_login' => $usuario->ultimo_login,
            'created_at' => $usuario->created_at,
            'mesas_activas_count' => $mesasActivas,
            'tiene_caja_abierta' => $tieneCajaAbierta,
        ];
    }

    private function whatsApp(?string $telefono, string $nombre, string $correo, string $password): string
    {
        $numero = preg_replace('/\D/', '', $telefono ?? '');
        $numero = str_starts_with($numero, '51') ? $numero : "51{$numero}";
        $texto = "Hola {$nombre}. Acceso RestaurantCloud AI: usuario {$correo}, clave provisional {$password}.";

        return 'https://wa.me/'.$numero.'?text='.rawurlencode($texto);
    }
}
