-- AlterTable
ALTER TABLE "LOTE_MEDICAMENTO" ADD COLUMN     "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "MEDICAMENTO" ADD COLUMN     "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
ADD COLUMN     "punto_reorden" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "registro_sanitario" VARCHAR(30);

-- CreateTable
CREATE TABLE "MOVIMIENTO_INVENTARIO" (
    "id_movimiento" BIGSERIAL NOT NULL,
    "id_lote" INTEGER NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "id_usuario" INTEGER,
    "tipo" VARCHAR(30) NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "stock_resultante" INTEGER NOT NULL,
    "referencia" VARCHAR(40),
    "motivo" VARCHAR(200),
    "fecha_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MOVIMIENTO_INVENTARIO_pkey" PRIMARY KEY ("id_movimiento")
);

-- CreateTable
CREATE TABLE "TRANSFERENCIA" (
    "id_transferencia" SERIAL NOT NULL,
    "id_sucursal_origen" INTEGER NOT NULL,
    "id_sucursal_destino" INTEGER NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'SOLICITADA',
    "id_solicitante" INTEGER NOT NULL,
    "id_aprobador" INTEGER,
    "id_despachador" INTEGER,
    "id_receptor" INTEGER,
    "fecha_solicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_aprobacion" TIMESTAMP(3),
    "fecha_despacho" TIMESTAMP(3),
    "fecha_recepcion" TIMESTAMP(3),
    "guia_remision" VARCHAR(20),
    "guia_firma" VARCHAR(64),
    "observacion" VARCHAR(200),

    CONSTRAINT "TRANSFERENCIA_pkey" PRIMARY KEY ("id_transferencia")
);

-- CreateTable
CREATE TABLE "DETALLE_TRANSFERENCIA" (
    "id_detalle_transf" SERIAL NOT NULL,
    "id_transferencia" INTEGER NOT NULL,
    "id_medicamento" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "DETALLE_TRANSFERENCIA_pkey" PRIMARY KEY ("id_detalle_transf")
);

-- CreateTable
CREATE TABLE "TRANSFERENCIA_LOTE" (
    "id_transf_lote" SERIAL NOT NULL,
    "id_transferencia" INTEGER NOT NULL,
    "id_lote_origen" INTEGER NOT NULL,
    "id_medicamento" INTEGER NOT NULL,
    "numero_lote" VARCHAR(40) NOT NULL,
    "fecha_fabricacion" DATE NOT NULL,
    "fecha_vencimiento" DATE NOT NULL,
    "costo_unitario" DECIMAL(12,2) NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "TRANSFERENCIA_LOTE_pkey" PRIMARY KEY ("id_transf_lote")
);

-- CreateTable
CREATE TABLE "ALERTA" (
    "id_alerta" SERIAL NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "nivel" VARCHAR(10) NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "id_medicamento" INTEGER NOT NULL,
    "id_lote" INTEGER,
    "mensaje" VARCHAR(250) NOT NULL,
    "clave" VARCHAR(80) NOT NULL,
    "estado" VARCHAR(15) NOT NULL DEFAULT 'ABIERTA',
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerrada_en" TIMESTAMP(3),
    "atendida_por" INTEGER,

    CONSTRAINT "ALERTA_pkey" PRIMARY KEY ("id_alerta")
);

-- CreateIndex
CREATE INDEX "MOVIMIENTO_INVENTARIO_id_lote_fecha_hora_idx" ON "MOVIMIENTO_INVENTARIO"("id_lote", "fecha_hora");

-- CreateIndex
CREATE INDEX "MOVIMIENTO_INVENTARIO_id_sucursal_fecha_hora_idx" ON "MOVIMIENTO_INVENTARIO"("id_sucursal", "fecha_hora");

-- CreateIndex
CREATE UNIQUE INDEX "TRANSFERENCIA_guia_remision_key" ON "TRANSFERENCIA"("guia_remision");

-- CreateIndex
CREATE INDEX "TRANSFERENCIA_estado_idx" ON "TRANSFERENCIA"("estado");

-- CreateIndex
CREATE INDEX "TRANSFERENCIA_id_sucursal_origen_id_sucursal_destino_idx" ON "TRANSFERENCIA"("id_sucursal_origen", "id_sucursal_destino");

