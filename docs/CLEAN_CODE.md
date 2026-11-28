# Clean code en SIGFAR — cómo trabajamos

Estas reglas no son sugerencias: las que se pueden automatizar las hace cumplir ESLint (`npm run lint` falla si se rompen) y el resto se revisa en cada pull request con `.github/pull_request_template.md`.

## 1. Reglas automáticas (ESLint)

| Regla | Límite | Por qué |
|---|---|---|
| Capas (`no-restricted-imports`) | controllers sin Prisma/repositories, services sin Express/Prisma, repositories sin Express/services | La arquitectura routes → controllers → services → repositories no se erosiona |
| `complexity` | 10 | Una función con muchos caminos no se puede probar ni entender |
| `max-lines-per-function` | 60 (sin blancos ni comentarios) | Una función hace una sola cosa |
| `max-lines` | 300 por archivo | Un archivo, una responsabilidad |
| `max-depth` | 3 | Menos anidamiento: usar retornos tempranos |
| `max-params` | 4 | Más de 4 → recibir un objeto |
| `no-nested-ternary`, `no-else-return`, `curly`, `eqeqeq`, `prefer-const`, `no-var` | — | Legibilidad básica |
| `no-console` | — | Se usa `loggerDe('modulo')` (ver `LOGGING.md`) |
| `@typescript-eslint/no-explicit-any` | error | TypeScript estricto de punta a punta |
| Frontend: `fetch` prohibido en páginas y componentes | — | Todo pasa por `src/api` |

Las advertencias (`warn`) de tamaño y complejidad **no se dejan acumular**: se refactoriza en el mismo PR (así se hizo con `scripts/logs-lib.ts`: la regla `complexity` detectó tres funciones y se dividieron en funciones pequeñas).

## 2. Reglas de diseño

1. **Nombres que explican la intención.** `calcularVidaUtilRestante`, no `calc2`. Dominio en español (lote, vencimiento, kárdex); términos técnicos del lenguaje en inglés cuando son estándar (`token`, `hash`).
2. **Una función, un nivel de abstracción.** Si necesita un comentario para explicar un bloque, ese bloque es una función con nombre.
3. **Los comentarios explican el porqué, no el qué.** Y toda regla de negocio cita su origen (RF-xx, AGENTS.md, Ley 843).
4. **Sin números ni textos mágicos.** Constantes con nombre (`MAX_INTENTOS`, `UMBRAL_PETICION_LENTA_MS`, `MESES_MINIMOS_VIDA_UTIL`), en un solo lugar.
5. **Fallar rápido y con tipo.** Errores con `AppError` y código estable; nada de `throw new Error('algo falló')` en la capa de negocio ni de devolver `null` para "no pasó".
6. **Todo bug corregido deja una prueba que lo reproduce.** Primero se escribe la prueba roja.
7. **Sin código muerto ni comentado.** Git guarda la historia.
8. **Las dependencias entran por el constructor** (repositories, reloj, logger): lo que se inyecta se puede falsear en pruebas.
9. **Inmutabilidad por defecto.** `const`, `readonly`, objetos nuevos en lugar de mutar parámetros.
10. **Reglas del dominio en services, nunca en controllers ni en componentes React.** La interfaz muestra; el servidor decide.

## 3. Definition of Done (una tarjeta se cierra solo si…)

- [ ] `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en verde (backend y frontend) — sin advertencias nuevas.
- [ ] Tiene pruebas: caso feliz + cada regla de negocio + caso de error (y `npm run test:db` si toca la base).
- [ ] El requisito (RF/RNF) está enlazado en la tarjeta y en `docs/TAREAS.md`.
- [ ] Los errores esperados usan `AppError`; los inesperados llegan al `errorHandler` (no hay `try/catch` que los trague).
- [ ] Logs con el módulo correcto, sin datos sensibles (`LOGGING.md`, sección 4).
- [ ] Si cambia el esquema: migración nueva + entidad agregada al diccionario de datos del informe.
- [ ] `memory.md` actualizado (regla de `AGENTS.md`).
- [ ] Revisado por una persona distinta de quien escribió el código.

## 4. Flujo de trabajo

1. Rama `feature/<lote>-<tema>` desde `develop`.
2. Commits pequeños `tipo(módulo): descripción` (`feat`, `fix`, `refactor`, `test`, `docs`, `chore`).
3. Antes de abrir el PR: los cuatro comandos de calidad.
4. PR con la plantilla; una revisión obligatoria; se integra con *squash*.
5. Si algo falla en local: **primero `npm run logs:errors`**, después se adivina.
