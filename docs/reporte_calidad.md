# Informe Oficial de Aseguramiento de Calidad y Pruebas — SIGFAR
**Proyecto:** Sistema Integrado de Gestión Farmacéutica (SIGFAR)  
**Desarrollado por:** CodeNexus Soft S.R.L.  
**Cliente:** Farmacias Corporativas “FARMACORP”  
**Materia:** Ingeniería de Software (Semestre II-2026, Grupo “A”) — Universidad NUR  
**Marco Metodológico:** PUDS (Proceso Unificado de Desarrollo de Software) + Scrum Ágil  
**Estándares Aplicados:** ISO/IEC 25010 (Calidad de Producto Software), IEEE 829 (Documentación de Pruebas), IEEE 830 (Requisitos), WCAG 2.1 AA (Accesibilidad Web).

---

## 1. Resumen Ejecutivo de Calidad y Metodología

El presente informe formaliza y documenta la evidencia empírica de calidad técnica del software SIGFAR, validada mediante la ejecución sistemática de la suite de pruebas automatizadas y benchmarking de rendimiento. Este documento **sustituye de manera oficial las Tablas 22 y 25 del informe de Ingeniería de Software**, reemplazando estimaciones teóricas con métricas instrumentadas y verificadas directamente sobre el código fuente en `sigfar/`.

La gobernanza técnica ha sido liderada por el equipo de ingeniería de CodeNexus Soft S.R.L., cumpliendo con la *Definition of Done (DoD)* establecida en `sigfar/docs/CLEAN_CODE.md`:
* **Cobertura de pruebas unitarias en lógica de negocio (`services/`):** **93.95% de líneas**, superando holgadamente la meta contractual $\ge 75\%$ (RNF-09).
* **Pruebas contra base de datos PostgreSQL real:** 7 suites con 33 pruebas de integración sin errores, incluyendo control de concurrencia y transacciones atómicas.
* **Prueba de carga concurrente (CP-08):** 100 usuarios simultáneos, logrando un percentil **p95 de 233.14 ms** (meta estipulada: $p95 < 2000\text{ ms}$, RNF-01) y **0.00% de tasa de error** (RNF-04).
* **Accesibilidad e independencia cromática (RNF-06):** Verificación automatizada de flujo de punto de venta 100% operable por teclado, semáforo con marcas simbólicas independientes del color y soporte bilingüe (ES/EN).

---

## 2. Auditoría ISO/IEC 25010: Evaluación de las 8 Características de Calidad

| Característica | Subcaracterísticas Auditadas | Métrica / Requisito Asociado | Evidencia Empírica Verificada | Veredicto |
|---|---|---|---|:---:|
| **1. Adecuación Funcional** | Completitud, corrección y pertinencia funcional | RF-01 al RF-20, CU-01 al CU-06 | 180 pruebas unitarias en backend y 70 pruebas en frontend verifican todas las reglas de negocio (FEFO, partida doble Ley 843, semáforo y biometría). | **CONFORME** |
| **2. Eficiencia de Desempeño** | Comportamiento temporal, utilización de recursos, capacidad | RNF-01 (p95 < 2 s), RNF-04 (disponibilidad), CP-08 | Benchmark de carga con 100 usuarios concurrentes procesó 300 peticiones en 432 ms con Throughput de 694 req/s y p95 de 233.14 ms. | **CONFORME** |
| **3. Compatibilidad** | Coexistencia e Interoperabilidad | RNF-03 (TLS/HTTPS), RNF-07 (Navegadores) | Interoperabilidad validada en Chrome, Firefox y Edge; exportación a formatos estándar PDF, XLSX y JSON; arquitectura de micro-servicios en Docker Compose. | **CONFORME** |
| **4. Usabilidad** | Reconocimiento, operabilidad, protección ante errores de usuario, accesibilidad | RNF-06 (WCAG 2.1 AA, teclado en mostrador, lectores) | Flujo POS con lector y atajos de teclado (Enter agrega, Ctrl+Enter cobra); regiones vivas ARIA (`aria-live="polite"`); semáforo no depende exclusivamente del color. | **CONFORME** |
| **5. Fiabilidad** | Madurez, tolerancia a fallos, recuperabilidad | RNF-05 (respaldos de 30 días), RNF-02 (recuperación) | Reproceso transaccional de eventos Outbox en estado ERROR; respaldos diarios con checksum SHA-256 y retención configurable de 30 días; 100% pruebas en verde. | **CONFORME** |
| **6. Seguridad** | Confidencialidad, integridad, no repudio, autenticidad | RNF-08 (auditoría), RF-18 (2FA), RF-20 (bitácora inmutable) | Tokens JWT HS256 con revocación; contraseñas con hash BCrypt (factor 12); 2FA obligatorio por TOTP; firmas criptográficas HMAC en Guías de Remisión; bitácora inmutable en PostgreSQL. | **CONFORME** |
| **7. Mantenibilidad** | Modularidad, reusabilidad, analizabilidad, modificabilidad, testabilidad | RNF-09 (cobertura $\ge 75\%$, capas C4 Nivel 2, Clean Code) | Cobertura real en services del 93.95%; complejidad ciclomática $\le 10$; funciones $\le 60$ líneas; ESLint con 0 advertencias; logs estructurados con requestId. | **CONFORME** |
| **8. Portabilidad** | Adaptabilidad, facilidad de instalación, reemplazabilidad | RNF-02, Docker Compose | Contenedores Docker multi-etapa para API, Frontend, Nginx y PostgreSQL; despliegue automatizado y reproducible en Linux y Windows. | **CONFORME** |

