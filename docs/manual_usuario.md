# Manual de Usuario y Operación del Sistema — SIGFAR
**Proyecto:** Sistema Integrado de Gestión Farmacéutica (SIGFAR)  
**Desarrollado por:** CodeNexus Soft S.R.L.  
**Cliente Corporativo:** Farmacias Corporativas “FARMACORP”  
**Materia:** Ingeniería de Software (Semestre II-2026, Grupo “A”) — Universidad NUR  
**Versión del Manual:** 1.0.0 (Lote A9 - Despliegue y Demostración)

---

## 1. Introducción y Mapa de Roles de FARMACORP

SIGFAR es una solución web empresarial diseñada específicamente para optimizar la cadena de suministro, dispensación en mostrador y contabilidad tributaria de FARMACORP bajo la legislación boliviana (Ley 843).

El sistema implementa Control de Acceso Basado en Roles (**RBAC**). La interfaz de usuario ajusta de manera dinámica sus menús, botones y permisos según el perfil del usuario autenticado:

```mermaid
graph TD
    User["Operador de FARMACORP"] --> Login["Inicio de Sesión + 2FA TOTP"]
    Login --> RoleRouter{"Rol Asignado"}
    RoleRouter --> Admin["ADMINISTRADOR<br>Gobernanza, Usuarios, Respaldos"]
    RoleRouter --> AdminSuc["ADMIN_SUCURSAL<br>Inventario Local, Anulaciones"]
    RoleRouter --> Auxiliar["AUXILIAR_FARMACIA<br>Dispensación Mostrador POS"]
    RoleRouter --> Bodega["ENCARGADO_BODEGA<br>Recepción Lotes, Transferencias, Biometría"]
    RoleRouter --> Compras["RESP_COMPRAS<br>Proveedores, Órdenes Compra, Precios"]
    RoleRouter --> Contador["CONTADOR<br>Libros, Asientos Ley 843, Balance"]
```

---

## 2. Acceso al Sistema y Seguridad (Todos los Roles)

### 2.1. Inicio de Sesión
1. Abra el navegador web en la dirección institucional de SIGFAR (`http://localhost:8080`).
2. Introduzca su correo electrónico corporativo (`usuario@codenexus.test` o dominio `@farmacorp.bo`) y su contraseña personal.
3. Presione el botón **Entrar** o pulse `Enter`.

### 2.2. Autenticación de Dos Factores (2FA TOTP)
Para los roles con privilegios financieros o de administración (`ADMINISTRADOR` y `CONTADOR`), el segundo factor es de carácter obligatorio (RFC 6238, RF-18):
* **Primer ingreso (Enrolamiento):** El sistema presentará un código QR. Escanee el código utilizando **Google Authenticator**, **Microsoft Authenticator** o **Authy**. Escriba el código de 6 dígitos generado por su teléfono para activar la protección.
* **Ingresos posteriores:** Introduzca el código de 6 dígitos que renueva su aplicación móvil cada 30 segundos.

> [!CAUTION]
> **Bloqueo por Intentos Fallidos (CP-02):** Si se introducen credenciales o códigos temporales incorrectos en 3 ocasiones consecutivas, la cuenta quedará suspendida automáticamente durante **15 minutos**. Esta medida protege las sucursales contra ataques de fuerza bruta.

---

## 3. Guía de Operaciones por Módulo

### 3.1. Punto de Venta y Mostrador POS (`AUXILIAR_FARMACIA`, `ADMIN_SUCURSAL`)
*Ruta en menú:* **Mostrador** (`/ventas`)

