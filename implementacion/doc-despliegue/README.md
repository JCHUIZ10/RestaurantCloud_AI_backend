# doc-despliegue — Despliegue de la Unidad III

Carpeta de trabajo del despliegue en la nube. Aquí se planifica cada etapa, se registra lo que de verdad se ejecutó y se guarda de dónde sale cada sección del informe que depende del despliegue.

- **Análisis de etapas:** [00-analisis-etapas.md](00-analisis-etapas.md) — cuántas etapas hay y qué se espera de cada una.
- **Este README:** cuándo se escribe cada plan, cómo se organiza cada etapa y en qué estado está.
- **Extra:** [réplica todo en GCP en EE. UU.](extra/README.md), fuera de las etapas, para la demostración (aprobado el 22/12).

---

## 1. Regla de trabajo: planificar entre etapas

Ninguna etapa se ejecuta sin su plan aprobado. El plan de una etapa se escribe **al cerrar la anterior**, porque necesita lo que esa dejó (imágenes publicadas, IPs, URLs o decisiones tomadas). Así cada plan parte del estado real y no de supuestos.

Cada etapa tiene tres momentos:

1. **Plan** — qué se va a hacer, qué decisiones necesita y cómo se verifica. Se conversa y se aprueba antes de ejecutar.
2. **Ejecución** — comandos y cambios en el repositorio. Las evidencias se guardan a medida que se generan.
3. **Cierre** — qué se hizo realmente, qué cambió respecto del plan, evidencias y secciones del informe que ya se pueden redactar.

## 2. Qué plan se escribe entre qué etapas

| Plan | Se escribe entre | Qué decide | Necesita de antes |
|---|---|---|---|
| **P0** Decisiones de base | Ahora → Etapa 0 | Región, máquina, dominio, presupuesto con alerta, segunda plataforma y su alcance, roles IAM de los integrantes | Este análisis |
| **P1** Publicación de imágenes | Etapa 0 → Etapa 1 | Nombre del repositorio, esquema de etiquetas (versión + commit), Kong opción A o B, crear `docker-compose.registro.yml`, política de limpieza | Proyecto GCP y región (P0) |
| **P2** Laboratorio GKE | Etapa 1 → Etapa 2 | Qué servicio se lleva, Autopilot o Standard, manifiestos (Deployment, Service, Secret, ConfigMap, sondas), cómo se expone, cuándo se borra el clúster | Imágenes en el registro |
| **P3** Producción en GCP | Etapa 2 → Etapa 3 | PostgreSQL en la VM o Cloud SQL; red Cloud Run ↔ VM (`db-pronostico` y ms-analítica); Kong → URL de Cloud Run; bucket privado del modelo y su cuenta de servicio; firewall y TLS; el agente de logs (Ops Agent) **no** estaba instalado: se instala en la etapa 5 | Imágenes publicadas y lo aprendido en GKE |
| **P4** Segunda plataforma | Etapa 3 → Etapa 4 | S3 para archivos + componente de cómputo en AWS; copia de objetos desde MinIO; credenciales y política IAM; cómo se comunican o cómo se comparan con GCP; cómo se nombra (multicloud real o dos plataformas, guía 4.3) | URL de producción funcionando |
| **P5** Seguridad y observabilidad | Etapa 4 → Etapa 5 | Secret Manager o variables del servicio; IAM mínimo en ambas nubes; métricas del dashboard; condición y canal de la alerta y cómo se provoca para demostrarla | Topología final (GCP + AWS) |
| **P6** Protocolo de pruebas técnicas | Etapa 5 → Etapa 6 | Herramienta (k6 u otra), escenarios, usuarios concurrentes, duración, endpoints; **métricas definidas antes de medir** (guía 4.4) | Entorno estable y observado |
| **P7** Operación, recuperación y cierre | Etapa 6 → Etapa 7 | Frecuencia y destino del respaldo, prueba de restauración, procedimiento de reversión por etiqueta, fuentes de costo, lista de apagado | Mediciones registradas |

**Plan de migración del informe (7.5):** no es una etapa aparte. Su parte planificada sale de P0 y P3, y en cada cierre se completa la columna «lo que se hizo realmente».

## 3. Organización de la carpeta

Se propone esta estructura. Cada carpeta se crea al llegar a su etapa, no antes:

```
doc-despliegue/
├── README.md                     ← este archivo: índice, mapa de planes y estado
├── 00-analisis-etapas.md
├── etapa-0-preparacion/
│   ├── plan.md                   ← P0
│   ├── acuerdos.md               ← decisiones aprobadas, con su justificación
│   └── cierre.md
├── etapa-1-artifact-registry/
│   ├── plan.md                   ← P1
│   ├── cierre.md
│   └── evidencias/               ← salidas de comandos y capturas
├── etapa-2-gke/
├── etapa-3-produccion-gcp/
├── etapa-4-segunda-plataforma/
├── etapa-5-seguridad-observabilidad/
├── etapa-6-pruebas-tecnicas/
└── etapa-7-operacion-cierre/
```

- Los **manifiestos, scripts y archivos de configuración** van en el código (`restaurantcloud/infra/…`, `restaurantcloud/scripts/…`); aquí solo se citan.
- Las **evidencias finales** que van a la entrega se copian a `entregables-u3/06-evidencias/despliegue/` al cerrar cada etapa.
- **Sin secretos:** ni contraseñas, ni llaves, ni el `.env` de producción. En las capturas se tapan las IPs privadas y los identificadores de cuenta que no hagan falta.

### Contenido mínimo de un `cierre.md`

- Fecha y quién ejecutó.
- Qué se hizo, y en qué se apartó del plan y por qué.
- Evidencias: archivo, qué muestra y fecha.
- Recursos creados en la nube y su costo esperado.
- Secciones del informe que ya se pueden redactar.
- Lo que queda pendiente para la siguiente etapa.

## 4. Estado

| Etapa | Plan | Ejecución | Cierre | Secciones del informe que alimenta |
|---|---|---|---|---|
| 0 Preparación | [Ejecutado](etapa-0-preparacion/plan.md) (20 y 21/12) | [acuerdos](etapa-0-preparacion/acuerdos.md) y [evidencias](etapa-0-preparacion/evidencias/) | [Cerrada con 2 pendientes del grupo](etapa-0-preparacion/cierre.md) (22/12) | 7.5, 11.2 |
| 1 Artifact Registry | [Cerrada](etapa-1-registro/cierre.md) (20/12) | [plan](etapa-1-registro/plan.md) | [evidencias](etapa-1-registro/evidencias/) | 7.2, 12.1, 9.4 |
| 2 Laboratorio GKE | [Cerrada](etapa-2-gke-lab/cierre.md) (20/12) | [plan](etapa-2-gke-lab/plan.md) | [evidencias](etapa-2-gke-lab/evidencias/) | 7.4, 11.1 |
| 3 VM + Cloud Run | [Registro de la ejecución](etapa-3-vm-cloudrun/plan.md) (20 y 21/12) | En producción en `https://app.aurea.it.com` hasta el 29/12 | [Cerrada](etapa-3-vm-cloudrun/cierre.md) (22/12) | Portada, 4.7, 5.1, 6.6, 7.3, 7.5, 9.1, 9.4, 9.5 |
| 4 Segunda plataforma | [Aprobado](etapa-4-segunda-plataforma/plan.md) (21/12) | La SPA en CloudFront (`app.aurea.it.com`); bucket y certificado se crearon antes del plan | [Cerrada con pendientes del grupo](etapa-4-segunda-plataforma/cierre.md) (21/12) | 2.2.9, 4.7, 5.1, 7.6 |
| 5 Seguridad y observabilidad | [Aprobado y ejecutado](etapa-5-seguridad-observabilidad/plan.md) (20/12) | [Cerrada con 2 pendientes del grupo](etapa-5-seguridad-observabilidad/cierre.md) (20/12) | [seguridad](etapa-5-seguridad-observabilidad/seguridad.md), [observabilidad](etapa-5-seguridad-observabilidad/observabilidad.md) | IX, X |
| 6 Pruebas técnicas | [Aprobado y ejecutado](etapa-6-pruebas-tecnicas/plan.md) (22/12) | [resultados](etapa-6-pruebas-tecnicas/resultados.md) y [evidencias](etapa-6-pruebas-tecnicas/evidencias/) | [Cerrada](etapa-6-pruebas-tecnicas/cierre.md) (22/12) | 8.2, 8.3, 8.4, 13.5 |
| 7 Operación y cierre | [Aprobado y ejecutado](etapa-7-operacion-cierre/plan.md) (22/12) | [operación](etapa-7-operacion-cierre/operacion.md), [costos](etapa-7-operacion-cierre/costos.md), [respaldos](etapa-7-operacion-cierre/respaldos.md) y [evidencias](etapa-7-operacion-cierre/evidencias/) | [Cerrada](etapa-7-operacion-cierre/cierre.md) (22/12); falta la comprobación del día de entrega | XI, XII, anexos |
