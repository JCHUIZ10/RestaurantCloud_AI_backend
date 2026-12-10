<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Endurece RLS antes de que la API deje de conectarse como superusuario (Etapa 9, fase A).
 *
 * Mientras la API use saas_admin (superusuario) nada de esto cambia el comportamiento: un superusuario
 * salta RLS incluso con FORCE. Prepara la base para el rol de aplicación sin BYPASSRLS.
 *
 * up():
 *   1. fn_es_admin_saas y fn_pertenece_tenant (SECURITY DEFINER) fijan search_path, para que nadie
 *      pueda suplantar las tablas o funciones que usan.
 *   2. fn_pertenece_tenant deja de dar acceso público sin sede: antes, con app.public_access y sin
 *      app.current_local_id, cualquier tabla de sede (pedido, caja...) de cualquier sede activa quedaba visible.
 *   3. empresa: el acceso público solo ve la empresa de la sede fijada, no todas.
 *   4. archivo: el PDF público del comprobante se guarda con entidad_tipo 'comprobante_pdf', no 'comprobante'.
 *   5. FORCE ROW LEVEL SECURITY en todas las tablas con RLS: las políticas se aplican también al dueño.
 *   6. Las vistas pasan a security_invoker: sin ello se ejecutan con los permisos del dueño y saltan RLS.
 *
 * Los mismos cambios están en database/sql (01, 04 y 05), para que una base nueva y una migrada
 * coincidan (scripts/schema-check.sh). Todo es idempotente: en una base nueva repite lo que ya hicieron
 * los scripts.
 *
 * down(): restituye las funciones, las políticas, NO FORCE y las vistas con permisos del dueño.
 */
return new class extends Migration
{
    private const VISTAS = [
        'v_saas_tenants_resumen',
        'v_analitica_ventas_horarias',
        'v_menu_engineering_cuadrantes',
        'v_desempeno_mozos_salon',
        'vw_cliente_resumen_consumo',
    ];

    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_es_admin_saas()
            RETURNS BOOLEAN AS $$
            BEGIN
                RETURN current_setting('app.current_user_role', true) = 'admin_saas';
            END;
            $$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

            CREATE OR REPLACE FUNCTION fn_pertenece_tenant(p_local_id UUID)
            RETURNS BOOLEAN AS $$
            BEGIN
                IF fn_es_admin_saas() THEN
                    RETURN true;
                END IF;

                IF NULLIF(current_setting('app.current_local_id', true), '') IS NOT NULL THEN
                    RETURN p_local_id = current_setting('app.current_local_id', true)::UUID;
                END IF;

                IF NULLIF(current_setting('app.current_empresa_id', true), '') IS NOT NULL THEN
                    RETURN EXISTS (
                        SELECT 1 FROM local
                        WHERE id = p_local_id
                          AND empresa_id = current_setting('app.current_empresa_id', true)::UUID
                    );
                END IF;

                RETURN false;
            END;
            $$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

            DROP POLICY IF EXISTS p_empresa_isolation ON empresa;
            CREATE POLICY p_empresa_isolation ON empresa
                FOR ALL
                USING (
                    fn_es_admin_saas()
                    OR id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
                    OR (
                        current_setting('app.public_access', true) = 'true'
                        AND id = (SELECT l.empresa_id FROM local l WHERE l.id = NULLIF(current_setting('app.current_local_id', true), '')::UUID)
                    )
                );

            DROP POLICY IF EXISTS p_archivo_tenant ON archivo;
            CREATE POLICY p_archivo_tenant ON archivo
                FOR ALL
                USING (
                    fn_es_admin_saas()
                    OR (
                        empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
                        AND (local_id IS NULL OR fn_pertenece_tenant(local_id))
                    )
                    OR (visibilidad = 'catalogo' AND (local_id IS NULL OR fn_pertenece_tenant(local_id)))
                    OR (
                        current_setting('app.public_access', true) = 'true'
                        AND entidad_tipo = 'comprobante_pdf'
                        AND EXISTS (
                            SELECT 1 FROM comprobante c
                            WHERE c.id = archivo.entidad_id
                              AND c.token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID
                        )
                    )
                );
        SQL);

        $this->forzarRls(true);

        foreach (self::VISTAS as $vista) {
            DB::unprepared("ALTER VIEW {$vista} SET (security_invoker = true);");
        }
    }

    public function down(): void
    {
        foreach (self::VISTAS as $vista) {
            DB::unprepared("ALTER VIEW {$vista} RESET (security_invoker);");
        }

        $this->forzarRls(false);

        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_es_admin_saas()
            RETURNS BOOLEAN AS $$
            BEGIN
                RETURN current_setting('app.current_user_role', true) = 'admin_saas';
            END;
            $$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

            CREATE OR REPLACE FUNCTION fn_pertenece_tenant(p_local_id UUID)
            RETURNS BOOLEAN AS $$
            BEGIN
                IF fn_es_admin_saas() THEN
                    RETURN true;
                END IF;

                IF NULLIF(current_setting('app.current_local_id', true), '') IS NOT NULL THEN
                    RETURN p_local_id = current_setting('app.current_local_id', true)::UUID;
                END IF;

                IF NULLIF(current_setting('app.current_empresa_id', true), '') IS NOT NULL THEN
                    RETURN EXISTS (
                        SELECT 1 FROM local
                        WHERE id = p_local_id
                          AND empresa_id = current_setting('app.current_empresa_id', true)::UUID
                    );
                END IF;

                IF current_setting('app.public_access', true) = 'true' THEN
                    RETURN EXISTS (
                        SELECT 1 FROM local WHERE id = p_local_id AND estado = 'activo'
                    );
                END IF;

                RETURN false;
            END;
            $$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

            DROP POLICY IF EXISTS p_empresa_isolation ON empresa;
            CREATE POLICY p_empresa_isolation ON empresa
                FOR ALL
                USING (
                    fn_es_admin_saas()
                    OR id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
                    OR current_setting('app.public_access', true) = 'true'
                );

            DROP POLICY IF EXISTS p_archivo_tenant ON archivo;
            CREATE POLICY p_archivo_tenant ON archivo
                FOR ALL
                USING (
                    fn_es_admin_saas()
                    OR (
                        empresa_id = NULLIF(current_setting('app.current_empresa_id', true), '')::UUID
                        AND (local_id IS NULL OR fn_pertenece_tenant(local_id))
                    )
                    OR (visibilidad = 'catalogo' AND (local_id IS NULL OR fn_pertenece_tenant(local_id)))
                    OR (
                        current_setting('app.public_access', true) = 'true'
                        AND entidad_tipo = 'comprobante'
                        AND EXISTS (
                            SELECT 1 FROM comprobante c
                            WHERE c.id = archivo.entidad_id
                              AND c.token_qr = NULLIF(current_setting('app.public_token_qr', true), '')::UUID
                        )
                    )
                );
        SQL);
    }

    /**
     * Activa o quita FORCE ROW LEVEL SECURITY en todas las tablas del esquema que tienen RLS.
     */
    private function forzarRls(bool $forzar): void
    {
        $accion = $forzar ? 'FORCE' : 'NO FORCE';

        DB::unprepared(<<<SQL
            DO \$\$
            DECLARE
                t text;
            BEGIN
                FOR t IN
                    SELECT c.relname FROM pg_class c
                    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
                LOOP
                    EXECUTE format('ALTER TABLE %I {$accion} ROW LEVEL SECURITY;', t);
                END LOOP;
            END \$\$;
        SQL);
    }
};
