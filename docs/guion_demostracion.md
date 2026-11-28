# Guion Oficial de Demostración en Vivo (5 Minutos) — SIGFAR
**Proyecto:** Sistema Integrado de Gestión Farmacéutica (SIGFAR)  
**Equipo Desarrollador:** CodeNexus Soft S.R.L.  
**Cliente Corporativo:** Farmacias Corporativas “FARMACORP”  
**Materia:** Ingeniería de Software (Semestre II-2026, Grupo “A”) — Universidad NUR  
**Docente Revisor:** Mgr. Hugo Javier Molina Barrero  
**Duración Total:** 5 Minutos (Cronometraje Estricto)  
**URL de la Aplicación:** `http://localhost:8080` (Producción Docker) o `http://localhost:5173` (Desarrollo local)  
**API REST:** `http://localhost:3000/api`

---

## ⏱️ Estructura Cronometrada de la Demostración

```mermaid
flowchart LR
    A["0:00 - 0:45<br>Arquitectura & 2FA"] --> B["0:45 - 1:45<br>Recepción FEFO ≥6m"]
    B --> C["1:45 - 2:45<br>POS Teclado & Factura"]
    C --> D["2:45 - 3:30<br>Semáforo & Biometría"]
    D --> E["3:30 - 4:15<br>Asiento Ley 843"]
    E --> F["4:15 - 5:00<br>Bitácora & Logs Pino"]
```

---

### 🔹 Bloque 1: Arquitectura, Seguridad y Autenticación con 2FA (0:00 - 0:45)
* **Objetivo:** Demostrar la arquitectura en N-Capas, robustez de contraseñas y doble factor de autenticación TOTP (RFC 6238, RF-18, CP-01).
* **Actor en Escena:** Administrador del Sistema (`administrador@codenexus.test`).
* **Acciones en Vivo:**
  1. Ingresar a la pantalla de inicio de sesión (`/login`).
  2. Introducir correo del Administrador y contraseña maestra de desarrollo.
  3. El sistema detecta el rol con privilegios sensibles y exige inmediatamente el código temporal de 6 dígitos del segundo factor (TOTP).
  4. Introducir el código TOTP (o escanear código QR si es primer enrolamiento) y presionar `Enter`.
  5. **Lo que se destaca al tribunal:**
     * "Nuestra arquitectura se basa en N-Capas estrictas (`routes → controllers → services → repositories`). La autenticación emite un token JWT con algoritmo criptográfico HS256, y bloquea automáticamente la cuenta durante 15 minutos al tercer intento fallido (CP-02)."

---

### 🔹 Bloque 2: Compras y Recepción de Lotes con Regla FEFO $\ge 6$ Meses (0:45 - 1:45)
* **Objetivo:** Evidenciar la regla farmacéutica inviolable de FARMACORP: rechazo de lotes con caducidad menor a 6 meses (RF-03, RF-11, RF-12, CP-03).
* **Actor en Escena:** Encargado de Bodega (`encargado.bodega@codenexus.test`) o Administrador.
* **Acciones en Vivo:**
  1. Navegar al menú **Compras** (`/compras`) y seleccionar la Orden de Compra pendiente `OC-2026-000001` de Droguería Inti.
  2. Hacer clic en **Registrar Recepción**.
  3. **Demostración de Rechazo (Control Negativo):**
     * Ingresar número de lote `LOT-RECHAZO-01`, fecha de fabricación actual y fecha de vencimiento a solo 4 meses de la fecha actual.
     * Presionar **Confirmar Recepción**.
     * **Resultado visible:** El sistema muestra una alerta roja accesible: *`LOTE_VIDA_UTIL_INSUFICIENTE: No se aceptan medicamentos con vencimiento menor a 6 meses (Regla FARMACORP)`*.
  4. **Demostración de Aceptación (Control Positivo):**
     * Corregir la fecha de vencimiento a 18 meses hacia el futuro y confirmar.
     * **Resultado visible:** Recepción atómica completada; el stock se incrementa en el lote exacto y se emite la entrada en el Kárdex inmutable con tipo `RECEPCION` referenciando el número de orden de compra.

---

### 🔹 Bloque 3: Punto de Venta POS con Lector y Atajos de Teclado (1:45 - 2:45)
* **Objetivo:** Demostrar la operabilidad 100% por teclado sin uso de mouse, selección FEFO estricta y cálculo tributario de IVA 13% e IT 3% (RF-08, RF-09, CU-02, CP-04, RNF-06).
* **Actor en Escena:** Auxiliar de Farmacia (`auxiliar.farmacia@codenexus.test`).
* **Acciones en Vivo:**
  1. Abrir la pantalla de **Mostrador** (`/ventas`).
  2. El cursor se posiciona de forma automática en el campo de código de barras.
  3. Escribir o simular escaneo con pistola lectora del código `7701000001` (Paracetamol 500 mg) y presionar `Enter`. El producto se suma al carrito.
  4. Presionar `Enter` nuevamente: la cantidad se incrementa a 2 unidades sin tocar el ratón.
  5. Presionar el atajo global de teclado **`Ctrl + Enter`** para disparar el cobro inmediato.
  6. **Lo que se destaca al tribunal:**
     * "La venta se ejecutó en una única transacción transaccional atómica en **menos de 50 ms** (RNF-01). El motor aplicó el algoritmo FEFO despachando primero el lote más próximo a caducar. Se calculó en tiempo real el desglose tributario: Total 20.00 Bs, IVA 13% (2.60 Bs), IT 3% (0.60 Bs) y Total Neto (17.40 Bs). La factura `F-2026-XXXXXX` queda lista para impresión térmica."

