# RestaurantCloud AI — Plataforma SaaS Multiempresa para Gestión Integral de Restaurantes

Bienvenido al repositorio de **RestaurantCloud AI**. Este sistema es una plataforma SaaS modular de alta concurrencia diseñada para la gestión integral de operaciones gastronómicas: salón interactivo con distribución gráfica de mesas, toma de comandas, cocina KDS en tiempo real con Server-Sent Events (SSE), facturación electrónica SUNAT, control de inventario y recetas por porción, caja, compras y reportes analíticos multi-sede.

---

## 🏗️ Arquitectura y Stack Tecnológico

El proyecto está diseñado bajo una arquitectura desacoplada y moderna:

- **Backend (API)**: [Laravel 13](https://laravel.com/) sobre **PHP 8.3** optimizado con **FrankenPHP y Laravel Octane** para ejecución asíncrona de alto rendimiento.
- **Frontend (Web SPA)**: [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) impulsado por [Vite](https://vitejs.dev/), [Tailwind CSS](https://tailwindcss.com/), [TanStack Query](https://tanstack.com/query) y [Zustand](https://github.com/pmndrs/zustand).
- **Base de Datos**: [MySQL 8.4](https://www.mysql.com/) en local y MariaDB en el hosting. Son tres bases: sistema principal, analítica y pronóstico. Los datos de cada empresa se separan por `empresa_id` en las consultas de la API.
- **Microservicios**: analítica y pronóstico en Python con [FastAPI](https://fastapi.tiangolo.com/); notificaciones en Node.js con [MongoDB 7](https://www.mongodb.com/).
- **API Gateway**: [Kong](https://konghq.com/), que valida el JWT y dirige cada petición a su servicio.
- **Caché y Mensajería**: [Redis 7](https://redis.io/) para autenticación ultrarrápida en memoria (`auth.redis`), colas de emisión de comprobantes y publicación de eventos.
- **Almacenamiento de Archivos**: [MinIO](https://min.io/) (compatible con Amazon S3) para almacenamiento privado de PDFs, comprobantes, logos y adjuntos.

---

## 📁 Estructura del Repositorio

```text
RestaurantCloud_AI_backend/
├── restaurantcloud/             # Plataforma ejecutable
│   ├── apps/
│   │   ├── api/                 # Backend Laravel modular
│   │   └── web/                 # Frontend React + Vite + TypeScript (aquí se ejecuta el frontend)
│   ├── services/
│   │   ├── analitica/           # Reportes (Python, FastAPI)
│   │   ├── notificaciones/      # Avisos en vivo (Node.js, MongoDB)
│   │   └── pronostico/          # Pronóstico de demanda (Python, FastAPI)
│   ├── infra/                   # Despliegue
│   │   ├── docker/, mysql/, mongo/, kong/      # Entorno local
│   │   ├── hosting/             # Hosting compartido y su VM de apoyo
│   │   └── aws/, vm/, caddy/, registro/, k8s/, monitoring/, postgres/   # Despliegue en AWS y GCP
│   ├── scripts/                 # Preparación del entorno y pruebas
│   ├── docs/                    # Guías de operación
│   └── docker-compose.yml       # Entorno local completo
├── model-ia/                    # Datos, cuadernos y contrato del modelo de pronóstico
├── entregables-u3/              # Entregables de la Unidad III (informe, despliegue, manuales, sustentación)
├── doc-informe-u2/              # Sustento del informe de la Unidad II
├── doc-2u/                      # Arquitectura de microservicios y fichas de servicio
├── context/                     # Casos de uso y planes de trabajo
├── implementacion/              # Guías técnicas y diseño de interfaz
├── wireframe/                   # Prototipos por rol
├── presentacion-comercial/      # Presentación comercial
├── formato-qr/                  # Formato del código QR de mesa
└── README.md                    # Esta guía
```

---

## ☁️ Despliegue en el Hosting

La rama `hosting` usa MySQL/MariaDB y está publicada en https://aplicacionesenlanube.solucionesinformaticas.pe/nube/grupo04/

| Componente | Dónde se ejecuta |
| :--- | :--- |
| Web, API de Laravel, analítica y bases de datos | Hosting compartido, carpeta `grupo04` |
| Pronóstico de demanda | Google Cloud Run |
| Avisos en vivo, gateway Kong, archivos (MinIO) y tareas por minuto | VM de Google Cloud |

Instalación, estructura y variables: [restaurantcloud/infra/hosting/README.md](restaurantcloud/infra/hosting/README.md).

---

## 💻 Programas que Necesitas Descargar e Instalar

Para preparar una computadora nueva desde cero, descarga e instala los siguientes programas oficiales:

| Software | Descripción | Enlace Oficial de Descarga |
| :--- | :--- | :--- |
| **Git** | Control de versiones para clonar y gestionar el repositorio | [Descargar Git para Windows/Mac/Linux](https://git-scm.com/downloads) |
| **Docker Desktop** | Motor de contenedores para la base de datos, Redis, MinIO y la API | [Descargar Docker Desktop](https://www.docker.com/products/docker-desktop/) |
| **Node.js** | Entorno JavaScript (incluye `npm`). Instalar versión **20 LTS** o **22 LTS** | [Descargar Node.js LTS](https://nodejs.org/) |
| **Visual Studio Code** *(Recomendado)* | Editor de código ligero y recomendado para el proyecto | [Descargar VS Code](https://code.visualstudio.com/) |
| **DBeaver Community** *(Opcional)* | Gestor visual para explorar la base de datos MySQL | [Descargar DBeaver](https://dbeaver.io/download/) |

> [!IMPORTANT]
> **Requisito crítico en Windows para Docker Desktop:**  
> Asegúrate de tener instalado y actualizado el componente **WSL2** (Windows Subsystem for Linux).  
> Puedes instalarlo abriendo **PowerShell como Administrador** y ejecutando:  
> ```powershell
> wsl --install
> wsl --update
> ```  
> Luego reinicia la PC y abre Docker Desktop para asegurarte de que arranque sin errores.

---

## 📥 Paso a Paso Detallado: Clonación e Instalación Desde Cero

### Paso 1: Configurar Git y Clonar el Repositorio

Abre tu terminal (**PowerShell** o **Git Bash** en Windows, o **Terminal** en macOS/Linux).

1. **Configurar tu identidad de Git** (si es una PC nueva):
   ```bash
   git config --global user.name "Tu Nombre"
   git config --global user.email "tu-correo@ejemplo.com"
   ```

2. **Clonar el repositorio oficial**:
   ```bash
   git clone https://github.com/JCHUIZ10/RestaurantCloud_AI_backend.git
   ```

3. **Entrar a la carpeta raíz del proyecto**:
   ```bash
   cd RestaurantCloud_AI_backend
   ```

4. **Cambiar a la rama `hosting`**, que contiene la versión actual con MySQL:
   ```bash
   # Comprobar las ramas disponibles
   git branch -a
   
   # Cambiar a la rama 'hosting'
   git checkout hosting
   
   # Asegurar que tienes los últimos cambios actualizados del repositorio
   git pull origin hosting
   ```

---

### Paso 2: Crear los Archivos de Configuración (`.env`)

El proyecto requiere 3 archivos `.env` (uno para Docker, otro para la API y otro para el Frontend Web). Debes crearlos copiando los ejemplos `.env.example`:

#### 2.1 Archivo `.env` general de Infraestructura / Docker

Desde la raíz del repositorio (`RestaurantCloud_AI_backend`), entra a `restaurantcloud`:

**En Windows (PowerShell):**
```powershell
cd restaurantcloud
Copy-Item .env.example .env
```
**En Linux / macOS (Bash):**
```bash
cd restaurantcloud
cp .env.example .env
```

*(Este archivo define las credenciales de MySQL, los puertos y las claves de MinIO y Redis. Los valores del ejemplo son solo para desarrollo local; cámbialos en cualquier entorno compartido o desplegado).*

#### 2.2 Archivo `.env` de la API Laravel

Desde la carpeta `restaurantcloud`:

**En Windows (PowerShell):**
```powershell
cd apps/api
Copy-Item .env.example .env
cd ../..
```
**En Linux / macOS (Bash):**
```bash
cd apps/api
cp .env.example .env
cd ../..
```

*(El contenedor Docker de la API leerá este archivo y generará su clave `APP_KEY` automáticamente).*

#### 2.3 Archivo `.env` del Frontend Web

Desde la carpeta `restaurantcloud`:

**En Windows (PowerShell):**
```powershell
cd apps/web
Copy-Item .env.example .env
cd ../..
```
**En Linux / macOS (Bash):**
```bash
cd apps/web
cp .env.example .env
cd ../..
```

Asegúrate de que en `restaurantcloud/apps/web/.env` estén estas líneas:
```env
VITE_API_URL=/api/v1
VITE_USE_REAL_API=true
```

---

### Paso 3: Levantar el Backend y Servicios con Docker

Abre una terminal en la carpeta `restaurantcloud` para levantar toda la infraestructura:

```bash
cd restaurantcloud
docker compose up -d --build
```

#### ¿Qué contenedores se crean y levantan automáticamente?
- **`restaurantcloudIA_db` (MySQL 8.4)**: Corre en el puerto `3306`. Al crearse por primera vez ejecuta `aurea-mysql.sql`, que crea las bases `aurea`, `aurea_analitica` y `aurea_pronostico`, y carga la sede demo **"Aurea"** (productos, mesas, inventario y usuarios).
- **`restaurantcloudIA_redis` (Redis 7)**: Corre en el puerto `6379` para caché de alta velocidad, sesiones y colas.
- **`restaurantcloudIA_minio` & `restaurantcloudIA_minio_init`**: Corre en los puertos `9000` (API S3) y `9001` (Consola Web). Crea automáticamente el bucket `restaurantcloud`.
- **`restaurantcloudIA_migraciones`**: Se ejecuta una vez y termina. Instala dependencias con Composer si faltan, genera `APP_KEY` y aplica las migraciones pendientes. Es el único contenedor de la API con las credenciales del administrador de la base.
- **`restaurantcloudIA_api` (API con FrankenPHP / Octane)**: Corre en el puerto `8080` y levanta el servidor API de alto rendimiento.
- **`restaurantcloudIA_queue` & `restaurantcloudIA_scheduler`**: Procesamiento asíncrono en segundo plano.
- **`restaurantcloudIA_analitica`, `restaurantcloudIA_pronostico` y `restaurantcloudIA_notificaciones`**: Microservicios, en los puertos `8001`, `8002` y `8003`.
- **`restaurantcloudIA_kong` (Kong)**: Entrada única de la web a la API, en el puerto `8000`. No arranca hasta que se configuren las claves JWT del Paso 4.
- **`restaurantcloudIA_mongo` (MongoDB 7)**: Base de datos propia del microservicio de notificaciones. Puerto `27017`.
- **`restaurantcloudIA_mailpit`**: Bandeja de correos de prueba, en el puerto `8025`.

> El proyecto de Docker Compose se llama `restaurantcloud-ia` y todos sus contenedores empiezan por `restaurantcloudIA_`, con volúmenes propios. Así no comparte datos con el entorno de la rama `monolito`. Ambos entornos usan los mismos puertos, por lo que no pueden estar encendidos a la vez: apaga uno con `docker compose down` antes de levantar el otro.

#### Verificar que todo esté corriendo
```bash
docker compose ps
```
Los contenedores deben figurar en estado `running` o `healthy`, salvo Kong, que se completa en el Paso 4.

Para ver los registros en tiempo real de la API:
```bash
docker compose logs -f api
```

---

### Paso 4: Configurar las Claves JWT y el Almacenamiento MinIO

1. Espera a que la API termine de iniciar (`docker compose logs -f api` muestra `Server running`) y genera un par de claves:

   ```bash
   docker exec restaurantcloudIA_api php artisan jwt:claves
   ```

2. Copia las líneas `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY` que muestra el comando en `restaurantcloud/.env`, en lugar de las que están vacías. No las subas a Git.

3. Aplica el cambio y crea las carpetas de comprobantes y archivos de la empresa demo:

   ```bash
   docker compose up -d
   docker exec -it restaurantcloudIA_api php artisan tenant:init-storage --test
   ```

Los datos de demostración son **sintéticos** y se cargan solos al crear la base de datos.

---

### Paso 5: Correr la Aplicación Web (Frontend SPA)

> [!IMPORTANT]
> **UBICACIÓN OBLIGATORIA PARA CORRER EL PROYECTO WEB:**  
> Para ejecutar la interfaz de usuario debes posicionarte **específicamente dentro de la carpeta `restaurantcloud/apps/web`**.

Abre una **segunda terminal** y navega a la ubicación del frontend:

#### 1. Navegar a la carpeta `web`:
```bash
cd restaurantcloud/apps/web
```

> Si te encuentras en cualquier otra parte del sistema o en la raíz del repositorio, asegúrate de ingresar con la ruta relativa o absoluta:  
> `cd C:\Ruta\Hasta\RestaurantCloud_AI_backend\restaurantcloud\apps\web` (en Windows)

#### 2. Instalar dependencias de Node.js:
```bash
npm install
```

#### 3. Iniciar el servidor de desarrollo Vite:
```bash
npm run dev
```

La consola mostrará el enlace local para abrir la aplicación en tu navegador:
```text
  VITE v5.4.14  ready in 450 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

Abre tu navegador web e ingresa a: **[http://localhost:5173](http://localhost:5173)**

---

## 🌐 URLs y Puertos del Ecosistema

| Servicio | URL / Puerto | Función |
| :--- | :--- | :--- |
| **Frontend Web (SPA)** | [http://localhost:5173](http://localhost:5173) | Interfaz visual interactiva (Salón, Mesas, Caja, KDS) |
| **API Gateway (Kong)** | `http://localhost:8000` | Entrada que usa la web para todas las peticiones `/api` |
| **API REST (Healthcheck)** | [http://localhost:8080/api/v1/health](http://localhost:8080/api/v1/health) | Verificación de que la API está online |
| **Consola MinIO S3** | [http://localhost:9001](http://localhost:9001) | Panel web de archivos S3 (usuario y clave: `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` de tu `.env`) |
| **API S3 MinIO** | [http://localhost:9000](http://localhost:9000) | Almacenamiento directo S3 |
| **MySQL** | `localhost:3306` | Base de datos `aurea` (usuario `rc_app`, clave `DB_APP_PASSWORD` de tu `.env`) |
| **Mailpit** | [http://localhost:8025](http://localhost:8025) | Correos enviados en desarrollo |
| **Redis** | `localhost:6379` | Caché y sesiones en memoria (clave: `REDIS_PASSWORD` de tu `.env`) |

---

## 🔐 Credenciales de Prueba Precargadas

La base de datos viene precargada con usuarios listos para iniciar sesión en **http://localhost:5173**:

### 1. Administrador Global de la Plataforma SaaS
- **Correo:** `admin@restaurantcloud.pe`
- **Contraseña:** `admin-saas2026`
- **Rol:** `admin_saas` (Administración de empresas registradas y planes).

### 2. Sede Demo: Restaurante "Aurea"
| Rol en el Restaurante | Correo de Acceso | Contraseña | ¿Qué puede hacer? |
| :--- | :--- | :--- | :--- |
| **Propietario** | `propietario@aurea.local` | `propietario2026` | Acceso total a finanzas, sedes, configuración y reportes |
| **Administrador de Sede** | `admin@aurea.local` | `admin-local2026` | Configuración de salón, turnos, carta, personal e inventario |
| **Mozo** | `mozo@aurea.local` | `mozo2026` | Mapa de mesas, apertura de pedidos, comanda rápida |
| **Cocina (KDS)** | `cocina@aurea.local` | `cocina2026` | Pantalla de comandas en preparación con despacho en tiempo real |
| **Cajero** | `cajero@aurea.local` | `cajero2026` | Apertura/cierre de turnos de caja, cobro y facturación |

---

## 🛠️ Comandos Frecuentes de Mantenimiento

### Control de Docker (desde la carpeta `restaurantcloud`)
```bash
# Ver estado de los contenedores
docker compose ps

# Apagar contenedores sin perder datos
docker compose down

# Ver logs de la API en vivo
docker compose logs -f api

# Reiniciar la base de datos limpia desde cero (elimina volúmenes; el esquema y los datos demo se cargan de nuevo)
docker compose down -v
docker compose up -d
docker exec -it restaurantcloudIA_api php artisan tenant:init-storage --test
```

### Comandos de la API Laravel (a través de Docker)
```bash
# Correr las pruebas automatizadas del backend
docker exec -it restaurantcloudIA_api php artisan test

# Ver listado de rutas de la API
docker exec -it restaurantcloudIA_api php artisan route:list

# Entrar a la consola interactiva Tinker
docker exec -it restaurantcloudIA_api php artisan tinker

# Limpiar caché de Laravel
docker exec -it restaurantcloudIA_api php artisan optimize:clear
```

### Comandos del Frontend (desde `restaurantcloud/apps/web`)
```bash
# Verificar consistencia visual y de TypeScript
npm run check:ui

# Compilar para producción
npm run build
```

---

## 🤝 Forma de Trabajo del Equipo

1. Actualiza la rama activa (`hosting`) antes de comenzar.
2. Crea una rama con nombre descriptivo, por ejemplo `feature/pedidos-crear-comanda` o `fix/auth-login-tenant`.
3. Implementa dentro del dominio correspondiente en `restaurantcloud/apps/api/app/Domains/<Dominio>`. Los límites de cada módulo están en `app/Domains/README.md`.
4. Mantén los controladores delgados: la regla de negocio vive en acciones o servicios transaccionales.
5. Crea o actualiza pruebas con cada regla relevante.
6. Antes de integrar, ejecuta las pruebas y revisa las rutas:
   ```bash
   docker exec -it restaurantcloudIA_api php artisan test
   docker exec -it restaurantcloudIA_api php artisan route:list --path=api
   ```
7. No subas a Git archivos `.env`, `vendor/`, `node_modules/`, `storage/logs/` ni cachés.
8. Sí incluye en el commit las migraciones y scripts SQL, las pruebas, los cambios a `composer.json`/`composer.lock` y, cuando corresponda, a `package.json` y su lockfile.
9. Backend y frontend conservan instalaciones independientes: no agregues dependencias de React al `package.json` de `apps/api`.

Antes de implementar un módulo, revisa `context/proyect_context.md` (arquitectura y reglas de negocio), `entregables-u3/04-codigo-y-despliegue/base-de-datos/aurea-mysql.sql` (esquema de la base de datos) y `context/cu.md` (casos de uso y flujos).

---

## ❓ Solución de Problemas Frecuentes

1. **PowerShell bloquea los comandos `npm` en Windows:**  
   Ejecuta en PowerShell:  
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
   ```  
   O usa `npm.cmd run dev` en su lugar.

2. **Conflicto de puertos (3306 o 6379 ocupados):**  
   Si ya tienes MySQL o Redis instalado localmente en tu sistema operativo fuera de Docker, cambia los puertos en `restaurantcloud/.env` (por ejemplo `MYSQL_PORT=3307` y `REDIS_PORT=6380`) y reinicia con `docker compose up -d`.

3. **Kong no arranca o la web no llega a la API:**  
   Falta `JWT_PUBLIC_KEY` en `restaurantcloud/.env`. Repite el Paso 4.

4. **La API muestra error 500 o falta la clave:**  
   Genera la clave de la aplicación con:  
   ```bash
   docker exec -it restaurantcloudIA_api php artisan key:generate --force
   ```