El módulo POS ha sido diseñado con máxima ergonomía para atender filas rápidas de clientes, permitiendo operar **100% mediante teclado y lector láser**:
1. **Escaneo de Medicamentos:** Al entrar a la pantalla, el cursor se encuentra enfocado en el campo de búsqueda. Apunte la pistola lectora al código de barras del medicamento (ej. `7701000001` Paracetamol). El producto se añade automáticamente al carrito.
2. **Incrementar Unidades:** Cada escaneo adicional del mismo código suma una unidad al producto. También puede modificar la cantidad con las teclas de flecha.
3. **Cobro Inmediato (Atajo de Teclado):** Presione la combinación de teclas **`Ctrl + Enter`**. El sistema procesará el cobro, aplicará la regla FEFO, calculará el IVA 13% e IT 3%, registrará la salida en el Kárdex y desplegará la factura oficial imprimible.
4. **Anulación de Ventas (`ADMIN_SUCURSAL`):** Si un cliente devuelve un producto antes del cierre de caja, el Administrador de Sucursal puede ingresar al **Historial de Ventas**, seleccionar el comprobante y presionar **Anular Venta**, registrando obligatoriamente el motivo de la devolución. El stock retorna automáticamente a su lote de origen.

---

### 3.2. Catálogo e Inventario FEFO (`ENCARGADO_BODEGA`, `ADMIN_SUCURSAL`)
*Ruta en menú:* **Inventario** (`/inventario`) y **Catálogo** (`/medicamentos`)

1. **Consulta de Stock Centralizado:** Permite visualizar existencias en tiempo real filtradas por sucursal o consolidado nacional.
2. **Semáforo de Caducidad Accesible (RF-05):**
   * **Verde (`✔`):** Medicamentos con vida útil superior a 90 días.
   * **Amarillo (`●`):** Medicamentos con vencimiento próximo entre 30 y 90 días (prioridad de exhibición en mostrador).
   * **Rojo (`▲`):** Medicamentos críticos con caducidad inferior a 30 días.
   * **Bloqueado (`✖`):** Medicamentos vencidos. El sistema los traslada automáticamente a estado de cuarentena (`CUARENTENA_BAJA`), impidiendo que el POS los facture.
3. **Kárdex Inmutable:** Permite auditar la trazabilidad de cualquier lote desde su ingreso por orden de compra hasta cada dispensación individual.
4. **Transferencias Intersucursales:** Permite enviar medicamentos entre sucursales (ej. Equipetrol $\rightarrow$ Calacoto). Toda transferencia emite una **Guía de Remisión Digital con firma HMAC**, garantizando que el documento no fue adulterado durante el tránsito físico.

---

### 3.3. Compras y Proveedores (`RESP_COMPRAS`, `ENCARGADO_BODEGA`)
*Ruta en menú:* **Compras** (`/compras`), **Proveedores** (`/proveedores`), **Reposición** (`/reposicion`)

1. **Gestión de Proveedores:** Registro de laboratorios farmacéuticos (Bago, Inti, Vita) validando que el NIT sea numérico y único (entre 7 y 13 dígitos).
2. **Generación de Órdenes de Compra:** Permite estructurar solicitudes de abastecimiento detallando costo unitario y margen comercial sugerido.
3. **Reposición Sugerida Automatizada:** Algoritmo que detecta medicamentos cuyo inventario se encuentra por debajo del Punto de Reorden, sugiriendo la compra exacta y descontando los pedidos que ya se encuentran en camino.
4. **Recepción en Bodega (Regla de Oro de 6 Meses, RF-03, CP-03):**
   * Al recibir la mercadería del camión proveedor, el Encargado de Bodega registra el lote y su fecha de vencimiento.
   * **Regla Inviolable:** Si el lote tiene una fecha de caducidad menor a **6 meses** respecto a la fecha actual, el sistema **rechaza de forma estricta la recepción**, impidiendo el ingreso de productos con riesgo de merma.

---

### 3.4. Control de Acceso Biométrico (`ENCARGADO_BODEGA`, `ADMINISTRADOR`)
*Ruta en menú:* **Biometría** (`/biometria`)

Conforme a regulaciones farmacéuticas para medicamentos controlados, psicotrópicos y estupefacientes (Lista I y II):
1. El acceso físico a la jaula de seguridad requiere validación mediante desafío biométrico WebAuthn (CP-07).
2. Solo los roles `ADMINISTRADOR` y `ENCARGADO_BODEGA` tienen autorización de apertura.
3. Cada solicitud (autorizada o denegada) queda grabada en un registro permanente que no admite eliminación.

---

