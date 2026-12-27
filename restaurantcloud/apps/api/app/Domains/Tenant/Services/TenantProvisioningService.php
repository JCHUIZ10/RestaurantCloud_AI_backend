<?php

namespace App\Domains\Tenant\Services;

use App\Domains\Archivos\Services\TenantStorageService;
use App\Domains\Tenant\Exceptions\EnlaceActivacionException;
use App\Mail\ActivacionCuentaMail;
use App\Support\ContextoBd;
use App\Support\CorreoTransaccional;
use App\Support\FuncionesBd;
use App\Support\Identificador;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;

class TenantProvisioningService
{
    public function __construct(
        private TenantStorageService $tenantStorage,
        private LocalProvisioningService $localProvisioning,
    ) {}

    /**
     * Impide reutilizar la constancia bancaria de un pago exitoso ya registrado.
     *
     * Debe llamarse dentro de la transacción del alta: el bloqueo consultivo serializa
     * dos altas simultáneas con el mismo voucher hasta que la primera confirme o revierta.
     *
     * @throws \DomainException si el voucher ya respalda otro pago exitoso del mismo medio
     */
    private function asegurarVoucherNoUsado(string $origenPago, string $numeroOperacion): void
    {
        $numeroNormalizado = mb_strtolower($numeroOperacion);

        // Serializa las altas con voucher bloqueando siempre la misma fila.
        DB::table('plan')->orderBy('id')->limit(1)->lockForUpdate()->get(['id']);

        $yaUsado = DB::table('pago')
            ->where('estado', 'exitoso')
            ->where('origen_pago', $origenPago)
            ->whereRaw('LOWER(numero_operacion) = ?', [$numeroNormalizado])
            ->exists();

        if ($yaUsado) {
            throw new \DomainException("La operación {$numeroOperacion} ya fue usada para registrar otro pago. Verifica la constancia bancaria.");
        }
    }

    /**
     * Valida matemáticamente un RUC peruano según el algoritmo Módulo 11 de SUNAT.
     */
    public function validarRucModulo11(string $ruc): bool
    {
        $ruc = trim($ruc);
        if (! preg_match('/^[0-9]{11}$/', $ruc)) {
            return false;
        }

        // Prefijos válidos en Perú (10: Persona Natural con Negocio, 15/17: Extranjeros, 20: Persona Jurídica)
        $prefijo = substr($ruc, 0, 2);
        if (! in_array($prefijo, ['10', '15', '17', '20'], true)) {
            return false;
        }

        $factores = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
        $suma = 0;

        for ($i = 0; $i < 10; $i++) {
            $suma += ((int) $ruc[$i]) * $factores[$i];
        }

        $residuo = $suma % 11;
        $digitoVerificador = 11 - $residuo;

        if ($digitoVerificador === 10) {
            $digitoVerificador = 0;
        } elseif ($digitoVerificador === 11) {
            $digitoVerificador = 1;
        }

        return $digitoVerificador === (int) $ruc[10];
    }

