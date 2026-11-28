-- CreateTable
CREATE TABLE "SUCURSAL" (
    "id_sucursal" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "ciudad" VARCHAR(60) NOT NULL,
    "direccion" VARCHAR(200) NOT NULL,
    "telefono" VARCHAR(20) NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVA',

    CONSTRAINT "SUCURSAL_pkey" PRIMARY KEY ("id_sucursal")
);

-- CreateTable
CREATE TABLE "ROL" (
    "id_rol" SERIAL NOT NULL,
    "nombre_rol" VARCHAR(50) NOT NULL,
    "descripcion" VARCHAR(200) NOT NULL,
    "permisos_json" TEXT NOT NULL DEFAULT '[]',

    CONSTRAINT "ROL_pkey" PRIMARY KEY ("id_rol")
);

-- CreateTable
CREATE TABLE "USUARIO" (
    "id_usuario" SERIAL NOT NULL,
    "id_rol" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "nombre_completo" VARCHAR(120) NOT NULL,
    "email" VARCHAR(120) NOT NULL,
    "password_hash" VARCHAR(100) NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "USUARIO_pkey" PRIMARY KEY ("id_usuario")
);

-- CreateTable
CREATE TABLE "MEDICAMENTO" (
    "id_medicamento" SERIAL NOT NULL,
    "codigo_barras" VARCHAR(20) NOT NULL,
    "nombre_comercial" VARCHAR(120) NOT NULL,
    "principio_activo" VARCHAR(120) NOT NULL,
    "concentracion" VARCHAR(40) NOT NULL,
    "forma_farmaceutica" VARCHAR(40) NOT NULL,
    "precio_venta_base" DECIMAL(12,2) NOT NULL,
    "stock_minimo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MEDICAMENTO_pkey" PRIMARY KEY ("id_medicamento")
);

-- CreateTable
CREATE TABLE "LOTE_MEDICAMENTO" (
    "id_lote" SERIAL NOT NULL,
    "id_medicamento" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "numero_lote" VARCHAR(40) NOT NULL,
    "fecha_fabricacion" DATE NOT NULL,
    "fecha_vencimiento" DATE NOT NULL,
    "stock_actual" INTEGER NOT NULL DEFAULT 0,
    "costo_unitario" DECIMAL(12,2) NOT NULL,
    "estado_lote" VARCHAR(20) NOT NULL DEFAULT 'VIGENTE',

    CONSTRAINT "LOTE_MEDICAMENTO_pkey" PRIMARY KEY ("id_lote")
);

-- CreateTable
CREATE TABLE "PROVEEDOR" (
    "id_proveedor" SERIAL NOT NULL,
    "nit" VARCHAR(20) NOT NULL,
    "razon_social" VARCHAR(150) NOT NULL,
    "contacto_nombre" VARCHAR(120) NOT NULL,
    "telefono" VARCHAR(20) NOT NULL,
    "email" VARCHAR(120) NOT NULL,

    CONSTRAINT "PROVEEDOR_pkey" PRIMARY KEY ("id_proveedor")
);

-- CreateTable
CREATE TABLE "VENTA" (
    "id_venta" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "nro_factura" VARCHAR(30) NOT NULL,
    "fecha_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_bruto" DECIMAL(12,2) NOT NULL,
    "debito_fiscal_iva" DECIMAL(12,2) NOT NULL,
    "impuesto_it" DECIMAL(12,2) NOT NULL,
    "total_neto" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "VENTA_pkey" PRIMARY KEY ("id_venta")
);

-- CreateTable
CREATE TABLE "DETALLE_VENTA" (
    "id_detalle" SERIAL NOT NULL,
    "id_venta" INTEGER NOT NULL,
    "id_lote" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precio_unitario" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "DETALLE_VENTA_pkey" PRIMARY KEY ("id_detalle")
);