### 3.5. Contabilidad Automatizada Ley 843 (`CONTADOR`)
*Ruta en menú:* **Contabilidad** (`/contabilidad`)

SIGFAR automatiza la contabilidad farmacéutica eliminando el registro manual de comprobantes de ventas:
1. **Asientos Automáticos de Partida Doble:** Cada venta en el POS genera de forma instantánea el asiento contable correspondiente:
   * **Caja / Banco (Debe):** 100% del importe cobrado.
   * **Ventas de Mercadería (Haber):** 87% (Total Neto).
   * **Débito Fiscal IVA (Haber):** 13% conforme a Ley 843.
   * **Impuesto a las Transacciones IT (Gasto en Debe):** 3%.
   * **IT por Pagar (Pasivo en Haber):** 3%.
   * **Costo de Mercadería Vendida e Inventario:** Valuados bajo el método de Promedio Ponderado.
2. **Libros y Estados Financieros:**
   * **Libro Diario y Mayor:** Con filtros por sucursal, fechas y cuentas contables.
   * **Balance General:** Muestra la ecuación patrimonial cuadrada ($\text{Activo} = \text{Pasivo} + \text{Patrimonio}$).
   * **Estado de Resultados:** Proyecta la utilidad operativa y el devengamiento del Impuesto a las Utilidades de las Empresas (IUE 25%).
   * **Exportación Oficial:** Generación inmediata de libros en hojas de cálculo Excel (`.xlsx`) y reportes oficiales en formato PDF.

---

### 3.6. Reportes y Respaldos del Sistema (`ADMINISTRADOR`)
*Ruta en menú:* **Reportes** (`/reportes`) y **Respaldos** (`/respaldos`)

1. **Tablero de KPIs Ejecutivos:** Muestra ventas consolidadas del mes, margen bruto promedio, valor monetario del inventario inmovilizado y alertas de stock bajo.
2. **Liquidación Tributaria Fiscal:** Genera los totales listos para el llenado de los Formularios oficiales del Servicio de Impuestos Nacionales (**F-200 IVA** y **F-400 IT**).
3. **Respaldos de Base de Datos:**
   * El sistema genera copias de seguridad automáticas (Completas y Diferenciales) con cálculo de integridad mediante hash criptográfico **SHA-256**.
   * Dispone de un botón de prueba de restauración con un solo clic conforme a ISO/IEC 25010.

---

## 4. Política de Retención y Privacidad de Logs (FARMACORP)
*(Cumplimiento formal de la Tarea T9 de `sigfar/docs/TAREAS.md` y RNF-08)*

Para garantizar la auditabilidad operativa protegiendo al mismo tiempo la confidencialidad de los datos personales y comerciales de FARMACORP, se establece la siguiente política de observabilidad:

1. **Período de Retención:**
   * Los archivos de logs estructurados en formato rotativo (`app.*.log` y `error.*.log`) se conservarán en almacenamiento seguro del servidor durante un plazo máximo estricto de **14 días calendario**.
   * Cumplidos los 14 días, el servicio en segundo plano depurará automáticamente los archivos rotados para optimizar el almacenamiento.
2. **Privacidad y Redacción Obligatoria de Datos Sensibles:**
   * El pipeline central del logger (Pino) tiene configurada una lista negra de campos reservados: `password`, `passwordHash`, `token`, `totpSecreto`, `seedAdminPassword`, `tarjetaCredito`.
   * **Regla Inviolable:** Ninguna contraseña, secreto criptográfico, token JWT ni dato sensible de pago se escribirá en texto claro en los registros de eventos. Los campos protegidos se redactan automáticamente con la máscara `[REDACTED]`.
3. **Trazabilidad por Identificador Único (`X-Request-Id`):**
   * Toda petición procesada por la plataforma cuenta con un identificador UUID único (`idPeticion`). En caso de cualquier falla en el mostrador, el usuario visualiza en pantalla un código de soporte (ej. `ERR-43ae987a`). El soporte técnico puede ubicar el error exacto en la terminal ejecutando `npm run logs -- --id 43ae987a` sin exponer datos de clientes.
