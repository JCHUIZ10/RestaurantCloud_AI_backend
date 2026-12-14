<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Marca las suscripciones de prueba gratuita del alta manual (CU-SAAS-01).
 *
 * Una prueba sigue en estado 'activa': la marca solo cambia lo que ocurre al vencer (se suspende sin
 * cobrar) y cómo se cuenta en la supervisión. La vista la expone al final, que es lo único que admite
 * CREATE OR REPLACE VIEW.
 *
 * Los mismos cambios están en database/sql (02 y 05), para que una base nueva y una migrada coincidan
 * (scripts/schema-check.sh). Es idempotente.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('ALTER TABLE suscripcion ADD COLUMN IF NOT EXISTS es_prueba BOOLEAN NOT NULL DEFAULT false');
        DB::unprepared($this->vista(', s.es_prueba'));
    }

    public function down(): void
    {
        // Quitar una columna de una vista exige recrearla
        DB::unprepared('DROP VIEW IF EXISTS v_saas_tenants_resumen');
        DB::unprepared($this->vista(''));
        DB::unprepared('ALTER TABLE suscripcion DROP COLUMN IF EXISTS es_prueba');
    }

    private function vista(string $columnaExtra): string
    {
        return <<<SQL
            CREATE OR REPLACE VIEW v_saas_tenants_resumen WITH (security_invoker = true) AS
            SELECT
                e.id AS empresa_id,
                e.razon_social,
                e.tipo_identidad_fiscal,
                e.ruc,
                e.correo_contacto,
                e.telefono,
                p.id AS plan_id,
                p.nombre AS plan_nombre,
                (SELECT COUNT(*) FROM local l WHERE l.empresa_id = e.id AND l.estado = 'activo')::INT AS locales_activos_conteo,
                s.estado AS estado_suscripcion,
                s.dias_gracia_restantes,
                s.fecha_corte_gracia,
                s.fecha_fin_periodo,
                pg.origen_pago AS ultimo_origen_pago,
                pg.monto AS ultimo_pago_monto,
                pg.fecha AS ultimo_pago_fecha,
                e.fecha_registro{$columnaExtra}
            FROM empresa e
            JOIN plan p ON p.id = e.plan_id
            LEFT JOIN suscripcion s ON s.id = e.ultima_suscripcion_id
            LEFT JOIN LATERAL (
                SELECT origen_pago, monto, fecha
                FROM pago
                WHERE empresa_id = e.id
                ORDER BY fecha DESC
                LIMIT 1
            ) pg ON true;
        SQL;
    }
};
