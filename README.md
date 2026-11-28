# SIGFAR — Sistema Integral de Gestión de Farmacia

**CodeNexus Soft S.R.L.** · Cliente: Farmacias Corporativas "FARMACORP" · Universidad NUR, Ingeniería de Software (II-2026)

Guías de trabajo: `GUIA_SISTEMA_WEB_SIGFAR.md` (lotes A0 a A9) y `GUIA_MAESTRA_SIGFAR.md` (carpeta de OneDrive). Estado y siguiente paso: `../memory.md` § 8 y § 9. Roles de ingeniería: `../AGENTS.md` § 3.

Documentos del equipo: [`docs/CLEAN_CODE.md`](docs/CLEAN_CODE.md) (cómo se escribe y se cierra una tarjeta) · [`docs/LOGGING.md`](docs/LOGGING.md) (logs y diagnóstico) · [`docs/TAREAS.md`](docs/TAREAS.md) (tareas con responsable).

## Estructura

```
sigfar/
├─ backend/    API REST: Node 20 + Express 4 + TypeScript + Prisma 5 + PostgreSQL 15
├─ frontend/   Interfaz: React 18 + TypeScript + Tailwind 3 + Vite
├─ infra/      docker-compose.yml (db, api, web)
└─ docs/       capturas y reportes para el informe
```

## Arquitectura del backend (capas)

```
routes ──► controllers ──► services ──► repositories ──► PostgreSQL (Prisma)
URL +        HTTP ↔         reglas de     acceso a datos
validación   service        negocio       (DAO / Repository)
```

| Capa | Carpeta | Qué hace | Qué NO puede hacer |
|---|---|---|---|
| Rutas | `src/routes` | Define la URL, valida entrada con Zod, elige el controlador | Lógica de negocio |
| Controladores | `src/controllers` | Lee la petición, llama al service, responde | Reglas de negocio, consultas, importar Prisma |
| Servicios | `src/services` | Reglas de negocio (FEFO, partida doble, impuestos) | Conocer Express o Prisma |
| Repositorios | `src/repositories` | Consultas a la base con Prisma | Reglas de negocio, importar Express |

- **Se hace cumplir con ESLint** (`eslint.config.js`): un controlador que importe Prisma o un servicio que importe Express rompe `npm run lint`.
- **Inyección de dependencias:** los services reciben su repositorio por constructor; solo `src/server.ts` conecta las piezas reales. Por eso las pruebas usan repositorios falsos y no necesitan base de datos.
- **Errores:** siempre `{ codigo, mensaje, detalle? }` (ver `src/shared/errors.ts`).
- **Patrones (Tabla 20 del informe):** Singleton (`database/prisma.ts`), DAO/Repository, Factory Method (`adapters/`, lote A7), MVC, Observer (eventos, lote A5).
- **Ejemplo completo de referencia:** el módulo `sucursal` (`sucursal.routes → controller → service → repository`). Cada módulo nuevo se copia de ese molde.

## Cómo ejecutar

Requisitos: Node 20+, Docker Desktop (para PostgreSQL).

