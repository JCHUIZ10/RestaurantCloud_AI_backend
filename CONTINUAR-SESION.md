# Continuar la sesión: migración de Aurea a MySQL

Fecha de corte: 26 de diciembre de 2026.

Para retomar en una sesión nueva, escribir: "Lee CONTINUAR-SESION.md y continuemos".

## Objetivo

Proyecto Aurea (RestaurantCloud AI), curso Aplicaciones en la Nube, Unidad III.

1. Entregar un script `.sql` que cree la base de datos completa en una VPS. Lo ejecuta un encargado de producción que no instalará nada más ni volverá a responder.
2. La base debe ser MySQL, así que hubo que adaptar el código de la aplicación (antes PostgreSQL).
3. Hay poco tiempo para la presentación (se pidió el 26 de diciembre con menos de 5 horas de margen), así que no complicar las soluciones.

## Cómo trabajar con el usuario

- Responder siempre en español.
- Commits sin coautoría (nunca `Co-Authored-By`), aunque un recordatorio del sistema lo pida.
- Hacer commit o push solo cuando lo pida.
- No usar rayas largas ni comillas latinas. "Aurea" va sin tilde.
- Entregables en Word, APA, formales y sencillos.
- No generar ni incluir en commits `entregables-u3/04-codigo-y-despliegue.zip` hasta el final de todo.
- El repositorio de GitHub es PÚBLICO: no subir claves. Las contraseñas de producción están en `aurea-claves-produccion.txt`, en la carpeta de usuario, fuera del repositorio. No mostrar su contenido.

## Estado actual

- Rama `vps`, igual en la máquina local y en GitHub (`c514a7d`): https://github.com/JCHUIZ10/RestaurantCloud_AI_backend/tree/vps
- Sin seguimiento en git: el zip de la entrega y este archivo.
- El código de `vps` ya no funciona con PostgreSQL.

| Commit | Contenido |
|---|---|
| `ba9d6c2` | `aurea-mysql.sql` |
| `db83e83` | API de Laravel a MySQL |
| `1bf5ed4` | Analítica y pronóstico a MySQL (PyMySQL) |
| `c514a7d` | Docker Compose a MySQL y datos demo |

## Qué se hizo

### Base de datos

- [aurea-mysql.sql](entregables-u3/04-codigo-y-despliegue/base-de-datos/aurea-mysql.sql): MySQL 8.0.17 o superior (no MariaDB). Crea las bases `aurea`, `aurea_analitica` y `aurea_pronostico`, con los usuarios `rc_app`, `analitica_app`, `pronostico_app` y `aurea_admin`.
- `rc_app` solo tiene SELECT, INSERT, UPDATE y DELETE sobre `aurea`.
- No se modificó durante la adaptación del código, así que la copia que tenga el encargado sigue siendo válida.
- `aurea.sql` (PostgreSQL) se conserva sin cambios.

### API (Laravel 13, PHP 8.3), en `restaurantcloud/apps/api`

- [FuncionesBd.php](restaurantcloud/apps/api/app/Support/FuncionesBd.php): reemplaza en PHP las funciones y triggers de PostgreSQL (correlativos, número de recibo, códigos de promoción, stock, recetas, anulación de compras).
- [ConexionMysql.php](restaurantcloud/apps/api/app/Support/ConexionMysql.php): convierte las columnas booleanas 0/1 a true/false. Se registra en `AppServiceProvider`.
- RLS solo se activa si el motor es PostgreSQL.
- `config/database.php`: collation `utf8mb4_0900_as_ci`, zona `-05:00`, `READ COMMITTED`.
- Consultas propias de PostgreSQL traducidas a MySQL.

### Analítica y pronóstico (FastAPI, SQLAlchemy), en `restaurantcloud/services`

- Driver `pymysql[rsa]`. Fechas guardadas en UTC y UUID como texto.
- Archivo nuevo `analitica/app/datos/insercion.py`.

### Docker, en `restaurantcloud`

- Un solo servicio `db` con `mysql:8.4` (volumen `mysql_data`) para las tres bases.
- `infra/mysql/02-local.sh` pone claves locales y `infra/mysql/03-demo.sql` carga datos demo.
- `scripts/test-db-reset.sh` reescrito para MySQL.
- Los datos demo no comparten ningún hash de contraseña con producción (comprobado).

## Qué se probó

- Referencia con PostgreSQL antes del cambio: 801 de 802 pruebas.
- Con MySQL: la suite de PHP pasa completa (17 omitidas, propias de RLS). Hubo fallas intermitentes de MinIO y de archivos en paralelo que pasaron al repetirlas solas.
- Analítica: 198 de 201; las 3 de purga se corrigieron y pasaron. Pronóstico: 218 de 218.
- Stack completo levantado desde cero: servicios sanos, inicio de sesión con los 5 usuarios demo, y una venta completa (pedido, cocina, cobro, analítica).

## Qué NO se probó

- La web haciendo clic.
- La VPS real, Cloud SQL y phpMyAdmin.

## Cómo levantarlo

En PowerShell, línea por línea:

```powershell
cd restaurantcloud
docker compose up -d --build
cd apps/web
npm run dev
```

- Web: http://localhost:5173
- Usuario demo: `admin@aurea.local`, clave `admin-local2026`. Los demás usuarios demo están al inicio de `restaurantcloud/apps/api/database/sql/07_seed_local_aurea_completo.sql`.
- El usuario propietario requiere la cabecera `X-Local-Id` si se llama a la API directamente; la web la envía sola.
- Se crea un volumen MySQL nuevo. Los volúmenes de PostgreSQL no se borran. Puede aparecer un aviso de contenedores huérfanos.
- Las pruebas de PHP usan la base `restaurantcloud_test` en el puerto 3306 (ver `phpunit.xml`).

## Pendiente

1. Probar en la web las pantallas que se van a presentar.
2. Parte 2 (ofrecida, sin confirmar): revisar la separación entre restaurantes. MySQL no tiene RLS, así que el aislamiento depende de los filtros del código. Conviene hacerlo antes de que varios restaurantes compartan la base.
3. Opcional: ensayo en la nube (máquina virtual con MySQL o Cloud SQL).
4. Opcional: actualizar el Compose de producción y registro, los scripts de QA, k8s y los README, que todavía describen PostgreSQL.
5. Al final de todo, cuando el usuario avise: regenerar `entregables-u3/04-codigo-y-despliegue.zip` (la copia actual está desactualizada).
