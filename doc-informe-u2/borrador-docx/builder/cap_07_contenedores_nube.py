"""Capítulo VII: Contenedores, Despliegue en la Nube (GCP pendiente) y Plan de Migración."""

from pathlib import Path
from estilos_apa import (
    add_apa_figure,
    add_apa_table,
    add_callout_mejora,
    add_gcp_pendiente_block,
    add_lista_item,
    add_parrafo,
    add_titulo_nivel_1,
    add_titulo_nivel_2,
    add_titulo_nivel_3,
)


def construir_cap_07(doc, root_dir: Path) -> None:
    """Construye el borrador preliminar del Capítulo VII con los espacios reservados para GCP."""
    add_titulo_nivel_1(doc, "CAPÍTULO VII: CONTENEDORES, NUBE Y PLAN DE MIGRACIÓN")

    add_titulo_nivel_2(doc, "7.1. Contenedorización y Entorno Reproducible")
    add_callout_mejora(
        doc,
        "En la Unidad I el despliegue dependía de configuraciones manuales por entorno. Por esto, "
        "se incorporan cinco archivos Dockerfile autocontenidos con etiquetas OCI y un archivo de "
        "orquestación para levantar toda la plataforma con un solo comando.",
    )
    add_parrafo(
        doc,
        "Para garantizar que el sistema funcione igual en cualquier computadora o servidor Linux, "
        "cada servicio cuenta con su propio Dockerfile independiente. Además, todas las imágenes "
        "incluyen etiquetas OCI estándar con el nombre, la versión y la revisión del código. De este "
        "modo, los desarrolladores y evaluadores pueden iniciar el entorno completo de QA mediante "
        "los scripts qa.ps1 o qa.sh siguiendo la guía de pruebas.",
    )

    add_apa_table(
        doc,
        numero=11,
        titulo="Contenedores e imágenes definidas para el entorno productivo y de QA",
        encabezados=["Archivo Dockerfile", "Imagen base principal", "Puerto interno", "Función dentro del stack"],
        filas=[
            ["api.Dockerfile", "FrankenPHP v1.13.5 y PHP 8.3", "8000", "Ejecuta el núcleo Laravel en modo Octane, colas y programador."],
            ["web.Dockerfile", "Node 22 (build) y Caddy 2.8.4", "80 y 443", "Sirve el frontend React compilado y actúa como proxy inverso TLS."],
            ["services/analitica/Dockerfile", "Python 3.12-slim", "8001", "Ejecuta ms-analitica y sus migraciones previas con Alembic."],
            ["services/pronostico/Dockerfile", "Python 3.12-slim", "8002", "Ejecuta ms-pronostico e incluye el paquete compartido rc_pronostico."],
            ["services/notificaciones/Dockerfile", "Node 22.23.3-alpine", "8003", "Ejecuta ms-notificaciones y aplica el esquema de MongoDB."],
        ],
        nota="En docker-compose.prod.yml operan 15 contenedores con un consumo medido de ~1,01 GiB de RAM en reposo.",
        col_widths_cm=[4.5, 4.2, 2.3, 5.5],
    )

    add_gcp_pendiente_block(
        doc,
        titulo_seccion="7.2. Registro de Imágenes en Artifact Registry",
        descripcion_pendiente=(
            "La estructura de etiquetado y publicación ya está documentada en el manual de "
            "Artifact Registry del repositorio bajo el formato de ruta privada por región, proyecto, "
            "repositorio, imagen y etiqueta. Sin embargo, la publicación real en Google Cloud "
            "Platform permanece pendiente de ejecución."
        ),
        checklist=[
            "Crear el repositorio Docker en Artifact Registry dentro del proyecto GCP asignado.",
            "Construir y etiquetar las 5 imágenes con versión y commit usando docker-compose.registro.yml.",
            "Insertar aquí la captura de consola de GCP o la salida de gcloud artifacts docker images list.",
        ],
    )

    add_gcp_pendiente_block(
        doc,
        titulo_seccion="7.3. Despliegue PaaS / Serverless en Cloud Run",
        descripcion_pendiente=(
            "El servicio ms-pronostico fue diseñado sin estado local respecto al modelo para "
            "desplegarse en Cloud Run, leyendo los artefactos desde Cloud Storage mediante AlmacenGcs "
            "y una cuenta de servicio con permisos mínimos. A continuación se reserva el espacio para "
            "documentar el despliegue efectivo."
        ),
        checklist=[
            "Desplegar la imagen de ms-pronostico en Cloud Run conectada al bucket privado de modelos.",
            "Registrar aquí la URL pública asignada por Cloud Run y las variables configuradas.",
            "Insertar captura de la consola de Cloud Run y respuesta HTTP 200 del endpoint de salud.",
        ],
    )

    add_gcp_pendiente_block(
        doc,
        titulo_seccion="7.4. Laboratorio de Kubernetes en GKE",
        descripcion_pendiente=(
            "Este apartado documentará la práctica de orquestación en Google Kubernetes Engine "
            "mediante los manifiestos de Deployment, Service y Pods almacenados en la carpeta de "
            "infraestructura del repositorio."
        ),
        checklist=[
            "Crear el clúster de laboratorio en GKE y aplicar los manifiestos de infra/k8s.",
            "Insertar aquí las capturas o salidas de consola de kubectl get pods y kubectl get svc.",
            "Adjuntar evidencia breve de respuesta del servicio expuesto dentro del laboratorio.",
        ],
    )

    add_titulo_nivel_2(doc, "7.5. Plan de Migración a la Nube")
    add_callout_mejora(
        doc,
        "Se consolida el Plan de Migración a la Nube cubriendo los nueve elementos exigidos por la "
        "guía del curso e integrando el diagrama de arquitectura objetivo en Google Cloud Platform.",
    )
    add_parrafo(
        doc,
        "La estrategia seleccionada combina Rehost en contenedores sobre una máquina virtual de "
        "Compute Engine para el bloque transaccional y analítico, junto con Cloud Run para "
        "ms-pronostico y una práctica controlada en GKE. De este modo, se conserva exactamente la "
        "topología validada en QA local sin reescribir la infraestructura y se aprovecha el "
        "escalado a cero para la inferencia de inteligencia artificial.",
    )

    diag_dir = root_dir / "doc-informe-u2" / "03-diagramas" / "exportados"
    add_apa_figure(
        doc,
        numero=9,
        titulo="Arquitectura objetivo de despliegue en Google Cloud Platform",
        image_path=diag_dir / "06-arquitectura-objetivo-nube.png",
        nota="Integra Compute Engine, Artifact Registry, Cloud Storage, Cloud Run y laboratorio GKE.",
    )

    add_titulo_nivel_3(doc, "7.5.1. Síntesis de los Nueve Elementos del Plan de Migración")
    add_lista_item(
        doc,
        "Seis componentes principales (núcleo Laravel, frontend con Caddy, Kong, ms-analitica, "
        "ms-pronostico y ms-notificaciones) respaldados por tres bases PostgreSQL, Redis, MinIO y MongoDB.",
        bold_prefix="1. Inventario: ",
    )
    add_lista_item(
        doc,
        "Todos los servicios corren sobre contenedores Linux amd64 con versiones ML fijadas y "
        "consumo total medido de ~1,01 GiB de RAM, compatible con una instancia e2-medium.",
        bold_prefix="2. Compatibilidad: ",
    )
    add_lista_item(
        doc,
        "Rehost con Docker Compose para los servicios estables, Serverless en Cloud Run para "
        "ms-pronostico y laboratorio de orquestación en GKE.",
        bold_prefix="3. Estrategia y 4. Arquitectura objetivo: ",
    )
    add_lista_item(
        doc,
        "Habilitar APIs de GCP, publicar imágenes en Artifact Registry, aprovisionar la VM, cerrar "
        "puertos internos en firewall, generar variables de producción, levantar servicios con "
        "migraciones automáticas, desplegar Cloud Run y validar con scripts.",
        bold_prefix="5. Secuencia de migración: ",
    )
    add_lista_item(
        doc,
        "Exposición exclusiva de puertos 80 y 443 vía Caddy con TLS automático, JWT RS256, firmas "
        "HMAC-SHA256 internas y cuenta de servicio IAM mínima hacia Cloud Storage.",
        bold_prefix="6. Seguridad: ",
    )
    add_lista_item(
        doc,
        "Ejecución de verificar-despliegue.sh, recorrido completo de roles en vivo, generación de "
        "pronóstico nivel 3 y comprobación de persistencia tras reinicio de contenedores.",
        bold_prefix="7. Pruebas de aceptación: ",
    )
    add_lista_item(
        doc,
        "Respaldo previo con pg_dump y mongodump antes de desplegar, reversión rápida por etiqueta "
        "de imagen inmutable y tolerancia del POS mediante Outbox ante caídas temporales.",
        bold_prefix="8. Riesgos y reversión: ",
    )
    add_lista_item(
        doc,
        "Estimación controlada dentro de créditos académicos usando una sola VM e2-medium, Cloud Run "
        "con escala a cero, almacenamiento estándar reducido y apagado del clúster GKE tras la práctica.",
        bold_prefix="9. Costos y optimización: ",
    )
