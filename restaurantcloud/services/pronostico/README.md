# pronostico

Pronóstico de demanda por plato (componente de IA). No entrena: usa el modelo que publica `model-ia`.

Stack: Python 3.12 · FastAPI · SQLAlchemy 2 · Alembic · base MySQL propia (`aurea_pronostico`) · `rc_pronostico` (paquete de `model-ia`)

**Estado:** etapa 5B.2. `POST` y `GET /interno/pronosticos` funcionan de punta a punta con el baseline (ms-analítica real, base y firma HMAC). El modelo publicado por `model-ia` se carga, se verifica y se usa (5B.3); `GET /interno/modelos/vigente` dice cuál.

Contrato con el resto del sistema: [`doc-2u/servicios/ms-pronostico.md`](../../../doc-2u/servicios/ms-pronostico.md). Este servicio no importa código de otros servicios; solo usa la librería `rc_pronostico`.

## Estructura

```text
app/
  main.py  composicion.py  config.py
  api/               HTTP: rutas/, esquemas/ (entrada.py valida el cuerpo, salida.py arma el JSON), errores y dependencias
  aplicacion/        qué hace el servicio: casos_de_uso/, servicios/ (proveedor_modelos), puertos, tipos, errores y contenedor
  dominio/           reglas puras: periodo, calendario (cierres y feriados), advertencias y errores de validación
  adaptadores/       con quién habla: clientes/ (ms-analítica), almacenamiento/ (local y gs://), bd/, reloj
  soporte/           firma, logs, X-Request-Id y respuestas (copiado de ms-analítica)
migrations/          Alembic
tests/
```

Las reglas de dependencias las comprueba `tests/test_arquitectura.py`; están en la sección 8 de la ficha.

## Base de datos y permisos

Dos usuarios: el administrador de MySQL crea las tablas y `pronostico_app` es el que usa el servicio. La migración `0002` le concede **solo** lo que necesita: leer e insertar en `ejecucion`, `prediccion` y `modelo_version`, y cambiar el estado de un modelo. No puede modificar ni borrar lo ya guardado: lo hace cumplir la base, no solo el código.

En local, las tablas, el usuario y sus permisos los crea `aurea-mysql.sql` la primera vez que arranca el contenedor `db`. En una base vacía, `uv run alembic upgrade head` crea las mismas tablas; usa `MIGRATIONS_DATABASE_URL` y `APP_DB_USER`, y ese usuario ya debe existir en MySQL.

### Base sin conexiones externas (hosting)

Si MySQL solo acepta conexiones locales, se define `RESULTADOS_URL` y `RESULTADOS_SECRETO` en lugar de `DATABASE_URL`. El servicio usa entonces `adaptadores/remoto/` y guarda a través de `POST /api/v1/interno/pronostico` del núcleo, que solo admite seis operaciones fijas y firmadas. En el núcleo se configuran `PRONOSTICO_BD_SECRETO` (el mismo secreto) y `PRONOSTICO_DB_*`.

## Cómo se ejecuta

Con Docker (desde `restaurantcloud/`): `docker compose up -d pronostico` levanta MySQL y el servicio en el puerto 8002. La imagen toma `rc_pronostico` de `model-ia/` como contexto adicional de construcción y monta `model-ia/repositorio/` de solo lectura.

Pruebas (necesitan el contenedor `db` arriba; variables en `.env.example`). La base de pruebas se crea una sola vez, desde `restaurantcloud/`; las propias pruebas crean sus tablas y permisos:

```bash
docker compose exec db mysql -uroot -proot_local -e "CREATE DATABASE aurea_pronostico_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci"
```

```bash
cd restaurantcloud/services/pronostico
export TEST_DATABASE_URL=mysql+pymysql://root:root_local@localhost:3306/aurea_pronostico_test
export TEST_APP_DATABASE_URL=mysql+pymysql://pronostico_app:cambiar_en_local@localhost:3306/aurea_pronostico_test
uv run pytest
```

El pronóstico real necesita ms-analítica arriba (`docker compose up -d analitica`) con ventas cargadas; las pruebas la simulan.

Si cambia `model-ia/rc_pronostico/pyproject.toml`, hay que ejecutar `uv lock` aquí y reconstruir la imagen.
