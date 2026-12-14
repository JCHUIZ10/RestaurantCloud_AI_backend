# Pruebas manuales: alta manual, prueba gratuita y suspensión

Las ocho pruebas más importantes, en orden de prioridad. Cubren el alta pagada, la prueba gratuita, el correo de activación, la pestaña «En gracia» y la suspensión preventiva.

**Solo en el entorno local.** Varias pruebas modifican la base de datos.

## Preparación

1. Levanta los contenedores y la web (`npm run dev` en `apps/web`).
2. Comprueba que la migración `2026_12_14_000000_suscripcion_marca_de_prueba` está aplicada en tu base.
3. Ten a mano:

| Qué | Dónde |
|---|---|
| Web | http://localhost:5173 |
| Correos recibidos (Mailpit) | http://localhost:8025 |
| Administrador SaaS | Credencial indicada en `apps/api/database/sql/06_seed_initial_data.sql` |

Usa un correo distinto en cada alta y estos RUC, que los comandos de más abajo dan por usados: `20603849206` en la prueba 1, `20100070970` en la 2 y `20612345679` en la 4.

## 1. El alta pagada sigue funcionando

- [ ] Entra como administrador SaaS y abre **Nueva alta manual** (RUC `20603849206`).
- [ ] Completa los pasos 1 a 3. En el paso 4, «Pago verificado» viene marcado.
- [ ] Llena monto, medio, número de operación, fecha y nota, y confirma.

**Se espera:** pantalla «Empresa activada · pago registrado» y «Correo enviado». El correo llega a Mailpit sin ningún texto de acceso gratuito. En la bandeja aparece como «Activa».

## 2. Alta en prueba gratuita

- [ ] Con el RUC `20100070970`, en el paso 3, pon como fecha de fin **hoy + 15 días**.
- [ ] En el paso 4, elige **Prueba gratuita** sin escribir el motivo: el botón está desactivado.
- [ ] Escribe el motivo y pulsa **Activar prueba gratuita**.
- [ ] En la confirmación, pulsa **Revisar** (no crea nada) y luego vuelve a confirmar.

**Se espera:**
- Resumen con total `S/ 0.00` y «Acceso gratis por 15 días».
- El correo en Mailpit dice «Tienes acceso gratuito al Plan … hasta el dd/mm/aaaa».
- En la bandeja: «Prueba · quedan 15 días» y medio de pago «Sin pagos».
- En el expediente no hay pagos.
- El ingreso mensual de la bandeja **no sube**.

## 3. El titular activa su cuenta

- [ ] Abre el enlace del correo de la prueba 2 y define la contraseña.
- [ ] Inicia sesión como propietario y entra a **Mi suscripción**.
- [ ] Intenta mejorar el plan.

**Se espera:** etiqueta «Prueba gratuita hasta el …» y «Fin de la prueba». El cambio de plan se rechaza con «No puedes cambiar de plan durante la prueba gratuita». El enlace de activación no sirve una segunda vez.

## 4. El correo falla y el alta no se pierde

- [ ] Detén el correo: `docker stop restaurantcloudIA_mailpit`.
- [ ] Haz otra alta en prueba gratuita (RUC `20612345679`).
- [ ] Vuelve a arrancarlo: `docker start restaurantcloudIA_mailpit`.
- [ ] Pulsa **Reintentar**.

**Se espera:** primero «No se pudo enviar el correo», con el enlace disponible para copiar o enviar por WhatsApp. La empresa queda registrada. Tras reintentar, «Correo enviado» y un **enlace distinto**.

## 5. La prueba vence y se suspende sin cobrar

Usa la empresa de la prueba 2. Cambia el RUC si usaste otro.

```powershell
docker exec restaurantcloudIA_db psql -U saas_admin -d restaurantcloud_db -c "UPDATE suscripcion SET fecha_fin_periodo = now() - interval '1 hour' WHERE es_prueba AND empresa_id = (SELECT id FROM empresa WHERE ruc = '20100070970');"

# Primero en simulación
docker exec restaurantcloudIA_api php artisan suscripciones:procesar-cobros --dry-run
```

> El comando sin `--dry-run` procesa **todas** las suscripciones vencidas, no solo la tuya. Revisa la lista de la simulación antes de seguir.

```powershell
docker exec restaurantcloudIA_api php artisan suscripciones:procesar-cobros
```

**Se espera:** la empresa pasa a «Suspendida», sin ningún pago en su historial. El propietario solo puede usar **Mi suscripción**.

## 6. La prueba se convierte en cliente

Necesita claves de prueba de Stripe configuradas. Si no las tienes, omítela.

- [ ] Como el propietario suspendido de la prueba 5, registra la tarjeta `4242 4242 4242 4242`.

**Se espera:** se cobra el plan, la empresa vuelve a «Activa» y desaparece toda mención a la prueba.

## 7. Pestaña «En gracia»

Usa la empresa pagada de la prueba 1. Cambia el RUC si usaste otro.

```powershell
docker exec restaurantcloudIA_db psql -U saas_admin -d restaurantcloud_db -c "UPDATE suscripcion SET estado = 'en_gracia', dias_gracia_restantes = 3, fecha_corte_gracia = now() + interval '3 days' WHERE empresa_id = (SELECT id FROM empresa WHERE ruc = '20603849206');"
```

- [ ] Actualiza la bandeja y abre la pestaña **En gracia**.

**Se espera:** la empresa aparece en la pestaña, los indicadores de gracia la cuentan y el expediente muestra «En período de gracia».

## 8. Suspensión preventiva y reactivación

- [ ] Abre el expediente de una empresa activa y pulsa **Suspender preventivamente**.
- [ ] Escribe menos de 15 caracteres: el botón sigue desactivado.
- [ ] Escribe un motivo completo y confirma.

**Se espera:** «Empresa suspendida preventivamente» y estado «Suspendida». El propietario no puede operar, y pagar no levanta esta suspensión.

- [ ] Vuelve a abrir su expediente y pulsa **Reactivar empresa**.
- [ ] Escribe el motivo (mínimo 15 caracteres) y confirma.

**Se espera:** «Empresa reactivada», estado «Activa» y el propietario puede volver a operar.

- [ ] Repite con la prueba vencida de la prueba 5.

**Se espera:** la confirmación avisa que se volverá a suspender en el próximo proceso de cobro (06:00).

## Limitaciones conocidas (no son fallos nuevos)

- El aviso al propietario suspendido dice «por falta de pago», aunque la causa sea el fin de la prueba o una decisión administrativa.
- Quien quiera pagar por transferencia al terminar la prueba no se puede registrar desde la consola.
- En producción hay que configurar SMTP. Sin él, la pantalla dice «Correo enviado» y no llega nada.
