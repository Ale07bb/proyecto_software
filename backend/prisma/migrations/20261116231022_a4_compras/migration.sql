-- AlterTable
ALTER TABLE "PROVEEDOR" ADD COLUMN     "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVO';

-- CreateTable
CREATE TABLE "ORDEN_COMPRA" (
    "id_orden" SERIAL NOT NULL,
    "id_proveedor" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "id_creador" INTEGER NOT NULL,
    "estado" VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE',
    "observacion" VARCHAR(200),
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_cierre" TIMESTAMP(3),

    CONSTRAINT "ORDEN_COMPRA_pkey" PRIMARY KEY ("id_orden")
);

-- CreateTable
CREATE TABLE "DETALLE_ORDEN_COMPRA" (
    "id_detalle_orden" SERIAL NOT NULL,
    "id_orden" INTEGER NOT NULL,
    "id_medicamento" INTEGER NOT NULL,
    "cantidad_pedida" INTEGER NOT NULL,
    "cantidad_recibida" INTEGER NOT NULL DEFAULT 0,
    "costo_unitario" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "DETALLE_ORDEN_COMPRA_pkey" PRIMARY KEY ("id_detalle_orden")
);

-- CreateIndex
CREATE INDEX "ORDEN_COMPRA_estado_id_sucursal_idx" ON "ORDEN_COMPRA"("estado", "id_sucursal");

-- CreateIndex
CREATE INDEX "ORDEN_COMPRA_id_proveedor_idx" ON "ORDEN_COMPRA"("id_proveedor");

-- CreateIndex
CREATE UNIQUE INDEX "DETALLE_ORDEN_COMPRA_id_orden_id_medicamento_key" ON "DETALLE_ORDEN_COMPRA"("id_orden", "id_medicamento");

-- AddForeignKey
ALTER TABLE "ORDEN_COMPRA" ADD CONSTRAINT "ORDEN_COMPRA_id_proveedor_fkey" FOREIGN KEY ("id_proveedor") REFERENCES "PROVEEDOR"("id_proveedor") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ORDEN_COMPRA" ADD CONSTRAINT "ORDEN_COMPRA_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_ORDEN_COMPRA" ADD CONSTRAINT "DETALLE_ORDEN_COMPRA_id_orden_fkey" FOREIGN KEY ("id_orden") REFERENCES "ORDEN_COMPRA"("id_orden") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_ORDEN_COMPRA" ADD CONSTRAINT "DETALLE_ORDEN_COMPRA_id_medicamento_fkey" FOREIGN KEY ("id_medicamento") REFERENCES "MEDICAMENTO"("id_medicamento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas que la base tambien garantiza (ademas del service): cantidades coherentes y NIT solo con digitos.
ALTER TABLE "DETALLE_ORDEN_COMPRA" ADD CONSTRAINT "DOC_cantidad_pedida_positiva" CHECK ("cantidad_pedida" > 0);
ALTER TABLE "DETALLE_ORDEN_COMPRA" ADD CONSTRAINT "DOC_recibido_dentro_de_lo_pedido" CHECK ("cantidad_recibida" >= 0 AND "cantidad_recibida" <= "cantidad_pedida");
ALTER TABLE "DETALLE_ORDEN_COMPRA" ADD CONSTRAINT "DOC_costo_positivo" CHECK ("costo_unitario" > 0);
ALTER TABLE "PROVEEDOR" ADD CONSTRAINT "PROVEEDOR_nit_solo_digitos" CHECK ("nit" ~ '^[0-9]{7,13}$');