    /**
     * Aprovisiona atómicamente una nueva empresa (CU-PROP-01).
     * Alcance estricto: Empresa, Suscripción, Usuario Propietario (local_id = NULL),
     * Registro de Pago y espacio en MinIO.
     * (Nota: Sedes, Pisos y Carta corresponden exclusivamente a CU-PROP-04).
     */
    public function provisionar(array $datos): array
    {
        $ruc = trim($datos['ruc']);
        $correo = strtolower(trim($datos['correo']));

        // 1. Validar formato y dígito verificador del RUC (permitir bypass solo si flag explícito de test)
        $esValidoRuc = $this->validarRucModulo11($ruc);
        $ignorarModulo11 = ! empty($datos['ignorar_modulo_11']);

        if (! $esValidoRuc && ! $ignorarModulo11) {
            throw new \InvalidArgumentException("El RUC {$ruc} no cumple con el algoritmo de verificación Módulo 11 de SUNAT.");
        }

        // 2. Transacción ACID para asegurar integridad referencial completa. Como sistema ante RLS: la
        //    empresa aún no existe (alta pública, comando de consola) y el RUC se valida entre todas.
        return ContextoBd::comoSistema(function () use ($datos, $ruc, $correo) {
            // Verificar unicidad de RUC
            $existeRuc = DB::table('empresa')->where('ruc', $ruc)->exists();
            if ($existeRuc) {
                throw new \DomainException("El RUC {$ruc} ya se encuentra registrado en RestaurantCloud.");
            }

            // Validar plan
            $planId = (int) $datos['plan_id'];
            $plan = DB::table('plan')->where('id', $planId)->where('activo', true)->first();
            if (! $plan) {
                throw new \OutOfBoundsException("El plan seleccionado (ID {$planId}) no existe o está inactivo.");
            }

            // A. Crear Empresa
            $empresaId = Identificador::ordenado();
            $tipoIdentidad = in_array($datos['tipo_identidad_fiscal'] ?? '', ['RUC_20', 'RUC_10'], true)
                ? $datos['tipo_identidad_fiscal']
                : (str_starts_with($ruc, '20') ? 'RUC_20' : 'RUC_10');

            DB::table('empresa')->insert([
                'id' => $empresaId,
                'razon_social' => trim($datos['razon_social']),
                'tipo_identidad_fiscal' => $tipoIdentidad,
                'ruc' => $ruc,
                'correo_contacto' => $correo,
                'telefono' => trim($datos['telefono'] ?? ''),
                'plan_id' => $planId,
                'estado' => 'activa',
                'origen_alta' => $datos['origen_alta'] ?? 'autoservicio_stripe',
                'nota_alta' => $datos['nota_alta'] ?? null,
                'stripe_customer_id' => $datos['stripe_customer_id'] ?? null,
                'fecha_registro' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // B. Crear Suscripción Inicial
            $suscripcionId = Identificador::ordenado();
            $ciclo = ($datos['ciclo_facturacion'] ?? 'mensual') === 'anual' ? 'anual' : 'mensual';
            $fechaInicio = now();
            $fechaFin = $ciclo === 'anual'
                ? now()->addYear()
                : now()->addMonth();

            DB::table('suscripcion')->insert([
                'id' => $suscripcionId,
                'empresa_id' => $empresaId,
                'plan_id' => $planId,
                'fecha_inicio' => $fechaInicio,
                'fecha_fin_periodo' => $fechaFin,
                'estado' => 'activa',
                'dias_gracia_restantes' => 5,
                'ciclo_facturacion' => $ciclo,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // Vincular última suscripción en empresa
            DB::table('empresa')->where('id', $empresaId)->update([
                'ultima_suscripcion_id' => $suscripcionId,
            ]);

            // C. Crear Usuario Propietario (Cuenta Corporativa: local_id = NULL)
            $usuarioId = Identificador::ordenado();
            DB::table('usuario')->insert([
                'id' => $usuarioId,
                'empresa_id' => $empresaId,
                'local_id' => null, // Administrador global de la empresa
                'nombre' => trim($datos['nombre_propietario']),
                'correo' => $correo,
                'password_hash' => $datos['password_hash'] ?? Hash::make($datos['password']),
                'telefono' => trim($datos['telefono'] ?? ''),
                'rol' => 'propietario',
                'estado' => 'activo',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // D. Registrar Pago Inicial
            $pagoId = Identificador::ordenado();
            $monto = (float) ($datos['monto_pagado'] ?? (
                ($datos['ciclo_facturacion'] ?? 'mensual') === 'anual'
                    ? $plan->precio_anual
                    : $plan->precio_mensual
            ));

            DB::table('pago')->insert([
                'id' => $pagoId,
                'empresa_id' => $empresaId,
                'suscripcion_id' => $suscripcionId,
                'plan_id' => $planId,
                'monto' => $monto,
                'fecha' => now(),
                'estado' => 'exitoso',
                'origen_pago' => $datos['origen_pago'] ?? 'stripe',
                'stripe_payment_id' => $datos['stripe_payment_id'] ?? null,
                'numero_operacion' => $datos['numero_operacion'] ?? null,
                'nota' => 'Cobro inicial por alta de suscripción en plataforma SaaS',
                'created_at' => now(),
            ]);
            FuncionesBd::numerarRecibo($pagoId);

            // E. Asignar Espacio en MinIO S3
            $this->tenantStorage->inicializarEspacioTenant($empresaId, [
                'ruc' => $ruc,
                'razon_social' => trim($datos['razon_social']),
                'plan_id' => $planId,
                'propietario_correo' => $correo,
                'origen' => $datos['origen_alta'] ?? 'autoservicio_stripe',
            ]);

            return [
                'empresa' => [
                    'id' => $empresaId,
                    'razon_social' => trim($datos['razon_social']),
                    'tipo_identidad_fiscal' => $tipoIdentidad,
                    'ruc' => $ruc,
                    'correo_contacto' => $correo,
                    'plan_id' => $planId,
                    'plan_nombre' => $plan->nombre,
                    'estado' => 'activa',
                    'stripe_customer_id' => $datos['stripe_customer_id'] ?? null,
                ],
                'suscripcion' => [
                    'id' => $suscripcionId,
                    'fecha_inicio' => $fechaInicio->toIso8601String(),
                    'fecha_fin_periodo' => $fechaFin->toIso8601String(),
                    'estado' => 'activa',
                    'dias_gracia_restantes' => 5,
                ],
                'usuario' => [
                    'id' => $usuarioId,
                    'nombre' => trim($datos['nombre_propietario']),
                    'correo' => $correo,
                    'rol' => 'propietario',
                    'local_id' => null,
                ],
                'pago' => [
                    'id' => $pagoId,
                    'numero_recibo' => DB::table('pago')->where('id', $pagoId)->value('numero_recibo'),
                    'monto' => $monto,
                    'estado' => 'exitoso',
                    'origen_pago' => $datos['origen_pago'] ?? 'stripe',
                    'stripe_payment_id' => $datos['stripe_payment_id'] ?? null,
                ],
            ];
        });
    }

    /**
     * Aprovisiona atómicamente una nueva empresa por Alta Manual B2B (CU-SAAS-01).
     * Alcance: Empresa, Local (Sede Principal), Suscripción, Usuario Propietario (pendiente_activacion),
     * Registro de Pago y Capability Token de 72 horas en Redis.
     * Con `tipo_alta = prueba` la suscripción queda marcada como prueba y no se registra ningún pago.
     */
    public function provisionarAltaManual(array $datos): array
    {
        $ruc = trim($datos['ruc'] ?? '');
        $correo = strtolower(trim($datos['propietario_email'] ?? ''));

        // 1. Validar formato y dígito verificador del RUC según Módulo 11 de SUNAT
        $esValidoRuc = $this->validarRucModulo11($ruc);
        $ignorarModulo11 = ! empty($datos['ignorar_modulo_11']);

        if (! $esValidoRuc && ! $ignorarModulo11) {
            throw new \InvalidArgumentException("El RUC {$ruc} no cumple con el algoritmo de verificación Módulo 11 de SUNAT.");
        }

        // Móvil peruano de 9 dígitos que inicia con 9 (mismo estándar que el wizard); se guarda como "+51 9XX XXX XXX"
        $telefono = $this->localProvisioning->normalizarTelefonoPeru($datos['propietario_telefono'] ?? null);

        $esPrueba = ($datos['tipo_alta'] ?? 'pagada') === 'prueba';

        // 2. Transacción ACID para asegurar integridad referencial completa
        $expiraEn = null;
        $finPrueba = null;
        $planNombre = '';

        // Como sistema ante RLS: el RUC y el correo se validan entre todas las empresas.
        $resultado = ContextoBd::comoSistema(function () use ($datos, $ruc, $correo, $telefono, $esPrueba, &$expiraEn, &$finPrueba, &$planNombre) {
            // Unicidad de RUC en empresa
            $existeRuc = DB::table('empresa')->where('ruc', $ruc)->exists();
            if ($existeRuc) {
                throw new \DomainException("El RUC {$ruc} ya se encuentra registrado en RestaurantCloud.");
            }

            // Unicidad de correo de usuario
            $existeCorreo = DB::table('usuario')->whereRaw('LOWER(correo) = LOWER(?)', [$correo])->exists();
            if ($existeCorreo) {
                throw new \DomainException("El correo {$correo} ya se encuentra registrado en el sistema.");
            }

            // Validar existencia de plan activo
            $planId = (int) ($datos['plan_id'] ?? 2);
            $plan = DB::table('plan')->where('id', $planId)->where('activo', true)->first();
            if (! $plan) {
                throw new \OutOfBoundsException("El plan seleccionado (ID {$planId}) no existe o está inactivo.");
            }
            $planNombre = $plan->nombre;

            if (! $esPrueba) {
                // Validar monto y respaldo económico
                $montoCobrado = (float) ($datos['monto_cobrado_pen'] ?? 0);
                if ($montoCobrado <= 0) {
                    throw new \InvalidArgumentException('No se admiten altas manuales sin respaldo económico. El monto debe ser mayor a 0.');
                }

                $numeroOperacion = trim((string) ($datos['numero_operacion'] ?? ''));
                if (empty($numeroOperacion)) {
                    throw new \InvalidArgumentException('El número de operación bancaria es obligatorio para asentar el pago.');
                }

                // Un mismo voucher no puede respaldar dos pagos exitosos del mismo medio
                $origenPago = $datos['origen_pago'] ?? 'transferencia_bancaria';
                $this->asegurarVoucherNoUsado($origenPago, $numeroOperacion);
            }

            // A. Crear Empresa
            $empresaId = Identificador::ordenado();
            $tipoIdentidad = in_array($datos['tipo_identidad_fiscal'] ?? '', ['RUC_20', 'RUC_10'], true)
                ? $datos['tipo_identidad_fiscal']
                : (str_starts_with($ruc, '20') ? 'RUC_20' : 'RUC_10');
            $codigoDisplay = 'EMP-'.strtoupper(substr($ruc, 2, 6));

            DB::table('empresa')->insert([
                'id' => $empresaId,
                'razon_social' => trim($datos['razon_social']),
                'tipo_identidad_fiscal' => $tipoIdentidad,
                'ruc' => $ruc,
                'correo_contacto' => $correo,
                'telefono' => $telefono,
                'plan_id' => $planId,
                'estado' => 'activa',
                'origen_alta' => 'manual_admin',
                'nota_alta' => $datos['nota_administrativa'] ?? 'Alta manual corporativa B2B',
                'fecha_registro' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // B. Crear Suscripción Inicial (Con 5 días de gracia reglamentarios)
            $suscripcionId = Identificador::ordenado();
            $ciclo = ($datos['ciclo_facturacion'] ?? 'anual') === 'anual' ? 'anual' : 'mensual';
            $fechaInicio = ! empty($datos['fecha_inicio']) ? Carbon::parse($datos['fecha_inicio']) : now();
            $fechaFin = ! empty($datos['fecha_fin_periodo'])
                ? Carbon::parse($datos['fecha_fin_periodo'])
                : ($ciclo === 'anual' ? (clone $fechaInicio)->addYear() : (clone $fechaInicio)->addMonth());

            // La prueba se ofrece «hasta el día X»: ese día cuenta completo
            if ($esPrueba) {
                $fechaFin = $fechaFin->copy()->endOfDay();
            }

            DB::table('suscripcion')->insert([
                'id' => $suscripcionId,
                'empresa_id' => $empresaId,
                'plan_id' => $planId,
                'fecha_inicio' => $fechaInicio,
                'fecha_fin_periodo' => $fechaFin,
                'estado' => 'activa',
                'dias_gracia_restantes' => 5,
                'ciclo_facturacion' => $ciclo,
                'es_prueba' => $esPrueba,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $finPrueba = $esPrueba ? $fechaFin : null;

            DB::table('empresa')->where('id', $empresaId)->update([
                'ultima_suscripcion_id' => $suscripcionId,
            ]);

            // C. Crear Usuario Propietario (Sin contraseña provisional: Capability Token)
            // Nota arquitectónica: No se crean sedes ficticias por defecto en el aprovisionamiento.
            // El titular registrará su primera sede real en la Consola del Propietario tras activar su cuenta.
            $usuarioId = Identificador::ordenado();
            $hashProvisional = Hash::make(Str::random(40));

            DB::table('usuario')->insert([
                'id' => $usuarioId,
                'empresa_id' => $empresaId,
                'local_id' => null, // Administrador global de la empresa
                'nombre' => trim($datos['propietario_nombre']),
                'correo' => $correo,
                'password_hash' => $hashProvisional,
                'telefono' => $telefono,
                'rol' => 'propietario',
                'estado' => 'pendiente_activacion',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $pagoId = null;

            if (! $esPrueba) {
                // E. Registrar Pago Inicial Verificado (PostgreSQL 16)
                $pagoId = Identificador::ordenado();
                $fechaOperacion = ! empty($datos['fecha_operacion']) ? Carbon::parse($datos['fecha_operacion']) : now();

                DB::table('pago')->insert([
                    'id' => $pagoId,
                    'empresa_id' => $empresaId,
                    'suscripcion_id' => $suscripcionId,
                    'plan_id' => $planId,
                    'monto' => $montoCobrado,
                    'fecha' => $fechaOperacion,
                    'estado' => 'exitoso',
                    'origen_pago' => $origenPago,
                    'numero_operacion' => $numeroOperacion,
                    'nota' => $datos['nota_administrativa'] ?? 'Alta manual corporativa B2B (sin nota de respaldo)',
                    'created_at' => now(),
                ]);
                FuncionesBd::numerarRecibo($pagoId);
            }

            // F. Inicializar Espacio en MinIO S3
            $this->tenantStorage->inicializarEspacioTenant($empresaId, [
                'ruc' => $ruc,
                'razon_social' => trim($datos['razon_social']),
                'plan_id' => $planId,
                'propietario_correo' => $correo,
                'origen' => 'manual_admin',
            ]);

            // G. Generar Capability Token de 72 horas en Redis (EX 259200)
            $token = Str::random(48);
            $expiraEn = now()->addHours(72)->toIso8601String();

            try {
                $payload = [
                    'usuario_id' => $usuarioId,
                    'empresa_id' => $empresaId,
                    'correo' => $correo,
                    'nombre' => trim($datos['propietario_nombre']),
                    'rol' => 'propietario',
                    'token' => $token,
                    'expira_en' => $expiraEn,
                ];

                Redis::setex("invitacion:admin:{$token}", 259200, json_encode($payload));
                Redis::setex("usuario:invitacion:{$usuarioId}", 259200, json_encode([
                    'token' => $token,
                    'expira_en' => $expiraEn,
                ]));
            } catch (\Throwable $e) {
                // Sin token en Redis el enlace no funcionaría: revertir el alta completa
                Log::error("No fue posible persistir el capability token en Redis: {$e->getMessage()}", ['exception' => $e]);

                throw new EnlaceActivacionException(previa: $e);
            }

            $frontendUrl = config('app.frontend_url');
            $urlActivacion = "{$frontendUrl}/activar-cuenta?token={$token}";

            return [
                'empresa_id' => $empresaId,
                'codigo_display' => $codigoDisplay,
                'usuario_id' => $usuarioId,
                'pago_id' => $pagoId,
                'mensaje' => "Empresa {$datos['razon_social']} registrada con éxito. ".($esPrueba
                    ? "Prueba gratuita hasta el {$fechaFin->format('d/m/Y')}."
                    : "Pago asentado bajo operación {$numeroOperacion}."),
                'invitacion_token' => $token,
                'invitacion_url' => $urlActivacion,
            ];
        });

        if ($finPrueba) {
            $otorgante = $datos['otorgado_por'] ?? 'sistema';
            Log::info("Prueba gratuita concedida a la empresa {$resultado['empresa_id']} hasta {$finPrueba->toDateString()} por el usuario {$otorgante}.");
        }

        // Si el envío falla el alta sigue en pie: la pantalla ofrece reintentar o compartir el enlace
        $resultado['correo_enviado'] = CorreoTransaccional::enviarSeguro(
            $correo,
            ActivacionCuentaMail::paraAltaEmpresa(
                nombreDestinatario: trim($datos['propietario_nombre']),
                nombreEmpresa: trim($datos['razon_social']),
                urlActivacion: $resultado['invitacion_url'],
                horasExpiracion: 72,
                expiraEn: $expiraEn,
                notaAcceso: $finPrueba ? ActivacionCuentaMail::notaPrueba($planNombre, $finPrueba) : null,
            ),
            ['flujo' => 'alta_manual_empresa', 'empresa_id' => $resultado['empresa_id'], 'usuario_id' => $resultado['usuario_id']],
        );

        return $resultado;
    }
}