-- CreateIndex
CREATE INDEX "ALERTA_estado_id_sucursal_idx" ON "ALERTA"("estado", "id_sucursal");

-- AddForeignKey
ALTER TABLE "MOVIMIENTO_INVENTARIO" ADD CONSTRAINT "MOVIMIENTO_INVENTARIO_id_lote_fkey" FOREIGN KEY ("id_lote") REFERENCES "LOTE_MEDICAMENTO"("id_lote") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MOVIMIENTO_INVENTARIO" ADD CONSTRAINT "MOVIMIENTO_INVENTARIO_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TRANSFERENCIA" ADD CONSTRAINT "TRANSFERENCIA_id_sucursal_origen_fkey" FOREIGN KEY ("id_sucursal_origen") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TRANSFERENCIA" ADD CONSTRAINT "TRANSFERENCIA_id_sucursal_destino_fkey" FOREIGN KEY ("id_sucursal_destino") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_TRANSFERENCIA" ADD CONSTRAINT "DETALLE_TRANSFERENCIA_id_transferencia_fkey" FOREIGN KEY ("id_transferencia") REFERENCES "TRANSFERENCIA"("id_transferencia") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_TRANSFERENCIA" ADD CONSTRAINT "DETALLE_TRANSFERENCIA_id_medicamento_fkey" FOREIGN KEY ("id_medicamento") REFERENCES "MEDICAMENTO"("id_medicamento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TRANSFERENCIA_LOTE" ADD CONSTRAINT "TRANSFERENCIA_LOTE_id_transferencia_fkey" FOREIGN KEY ("id_transferencia") REFERENCES "TRANSFERENCIA"("id_transferencia") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TRANSFERENCIA_LOTE" ADD CONSTRAINT "TRANSFERENCIA_LOTE_id_lote_origen_fkey" FOREIGN KEY ("id_lote_origen") REFERENCES "LOTE_MEDICAMENTO"("id_lote") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ALERTA" ADD CONSTRAINT "ALERTA_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ALERTA" ADD CONSTRAINT "ALERTA_id_medicamento_fkey" FOREIGN KEY ("id_medicamento") REFERENCES "MEDICAMENTO"("id_medicamento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ALERTA" ADD CONSTRAINT "ALERTA_id_lote_fkey" FOREIGN KEY ("id_lote") REFERENCES "LOTE_MEDICAMENTO"("id_lote") ON DELETE SET NULL ON UPDATE CASCADE;


-- ===== Reglas que la base de datos protege aunque el codigo falle =====

-- El stock de un lote nunca puede ser negativo (RF-04: control de existencias).
ALTER TABLE "LOTE_MEDICAMENTO" ADD CONSTRAINT "LOTE_stock_no_negativo" CHECK ("stock_actual" >= 0);
ALTER TABLE "LOTE_MEDICAMENTO" ADD CONSTRAINT "LOTE_vence_despues_de_fabricarse" CHECK ("fecha_vencimiento" > "fecha_fabricacion");
ALTER TABLE "MOVIMIENTO_INVENTARIO" ADD CONSTRAINT "MOV_cantidad_distinta_de_cero" CHECK ("cantidad" <> 0);
ALTER TABLE "MOVIMIENTO_INVENTARIO" ADD CONSTRAINT "MOV_stock_resultante_no_negativo" CHECK ("stock_resultante" >= 0);

-- El kardex es inmutable, igual que la bitacora: solo se agregan lineas.
CREATE OR REPLACE FUNCTION kardex_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'MOVIMIENTO_INVENTARIO es inmutable: % no permitido', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_kardex_inmutable
BEFORE UPDATE OR DELETE ON "MOVIMIENTO_INVENTARIO"
FOR EACH ROW EXECUTE FUNCTION kardex_inmutable();

CREATE TRIGGER trg_kardex_sin_truncate
BEFORE TRUNCATE ON "MOVIMIENTO_INVENTARIO"
FOR EACH STATEMENT EXECUTE FUNCTION kardex_inmutable();

-- Una sola alerta ABIERTA por clave: el generador diario puede correr varias veces sin duplicar.
CREATE UNIQUE INDEX "ALERTA_clave_abierta_key" ON "ALERTA"("clave") WHERE "estado" = 'ABIERTA';
