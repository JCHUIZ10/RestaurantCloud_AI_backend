<?php

namespace App\Http\Controllers\Api;

use App\Domains\Auth\Exceptions\RecuperacionPasswordException;
use App\Domains\Auth\Services\RecuperacionPasswordService;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RecuperacionPasswordController extends Controller
{
    public function __construct(private RecuperacionPasswordService $recuperacion) {}

    /**
     * POST /api/v1/auth/password/solicitar-otp
     */
    public function solicitarOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'correo' => ['required', 'string', 'email', 'max:100'],
        ]);

        return $this->responder(function () use ($request, $validated): array {
            $this->recuperacion->solicitar($validated['correo'], (string) $request->ip());

            return [
                'mensaje' => 'Si el correo está registrado, recibirás un código de verificación en breve.',
                'correo_enmascarado' => $this->enmascarar($validated['correo']),
                'expira_en_segundos' => RecuperacionPasswordService::TTL_CODIGO_SEGUNDOS,
                'cooldown_reenvio_segundos' => RecuperacionPasswordService::COOLDOWN_SEGUNDOS,
            ];
        });
    }

    /**
     * POST /api/v1/auth/password/verificar-otp
     */
    public function verificarOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'correo' => ['required', 'string', 'email', 'max:100'],
            'otp' => ['required', 'string', 'digits:6'],
        ]);

        return $this->responder(fn (): array => [
            'reset_token' => $this->recuperacion->verificar($validated['correo'], $validated['otp']),
            'expira_en_segundos' => RecuperacionPasswordService::TTL_RESET_SEGUNDOS,
        ]);
    }

    /**
     * POST /api/v1/auth/password/restablecer
     */
    public function restablecer(Request $request): JsonResponse
    {
        // bcrypt ignora lo que pase de 72 bytes.
        $validated = $request->validate([
            'reset_token' => ['required', 'string', 'size:64'],
            'password' => ['required', 'string', 'min:8', 'max:72', 'confirmed'],
        ]);

        return $this->responder(function () use ($request, $validated): array {
            $this->recuperacion->restablecer($validated['reset_token'], $validated['password'], (string) $request->ip());

            return ['mensaje' => 'Tu contraseña ha sido actualizada. Ya puedes iniciar sesión.'];
        });
    }

    /**
     * @param  Closure(): array<string, mixed>  $accion
     */
    private function responder(Closure $accion): JsonResponse
    {
        try {
            return ApiResponse::ok($accion());
        } catch (RecuperacionPasswordException $e) {
            return ApiResponse::error($e->codigo, $e->getMessage(), $e->estadoHttp, $e->detalles);
        }
    }

    private function enmascarar(string $correo): string
    {
        [$usuario, $dominio] = explode('@', Str::lower(trim($correo)), 2);

        return Str::substr($usuario, 0, 1).'***'.(Str::length($usuario) > 1 ? Str::substr($usuario, -1) : '').'@'.$dominio;
    }
}