-- CreateTable
CREATE TABLE "ASIENTO_CONTABLE" (
    "id_asiento" SERIAL NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "nro_comprobante" VARCHAR(30) NOT NULL,
    "fecha_contable" DATE NOT NULL,
    "tipo_asiento" VARCHAR(20) NOT NULL,
    "glosa_explicativa" TEXT NOT NULL,
    "total_debe" DECIMAL(14,2) NOT NULL,
    "total_haber" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "ASIENTO_CONTABLE_pkey" PRIMARY KEY ("id_asiento")
);

-- CreateTable
CREATE TABLE "REGISTRO_ACCESO_BIOMETRICO" (
    "id_acceso" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "fecha_hora_evento" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo_operacion" VARCHAR(30) NOT NULL,
    "resultado_autenticacion" VARCHAR(20) NOT NULL,

    CONSTRAINT "REGISTRO_ACCESO_BIOMETRICO_pkey" PRIMARY KEY ("id_acceso")
);

-- CreateIndex
CREATE UNIQUE INDEX "ROL_nombre_rol_key" ON "ROL"("nombre_rol");

-- CreateIndex
CREATE UNIQUE INDEX "USUARIO_email_key" ON "USUARIO"("email");

-- CreateIndex
CREATE UNIQUE INDEX "MEDICAMENTO_codigo_barras_key" ON "MEDICAMENTO"("codigo_barras");

-- CreateIndex
CREATE INDEX "LOTE_MEDICAMENTO_id_medicamento_id_sucursal_fecha_vencimien_idx" ON "LOTE_MEDICAMENTO"("id_medicamento", "id_sucursal", "fecha_vencimiento");

-- CreateIndex
CREATE UNIQUE INDEX "LOTE_MEDICAMENTO_id_medicamento_id_sucursal_numero_lote_key" ON "LOTE_MEDICAMENTO"("id_medicamento", "id_sucursal", "numero_lote");

-- CreateIndex
CREATE UNIQUE INDEX "PROVEEDOR_nit_key" ON "PROVEEDOR"("nit");

-- CreateIndex
CREATE UNIQUE INDEX "VENTA_nro_factura_key" ON "VENTA"("nro_factura");

-- CreateIndex
CREATE INDEX "VENTA_id_sucursal_fecha_hora_idx" ON "VENTA"("id_sucursal", "fecha_hora");

-- CreateIndex
CREATE UNIQUE INDEX "ASIENTO_CONTABLE_nro_comprobante_key" ON "ASIENTO_CONTABLE"("nro_comprobante");

-- CreateIndex
CREATE INDEX "ASIENTO_CONTABLE_id_sucursal_fecha_contable_idx" ON "ASIENTO_CONTABLE"("id_sucursal", "fecha_contable");

-- AddForeignKey
ALTER TABLE "USUARIO" ADD CONSTRAINT "USUARIO_id_rol_fkey" FOREIGN KEY ("id_rol") REFERENCES "ROL"("id_rol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "USUARIO" ADD CONSTRAINT "USUARIO_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LOTE_MEDICAMENTO" ADD CONSTRAINT "LOTE_MEDICAMENTO_id_medicamento_fkey" FOREIGN KEY ("id_medicamento") REFERENCES "MEDICAMENTO"("id_medicamento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LOTE_MEDICAMENTO" ADD CONSTRAINT "LOTE_MEDICAMENTO_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VENTA" ADD CONSTRAINT "VENTA_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VENTA" ADD CONSTRAINT "VENTA_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_VENTA" ADD CONSTRAINT "DETALLE_VENTA_id_venta_fkey" FOREIGN KEY ("id_venta") REFERENCES "VENTA"("id_venta") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_VENTA" ADD CONSTRAINT "DETALLE_VENTA_id_lote_fkey" FOREIGN KEY ("id_lote") REFERENCES "LOTE_MEDICAMENTO"("id_lote") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_CONTABLE_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "REGISTRO_ACCESO_BIOMETRICO" ADD CONSTRAINT "REGISTRO_ACCESO_BIOMETRICO_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "REGISTRO_ACCESO_BIOMETRICO" ADD CONSTRAINT "REGISTRO_ACCESO_BIOMETRICO_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

