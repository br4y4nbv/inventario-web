# Inventario Web

<!-- Cuando exista el workflow de CI, descomenta esta línea:
![CI](https://github.com/br4y4nbv/inventario-web/actions/workflows/ci.yml/badge.svg)
-->

Interfaz web de un sistema de inventario, hecha con **Angular 22** y TypeScript. Consume la API REST
[Inventario API](https://github.com/br4y4nbv/inventario-api) (Spring Boot, JWT, PostgreSQL), que lleva el
control de concurrencia y las reglas de negocio; esta aplicación se ocupa de la experiencia: sesión,
permisos por rol, formularios con validación y errores del servidor mostrados donde corresponde.

**Demo:** https://URL_DEL_FRONTEND.onrender.com
**API (Swagger UI):** https://URL_DE_LA_API.onrender.com/swagger-ui.html

> **La demo corre en planes gratuitos.** Si nadie la ha usado en los últimos 15 minutos, el servidor se
> duerme y la primera petición tarda hasta un minuto en despertarlo. Después responde con normalidad.

![Dashboard](docs/img/dashboard.png)

## Cuentas de demostración

| Rol | Correo | Contraseña | Qué puede hacer |
|---|---|---|---|
| `ADMIN` | `admin@ejemplo.com` | `admin1234` | Crear, editar y desactivar productos, y registrar movimientos |
| `USER` | Créala en `/registro` | La que elijas | Consultar productos y registrar movimientos |

Los datos de la demo son públicos y pueden borrarse en cualquier momento.

## Qué resuelve

Permite operar un inventario sin editar el stock directamente: cada cambio es un **movimiento**
(entrada, salida o ajuste) que queda en un historial con su autor, su motivo y el stock resultante. La
interfaz muestra el estado actual, avisa de los productos con stock bajo y explica con claridad por qué
el servidor rechaza una operación (por ejemplo, una salida mayor al stock disponible).

## Características

- **Sesión con JWT:** login y registro, sesión que se restaura al recargar y se cierra sola al vencer el token o ante un `401`
- **Permisos por rol:** rutas protegidas con *guards*, y acciones de administración visibles solo para `ADMIN`
- **Listado de productos** con búsqueda, filtros (estado, stock bajo, rango de precios), orden por columna y paginación, resueltos en el servidor
- **Gestión de productos (`ADMIN`):** crear, editar y desactivar, con confirmación antes de desactivar
- **Movimientos de stock:** formulario con validación en el cliente y, si el servidor lo rechaza, su mensaje junto al campo
- **Historial de movimientos** por producto, con filtros por tipo y fechas
- **Dashboard:** totales, productos con stock bajo, gráfico de stock y últimos movimientos; cada bloque carga por separado y permite reintentar
- **Accesibilidad:** etiquetas en todos los campos, `aria-sort` en las tablas, avisos con `role="alert"` y diálogo nativo `<dialog>`; el stock bajo se indica con texto además de color
- **Pruebas:** unitarias con Vitest y end to end con Playwright contra la API real

![Productos](docs/img/productos.png)

## Arquitectura

```mermaid
flowchart LR
    U["Navegador"] -->|"HTTPS"| S["Render · sitio estático (Angular)"]
    S -->|"reescritura /api/*"| A["Render · Inventario API (Spring Boot)"]
    A -->|"JDBC + SSL"| D[("Neon · PostgreSQL")]
```

El frontend llama siempre a rutas relativas (`/api/...`). En desarrollo las atiende un proxy de `ng serve`;
en producción, una regla de reescritura del sitio estático las reenvía a la API. Por eso el código no
tiene URLs por entorno ni hace falta configurar CORS.

### Estructura del proyecto

```
src/app/
├── core/auth/          # sesión, interceptor HTTP y guards
├── shared/             # componentes y utilidades reutilizables (encabezado, Loadable)
└── features/
    ├── auth/           # login y registro
    ├── dashboard/      # totales, stock bajo, gráfico, últimos movimientos
    ├── products/       # listado, formulario de alta y edición
    ├── movements/      # registro e historial de movimientos
    └── errors/         # pantalla 403
e2e/                    # pruebas end to end (Playwright)
```

Componentes independientes (*standalone*), señales (*signals*), control de flujo nativo (`@if`, `@for`) y
formularios reactivos tipados.

## Ejecutar en desarrollo

Requisitos: Node.js `^22.22.3`, `^24.15` o `26+`, y la API en marcha en `http://localhost:8080`.

1. Levanta la API (en otra terminal, desde el repositorio del backend):

   ```bash
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
   ```

   El perfil `dev` crea un administrador de desarrollo local: `admin@inventario.local` / `Admin12345!`.

2. Arranca el frontend:

   ```bash
   npm install
   npm start
   ```

La aplicación queda en http://localhost:4200. `proxy.conf.json` envía `/api` a `localhost:8080`.

## Pruebas

```bash
ng test --no-watch      # unitarias
npm run e2e             # end to end
```

- **Unitarias (Vitest):** servicio de autenticación, interceptor, guards, utilidades y el formulario de registro
- **End to end (Playwright):** un navegador real recorre la aplicación contra la API de verdad: login, permisos, alta, edición y desactivación de productos, movimientos, error de stock insuficiente y rechazo de un `USER` con `403`. Playwright arranca solo la API (perfil `dev`, con Docker) y `ng serve`. Espera encontrar el repositorio del backend en `../inventario-api`
- Cada prueba E2E crea sus propios datos con nombres únicos, así que pueden repetirse sin limpiar la base de datos

Requisitos de las pruebas E2E: Docker en ejecución y JDK 21.

## Despliegue

Todo corre en planes gratuitos:

| Pieza | Servicio | Configuración |
|---|---|---|
| Base de datos | Neon (PostgreSQL) | Conexión directa con SSL |
| API | Render, servicio web con Docker | Variables de entorno `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| Frontend | Render, sitio estático | Build `npm ci && npm run build`, publica `dist/inventario-web/browser` |

Reglas del sitio estático, en este orden:

| Origen | Destino | Acción |
|---|---|---|
| `/api/*` | `https://inventario-api-lywl.onrender.com` | Rewrite |
| `/*` | `/index.html` | Rewrite |

La primera hace de proxy hacia la API; la segunda deja que el *router* de Angular resuelva las rutas
(`/dashboard`, `/productos/3/movimientos`...) al recargar la página.

## Decisiones de diseño

- **El servidor es la fuente de verdad:** tras registrar un movimiento se vuelve a leer el producto, y no se bloquea una salida por el stock que muestra la pantalla, porque puede estar desactualizado. Si dos personas venden lo último a la vez, decide el servidor y la interfaz explica el `409`
- **Los *guards* mejoran la experiencia, no dan seguridad:** ocultar un botón no impide llamar a la API. La protección real está en el backend, y una prueba E2E lo comprueba (un `USER` recibe `403` al intentar crear un producto)
- **Errores del servidor junto a su campo:** el formato `ProblemDetail` de la API trae un mapa `errores`; cada mensaje se muestra bajo el campo al que corresponde
- **Filtros que se aplican al pulsar «Buscar»:** cambiar de página u orden no arrastra lo que se esté escribiendo, y una petición lenta se descarta si ya hay una más reciente, para que nunca llegue una respuesta vieja encima de una nueva
- **Cargas independientes en el dashboard:** si falla una petición, el resto sigue visible y se puede reintentar
- **Gráfico sin librerías:** barras con CSS y el valor numérico al lado. Es accesible y no añade dependencias
- **Rutas relativas a `/api`:** el mismo código funciona en desarrollo y en producción sin variables por entorno ni CORS
- **El interceptor no adjunta el token a las rutas públicas:** un token viejo enviado al login o al registro haría que el servidor responda `401` aunque la ruta sea abierta

## Limitaciones conocidas y mejoras futuras

- El token se guarda en `localStorage`, accesible para cualquier script de la página si hubiera una vulnerabilidad XSS. Una alternativa más robusta es una cookie `HttpOnly` con protección CSRF y tokens de vida corta con *refresh token*
- La API no ofrece reactivar un producto desactivado, así que desde la interfaz es una acción de un solo sentido
- El rol viaja dentro del token: un cambio de rol se aplica cuando el token expira (60 minutos)
- En la demo gratuita, el primer acceso tras un rato de inactividad tarda hasta un minuto. Se podría mostrar un aviso de «servidor despertando» mientras la API responde
- Las fechas del historial se muestran en la zona horaria del navegador, pero los filtros por fecha de la API se interpretan en UTC
- Pendiente: CI en GitHub Actions (pruebas unitarias y E2E) y un `docker compose` que levante todo el sistema

## Licencia

MIT