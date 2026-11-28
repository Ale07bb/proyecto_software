# Tareas de observabilidad y clean code — SIGFAR

Responsables según los perfiles de `agents/` (CodeNexus Soft S.R.L.). Estado: ✅ hecho · ⬜ pendiente. Cada tarea indica **cómo se verifica**.

## A. Hecho en este lote (logs masivos + clean code)

| # | Tarea | Resp. | Verificación |
|---|---|---|---|
| ✅ L1 | Logger estructurado (pino) con redacción de secretos, niveles por entorno, archivos rotativos diarios/10 MB (`app` y `error`) | CTO | `backend/src/config/logger.ts`; archivos en `backend/logs/` |
| ✅ L2 | `X-Request-Id` de punta a punta + `idPeticion` en todo error | CTO | `tests/logs.test.ts` |
| ✅ L3 | Una línea por petición con nivel según resultado y marca de lentas (≥ 1000 ms) | CTO | `tests/logs.test.ts` |
| ✅ L4 | Errores 500 con pila completa; el cliente solo recibe el código de soporte | CTO | `tests/logs.test.ts` |
| ✅ L5 | Consultas Prisma: lentas (≥ 300 ms) en `warn`, todas en `trace`, sin parámetros | CTO | `src/database/prisma.ts` |
| ✅ L6 | Manejadores de proceso (`uncaughtException`, `unhandledRejection`), puerto ocupado y cierre ordenado con vaciado de logs | CTO | Probado: puerto 3000 ocupado y promesa rechazada quedaron en `error.*.log` |
| ✅ L7 | `GET /api/health` (vivo) y `GET /api/health/ready` (base de datos, 503 si cae) | CTO | `tests/logs.test.ts` |
| ✅ L8 | `POST /api/logs/cliente` (público, limitado y validado) | CTO · QA | `tests/logs.test.ts` |
| ✅ L9 | CLI `npm run logs`, `logs:errors`, `logs:live` (filtros, resumen, seguimiento) | CTO | `tests/logs-cli.test.ts` y uso real |
| ✅ L10 | Frontend: `ErrorBoundary`, captura global, código de soporte y `X-Request-Id` | CTO · Marketing (UX del mensaje) | `observabilidad.test.tsx` |
| ✅ C1 | Reglas ESLint de clean code (complejidad, tamaño, anidamiento, parámetros, etc.) | CTO | `npm run lint` |
| ✅ C2 | `docs/CLEAN_CODE.md`, `docs/LOGGING.md` y plantilla de pull request | Scrum Master | Este directorio y `.github/` |

## B. Tareas siguientes (en orden)

| # | Tarea | Resp. | Cuándo | Hecho cuando… |
|---|---|---|---|---|
| ⬜ T1 | `npm run lint` ya falla con cualquier advertencia (`--max-warnings 0`); falta ejecutarlo en el CI de GitHub Actions (lote A1) | Scrum Master | Lote A1 | Un PR con advertencia nueva queda bloqueado |
| ✅ T2 | Cada service nuevo (A3 en adelante) recibe su logger por constructor y registra solo los hechos de negocio relevantes (`info`). **A3, A4, A5, A6 y A7 hechos** (transferencia, alertas, órdenes de compra, venta confirmada/anulada, asientos automáticos, outbox, reportes, notificaciones, biometría y respaldos) | CTO | A3–A7 | Pruebas con logger falso verifican las líneas de auditoría y negocio emitidas |
| 🟡 T3 | Registrar en `warn` los rechazos de dominio: lote con < 6 meses (RF-03), stock insuficiente, transferencia sin Guía de Remisión. **Hecho:** lote rechazado y lote vencido a cuarentena; **stock insuficiente en venta ya se registra**; falta en transferencia | CTO | A3–A4 | `npm run logs -- --modulo inventario` los muestra con el lote y la sucursal |
| ✅ T4 | Log de descuadre contable: si Debe ≠ Haber en un asiento, `error` con el ID de venta (nunca se guarda un asiento descuadrado) | Administración (Leidy) | A6 | Prueba que fuerza el descuadre y comprueba el log de error y el rechazo en base de datos |
| ⬜ T5 | Métricas operativas en `/api/health/ready` por lote: lotes por vencer, cola de notificaciones | CTO | A7 | Campos nuevos en la respuesta con pruebas |
| ✅ T6 | Pruebas de carga (100 usuarios concurrentes, scripts `scripts/carga.ts` y `scripts/k6-load-test.js`) con registro de `duracionMs` p95 (233.14 ms, meta < 2000 ms, 0% error) | QA Lead | A8 | `npm run test:carga` ejecutado con éxito y documentado en `reporte_calidad.md` |
| ⬜ T7 | Evidencia para el informe de IS: capturas de `logs:errors` y de `--resumen` en la sección de mantenibilidad/monitoreo (ISO 25010) | Marketing (Alejandro) | Informe final | Figura y tabla citadas en el informe |
| ✅ T8 | Producción: volumen montado `sigfar_logs:/app/logs` y `sigfar_backups:/app/backups` en `docker-compose.yml` para persistencia y auditoría | CTO | A9 | `docker-compose.yml` actualizado y verificado |
| ✅ T9 | Política de retención y privacidad de logs (14 días; sin datos personales, redacción de secretos con Pino) documentada para FARMACORP | CEO (Kevin) | A9 | Documentado en `sigfar/docs/manual_usuario.md` § 4 |
| ⬜ T10 | Revisión quincenal de advertencias del linter y de los errores más frecuentes (`--resumen`) en la retrospectiva Scrum | Scrum Master | Cada sprint | Acta de retrospectiva con acciones |

## C. Cómo usar esta lista
1. Cada tarea pasa a una tarjeta del tablero con el responsable.
2. Al cerrarla se marca ✅ aquí y se anota en `memory.md`.
3. Las tareas T2–T4 se cumplen **dentro** de los lotes de negocio, no como trabajo aparte.
