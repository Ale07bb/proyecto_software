-- AlterTable: Cambiar onDelete CASCADE a RESTRICT para inmutabilidad contable estricta (CRIT-01)
ALTER TABLE "DETALLE_ASIENTO" DROP CONSTRAINT IF EXISTS "DETALLE_ASIENTO_id_asiento_fkey";
ALTER TABLE "DETALLE_ASIENTO" ADD CONSTRAINT "DETALLE_ASIENTO_id_asiento_fkey" FOREIGN KEY ("id_asiento") REFERENCES "ASIENTO_CONTABLE"("id_asiento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex: Acelerar consulta periódica de caducidad y bloqueo de lotes (HIGH-08)
CREATE INDEX IF NOT EXISTS "LOTE_MEDICAMENTO_estado_fecha_vencimiento_stock_actual_idx" ON "LOTE_MEDICAMENTO"("estado_lote", "fecha_vencimiento", "stock_actual");
