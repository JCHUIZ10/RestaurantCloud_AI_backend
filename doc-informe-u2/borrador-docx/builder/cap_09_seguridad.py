"""Capítulo IX: Seguridad y Configuración (con transparencia sobre Etapa 9 diferida)."""

from estilos_apa import (
    add_apa_table,
    add_callout_mejora,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
)


def construir_cap_09(doc) -> None:
    """Construye el borrador preliminar del Capítulo IX reflejando fielmente el estado real."""
    add_titulo_nivel_1(doc, "CAPÍTULO IX: SEGURIDAD Y CONFIGURACIÓN")

    add_callout_mejora(
        doc,
        "Siguiendo el principio de autenticidad del informe, en este capítulo se documenta "
        "estrictamente lo implementado y probado hasta la fecha. La activación de un rol sin "
        "BYPASSRLS para Laravel (Etapa 9) queda diferida hacia la Semana 16 y no se reporta como "
        "completada en esta entrega.",
    )

    add_titulo_nivel_2(doc, "9.1. Variables de Entorno y Gestión de Secretos")
    add_parrafo(
        doc,
        "Ningún secreto real, contraseña de base de datos o clave privada se almacena dentro del "
        "repositorio Git. Por el contrario, cada servicio dispone de plantillas .env.example y las "
        "claves de prueba que existían anteriormente en phpunit.xml fueron retiradas. Además, los "
        "scripts generar-env.sh y generar-env.ps1 crean de forma automática la APP_KEY, las "
        "contraseñas aleatorias, los secretos HMAC y el par de llaves RSA mediante el comando "
        "jwt:claves. Para el paso a producción en la nube se contempla el uso de Secret Manager "
        "y cuentas de servicio IAM.",
    )

    add_titulo_nivel_2(doc, "9.2. Aislamiento Multiempresa y Privilegios Mínimos")
    add_parrafo(
        doc,
        "El aislamiento entre restaurantes se refuerza de manera diferenciada entre los "
        "microservicios nuevos y el núcleo transaccional heredado:",
    )
    add_lista_item(
        doc,
        "Los usuarios analitica_app y pronostico_app operan en PostgreSQL sin privilegios DDL y "
        "con permisos restringidos, comprobando bloqueo ante intentos de modificación o borrado en "
        "ejecucion y prediccion. Por su parte, notificaciones_app usa un rol acotado en MongoDB "
        "sujeto al validador $jsonSchema. Asimismo, todas las consultas filtran obligatoriamente por "
        "empresa_id y local_id extraídos del JWT validado.",
        bold_prefix="Aislamiento verificado en los tres microservicios: ",
    )
    add_lista_item(
        doc,
        "El esquema del núcleo incluye las políticas de seguridad por fila definidas en el archivo "
        "04_rls_security.sql. Sin embargo, el cambio de conexión de Laravel hacia el rol dedicado "
        "rc_app sin privilegio BYPASSRLS corresponde a la Etapa 9 y ha sido diferido de forma "
        "planificada para la Unidad III.",
        bold_prefix="Estado real en el núcleo Laravel (Etapa 9 diferida): ",
    )

    add_titulo_nivel_2(doc, "9.3. Control de Acceso a las APIs y Seguridad Perimetral")
    add_parrafo(
        doc,
        "La protección de red combina un único punto de entrada, validación criptográfica de tokens "
        "y firmas internas entre servicios. La Tabla 15 resume los controles activos en el borde, "
        "el API Gateway y los microservicios.",
    )

    add_apa_table(
        doc,
        numero=15,
        titulo="Controles de seguridad activos en perímetro, gateway y comunicación interna",
        encabezados=["Capa", "Mecanismo aplicado", "Verificación realizada"],
        filas=[
            ["Proxy Caddy", "Publica solo puertos 80 y 443 y sobrescribe X-Forwarded-For.", "Comprobado en verificar-despliegue.sh con cabecera falsa."],
            ["API Gateway Kong", "Valida JWT RS256, vigencia máxima de 15 min, límite 120/min y bloqueo 404 a /interno y /health.", "Comprobado con 11 tokens inválidos y pruebas 429 en smoke-gateway.sh."],
            ["Microservicios", "Doble validación de JWT (emisor, audiencia, rol, módulos y X-Local-Id para propietario).", "Comprobado mediante pruebas de aislamiento cruzado en pytest y vitest."],
            ["Rutas internas", "Autenticación HMAC-SHA256 con X-Timestamp (tolerancia de 5 min) y X-Firma sobre bytes exactos.", "Comprobado en smoke-analitica.sh y smoke-pronostico.sh."],
        ],
        nota="Los puertos internos de bases de datos, Redis, Kong y microservicios permanecen cerrados en el host.",
        col_widths_cm=[3.2, 7.2, 6.1],
    )
