<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * La política de comprobante usa su propio local_id en vez de buscar la caja en cada fila (Etapa 9).
 *
 * Con rc_app, la subconsulta a caja hacía los reportes sobre comprobantes unas diez veces más lentos.
 * Para que la política siga siendo igual de estricta, una clave foránea compuesta obliga a que el
 * local del comprobante sea el de su caja: sin ella se podría guardar en la sede propia un comprobante
 * colgado de la caja de otra empresa. Falla si ya hay comprobantes que no lo cumplen.
 *
 * Los mismos cambios están en database/sql (02 y 04), para que una base nueva y una migrada coincidan
 * (scripts/schema-check.sh). Es idempotente.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_caja_id_local') THEN
                    ALTER TABLE caja ADD CONSTRAINT uq_caja_id_local UNIQUE (id, local_id);
                END IF;

                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_comprobante_caja_local') THEN
                    ALTER TABLE comprobante ADD CONSTRAINT fk_comprobante_caja_local
                        FOREIGN KEY (caja_id, local_id) REFERENCES caja (id, local_id) ON DELETE RESTRICT;
                END IF;
            END $$;

            DROP POLICY IF EXISTS p_comprobante_tenant ON comprobante;
            CREATE POLICY p_comprobante_tenant ON comprobante
                FOR ALL
                USING (
                    fn_pertenece_tenant(local_id)
                    OR (current_setting('app.public_access', true) = 'true' AND token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID)
                );
        SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            DROP POLICY IF EXISTS p_comprobante_tenant ON comprobante;
            CREATE POLICY p_comprobante_tenant ON comprobante
                FOR ALL
                USING (
                    fn_pertenece_tenant((SELECT local_id FROM caja WHERE id = comprobante.caja_id))
                    OR (current_setting('app.public_access', true) = 'true' AND token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID)
                );

            ALTER TABLE comprobante DROP CONSTRAINT IF EXISTS fk_comprobante_caja_local;
            ALTER TABLE caja DROP CONSTRAINT IF EXISTS uq_caja_id_local;
        SQL);
    }
};
