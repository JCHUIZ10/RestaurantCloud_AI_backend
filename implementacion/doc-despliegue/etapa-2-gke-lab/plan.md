# Etapa 2 – Laboratorio GKE: plan (P2)

**Fecha:** 20/12/2026 · **Estado:** ejecutado y cerrado el 20/12/2026 (ver [cierre.md](cierre.md)) · **Alimenta:** 7.4 (práctica en GKE/Kubernetes) y el costo del clúster en 11.1.

## 1. Qué pide la guía y qué vamos a entregar

La guía (3.1-11) pide **una práctica documentada en GKE/Kubernetes con Pods, Deployment y Service, sin migrar toda la solución**. Entregamos:

- Manifiestos versionados en `restaurantcloud/infra/k8s/lab-aurea/` que usan la imagen de la etapa 1.
- La salida de `kubectl get pods,svc` y una petición que responde desde Internet.
- Capturas de la consola de Google Cloud (sección 6).
- El **clúster borrado** al terminar, con la prueba de que ya no existe.

Es un laboratorio aparte: **no forma parte del sistema en producción** (la VM y Cloud Run siguen igual) y el núcleo no lo llama.

## 2. Decisiones

| # | Decisión | Propuesta | Motivo |
|---|---|---|---|
| G1 | Qué servicio llevar | **ms-pronóstico** | Muestra más Kubernetes que el frontend: ConfigMap, Secret, sondas, límites de recursos y acceso al bucket del modelo. Ya tiene todo preparado (imagen, secretos, cuenta de servicio, puertos de la VM) |
| G2 | Tipo de clúster | **Autopilot**, `lab-aurea`, en `southamerica-west1` | No se administran nodos y se paga por los Pods. La tarifa de gestión (US$ 0,10/h) la cubre el crédito mensual de US$ 74,40 de GKE |
| G3 | Plan alternativo | Si Autopilot no existe en Santiago: **Standard zonal** de 1 nodo `e2-medium` en `southamerica-west1-a` | Es lo previsto en A-04. Sigue en la misma región y no cambia el resto del plan |
| G4 | Red | Subred `rc-subred-gke` `10.10.16.0/20`, con rangos secundarios `10.20.0.0/16` (Pods) y `10.30.0.0/20` (Servicios) | Ya reservados en A-05; se crean ahora |
| G5 | Nodos | Con IP pública (clúster no privado) | Más simple: descargan la imagen de Artifact Registry sin necesitar Cloud NAT, que cuesta aparte. Es un laboratorio de horas |
| G6 | Acceso a la base y a ms-analítica | Una regla de firewall nueva que deja pasar `10.20.0.0/16` y `10.10.16.0/20` a los puertos 5434 y 8001 de la VM (etiqueta `rc-datos`) | Igual que Cloud Run, por la red privada y sin abrir nada a Internet |
| G7 | Acceso al modelo | **Workload Identity**: la cuenta de Kubernetes `pronostico` se vincula con la cuenta de Google `rc-pronostico`, que ya lee el bucket | Sin llaves dentro del clúster |
| G8 | Secretos | Un `Secret` de Kubernetes creado desde los secretos de Secret Manager, sin escribirlos en ningún archivo ni en el repositorio | Los valores no van en los manifiestos |
| G9 | Cuenta de los nodos | Nueva `rc-gke-lab`, solo `artifactregistry.reader`, `logging.logWriter` y `monitoring.metricWriter` | Permisos mínimos (D11) |
| G10 | Cómo se expone | `Service` tipo `LoadBalancer` (IP externa) | Permite la petición desde Internet y la captura del Service con su IP. Cuesta unos centavos por hora |
| G11 | Réplicas | 2, luego se escala a 3 y se hace una actualización gradual con vuelta atrás | Muestra lo que distingue a Kubernetes: autorreparación, escalado y `rollout` |
| G12 | Etiquetas de costo | `app=restaurantcloud` y `entorno=lab-aurea` en el clúster y sus recursos | Permiten identificar y filtrar los recursos del laboratorio. `entorno` ya se usa en la VM (`entorno=prod`), así que el informe separa «prod» de «lab-aurea» sin hablar de etapas |

## 3. Qué se crea (en este orden)

1. **Local, sin costo:** instalar `gke-gcloud-auth-plugin` con `gcloud components install`.
2. **Sin costo:** cuenta `rc-gke-lab` con sus 3 roles; subred `rc-subred-gke` con sus dos rangos secundarios; regla `rc-permitir-gke-a-datos`.
3. **Con costo, por horas:** clúster `lab-aurea` (Autopilot, `southamerica-west1`).
4. Vínculo de Workload Identity entre `pronostico` (Kubernetes) y `rc-pronostico` (Google).
5. Manifiestos: `Namespace lab-aurea`, `ServiceAccount`, `ConfigMap`, `Secret` (imperativo), `Deployment` y `Service`.
6. Pruebas, escalado, actualización gradual y vuelta atrás.
7. **Borrado:** clúster, balanceador, regla, subred y cuenta, y comprobación de que no queda nada cobrando.

## 4. Costo esperado

