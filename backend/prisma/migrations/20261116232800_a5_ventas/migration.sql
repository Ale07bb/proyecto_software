-- AlterTable
ALTER TABLE "VENTA" ADD COLUMN     "anulada_por" INTEGER,
ADD COLUMN     "estado" VARCHAR(15) NOT NULL DEFAULT 'COMPLETADA',
ADD COLUMN     "fecha_anulacion" TIMESTAMP(3),
ADD COLUMN     "motivo_anulacion" VARCHAR(200);

-- Reglas que la base tambien garantiza: cantidades y montos coherentes, y una venta anulada siempre dice quien, cuando y por que.
ALTER TABLE "DETALLE_VENTA" ADD CONSTRAINT "DV_cantidad_positiva" CHECK ("cantidad" > 0);
ALTER TABLE "VENTA" ADD CONSTRAINT "VENTA_montos_no_negativos" CHECK ("total_bruto" >= 0 AND "debito_fiscal_iva" >= 0 AND "impuesto_it" >= 0 AND "total_neto" >= 0);
ALTER TABLE "VENTA" ADD CONSTRAINT "VENTA_estado_valido" CHECK ("estado" IN ('COMPLETADA', 'ANULADA'));
ALTER TABLE "VENTA" ADD CONSTRAINT "VENTA_anulacion_completa" CHECK (
  ("estado" = 'COMPLETADA' AND "motivo_anulacion" IS NULL AND "fecha_anulacion" IS NULL)
  OR ("estado" = 'ANULADA' AND "motivo_anulacion" IS NOT NULL AND "fecha_anulacion" IS NOT NULL AND "anulada_por" IS NOT NULL)
);
