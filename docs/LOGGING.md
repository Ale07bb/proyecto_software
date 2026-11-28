# Guía de logs y diagnóstico — SIGFAR

Objetivo: ante cualquier falla, encontrar **qué pasó, dónde y a quién** en menos de un minuto, desde la terminal.

> **No confundir:** la **bitácora** (`BITACORA_AUDITORIA`, tabla inmutable) es auditoría de negocio (quién hizo qué). Los **logs** son diagnóstico técnico (qué falló y por qué). Son independientes: la bitácora nunca se usa para depurar y los logs nunca guardan contraseñas ni tokens.

## 1. Qué se registra

| Origen | Módulo (`modulo`) | Nivel | Contenido |
|---|---|---|---|
| Una línea por petición HTTP | `http` | info (2xx/3xx) · warn (4xx o lenta ≥ 1000 ms) · error (5xx) | método, ruta, estado, `duracionMs`, `usuarioId`, `rol`, `req.id` |
| Rechazos de negocio | `negocio` | warn | `codigo` (p. ej. `SIN_PERMISO`, `CUENTA_BLOQUEADA`) y mensaje |
| Validación Zod | `validacion` | warn | nombres de los campos inválidos (nunca sus valores) |
| Error inesperado (500) | `errorHandler` | error | error con pila completa, método y ruta |
| Consultas a la base | `prisma` | warn (≥ 300 ms) · trace (todas) | consulta recortada y duración; **sin parámetros** |
| Arranque / cierre | `servidor` | info · fatal | puerto, entorno, nivel, versión de Node; puerto ocupado |
| Excepción o promesa sin manejar | `proceso` | fatal | pila; el proceso se cierra ordenadamente |
| Errores del navegador | `cliente` | error | mensaje, origen, pila, ruta (sin query) y usuario |

`/api/health` y `/api/health/ready` no se registran (ruido de monitoreo).

## 2. Cómo se encuentra una falla

Cada petición lleva un **requestId** (`X-Request-Id`). Si el cliente no lo manda, el servidor lo genera. Toda respuesta de error incluye `idPeticion`; en el navegador, los fallos 5xx y la pantalla de error muestran un **código de soporte**.

```bash
npm run logs -- --id 1f3a9c2e                 # todo lo ocurrido en esa petición (acepta el inicio del código)
npm run logs:errors                           # solo errores recientes (lee error.*.log)
npm run logs -- --nivel warn --desde 30m      # advertencias de la última media hora
npm run logs -- --desde 1h --resumen          # panorama: niveles, estados HTTP, rutas lentas, errores frecuentes
npm run logs -- --lentas                      # peticiones y consultas lentas
npm run logs -- --modulo negocio --usuario 3  # rechazos de negocio de un usuario
npm run logs -- --texto "EADDRINUSE"          # búsqueda de texto libre
npm run logs:live                             # en vivo (como tail -f)
```
Todos los comandos se ejecutan en `backend/`. `--json` devuelve las líneas sin formato para encadenarlas con otras herramientas.

## 3. Configuración (`backend/.env`)

| Variable | Valor por defecto | Efecto |
|---|---|---|
| `LOG_LEVEL` | `debug` (desarrollo) · `info` (producción) | Nivel mínimo. `trace` agrega **cada consulta SQL**. |
| `LOG_DIR` | `logs` | Carpeta de archivos (está en `.gitignore`). |
| `LOG_TO_FILE` | `true` | `false` deja solo la salida estándar (útil en contenedores). |

- Archivos: `logs/app.AAAA-MM-DD.N.log` (todo) y `logs/error.AAAA-MM-DD.N.log` (solo `error` y `fatal`). Rotan **a diario o a los 10 MB**; se conservan 14 archivos.
- Desarrollo: salida legible en colores. Producción: JSON por línea (lo recogen Docker y los agregadores).
- Pruebas: silencioso y sin archivos.

## 4. Reglas para escribir logs (obligatorias en revisión de PR)

1. **Un logger por módulo:** `const log = loggerDe('inventario')`. Nunca `console.log` (ESLint lo marca).
2. **Datos estructurados, mensaje constante:** `log.warn({ loteId, vence }, 'Lote rechazado por vida útil corta')`, no una frase con los datos pegados. Así se puede filtrar y contar.
3. **Nivel correcto:** `error` = falló algo que no debía fallar · `warn` = la petición fue rechazada o algo va lento/degradado · `info` = hechos relevantes del sistema (arranque, cierre, cambios de estado) · `debug` = detalle de depuración · `trace` = volumen alto.
4. **Nunca registrar:** contraseñas, hashes, tokens, secretos TOTP, números de documento completos, cuerpos de petición. La redacción automática (`CAMPOS_REDACTADOS` en `config/logger.ts`) es una red de seguridad, no una excusa.
5. **Errores con la clave `err`:** `log.error({ err, loteId }, 'No se pudo registrar el ingreso')` — así llevan la pila.
6. **No registrar y relanzar:** el `errorHandler` ya registra todo error que llega hasta él. Registrar en el service y volver a lanzar duplica la línea. Solo se registra donde el error se **captura y se maneja**.
7. **Los services reciben su logger por constructor** (igual que sus repositories), para poder probarlos con un logger falso.

## 5. Frontend

- `ErrorBoundary` (en `main.tsx`): un fallo al dibujar no deja la pantalla en blanco; muestra un código de soporte y lo envía a `POST /api/logs/cliente`.
- `window.onerror` y `unhandledrejection` se capturan con `instalarManejadoresGlobales()`.
- Máximo 10 reportes por sesión y sin repetidos consecutivos; el endpoint es público (limitado a 30 por minuto por IP) porque el frontend puede fallar antes de iniciar sesión.
- Los mensajes de fallo del servidor (5xx) en pantalla incluyen `(código de soporte: …)` mediante `textoError()`.

## 6. Procedimiento de diagnóstico (checklist)

1. ¿Responde el servidor? `curl localhost:3000/api/health/ready` (si `base.ok` es `false`, el problema es la base de datos).
2. ¿Qué falló recientemente? `npm run logs:errors`.
3. ¿Hay un código de soporte? `npm run logs -- --id <código>`.
4. ¿Está lento? `npm run logs -- --desde 1h --resumen` y `--lentas`.
5. ¿Hace falta ver el SQL? Reiniciar con `LOG_LEVEL=trace` y repetir la acción.
6. Después de corregir: escribir la prueba que reproduce la falla (regla 6 de `CLEAN_CODE.md`).
