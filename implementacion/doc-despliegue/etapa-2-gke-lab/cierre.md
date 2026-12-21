# Etapa 2 – Laboratorio GKE: cierre

**Fecha:** 20/12/2026 · **Estado:** terminada, con las 7 capturas · **Plan:** [plan.md](plan.md) · **Alimenta:** 7.4 (práctica en GKE/Kubernetes) y el costo del clúster (punto 12 de la guía).

## 1. Resultado

Se desplegó **ms-pronóstico** en un clúster **GKE Autopilot** (`lab-aurea`, `southamerica-west1`) con la misma imagen de la etapa 1 (`pronostico:v3.0.0-ed8ff77`), se probaron las operaciones básicas de Kubernetes y el clúster se **borró el mismo día**. El sistema en producción (VM y Cloud Run) no se tocó y el núcleo nunca llamó al laboratorio.

GKE Autopilot **sí está disponible en Santiago**, así que no hizo falta el plan alternativo de un clúster Standard (acuerdo A-04).

## 2. Qué se hizo

| Concepto de Kubernetes | Cómo se practicó | Manifiesto |
|---|---|---|
| Namespace | `lab-aurea`, con etiquetas `app=restaurantcloud` y `entorno=lab-aurea` | `00-namespace.yaml` |
| ServiceAccount + Workload Identity | `pronostico` actúa como la cuenta de Google `rc-pronostico`; lee el bucket de modelos sin llaves | `01-serviceaccount.yaml` |
| ConfigMap | Variables no sensibles | `02-configmap.yaml` |
| Secret | `pronostico-secretos`, creado por línea de comandos desde Secret Manager; no está en ningún archivo ni en git | (imperativo) |
| Deployment | 2 réplicas, actualización gradual (`maxUnavailable: 0`), sondas de inicio, preparación y vida en `/health`, límites de CPU y memoria | `03-deployment.yaml` |
| Service | Tipo `LoadBalancer`, puerto 80 al 8002, con IP externa | `04-service.yaml` |

Los manifiestos están en `restaurantcloud/infra/k8s/lab-aurea/`.

Infraestructura de apoyo, creada antes y sin costo por existir: cuenta `rc-gke-lab` (3 roles), subred `rc-subred-gke` con rangos secundarios para Pods y Services, y la regla de firewall `rc-permitir-gke-a-datos` (tcp 5434 y 8001 hacia la VM).

## 3. Pruebas y resultados

| Prueba | Resultado | Evidencia |
|---|---|---|
| Despliegue | 2 Pods `Running` y Service con IP externa | `despliegue-gke-2026-12-20.txt` |
| `GET /health` desde Internet por el balanceador | `bd: ok` (red privada a la base en la VM) y `repositorio: ok` (Workload Identity al bucket) | `despliegue-gke-2026-12-20.txt` |
| Escalado | De 2 a 3 réplicas, 3/3 en `Running` en menos de 30 s | `escalado-y-rollout-2026-12-20.txt` |
| Actualización gradual | Cambio de imagen a una segunda etiqueta; los Pods se reemplazaron de uno en uno y `/health` siguió correcto | `escalado-y-rollout-2026-12-20.txt` |
| Vuelta atrás | `kubectl rollout undo` volvió a `v3.0.0-ed8ff77`; el historial muestra las revisiones 2 y 3 | `escalado-y-rollout-2026-12-20.txt` |
| Autorreparación | Se borró un Pod y Kubernetes creó otro de inmediato; volvió a 3/3 | `escalado-y-rollout-2026-12-20.txt` |

La segunda etiqueta (`v3.0.1-lab`) era la misma imagen, creada solo para tener algo que actualizar; se borró del registro al terminar.

## 4. Comandos ejecutados

Las pruebas no usaron un script ni un cambio de manifiesto: son comandos `kubectl` ejecutados a mano (de forma imperativa) desde PowerShell. El manifiesto `03-deployment.yaml` sigue declarando `replicas: 2`; el escalado a 3 fue un cambio puntual sobre el clúster y no quedó guardado en ningún archivo.

Creación y despliegue:

