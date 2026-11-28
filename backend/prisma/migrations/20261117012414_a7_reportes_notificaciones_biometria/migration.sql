-- CreateTable
CREATE TABLE "NOTIFICACION" (
    "id_notificacion" SERIAL NOT NULL,
    "id_usuario" INTEGER,
    "id_sucursal" INTEGER,
    "canal" VARCHAR(20) NOT NULL,
    "destino" VARCHAR(120) NOT NULL,
    "asunto" VARCHAR(150) NOT NULL,
    "mensaje" TEXT NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'ENVIADO',
    "metadata_json" JSONB,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NOTIFICACION_pkey" PRIMARY KEY ("id_notificacion")
);

-- CreateTable
CREATE TABLE "RESPALDO" (
    "id_respaldo" SERIAL NOT NULL,
    "archivo" VARCHAR(120) NOT NULL,
    "tamanio_bytes" BIGINT NOT NULL,
    "tipo" VARCHAR(20) NOT NULL DEFAULT 'COMPLETO',
    "estado" VARCHAR(20) NOT NULL DEFAULT 'EXITOSO',
    "checksum" VARCHAR(64),
    "creado_por" INTEGER,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMP(3),

    CONSTRAINT "RESPALDO_pkey" PRIMARY KEY ("id_respaldo")
);

-- CreateTable
CREATE TABLE "CREDENCIAL_BIOMETRICA" (
    "id_credencial" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "credential_id" VARCHAR(255) NOT NULL,
    "public_key" TEXT NOT NULL,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "dispositivo" VARCHAR(100),
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_uso" TIMESTAMP(3),

    CONSTRAINT "CREDENCIAL_BIOMETRICA_pkey" PRIMARY KEY ("id_credencial")
);

-- CreateIndex
CREATE INDEX "NOTIFICACION_canal_estado_idx" ON "NOTIFICACION"("canal", "estado");

-- CreateIndex
CREATE INDEX "NOTIFICACION_creada_en_idx" ON "NOTIFICACION"("creada_en");

-- CreateIndex
CREATE INDEX "RESPALDO_fecha_creacion_idx" ON "RESPALDO"("fecha_creacion");

-- CreateIndex
CREATE UNIQUE INDEX "CREDENCIAL_BIOMETRICA_credential_id_key" ON "CREDENCIAL_BIOMETRICA"("credential_id");

-- CreateIndex
CREATE INDEX "CREDENCIAL_BIOMETRICA_id_usuario_idx" ON "CREDENCIAL_BIOMETRICA"("id_usuario");

-- AddForeignKey
ALTER TABLE "NOTIFICACION" ADD CONSTRAINT "NOTIFICACION_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICACION" ADD CONSTRAINT "NOTIFICACION_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "SUCURSAL"("id_sucursal") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RESPALDO" ADD CONSTRAINT "RESPALDO_creado_por_fkey" FOREIGN KEY ("creado_por") REFERENCES "USUARIO"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CREDENCIAL_BIOMETRICA" ADD CONSTRAINT "CREDENCIAL_BIOMETRICA_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restricciones CHECK para garantizar integridad a nivel de PostgreSQL
ALTER TABLE "NOTIFICACION" ADD CONSTRAINT "NOTIFICACION_canal_valido"
  CHECK (canal IN ('EMAIL', 'SMS', 'PUSH'));

ALTER TABLE "NOTIFICACION" ADD CONSTRAINT "NOTIFICACION_estado_valido"
  CHECK (estado IN ('ENVIADO', 'SIMULADO', 'ERROR', 'PENDIENTE'));

ALTER TABLE "RESPALDO" ADD CONSTRAINT "RESPALDO_tamanio_no_negativo"
  CHECK (tamanio_bytes >= 0);

ALTER TABLE "RESPALDO" ADD CONSTRAINT "RESPALDO_estado_valido"
  CHECK (estado IN ('EXITOSO', 'ERROR', 'RESTAURADO'));

ALTER TABLE "REGISTRO_ACCESO_BIOMETRICO" ADD CONSTRAINT "ACCESO_resultado_valido"
  CHECK (resultado_autenticacion IN ('AUTORIZADO', 'DENEGADO'));