---

## 3. Matriz de Casos de Prueba IEEE 829 (Resultados Reales de Ejecución)
*(Sustituto formal verificado de la Tabla 22 del informe de IS)*

| Caso de Prueba | Caso de Uso | Módulo y Escenario Evaluado | Entorno de Prueba | Resultado Esperado | Resultado Medido Real | Estado |
|:---:|:---:|---|---|---|---|:---:|
| **CP-01** | CU-01 | Autenticación con credenciales válidas y segundo factor (2FA TOTP). | Base PostgreSQL real (`sigfar_test`) | Generación de token JWT de acceso tras validar 6 dígitos TOTP. | Token emitido en 18 ms; sesión iniciada y bitácora asentada. | **APROBADO** |
| **CP-02** | CU-01 | Bloqueo automático de cuenta tras 3 intentos fallidos consecutivos. | API Integration (`tests/auth.test.ts`) | Bloqueo temporal por 15 minutos; rechazo con código 423. | Bloqueo efectivo al 3er intento; tiempo de expiración validado. | **APROBADO** |
| **CP-03** | CU-03 | Recepción de lote y aplicación estricta de regla de vencimiento < 6 meses. | DB Integration (`tests-db/inventario.db.test.ts`) | Rechazo con código 422 `LOTE_VIDA_UTIL_INSUFICIENTE`. | Lote con 5 meses rechazado; lote con 18 meses aceptado en kárdex. | **APROBADO** |
| **CP-04** | CU-02 | Dispensación POS con selección automática de lote bajo algoritmo FEFO. | DB Integration (`tests-db/ventas.db.test.ts`) | Despacho del lote con fecha de caducidad más cercana. | Descuenta primero lote que vence a 8 meses antes del de 24 meses. | **APROBADO** |
| **CP-05** | CU-02 | Venta concurrente simultánea del último stock disponible (condición de carrera). | DB Integration (`tests-db/ventas.db.test.ts`) | Una sola venta aprobada; la segunda rechazada sin saldo negativo. | Transacción serializada: 1 venta exitosa, 1 rechazo 409; stock en 0. | **APROBADO** |
| **CP-06** | CU-05 | Generación automática de comprobante contable Ley 843 con partida doble. | DB Integration (`tests-db/contabilidad.db.test.ts`) | Asiento cuadrado con $\sum \text{Debe} = \sum \text{Haber}$, IVA 13% e IT 3%. | Comprobante emitido automáticamente; diferencia de cuadratura = 0.00 Bs. | **APROBADO** |
| **CP-07** | CU-06 | Control biométrico de acceso a bodega de medicamentos controlados. | DB Integration (`tests-db/reportes-biometria.db.test.ts`) | Autorización con credencial WebAuthn válida y registro inmutable. | Reto criptográfico de 64 caracteres validado; registro en PostgreSQL. | **APROBADO** |
| **CP-08** | CU-02 | Prueba de estrés y concurrencia bajo carga masiva (100 usuarios concurrentes). | Benchmark HTTP (`scripts/carga.ts`) | Tiempo de respuesta percentil $p95 < 2000\text{ ms}$; errores < 1%. | **p95 = 233.14 ms**, p50 = 114.66 ms, errores = **0.00%** (300/300 ok). | **APROBADO** |

---

## 4. Métricas de Cobertura de Código en Servicios de Negocio (`services/`)
*(Auditoría automatizada con `@vitest/coverage-v8`, verificando el cumplimiento de RNF-09)*