```
gcloud container clusters create-auto lab-aurea --region=southamerica-west1 \
  --network=rc-vpc --subnetwork=rc-subred-gke \
  --cluster-secondary-range-name=pods --services-secondary-range-name=servicios \
  --service-account=rc-gke-lab@<proyecto>.iam.gserviceaccount.com \
  --labels=app=restaurantcloud,entorno=lab-aurea

gcloud iam service-accounts add-iam-policy-binding rc-pronostico@<proyecto>.iam.gserviceaccount.com \
  --role=roles/iam.workloadIdentityUser \
  --member="serviceAccount:<proyecto>.svc.id.goog[lab-aurea/pronostico]"

kubectl apply -f 00-namespace.yaml -f 01-serviceaccount.yaml -f 02-configmap.yaml
kubectl create secret generic pronostico-secretos -n lab-aurea --from-literal=...   # valores leídos de Secret Manager, no se muestran
kubectl apply -f 03-deployment.yaml -f 04-service.yaml
```

Pruebas:

```
# Escalado de 2 a 3 réplicas
kubectl scale deployment/pronostico -n lab-aurea --replicas=3
kubectl rollout status deployment/pronostico -n lab-aurea

# Actualización gradual (la segunda etiqueta se creó con "gcloud artifacts docker tags add")
kubectl set image deployment/pronostico pronostico=<registro>/pronostico:v3.0.1-lab -n lab-aurea
kubectl rollout status deployment/pronostico -n lab-aurea
kubectl rollout history deployment/pronostico -n lab-aurea

# Vuelta atrás
kubectl rollout undo deployment/pronostico -n lab-aurea

# Autorreparación
kubectl delete pod <nombre-de-un-pod> -n lab-aurea
kubectl get pods -n lab-aurea
```

Cierre:

```
kubectl delete svc pronostico -n lab-aurea
gcloud container clusters delete lab-aurea --region=southamerica-west1
```

`<proyecto>` y `<registro>` sustituyen al ID del proyecto y a la ruta de Artifact Registry. La salida real de cada comando está en `evidencias/`.

## 5. Costos y recursos

| Dato | Valor |
|---|---|
| Clúster encendido | 20:26 a 20:55 (hora de Lima), unos **29 minutos** |
| Recursos que generan costo | Pods de Autopilot (se cobra CPU y memoria solicitadas), balanceador de carga externo y su IP; la gestión del clúster queda cubierta por el crédito mensual de GKE |
| Costo estimado | Del orden de **centavos de dólar** (tarifas de referencia: Pods de 0,06 a 0,10 US$/h con 2 a 3 réplicas, balanceador cerca de 0,03 US$/h). No se consultó la facturación; se documenta la estimación y las horas encendido |
| Decisión de optimización | Autopilot (se paga por lo que piden los Pods, sin nodos ociosos), 2 réplicas, y **borrar el clúster el mismo día** |

## 6. Cierre de recursos

Se borró primero el Service (libera el balanceador y su IP) y luego el clúster. La verificación posterior está en `cierre-recursos-2026-12-20.txt`: sin clústeres, sin reglas de reenvío, sin pools de destino ni health checks, sin discos ni VMs sobrantes, sin reglas de firewall `k8s-*`. Solo quedan la VM de producción, su disco y su IP.

Se **conservaron** la cuenta `rc-gke-lab`, la subred `rc-subred-gke` y la regla `rc-permitir-gke-a-datos`, que no cobran, por si se repite el laboratorio.

## 7. Capturas de consola para el informe

Carpeta: `evidencias/capturas/`. Ver las instrucciones en la sección 6 del [plan](plan.md).

| N.º | Archivo | Estado |
|---|---|---|
| 1 | `captura-gke-01-cluster-autopilot.png` | Tomada (20/12/2026) |
| 2 | `captura-gke-02-cargas-de-trabajo.png` | Tomada (20/12/2026) |
| 3 | `captura-gke-03-detalle-deployment.png` | Tomada (20/12/2026) |
| 4 | `captura-gke-04-servicio-loadbalancer.png` | Tomada (20/12/2026) |
| 5 | `captura-gke-05-secret-configmap.png` | Tomada (20/12/2026) |
| 6 | `captura-gke-06-escalado-y-rollout.png` | Tomada (20/12/2026) |
| 7 | `captura-gke-07-cluster-eliminado.png` | Tomada (20/12/2026) |

Las 7 capturas están en la carpeta. Ninguna muestra valores de secretos. La 3 muestra la parte superior de Detalles (etiquetas, réplicas, estrategia); la imagen y las sondas constan en `03-deployment.yaml` y en `despliegue-gke-2026-12-20.txt`.

## 8. Pendiente

Ninguno. La etapa 2 está terminada.
