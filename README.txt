AUREA (RestaurantCloud AI)
Organización de carpetas y servicios
================================================================

Aurea es una plataforma web para administrar restaurantes: salón, pedidos,
cocina, caja, comprobantes, inventario, reportes y pronóstico de demanda.

Sistema:  https://aplicacionesenlanube.solucionesinformaticas.pe/nube/grupo04/
Código:   https://github.com/JCHUIZ10/RestaurantCloud_AI_backend (rama hosting)

Para ingresar, abrir "Iniciar Sesión" y pulsar "Accesos Demo & Beta".
Ahí están las cuentas de prueba de cada rol.


1. DÓNDE SE EJECUTA CADA SERVICIO
----------------------------------------------------------------

La aplicación principal y sus bases de datos están en el hosting, dentro de
la carpeta grupo04. Lo que el hosting no puede ejecutar está en servicios
externos: el pronóstico en Google Cloud Run y los demás en una VPS.

HOSTING (carpeta grupo04)

  Web             Pantallas del sistema. React y TypeScript.
  API principal   Reglas del negocio: pedidos, caja, inventario, usuarios.
                  Laravel (PHP 8.3).
  Analítica       Reportes de ventas, platos y personal.
                  FastAPI (Python 3.12).
  Bases de datos  MariaDB. Una base por servicio: sistema principal,
                  analítica y pronóstico.

GOOGLE CLOUD RUN

  Pronóstico      Estima la demanda de cada plato y ayuda a preparar las
                  compras. FastAPI (Python 3.12). Se enciende cuando se usa,
                  por eso la primera consulta puede tardar medio minuto.

VPS

  Notificaciones  Avisos en vivo, por ejemplo "Pedido listo". Node.js.
  MongoDB         Base de datos de las notificaciones.
  Kong            Puerta de entrada de los avisos: valida la sesión y
                  limita la cantidad de peticiones.
  MinIO           Guarda los comprobantes en PDF (privados) y las fotos de
                  los platos (públicas).
  Tareas          Cada minuto pide a la API que reintente los envíos
                  pendientes, porque el hosting no usa cron.


2. CÓMO SE COMUNICAN
----------------------------------------------------------------

  Navegador
     |
     |-- Web y API principal (hosting) ---- base principal
     |        |
     |        |-- envía las ventas -------> Analítica (hosting)
     |        |-- solicita el pronóstico -> Pronóstico (Cloud Run)
     |        |-- publica los avisos -----> Notificaciones (VPS)
     |        |-- guarda los archivos ----> MinIO (VPS)
     |
     |-- Reportes ---> Analítica (hosting) ---- base de analítica
     |
     |-- Avisos -----> Kong (VPS) --> Notificaciones --> MongoDB

  - Las comunicaciones entre la API, analítica, pronóstico y notificaciones
    van firmadas con una clave secreta.
  - La base de datos solo acepta conexiones desde el propio hosting. Por eso
    pronóstico guarda sus resultados a través de la API principal.


3. CARPETAS EN EL HOSTING
----------------------------------------------------------------

  grupo04/
  |-- index.html        Página de inicio de la web
  |-- index.php         Entrada de la API
  |-- .htaccess         Rutas y bloqueo de las carpetas privadas
  |-- assets/           Archivos compilados de la web
  |-- images/           Imágenes de la web
  |-- analitica/        Entrada pública del servicio de analítica
  |-- servicios/        Código privado, sin acceso desde el navegador
      |-- laravel/      API principal y sus dependencias
      |-- analitica/    Servicio de analítica y sus dependencias

  Las dependencias de PHP y Python están dentro de la carpeta de cada
  servicio. No se instala nada para todo el servidor ni se afecta a los
  proyectos de otros grupos.


4. CARPETAS DEL CÓDIGO FUENTE
----------------------------------------------------------------

  RestaurantCloud_AI_backend/
  |-- restaurantcloud/          Código del sistema
  |   |-- apps/
  |   |   |-- api/              API principal (Laravel)
  |   |   |-- web/              Web (React)
  |   |-- services/
  |   |   |-- analitica/        Reportes
  |   |   |-- pronostico/       Pronóstico de demanda
  |   |   |-- notificaciones/   Avisos en vivo
  |   |-- infra/
  |   |   |-- hosting/          Archivos de instalación
  |   |       |-- web/          Entrada de la API y reglas de acceso
  |   |       |-- analitica/    Arranque de analítica
  |   |       |-- vm/           Servicios de la VPS
  |   |-- scripts/              Preparación del entorno y pruebas
  |   |-- docs/                 Guías de operación
  |-- model-ia/                 Datos y entrenamiento del modelo
  |-- entregables-u3/           Informe, manuales y script de la base
  |-- doc-informe-u2/           Sustento del informe de la Unidad II
  |-- doc-2u/                   Diseño de los microservicios
  |-- context/                  Casos de uso y planes de trabajo
  |-- implementacion/           Guías técnicas y diseño de interfaz
  |-- wireframe/                Prototipos por rol

  Dentro de apps/api, cada módulo del negocio tiene su propia carpeta en
  app/Domains (Caja, Carta, Cocina, Inventario, Mesas, Reservas, etc.).
  La web se organiza por rol en src/modules (admin, mozo, cocina, caja, etc.).


5. DÓNDE CONTINUAR
----------------------------------------------------------------

  Instalación en una computadora:  README.md
  Instalación en el hosting:       restaurantcloud/infra/hosting/README.md
  Script de la base de datos:      entregables-u3/04-codigo-y-despliegue/
                                   base-de-datos/aurea-mysql.sql

  Las claves y contraseñas no se incluyen en el código.