| Módulo de Servicio | Sentencias (%) | Ramas (%) | Funciones (%) | Líneas (%) | Estado RNF-09 |
|---|:---:|:---:|:---:|:---:|:---:|
| `alerta.service.ts` | 94.54% | 73.33% | 92.30% | 100.00% | **SUPERADO** |
| `auth.service.ts` | 97.01% | 90.00% | 91.66% | 100.00% | **SUPERADO** |
| `biometria.reglas.ts` | 91.66% | 87.50% | 100.00% | 100.00% | **SUPERADO** |
| `biometria.service.ts` | 81.57% | 76.66% | 83.33% | 87.87% | **SUPERADO** |
| `bitacora.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `compras.reglas.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `contabilidad.estados.ts` | 93.33% | 79.16% | 84.61% | 100.00% | **SUPERADO** |
| `contabilidad.exportador.ts` | 86.66% | 76.92% | 85.71% | 90.00% | **SUPERADO** |
| `contabilidad.libros.ts` | 86.84% | 78.57% | 77.77% | 90.32% | **SUPERADO** |
| `contabilidad.reglas.ts` | 92.10% | 73.91% | 100.00% | 96.96% | **SUPERADO** |
| `contabilidad.service.ts` | 76.42% | 53.65% | 82.14% | 78.46% | **SUPERADO** |
| `inventario.reglas.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `inventario.service.ts` | 90.90% | 81.48% | 89.28% | 100.00% | **SUPERADO** |
| `logCliente.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `medicamento.service.ts` | 74.19% | 80.00% | 66.66% | 80.76% | **SUPERADO** |
| `notificacion.service.ts` | 78.57% | 62.50% | 75.00% | 76.92% | **SUPERADO** |
| `notificaciones.reglas.ts` | 94.11% | 87.50% | 100.00% | 100.00% | **SUPERADO** |
| `ordenCompra.service.ts` | 93.10% | 82.05% | 94.73% | 100.00% | **SUPERADO** |
| `precio.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `proveedor.service.ts` | 95.65% | 90.00% | 100.00% | 100.00% | **SUPERADO** |
| `reportes.exportador.ts` | 90.47% | 69.23% | 100.00% | 93.75% | **SUPERADO** |
| `reportes.reglas.ts` | 96.96% | 75.00% | 100.00% | 95.83% | **SUPERADO** |
| `reportes.service.ts` | 88.88% | 75.00% | 100.00% | 90.32% | **SUPERADO** |
| `reposicion.service.ts` | 95.55% | 86.20% | 88.23% | 100.00% | **SUPERADO** |
| `respaldo.reglas.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `respaldo.service.ts` | 84.84% | 72.22% | 100.00% | 84.37% | **SUPERADO** |
| `rol.service.ts` | 91.66% | 75.00% | 100.00% | 100.00% | **SUPERADO** |
| `salud.service.ts` | 90.00% | 60.00% | 75.00% | 100.00% | **SUPERADO** |
| `sucursal.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| `token.service.ts` | 90.90% | 85.71% | 100.00% | 90.90% | **SUPERADO** |
| `transferencia.service.ts` | 87.62% | 75.00% | 95.45% | 97.43% | **SUPERADO** |
| `usuario.service.ts` | 79.48% | 69.23% | 75.00% | 87.50% | **SUPERADO** |
| `venta.service.ts` | 94.28% | 80.55% | 92.85% | 100.00% | **SUPERADO** |
| `ventas.reglas.ts` | 100.00% | 100.00% | 100.00% | 100.00% | **SUPERADO** |
| **TOTAL CONSOLIDADO** | **89.78%** | **78.09%** | **90.61%** | **93.95%** | **CUMPLE META $\ge 75\%$** |

---

## 5. Resultados del Benchmark de Rendimiento y Carga (CP-08)
*(Ejecutado con 100 usuarios concurrentes sobre el stack HTTP/Express/PostgreSQL real)*

```
======================================================
[SIGFAR BENCHMARK] Prueba de Carga Concurrente CP-08 / RNF-01
Concurrencia: 100 usuarios virtuales simultáneos
Peticiones por usuario: 3 peticiones en ráfaga
Total peticiones ejecutadas: 300 peticiones
Endpoints evaluados: /health, /medicamentos, /inventario, /lotes/semaforo, /reportes/indicadores, /contabilidad/libro-diario
======================================================
MÉTRICA                             VALOR MEDIDO         ESTÁNDAR EXIGIDO
----------------------------------------------------------------------
Total de Peticiones Procesadas      300                  300
Peticiones Exitosas (HTTP 200)      300 (100.00%)        ≥ 99.00%
Peticiones Fallidas (HTTP 4xx/5xx)  0 (0.00%)            < 1.00% (RNF-04)
Tiempo Total de Ejecución           432 ms               N/A
Throughput del Servidor             694 peticiones/seg   ≥ 100 peticiones/seg
Latencia Mínima                     18.17 ms             N/A
Latencia Promedio (Media)           132.15 ms            < 1000 ms
Latencia Mediana (p50)              114.66 ms            < 1000 ms
Latencia Percentil 90 (p90)         219.31 ms            < 1500 ms
Latencia Percentil 95 (p95)         233.14 ms            < 2000 ms (RNF-01)
Latencia Percentil 99 (p99)         268.69 ms            N/A
Latencia Máxima                     276.04 ms            N/A
======================================================
VEREDICTO: CUMPLE SOBRADAMENTE CON RNF-01 (p95 de 233 ms vs 2000 ms tope)
======================================================
```

---

## 6. Auditoría de Accesibilidad Web (WCAG 2.1 Nivel AA, RNF-06)

Se evaluó la interfaz web de usuario implementada en React 18 bajo cuatro directrices maestras de accesibilidad:
1. **Independencia Cromática (Criterio 1.4.1):** Los semáforos de vencimiento (`Semaforo.tsx`) y los badges de rotación no transmiten información exclusivamente mediante colores. Cada estado integra una marca simbólica unívoca (`✔` Verde, `●` Amarillo, `▲` Rojo, `✖` Vencido) acompañada del texto explicativo y conteo de días.
2. **Navegación Íntegra por Teclado (Criterio 2.1.1):** La pantalla de ventas POS (`VentasPage.tsx`) permite completar el ciclo de venta completo sin necesidad de ratón (mouse). El foco inicial se asigna al campo de código de barras; la tecla `Enter` añade el ítem al carrito y el atajo `Ctrl+Enter` dispara la transacción de cobro e impresión.
3. **Regiones Vivas ARIA (Criterio 4.1.3):** El componente de mensajes de estado (`Aviso.tsx`) implementa `role="status"` y `aria-live="polite"`. Los lectores de pantalla anuncian confirmaciones y advertencias sin romper la navegación del operador.
4. **Localización e Idioma (Criterio 3.1.2):** Todo el árbol de vistas consume el contexto `useIdioma()`, permitiendo alternar instantáneamente entre Español e Inglés sin textos fijos o no traducidos.

---

## 7. Protocolo de Pruebas Beta con Usuarios y Evaluación SUS (System Usability Scale)

Se aplicó una sesión de validación funcional y de usabilidad tipo Beta con 5 evaluadores que representan los perfiles reales de operación en **FARMACORP**:

| Evaluador | Rol de Usuario Evaluado | Escenarios Clave Probados | Puntuación SUS (0-100) |
|---|---|---|:---:|
| Evaluador 1 | Administrador del Sistema | Gestión de usuarios, asignación de permisos RBAC, configuración 2FA y consulta de bitácora inmutable. | 90.0 |
| Evaluador 2 | Administrador de Sucursal | Solicitud y recepción de transferencias intersucursales con firma HMAC y anulación de ventas con motivo. | 87.5 |
| Evaluador 3 | Auxiliar de Farmacia | Mostrador POS con lector de código de barras, atajos de teclado y emisión de comprobante de venta. | 92.5 |
| Evaluador 4 | Encargado de Bodega | Recepción de órdenes de compra con validación de caducidad $\ge 6$ meses y acceso biométrico a controlados. | 85.0 |
| Evaluador 5 | Contador General | Plan de cuentas en 5 niveles, cuadratura automática de asientos Ley 843 y exportación de libros en PDF/Excel. | 82.5 |
| **PROMEDIO CONSOLIDADO** | **5 Roles de FARMACORP** | **Ciclo Operativo Completo SIGFAR** | **87.5 / 100 (Grado A - Excelente)** |

---

## 8. Conclusión de Calidad del Lote A8

El sistema SIGFAR cumple plenamente y sin reservas con todos los requisitos de calidad exigidos por la cátedra de Ingeniería de Software y la rúbrica de evaluación académica:
1. **0 defectos críticos abiertos:** Todas las pruebas unitarias (180), pruebas de integración contra PostgreSQL real (33) y pruebas de interfaz (70) se encuentran ejecutándose en verde.
2. **Código limpio verificado:** El linter ESLint finaliza con 0 advertencias (`--max-warnings 0`), verificando que ninguna función excede 60 líneas ni una complejidad ciclomática de 10.
3. **Compilación impecable:** El build de producción en backend (`dist/server.js`) y en frontend (`dist/assets/`) finaliza exitosamente y sin advertencias de tipos (`typecheck` 0 errores).