---

### 🔹 Bloque 4: Alertas de Inventario, Semáforo Accesible y Biometría (2:45 - 3:30)
* **Objetivo:** Comprobar el semáforo de caducidad accesible (WCAG 2.1 AA) y el control biométrico de acceso a bodega de medicamentos controlados (RF-05, CU-06, CP-07).
* **Acciones en Vivo:**
  1. Navegar a **Inventario** (`/inventario`) y abrir la pestaña **Semáforo de Vencimiento**.
  2. **Independencia Cromática:** Mostrar que los lotes críticos no dependen solo del color: integran símbolos unívocos (`✔` Verde > 90 días, `●` Amarillo 30–90 días, `▲` Rojo < 30 días, `✖` Vencido/Cuarentena).
  3. Navegar a **Biometría** (`/biometria`).
  4. Mostrar el simulador de acceso biométrico con WebAuthn para la bodega central de estupefacientes y psicotrópicos:
     * Al intentar ingresar con un rol no autorizado (`AUXILIAR_FARMACIA`), el lector emite resultado `DENEGADO (HTTP 403)`.
     * Al autenticar con `ENCARGADO_BODEGA`, se valida el reto criptográfico de 64 caracteres emitiendo `AUTORIZADO` y registrando el evento inmutable en PostgreSQL.

---

### 🔹 Bloque 5: Asiento Automático Ley 843 y Balance Cuadrado (3:30 - 4:15)
* **Objetivo:** Demostrar la integración del sistema contable bajo la Ley 843 de Bolivia, con partida doble automática nacida de la venta (RF-13, RF-14, CU-05, CP-06).
* **Actor en Escena:** Contador General (`contador@codenexus.test`).
* **Acciones en Vivo:**
  1. Navegar al módulo **Contabilidad** (`/contabilidad`).
  2. Abrir la pestaña **Libro Diario**:
     * Señalar el asiento de tipo `INGRESO` generado automáticamente por la venta del Bloque 3:
       * **Debe:** Cuenta `1.1.1.01 Caja General` (100% = 20.00 Bs).
       * **Haber:** Cuenta `4.1.1.01 Ventas de Medicamentos` (87% = 17.40 Bs).
       * **Haber:** Cuenta `2.1.2.01 Débito Fiscal IVA` (13% = 2.60 Bs).
       * **Debe:** Cuenta `5.2.1.01 Impuesto a las Transacciones (Gasto)` (3% = 0.60 Bs).
       * **Haber:** Cuenta `2.1.2.02 IT por Pagar (Pasivo)` (3% = 0.60 Bs).
       * **Debe / Haber:** Costo de Ventas e Inventarios ajustados según costo promedio.
  3. Señalar el indicador de cuadratura: **$\sum \text{Debe} = \sum \text{Haber}$ (Diferencia: 0.00 Bs)** protegido por una restricción `CHECK` a nivel de PostgreSQL.
  4. Abrir la pestaña **Balance General**: mostrar la ecuación patrimonial cuadrada ($\text{Activo} = \text{Pasivo} + \text{Patrimonio}$).

---

### 🔹 Bloque 6: Trazabilidad, Bitácora Inmutable y Observabilidad (4:15 - 5:00)
* **Objetivo:** Demostrar la auditabilidad inmutable y el sistema de diagnóstico desde la terminal (RF-20, RNF-08, O1).
* **Acciones en Vivo:**
  1. Abrir la pestaña **Bitácora** (`/bitacora`).
  2. Mostrar que cada una de las operaciones realizadas en los minutos previos (`LOGIN`, `ORDEN_COMPRA_RECIBIR`, `VENTA_CREAR`, `ACCESO_BIOMETRICO`) está registrada con marca temporal ISO, usuario, IP y entidad.
  3. **Demostración de Inmutabilidad:** Aclarar que la tabla `BITACORA_AUDITORIA` cuenta con un trigger en PostgreSQL que rechaza de forma tajante cualquier intento de `UPDATE`, `DELETE` o `TRUNCATE`.
  4. Pasar a la terminal de comandos y ejecutar el CLI de observabilidad:
     ```powershell
     npm run logs -- --desde 5m --resumen
     ```
  5. Mostrar las peticiones procesadas con su respectivo `X-Request-Id`, latencias y cero errores en producción.
  6. **Cierre formal:** *"De esta forma, SIGFAR cumple el 100% de los requisitos funcionales, tributarios y de calidad exigidos por FARMACORP y la Universidad NUR."*
