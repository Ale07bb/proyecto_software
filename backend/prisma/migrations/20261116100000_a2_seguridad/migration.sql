-- AlterTable
ALTER TABLE "USUARIO" ADD COLUMN     "bloqueado_hasta" TIMESTAMP(3),
ADD COLUMN     "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totp_activo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totp_secreto" VARCHAR(64);

-- CreateTable
CREATE TABLE "BITACORA_AUDITORIA" (
    "id_bitacora" BIGSERIAL NOT NULL,
    "fecha_hora_utc" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id_usuario" INTEGER,
    "ip" VARCHAR(45),
    "accion" VARCHAR(50) NOT NULL,
    "entidad" VARCHAR(50) NOT NULL,
    "id_entidad" VARCHAR(40),
    "detalle" JSONB,
    "resultado" VARCHAR(10) NOT NULL DEFAULT 'OK',

    CONSTRAINT "BITACORA_AUDITORIA_pkey" PRIMARY KEY ("id_bitacora")
);

-- CreateIndex
CREATE INDEX "BITACORA_AUDITORIA_fecha_hora_utc_idx" ON "BITACORA_AUDITORIA"("fecha_hora_utc");

-- CreateIndex
CREATE INDEX "BITACORA_AUDITORIA_id_usuario_fecha_hora_utc_idx" ON "BITACORA_AUDITORIA"("id_usuario", "fecha_hora_utc");

-- CreateIndex
CREATE INDEX "BITACORA_AUDITORIA_accion_idx" ON "BITACORA_AUDITORIA"("accion");

-- AddForeignKey
ALTER TABLE "BITACORA_AUDITORIA" ADD CONSTRAINT "BITACORA_AUDITORIA_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;


-- La bitacora es inmutable: nadie (ni siquiera la aplicacion) puede modificar o borrar registros.
CREATE OR REPLACE FUNCTION bitacora_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'BITACORA_AUDITORIA es inmutable: % no permitido', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bitacora_inmutable
BEFORE UPDATE OR DELETE ON "BITACORA_AUDITORIA"
FOR EACH ROW EXECUTE FUNCTION bitacora_inmutable();

CREATE TRIGGER trg_bitacora_sin_truncate
BEFORE TRUNCATE ON "BITACORA_AUDITORIA"
FOR EACH STATEMENT EXECUTE FUNCTION bitacora_inmutable();