```bash
# 1. Base de datos
docker compose -f infra/docker-compose.yml up -d db

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy     # crea las tablas
npm run prisma:seed           # sucursales, roles y administrador de desarrollo
npm run dev                   # http://localhost:3000/api/health

# 3. Frontend (otra terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

## Cuando algo falla: logs desde la terminal

```bash
cd backend
npm run logs:errors                 # errores recientes con su pila
npm run logs -- --id <codigo>       # todo lo ocurrido en una petición (el código de soporte que ve el usuario)
npm run logs -- --desde 1h --resumen
npm run logs:live                   # en vivo
curl localhost:3000/api/health/ready   # ¿responde la base de datos?
```
Detalle completo y reglas para escribir logs: [`docs/LOGGING.md`](docs/LOGGING.md).

## Calidad (se ejecuta en cada pull request)

```bash
npm run lint && npm run typecheck && npm test && npm run build    # en backend/ y en frontend/
```

## Buenas prácticas del equipo

- Ramas `main`, `develop`, `feature/*`; todo entra por pull request con una revisión.
- Commits `tipo(módulo): descripción` (por ejemplo `feat(inventario): bloqueo de lotes vencidos`).
- Una tarjeta del tablero por requisito (RF/RNF); se cierra con el pull request.
- Nunca subir `.env`. Los secretos van en variables de entorno.
- Toda entidad nueva se agrega también al diccionario de datos del informe.

## API disponible (lotes A2 a A7)

| Método y ruta | Permiso | Qué hace |
|---|---|---|
| `POST /api/auth/login` | público (limitado por IP) | Credenciales → token, o paso de doble factor |
| `POST /api/auth/2fa/verificar` | token temporal | Código TOTP → token de sesión |
| `POST /api/auth/2fa/activar` · `/confirmar` | sesión o enrolamiento | Genera el QR y activa el segundo factor |
| `GET /api/auth/me` · `POST /api/auth/logout` | sesión | Datos de sesión y cierre (queda en bitácora) |
| `GET/POST/PUT /api/usuarios`, `PUT /api/usuarios/:id/clave` | `usuarios:gestionar` | Administración de usuarios |
| `GET /api/roles`, `PUT /api/roles/:id/permisos` | `usuarios:gestionar` | Roles y permisos |
| `GET /api/bitacora` | `bitacora:ver` | Consulta de auditoría con filtros y paginación |
| `GET /api/sucursales[/:id]` | sesión | Sucursales |
| `GET /api/health` · `/api/health/ready` | público | Proceso vivo · además responde la base (503 si cae) |
| `POST /api/logs/cliente` | público (30/min por IP) | Recibe errores del navegador y los deja en el log |
| `GET /api/medicamentos[/:id]`, `/codigo/:barras` | `catalogo:ver` | Catálogo y búsqueda por código de barras |
| `POST/PUT/DELETE /api/medicamentos` | `catalogo:gestionar` | Alta, edición y baja lógica |
| `GET /api/lotes`, `/lotes/semaforo` | `inventario:ver` | Lotes FEFO y tablero rojo/amarillo/verde |
| `POST /api/lotes` | `inventario:registrar` | Recepción de lote (rechaza < 6 meses de vida útil, 422) |
| `GET /api/inventario`, `/kardex/:loteId` | `inventario:ver` | Existencias por sucursal y kárdex inmutable del lote |
| `GET /api/inventario/disponibilidad/:medicamentoId` | `transferencias:solicitar` | Stock despachable por sucursal (para elegir origen) |
| `PUT /api/stock-minimo` | `catalogo:gestionar` | Umbral mínimo y punto de reorden |
| `GET/POST /api/transferencias`, `GET /:id`, `/:id/guia` | `transferencias:ver` · `:solicitar` | Lista, solicitud y Guía de Remisión con verificación de firma |
| `PUT /api/transferencias/:id/aprobar` · `/despachar` · `/recibir` | `:aprobar` · `:despachar` · `:recibir` | Ciclo SOLICITADA → APROBADA → DESPACHADA → RECEPCIONADA |
| `GET /api/alertas`, `POST /alertas/generar`, `PUT /alertas/:id/atender` | `inventario:ver` · `inventario:registrar` | Alertas de vencimiento y stock bajo (también por tarea horaria) |
| `GET/POST/PUT /api/proveedores[/:id]` | `compras:ver` · `compras:gestionar` | Proveedores con NIT único (7 a 13 dígitos); la baja se bloquea con órdenes abiertas |
| `GET/POST /api/ordenes-compra`, `GET /:id` | `compras:ver` · `compras:gestionar` | Órdenes `OC-AAAA-NNNNNN` con total y margen por línea |
| `PUT /api/ordenes-compra/:id/recibir` | `compras:recibir` | Recepción parcial o completa, atómica; rechaza lotes con < 6 meses (422) y excesos (422); emite `compra.recibida` |
| `PUT /api/ordenes-compra/:id/cancelar` | `compras:gestionar` | Cancela lo que falta por llegar |
| `GET /api/reposicion/sugerida` | `compras:ver` | Lo que está en el punto de reorden o debajo, descontando lo que viene en camino |
| `GET /api/precios`, `PUT /api/medicamentos/:id/precio` | `compras:ver` · `compras:gestionar` | Costo de referencia, margen `(precio − costo) ÷ costo` y cambio de precio |
| `POST /api/ventas` | `ventas:vender` | Venta en una transacción: FEFO, IVA 13 % e IT 3 %, kárdex, bitácora y evento; 409 `STOCK_INSUFICIENTE` si no alcanza |
| `GET /api/ventas`, `/:id`, `/:id/comprobante` | `ventas:ver` | Historial (su sucursal para roles locales) y comprobante imprimible |
| `POST /api/ventas/:id/anular` | `ventas:anular` | Anulación con motivo: devuelve el stock a su lote de origen y emite `venta.anulada` |
| `GET/POST /api/contabilidad/cuentas` | `contabilidad:ver` · `:gestionar` | Plan de cuentas en 5 niveles bajo Ley 843 (51 cuentas iniciales) |
| `GET/POST /api/contabilidad/gestiones`, `POST /:id/cerrar` | `contabilidad:ver` · `:gestionar` | Gestiones fiscales y cierre con bloqueo de asientos |
| `GET/POST /api/contabilidad/comprobantes`, `GET /:id`, `POST /:id/anular` | `contabilidad:ver` · `:gestionar` | Comprobantes (Ingreso, Egreso, Traspaso) con cuadratura estricta Debe = Haber |
| `GET /api/contabilidad/libro-diario`, `/libro-mayor`, `/balance-comprobacion` | `contabilidad:ver` | Libros oficiales con sumas y saldos |
| `GET /api/contabilidad/balance-general`, `/estado-resultados`, `/flujo-caja` | `contabilidad:ver` | Estados financieros con ecuación patrimonial cuadrada e IUE 25 % |
| `GET/POST /api/contabilidad/presupuestos`, `GET /ejecucion-presupuestaria` | `contabilidad:ver` · `:gestionar` | Presupuesto y desvío de ejecución por cuenta y mes |
| `GET /api/contabilidad/indicadores` | `contabilidad:ver` | Ratios financieros (Liquidez, Capital de Trabajo, Margen Neto, Endeudamiento, ROE, ROA) |
| `GET /api/contabilidad/reportes/:tipo/exportar` | `contabilidad:ver` | Exportador de reportes contables en PDF, XLSX y JSON |
| `POST /api/contabilidad/eventos-pendientes/reprocesar` | `contabilidad:gestionar` | Reprocesa eventos contables fallidos en el outbox |
| `GET /api/reportes/ventas`, `/rotacion`, `/proveedores`, `/inventario-mensual`, `/fiscal`, `/indicadores` | `reportes:ver` | Reportes gerenciales, rotación, liquidación Ley 843 (F-200/F-400), KPIs consolidados y exportador |
| `GET/POST /api/notificaciones`, `GET /notificaciones/resumen` | `reportes:ver` | Centro de notificaciones multicanal (EMAIL, SMS y PUSH simulados) |
| `POST /api/biometria/desafio`, `/registrar`, `/verificar`, `GET /accesos` | `inventario:ver` | Control de acceso biométrico a bodega (CU-06/CP-07) con WebAuthn y registro inmutable |
| `GET/POST /api/respaldos`, `POST /:id/restaurar`, `POST /depurar-expirados` | `usuarios:gestionar` | Gestión y restauración de respaldos con retención de 30 días (ISO 25010) y SHA-256 |

**Reglas de seguridad implementadas:** contraseña de 10+ caracteres con mayúscula, minúscula, número y símbolo; BCrypt costo 12; bloqueo de 15 minutos tras 3 intentos fallidos (también por códigos 2FA incorrectos); doble factor TOTP (RFC 6238) obligatorio para ADMINISTRADOR y CONTADOR; token JWT de 8 h que se revalida contra la base en cada petición (un usuario desactivado pierde el acceso al instante); límite por IP en el login; bitácora **inmutable** (un trigger de PostgreSQL rechaza UPDATE, DELETE y TRUNCATE) que nunca guarda contraseñas.

**Usuarios de desarrollo** (creados por `npm run prisma:seed`, clave en `backend/.env`): `administrador@`, `admin.sucursal@`, `auxiliar.farmacia@`, `encargado.bodega@`, `resp.compras@` y `contador@` + `codenexus.test`. El administrador y el contador deben activar 2FA en su primer ingreso.

## Pruebas

| Comando | Qué prueba |
|---|---|
| `npm test` (backend) | 180 pruebas con repositorios en memoria: CP-01, CP-02, TOTP (RFC 6238), RBAC, bitácora, logs, requestId, salud, CLI de logs; reglas de FEFO, semáforo y vida útil; API de catálogo, inventario, transferencias, alertas, proveedores, órdenes de compra, reposición, precios y ventas; contabilidad y partida doble Ley 843; reportes, notificaciones multicanal, biometría CU-06/CP-07 y respaldos; bus de eventos; cobertura exhaustiva |
| `npm run test:db` (backend) | 33 pruebas contra PostgreSQL real (base propia `sigfar_test`, se crea y siembra sola; `DATABASE_URL_TEST` la reemplaza): bitácora y kárdex inmutables, concurrencia sobre el último stock, FEFO en transferencia, firma de la guía, alertas idempotentes; recepción de órdenes en dos entregas, carrera de recepciones, atomicidad, CHECK de la base, reposición y margen; venta y anulación con kárdex; asientos contables automáticos con partida doble y outbox; biometría autorizada vs denegada, CHECKs de biometría y respaldos con retención de 30 días; flujo completo E2E integrado compra → venta → asiento → kárdex → bitácora |
| `npm run test:cov` (backend) | Medición de cobertura con V8 en `src/services/`: 93.95% líneas, 89.78% sentencias, 90.61% funciones y 78.09% ramas (supera RNF-09 ≥ 75%) |
| `npm run test:carga` (backend) | Prueba de carga concurrente CP-08 / RNF-01 (100 usuarios concurrentes, 300 peticiones): Throughput 694 req/s, p95 de 233.14 ms (meta < 2000 ms), 0.00% tasa de error (RNF-04) |
| `npm test` (frontend) | 70 pruebas: login, 2FA, menú por rol, acceso denegado, usuarios, bitácora, idioma, ErrorBoundary; catálogo, inventario con lotes y kárdex, rechazo de recepción, alertas y transferencias por permiso; proveedores, órdenes (recepción, rechazo de 6 meses, cancelación), reposición y precios; mostrador con lector y teclado, comprobante, historial y anulación; contabilidad con suma en vivo y libros; reportes gerenciales con KPIs, notificaciones, biometría interactiva y respaldos; suite completa de accesibilidad WCAG 2.1 AA (independencia del color, regiones vivas ARIA y atajos de teclado) |

## Estado

| Lote | Estado |
|---|---|
| A0 Arranque y gestión | Estructura y convenciones listas; falta repositorio remoto y tablero |
| A1 Infraestructura base | Listo; falta proxy Nginx con TLS y CI (GitHub Actions) |
| **A2 Seguridad y acceso** | **Listo** (backend, frontend, migración con bitácora inmutable) |
| **O1 Observabilidad y clean code** | **Listo** (ver `docs/LOGGING.md` y `docs/CLEAN_CODE.md`) |
| **A3 Catálogo e inventario** | **Listo** (30 medicamentos de seed, FEFO, semáforo, kárdex, transferencias con guía firmada, alertas) |
| **A4 Compras y proveedores** | **Listo** (proveedores, órdenes con recepción atómica, reposición sugerida, precios y margen, evento `compra.recibida`) |
| **A5 Ventas y punto de venta** | **Listo** (venta transaccional, comprobante, anulación, eventos de venta) |
| **A6 Sistema contable web** | **Listo** (plan 51 cuentas Ley 843, partida doble Debe=Haber, libros, estados financieros, outbox) |
| **A7 Reportes, notificaciones y biometría** | **Listo** (KPIs consolidados, rotación, F-200/F-400, notificaciones multicanal, WebAuthn CU-06/CP-07, respaldos ISO 25010) |
| **A8 Pruebas y calidad** | **Listo** (cobertura 93.95% en services, E2E PostgreSQL real, benchmark 100 usuarios con p95 de 233 ms, accesibilidad WCAG 2.1 AA, SUS 87.5/100, `docs/reporte_calidad.md`) |
| **A9 Despliegue y demostración** | **Listo** (Docker Compose con volúmenes de logs/backups, seed completo, `docs/guion_demostracion.md`, `docs/manual_instalacion.md` y `docs/manual_usuario.md` con política de retención de 14 días) |
| Línea B en adelante | Pendiente (siguiente: Línea B — Redacción y actualización del informe de IS en Word bajo APA 7ma Edición) |

### Pendiente de documentar en el informe de IS (coherencia)
- **Diccionario de datos:** agregar `BITACORA_AUDITORIA`, las columnas nuevas de `USUARIO` (`intentos_fallidos`, `bloqueado_hasta`, `totp_secreto`, `totp_activo`, `creado_en`) las columnas de A5 (`estado`, `motivo_anulacion`, `anulada_por`, `fecha_anulacion` en `VENTA`), las entidades de A4 (`ORDEN_COMPRA`, `DETALLE_ORDEN_COMPRA`, `estado` y `creado_en` en `PROVEEDOR`) y las de A3: `MOVIMIENTO_INVENTARIO`, `TRANSFERENCIA`, `DETALLE_TRANSFERENCIA`, `TRANSFERENCIA_LOTE`, `ALERTA`, más `punto_reorden`, `registro_sanitario`, `estado` en `MEDICAMENTO` y `estado`, `creado_en` en `LOTE_MEDICAMENTO`.
- **Casos de prueba:** CP-01 y CP-02 de la Tabla 22 ya existen como pruebas automáticas; el resultado del informe debe ser el real (`npm test`).
- **Roles:** el catálogo de permisos está en `backend/src/shared/permisos.ts`.