| Concepto | Estimación |
|---|---|
| Pods de Autopilot (2 réplicas de 0,5 vCPU y 1 GiB) | Del orden de US$ 0,06 a 0,10 por hora |
| Balanceador de carga externo | Del orden de US$ 0,03 por hora |
| Gestión del clúster | Cubierta por el crédito mensual de GKE |
| **Total si se borra el mismo día (3 a 4 horas)** | **Menos de US$ 1 a 2** |

Son estimaciones con tarifas de referencia; el costo se documenta con estas estimaciones y las horas que el clúster estuvo encendido (la facturación queda fuera de este laboratorio). **El clúster no se deja encendido de un día para otro.**

## 5. Cómo se verifica

- `kubectl get pods,svc,deploy -n lab-aurea` con 2 Pods `Running` y la IP externa.
- `GET /health` por la IP del balanceador: `bd: ok` y `repositorio: ok`, lo que confirma la red privada y Workload Identity.
- `kubectl rollout status` y `kubectl rollout undo` tras actualizar la imagen.
- Se borra un Pod y Kubernetes lo recrea (autorreparación).
- Al terminar, `gcloud container clusters list` vacío.

## 6. Capturas de la consola para el informe

Te aviso en el momento exacto de cada una. Guárdalas en `implementacion/doc-despliegue/etapa-2-gke-lab/evidencias/capturas/` con este nombre. Si una cadena de texto con datos privados aparece en pantalla (por ejemplo la IP externa o el ID de cuenta), no hace falta taparla para el informe interno.

| N.º | Archivo | Dónde en la consola | Qué debe verse | Para qué sirve |
|---|---|---|---|---|
| 1 | `captura-gke-01-cluster-autopilot.png` | Kubernetes Engine → Clústeres | `lab-aurea`, modo Autopilot, `southamerica-west1`, estado verde | Prueba la creación y confirma Autopilot en Santiago (A-04) |
| 2 | `captura-gke-02-cargas-de-trabajo.png` | Kubernetes Engine → Cargas de trabajo | Deployment `pronostico` con 2/2 Pods, estado OK | Pods y Deployment |
| 3 | `captura-gke-03-detalle-deployment.png` | Cargas de trabajo → `pronostico` → pestaña Detalles | Imagen de Artifact Registry, réplicas, recursos y sondas | Imagen de la etapa 1 y sondas |
| 4 | `captura-gke-04-servicio-loadbalancer.png` | Kubernetes Engine → Gateways, Services e Ingress → Servicios | Detalle del Service `pronostico` (clic en el nombre): Tipo `External load balancer`, Extremos externos con la IP, estado `OK` y los Pods que lo atienden | Service |
| 5 | `captura-gke-05-secret-configmap.png` | Kubernetes Engine → Secretos y ConfigMaps | Nombres del Secret y del ConfigMap, **sin abrir los valores** | Separación de configuración y secretos |
| 6 | `captura-gke-06-escalado-y-rollout.png` | Cargas de trabajo → `pronostico` tras escalar a 3 y actualizar | Pods nuevos y revisiones de la actualización | Escalado y actualización gradual |
| 7 | `captura-gke-07-cluster-eliminado.png` | Kubernetes Engine → Clústeres, ya borrado | Lista vacía | Prueba de que el recurso que más cuesta quedó cerrado (punto 12: recursos utilizados y optimización). La guía no la exige; es la respuesta directa a «¿sigue cobrando?» |

Las salidas de terminal (`kubectl`, `curl`) las guardo yo como texto en `evidencias/`; no hace falta que las captures.

## 7. Riesgos

- **Autopilot puede no existir en Santiago.** Se sabe al crear el clúster (G3).
- **La creación tarda unos 5 a 10 minutos.**
- **El 29/12 vence la prueba de GCP.** Se hace y se borra antes; no hay motivo para dejarlo.
- **Dos copias de ms-pronóstico apuntan a la misma base** (Cloud Run y GKE). Es solo lectura de historial y escritura de ejecuciones propias; el núcleo solo llama a Cloud Run, así que el laboratorio no afecta a nadie.
- **Un `Secret` de Kubernetes es base64, no cifrado en el manifiesto.** Por eso se crea desde la línea de comandos y nunca se versiona. GKE cifra los Secrets en reposo por defecto.

## 8. Lista de comprobación

1. [x] Aprobar este plan (20/12/2026).
2. [x] Instalar `gke-gcloud-auth-plugin` (20/12/2026).
3. [x] Cuenta `rc-gke-lab` (3 roles), subred `rc-subred-gke` (`10.10.16.0/20`, rangos `pods` `10.20.0.0/16` y `servicios` `10.30.0.0/20`, acceso privado a Google) y regla `rc-permitir-gke-a-datos` (tcp 5434 y 8001 hacia `rc-datos`, con registro) creadas el 20/12/2026. Ninguna cobra por existir.
4. [x] Clúster `lab-aurea` Autopilot creado el 20/12/2026 a las 20:26 (captura 1 pendiente de tu parte).
5. [x] Workload Identity, manifiestos y despliegue; `/health` correcto por el balanceador (capturas 2 a 5 pendientes de tu parte).
6. [x] Escalado a 3, actualización gradual, `rollout undo` y autorreparación (captura 6 pendiente de tu parte).
7. [x] Clúster borrado a las 20:55 y verificado sin recursos residuales (captura 7 pendiente de tu parte).
8. [x] Escribir `cierre.md` (20/12/2026).
