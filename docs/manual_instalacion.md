# Manual de Instalación y Despliegue — SIGFAR
**Proyecto:** Sistema Integrado de Gestión Farmacéutica (SIGFAR)  
**Desarrollado por:** CodeNexus Soft S.R.L.  
**Cliente:** Farmacias Corporativas “FARMACORP”  
**Materia:** Ingeniería de Software (Semestre II-2026, Grupo “A”) — Universidad NUR  
**Versión del Entregable:** 1.0.0 (Lote A9 - Despliegue y Demostración)

---

## 1. Requisitos de Infraestructura y Sistema

### Requisitos Mínimos de Hardware
* **Procesador:** CPU de 64 bits con 2 núcleos a 2.0 GHz o superior (Intel Core i3 / AMD Ryzen 3 / Apple Silicon).
* **Memoria RAM:** 4 GB de memoria física disponible (8 GB recomendado si se ejecutan contenedores Docker simultáneos).
* **Almacenamiento:** 5 GB de espacio libre en disco para imágenes Docker, volúmenes y registros rotativos de auditoría.
* **Red:** Conexión TCP/IP local con acceso a los puertos `8080` (Web Nginx), `3000` (API REST) y `5432` (PostgreSQL).

### Requisitos de Software
* **Sistema Operativo:** Windows 10/11 (con WSL2 habilitado), macOS Ventura/Sonoma o Linux (Ubuntu 22.04 LTS / Debian 12).
* **Motor de Contenedores:** Docker Desktop 4.25+ o Docker Engine con Docker Compose v2.20+.
* **Entorno de Ejecución Local (Opcional para desarrollo sin Docker):**
  * Node.js $\ge 20.0.0$ (recomendado LTS v20 o v22; v24 soportado).
  * npm $\ge 10.0.0$.
  * PostgreSQL $\ge 15.0$ (instancia local o en la nube).

---

## 2. Método de Despliegue Principal: Docker Compose (Producción)

El despliegue con Docker Compose levanta la arquitectura completa en contenedores aislados y coordinados mediante un solo comando.

### Arquitectura de Contenedores
```mermaid
graph TD
    Client["Navegador Web / Lector POS (Puerto 8080)"] --> Web["Contenedor: web (Nginx 1.24)"]
    Web -->|"Proxy inverso /api/*"| Api["Contenedor: api (Node.js 20 Express)"]
    Api -->|"Conexión TCP :5432"| DB["Contenedor: db (PostgreSQL 15.4)"]
    Api -.-> LogsVol[("Volumen: sigfar_logs")]
    Api -.-> BackupsVol[("Volumen: sigfar_backups")]
    DB -.-> DataVol[("Volumen: sigfar_pgdata")]
```

### Paso 1: Configurar Variables de Entorno
En la raíz del proyecto `sigfar/backend/`, crear el archivo `.env` tomando como base `.env.example`:

```bash
# Variables esenciales del Backend (.env)
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://sigfar:sigfar_dev@db:5432/sigfar?schema=public
CORS_ORIGIN=http://localhost:8080
JWT_SECRET=super_secret_jwt_key_2026_farmacorp_security_minimum_32_chars
JWT_EXPIRES_IN=8h
SEED_ADMIN_PASSWORD="AdminPassword2026!"
LOG_DIR=logs
LOG_TO_FILE=true
```

> [!IMPORTANT]
> El valor de `SEED_ADMIN_PASSWORD` debe cumplir con la directriz de seguridad institucional: al menos 10 caracteres, una mayúscula, una minúscula, un número y un símbolo.

### Paso 2: Levantar los Contenedores
Desde el directorio raíz de la carpeta `sigfar/`:

```bash
# Compilar las imágenes y levantar los 3 servicios en segundo plano
docker compose -f infra/docker-compose.yml up --build -d
```

### Paso 3: Verificar Estado y Salud del Despliegue
Verificar que los tres contenedores se encuentren en estado `Up` y que la base de datos informe `healthy`:

```bash
docker compose -f infra/docker-compose.yml ps
```

Comprobar la disponibilidad de la API REST mediante `curl` o el navegador:
* **Estado de Proceso Vivo:** `curl http://localhost:3000/api/health`
* **Estado de Conexión a Base de Datos:** `curl http://localhost:3000/api/health/ready`

### Paso 4: Inicialización de Datos (Seed Oficial)
El contenedor de backend aplica automáticamente las migraciones pendientes con `npx prisma migrate deploy`. Para precargar las sucursales, roles, medicamentos y plan contable, ejecutar el seed:

```bash
docker compose -f infra/docker-compose.yml exec api npm run prisma:seed
```

### Paso 5: Acceso al Sistema
* **Aplicación Web SIGFAR:** Abrir el navegador en `http://localhost:8080`.
* **API REST:** Disponible en `http://localhost:3000/api`.

---

## 3. Método de Despliegue Secundario: Ejecución Local en Desarrollo

Para desarrollo activo y pruebas de código sin empaquetado en contenedores:

### Paso 1: Base de Datos PostgreSQL
Se puede levantar únicamente la base de datos de Docker Compose:
```bash
docker compose -f infra/docker-compose.yml up -d db
```

### Paso 2: Servidor Backend
```bash
cd sigfar/backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```
La API escuchará en `http://localhost:3000/api`.

### Paso 3: Cliente Frontend
En una segunda terminal:
```bash
cd sigfar/frontend
npm install
npm run dev
```
La interfaz web estará disponible en `http://localhost:5173`.

---

## 4. Diagnóstico Operativo y Monitoreo de Logs

SIGFAR implementa el estándar corporativo de observabilidad estructurada con **Pino** y archivos rotativos diarios de 10 MB.

### Comandos de Inspección Rápida (desde `sigfar/backend/`):
```bash
# Consultar errores recientes con su pila de traza
npm run logs:errors

# Monitorear peticiones en vivo en tiempo real
npm run logs:live

# Rastrear una transacción específica mediante su Support/Request ID
npm run logs -- --id 43ae987a-5867-41ab-8c51-398093c2e093

# Resumen de actividad de la última hora (throughput, p95 y fallos)
npm run logs -- --desde 1h --resumen
```

---

## 5. Procedimiento de Cierre y Limpieza de Infraestructura

Para detener los servicios de Docker preservando los datos:
```bash
docker compose -f infra/docker-compose.yml down
```

Para reiniciar la infraestructura desde cero eliminando los volúmenes de datos:
```bash
docker compose -f infra/docker-compose.yml down -v
```
